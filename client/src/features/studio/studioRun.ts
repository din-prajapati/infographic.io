import { create } from 'zustand';
import type { SavedProperty } from '@shared/listingWorkflow';
import { newConversationId } from '@/hooks/useV3Assistant';
import { canvasTemplatesApi, designsApi } from '@/lib/api';
import { assistantConversationsApi } from '@/lib/assistantApi';
import { propertiesApi } from '@/lib/listingApi';
import { listingTitle } from '@/features/listings/listingFormat';
import { hasTemplateLayout } from '@/lib/v3EditorUrl';
import type { ListingCanvasDocument } from '@/lib/v3TemplateWorkflow';
import { fillTemplate, missingDetails, tidyDesign } from './adaptTemplate';
import { turnMessages, type StudioBlock, type StudioRequest, type StudioTurn } from './chats';
import { chatTitle } from './chatTitle';
import { designNoun, detectKind, isAdaptable, pickTemplate, withArticle, type StudioTemplate } from './kinds';
import { drawDocument, drawThumbnail } from './previews';
import { readRequest, withoutName, type RequestDetails } from './requestDetails';

/**
 * US-EDIT-091 — runs a Studio request. Every step shown is work that runs here, with its measured time. No AI and no
 * credits: the design is the template filled with the saved listing. Runs live outside the page, so opening another
 * chat does not stop them. Never logs the request, the listing or the design.
 */
export interface StudioChat { id: string; title: string; turns: StudioTurn[]; leaf: string | null; updatedAt: number; unsaved?: boolean }
interface StudioState { owner: string | null; chats: Record<string, StudioChat> }
export const useStudioChats = create<StudioState>(() => ({ owner: null, chats: {} }));

const runs = new Map<string, { stopped: boolean; saving: boolean }>();
/** One person's chats never show to the next person who signs in on this tab. */
export function setStudioOwner(owner: string | null): void {
  if (useStudioChats.getState().owner === owner) return;
  runs.forEach(run => { run.stopped = true; });
  runs.clear();
  useStudioChats.setState({ owner, chats: {} });
}
const patchChat = (id: string, patch: (chat: StudioChat) => Partial<StudioChat>) => useStudioChats.setState(state => {
  const chat = state.chats[id];
  return chat ? { chats: { ...state.chats, [id]: { ...chat, ...patch(chat) } } } : state;
});
/** A chat read from the server. A chat already open here is newer, so it is kept. */
export function adoptChat(chat: StudioChat): void {
  useStudioChats.setState(state => state.chats[chat.id] ? state : { chats: { ...state.chats, [chat.id]: chat } });
}
/** Stops before anything is saved. Once the design is being saved, it finishes. */
export function stopStudioRun(chatId: string): void {
  const run = runs.get(chatId);
  if (run && !run.saving) run.stopped = true;
}

class Stopped extends Error {}
const MAX_TITLE = 80;
const paint = () => new Promise<void>(resolve => { setTimeout(resolve, 0); });
const list = (items: string[]) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

export interface StudioInput { text: string; request: StudioRequest; template: StudioTemplate | null; templates: StudioTemplate[] }
export interface StartOptions { chatId?: string; replaceTurn?: string; onSaved?: () => void; today?: Date }

/** What Studio itself can change. If a follow-up changes none of it, another design would be a copy. */
const signature = ({ templateId, listingId, photo }: StudioRequest, { openHouse, label }: RequestDetails) =>
  JSON.stringify([templateId ?? null, listingId, photo ?? null, openHouse?.day ?? null, openHouse?.time ?? null, label]);
const NO_DETAILS: RequestDetails = { openHouse: null, label: null };
/** A follow-up keeps what was asked before, unless it says otherwise. */
const carry = (earlier: RequestDetails, now: RequestDetails): RequestDetails => ({
  openHouse: earlier.openHouse || now.openHouse ? { ...earlier.openHouse, ...now.openHouse } : null,
  label: now.label ?? earlier.label,
});

/** Starts a request and returns its chat id at once; the work goes on in the store. */
export function startStudioRun(input: StudioInput, options: StartOptions = {}): string {
  const owner = useStudioChats.getState().owner;
  const chatId = options.chatId ?? newConversationId();
  if (runs.has(chatId)) return chatId;
  const turn: StudioTurn = { id: newConversationId(), text: input.text, request: input.request, blocks: [], status: 'running' };
  const existing = useStudioChats.getState().chats[chatId];
  const earlier = (existing?.turns ?? []).filter(item => item.id !== options.replaceTurn);
  useStudioChats.setState(state => ({ chats: { ...state.chats, [chatId]: { id: chatId, title: existing?.title ?? chatTitle(input.text, input.request.listingName, input.template?.name), leaf: existing?.leaf ?? null, turns: [...earlier, turn], updatedAt: Date.now() } } }));
  const run = { stopped: false, saving: false };
  runs.set(chatId, run);
  void perform(chatId, turn, input, run, [...earlier].reverse().find(item => item.blocks.some(block => block.type === 'design')), options).finally(() => {
    if (runs.get(chatId) === run) runs.delete(chatId);
    if (useStudioChats.getState().owner === owner) void save(chatId, options.onSaved);
  });
  return chatId;
}

async function perform(chatId: string, turn: StudioTurn, input: StudioInput, run: { stopped: boolean; saving: boolean }, previous: StudioTurn | undefined, options: StartOptions): Promise<void> {
  const setTurn = (patch: (current: StudioTurn) => Partial<StudioTurn>) => patchChat(chatId, chat => ({ updatedAt: Date.now(), turns: chat.turns.map(item => item.id === turn.id ? { ...item, ...patch(item) } : item) }));
  const add = (block: StudioBlock) => setTurn(current => ({ blocks: [...current.blocks, block] }));
  const say = (text: string) => add({ type: 'say', text });
  const settle = (block: Partial<Extract<StudioBlock, { type: 'step' }>>) => setTurn(current => ({ blocks: current.blocks.map((item, index) => index === current.blocks.length - 1 && item.type === 'step' ? { ...item, ...block } : item) }));
  const check = () => { if (run.stopped) throw new Stopped(); };
  async function step<T>(busy: string, work: () => Promise<T> | T, done: (result: T) => { text: string; details?: string[]; picture?: string }): Promise<T> {
    check();
    add({ type: 'step', text: busy, state: 'busy', details: [] });
    await paint();
    const from = performance.now();
    const result = await work();
    const ms = Math.round(performance.now() - from);
    if (!run.saving) check();
    settle({ state: 'done', ms, details: [], ...done(result) });
    return result;
  }

  try {
    const { request } = input;
    const before = previous?.request.details ?? NO_DETAILS;
    const details = carry(previous?.request.listingId === request.listingId ? before : NO_DETAILS, readRequest(input.text, request.listingName, options.today));
    setTurn(current => ({ request: { ...current.request, details } }));
    if (previous && signature(previous.request, before) === signature(request, details)) {
      say('I can make another version here with a different template, listing, photo, open house time, or a Sold, Rented or Just listed label. The price and other facts come from your listing.');
      say('To change wording, colours or the layout, open the design and ask the Assistant there.');
      setTurn(() => ({ status: 'done' }));
      return;
    }

    const property: SavedProperty = await step('Reading your listing', () => propertiesApi.get(request.listingId), saved => ({
      text: 'Read your listing',
      details: [`${listingTitle(saved.record.property)}: ${saved.record.photos.length} ${saved.record.photos.length === 1 ? 'photo' : 'photos'}, ${saved.record.property.features.length} ${saved.record.property.features.length === 1 ? 'feature' : 'features'}`],
    }));
    const record = property.record;
    const name = listingTitle(record.property);
    const chosen = input.template ?? pickTemplate(input.templates, detectKind(withoutName(input.text, request.listingName)), record);
    if (!chosen) throw new Error('No template is available right now. Choose one from the wall and try again.');
    setTurn(current => ({ request: { ...current.request, templateId: chosen.id, templateName: chosen.name, templateSource: chosen.source } }));
    say(input.template ? `I’ll start from your ${chosen.source === 'design' ? 'past design' : 'template'}, ${chosen.name}, and adapt it for ${name}.`
      : `You didn’t choose a template, so I’ll use ${chosen.name}, the closest match, and adapt it for ${name}.`);

    const filled = await step(`Filling ${chosen.name}`, async () => {
      let source = chosen.canvasData as ListingCanvasDocument | undefined;
      if (!hasTemplateLayout(source)) source = (chosen.source === 'design' ? await designsApi.getOne(chosen.id) : await canvasTemplatesApi.getOne(chosen.id)).canvasData as ListingCanvasDocument;
      if (!hasTemplateLayout(source)) throw new Error('This template could not be opened. Choose another one.');
      if (!isAdaptable({ ...chosen, canvasData: source })) throw new Error(`${chosen.name} has no places for listing details, so I can’t fill it in. Choose another one.`);
      const result = fillTemplate(source!, record, { listingId: property.id, version: property.version, details, photo: request.photo });
      return { ...result, noun: designNoun({ ...chosen, canvasData: source }), picture: await drawDocument(result.document, 260).catch(() => null) };
    }, result => ({ text: `Created the ${result.noun} from ${chosen.source === 'design' ? 'your past design' : 'the template'}`, details: ['Made an editable copy', ...result.report.filled], ...(result.picture ? { picture: result.picture } : {}) }));
    const { noun, report } = filled;

    const tidy = await step('Checking for empty spots and long text', async () => {
      await document.fonts?.ready;
      const result = tidyDesign(filled.document);
      return { ...result, picture: await drawDocument(result.document, 720).catch(() => null) };
    }, ({ report: found }) => {
      const notes = [
        found.emptyBoxes ? `Removed ${found.emptyBoxes} empty feature ${found.emptyBoxes === 1 ? 'box' : 'boxes'}${found.enlargedPhoto ? ' and gave the space to the photo' : ''}` : '',
        found.hidden.length ? `Hid what your listing doesn’t have: ${list(found.hidden.map(item => item.toLowerCase()))}` : '',
        found.fitted ? `Made ${found.fitted} ${found.fitted === 1 ? 'line' : 'lines'} of text smaller to fit` : '',
      ].filter(Boolean);
      return { text: found.emptyBoxes ? `Removed the empty boxes${found.enlargedPhoto ? ' and enlarged the photo' : ''}` : notes.length ? 'Tidied up what didn’t fit' : 'Checked for empty spots and long text', details: notes.length ? notes : ['Everything fits'] };
    });

    const title = `${name} ${noun}`.slice(0, MAX_TITLE);
    const saved = await step('Saving the design', async () => {
      const thumbnail = await drawThumbnail(tidy.document).catch(() => null);
      check();
      run.saving = true;
      const now = new Date().toISOString();
      const sourceTemplateId = chosen.source === 'design' ? undefined : chosen.id;
      const design = await designsApi.save({ id: '', name: title, type: 'design', canvasData: tidy.document, thumbnail: thumbnail ?? '', category: 'real-estate', tags: [], ...(sourceTemplateId ? { sourceTemplateId } : {}), createdAt: now, updatedAt: now });
      if (!/^c[a-z0-9]{24}$/.test(design.id)) throw new Error('The design could not be saved. Try again.');
      return design;
    }, () => ({ text: 'Saved it to your designs', details: [title] }));

    const kept = chosen.source === 'design' ? 'I kept the look of your past design.' : 'I kept the template’s style and colours.';
    say(`Your ${name} ${noun} is ready. ${kept} ${report.photo === 'sample' ? 'The price and details are yours.' : report.photo === 'none' ? 'The price and details are yours. This layout has no photo.' : 'The photo, price and details are yours.'}`);
    add({ type: 'design', designId: saved.id, name: title, ...(tidy.picture ? { picture: tidy.picture } : {}) });

    const missing = missingDetails(record);
    const transactions = chosen.transactions;
    const notes = [
      report.photo === 'sample' ? 'The photo is still the template’s sample, because your listing has none. Add one before you share it.' : '',
      report.openHouse === 'missing' ? 'I left out the date, because you didn’t give a day or time.' : '',
      report.openHouse === 'no-place' ? 'This template has no place for the open house time, so it isn’t shown.' : '',
      report.label ? (report.label.placed ? `${report.label.text} is set on this design only. Your listing itself is unchanged.` : `This template has no label, so ${report.label.text} isn’t shown.`) : '',
      transactions?.length === 1 && transactions[0] !== record.property.transaction ? `This template is made for homes ${transactions[0] === 'rent' ? 'for rent, and yours is for sale' : 'for sale, and yours is for rent'}. Check its wording.` : '',
      missing.length ? `Your listing has no ${missing.length > 1 ? `${missing.slice(0, -1).join(', ')} or ${missing.at(-1)}` : missing[0]} yet.` : '',
      'Open the design to refine it. Review & export checks it before you download.',
    ].filter(Boolean);
    say(notes.join(' '));
    // Studio may have chosen the template itself, and the name can tell two alike requests apart by it.
    patchChat(chatId, chat => ({ title: chat.turns.length > 1 ? chat.title : chatTitle(input.text, name, chosen.name) }));
    setTurn(() => ({ status: 'done' }));
  } catch (error) {
    if (error instanceof Stopped) {
      setTurn(current => ({ status: 'stopped', blocks: current.blocks.filter(block => !(block.type === 'step' && block.state === 'busy')) }));
      say('Stopped. No design was made.');
      return;
    }
    settle({ state: 'failed' });
    say(error instanceof Error && error.message ? error.message : `I couldn’t finish ${withArticle('design')}. Try again.`);
    setTurn(() => ({ status: 'failed' }));
  }
}

const sending = new Map<string, Promise<void>>();
/** Saves finished turns, oldest first. A failed request is not saved: Try again replaces it. */
export function save(chatId: string, onSaved?: () => void): Promise<void> {
  const pass = async () => {
    const chat = useStudioChats.getState().chats[chatId];
    if (!chat) return;
    const ready = chat.turns.filter(turn => turn.status === 'done' || turn.status === 'stopped');
    const from = ready.findIndex(turn => `${turn.id}-a` === chat.leaf) + 1;
    if (from >= ready.length) return;
    try {
      await assistantConversationsApi.create({ id: chatId, surface: 'studio', title: chat.title });
      let leaf = chat.leaf;
      for (const turn of ready.slice(from)) {
        for (const message of turnMessages(turn, leaf)) { await assistantConversationsApi.append(chatId, message); leaf = message.id; }
        patchChat(chatId, () => ({ leaf }));
      }
      patchChat(chatId, () => ({ unsaved: false }));
      onSaved?.();
    } catch { patchChat(chatId, () => ({ unsaved: true })); }
  };
  const next = (sending.get(chatId) ?? Promise.resolve()).then(pass);
  sending.set(chatId, next);
  return next;
}
