import { create } from 'zustand';
import type { TextElement } from '../../../../../lib/canvasTypes';

/**
 * US-EDIT-059 (board C2-5) — ✦ Asks on the open design: short threads anchored to one element by a diamond marker.
 *
 * Messages keep the panel's part shapes (text, tool-call, data) so an Ask copied into the Assistant (US-EDIT-060) renders
 * there unchanged. `draft` is an Ask with nothing written yet; it lives only in the browser and goes when closed empty.
 */
export type AskStatus = 'draft' | 'open' | 'kept' | 'discarded' | 'continued';
export type AskPart =
  | { type: 'text'; text: string }
  | { type: 'tool-call'; toolCallId: string; toolName: string; args: Record<string, never>; argsText: string; result: unknown }
  | { type: 'data'; name: string; data: unknown };
export interface AskMessage {
  id: string;
  role: 'user' | 'assistant';
  content: AskPart[];
  createdAt: number;
  runId?: string;
}
export interface AskOption { name: string; patch: Partial<TextElement> }
export interface Ask {
  id: string;
  elementId: string;
  /** Where the marker was dropped, in design pixels. */
  anchor: { x: number; y: number };
  title: string;
  status: AskStatus;
  messages: AskMessage[];
  /** The option previewed from the latest result. */
  index: number;
  continuedInId: string | null;
  running: boolean;
  /** Reply text typed but not sent; closing the card keeps it as "Written, not run". Browser only. */
  draft: string;
  /** A paid request waiting for its one confirm (US-EDIT-058). */
  pending: { request: AskRequest; label: string; credits: number } | null;
  createdAt: number;
}
/** What a reply asks for: typed words, a preset chip, or the same words held to this element. */
export type AskRequest =
  | { kind: 'message'; text: string }
  | { kind: 'tone'; label: string; tone: string }
  | { kind: 'only'; label: string; text: string }
  | { kind: 'style'; label: string; direction: 'bolder' | 'lighter' };

/** US-PAY-122: `limited` = refused by today's free-action limit; the ask stays on the design to run after the reset. */
export interface AskBatchRow { askId: string; status: 'waiting' | 'running' | 'done' | 'failed' | 'limited' }
interface AskState {
  designId: string | null;
  asks: Ask[];
  openId: string | null;
  /** Ask mode: the next click on a text opens an Ask there. */
  armed: boolean;
  /** Kept markers show only with Show asks on (ADR-005, settled in US-EDIT-059). */
  showAsks: boolean;
  hint: string | null;
  batch: { rows: AskBatchRow[]; confirm: { credits: number } | null } | null;
}

const SHOW_KEY = 'v3.showAsks';
const readShow = () => { try { return globalThis.localStorage?.getItem(SHOW_KEY) === '1'; } catch { return false; } };
const initial = (): AskState => ({ designId: null, asks: [], openId: null, armed: false, showAsks: readShow(), hint: null, batch: null });
export const useV3Asks = create<AskState>(() => initial());

const uuid = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().replace(/-/g, '')
  : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
export const newAskId = () => `ask_${uuid()}`;
export const newAskMessageId = () => `m_${uuid()}`;

export const getAsk = (id: string | null | undefined) => id ? useV3Asks.getState().asks.find(ask => ask.id === id) : undefined;
export function updateAsk(id: string, change: Partial<Ask> | ((ask: Ask) => Partial<Ask>)): void {
  useV3Asks.setState(state => ({ asks: state.asks.map(ask => ask.id === id ? { ...ask, ...(typeof change === 'function' ? change(ask) : change) } : ask) }));
}

/** A new design (or none) starts with no Asks; its saved Asks are loaded by askSync. */
export function setAskDesign(designId: string | null): void {
  if (useV3Asks.getState().designId === designId) return;
  useV3Asks.setState({ designId, asks: [], openId: null, armed: false, hint: null, batch: null });
}
export function resetAsks(): void { useV3Asks.setState(initial()); }

export function armAsk(hint = 'Click a text to ask about it · Esc cancels'): void { useV3Asks.setState({ armed: true, hint }); }
export function disarmAsk(): void { useV3Asks.setState({ armed: false, hint: null }); }
export function setAskHint(hint: string | null): void { useV3Asks.setState({ hint }); }

export function setShowAsks(show: boolean): void {
  useV3Asks.setState({ showAsks: show });
  try { globalThis.localStorage?.setItem(SHOW_KEY, show ? '1' : '0'); } catch { /* Remembering the toggle is best effort. */ }
}

/** Drops a marker on an element and opens its card. Another open card closes first (its empty draft goes). */
export function startAsk(elementId: string, anchor: { x: number; y: number }): string {
  const id = newAskId();
  closeOpenDraft();
  useV3Asks.setState(state => ({
    armed: false, hint: null, openId: id,
    asks: [...state.asks, { id, elementId, anchor, title: 'Ask', status: 'draft', messages: [], index: 0, continuedInId: null, running: false, draft: '', pending: null, createdAt: Date.now() }],
  }));
  return id;
}
export function openAsk(id: string): void {
  if (useV3Asks.getState().openId === id) return;
  closeOpenDraft();
  useV3Asks.setState({ openId: id, armed: false, hint: null });
}
/** Closes the card; the Ask stays (an empty draft goes, since nothing was asked). */
export function closeAsk(): void {
  closeOpenDraft();
  useV3Asks.setState({ openId: null });
}
/** Closing a card: typed words become a written message waiting to run; an Ask with nothing asked goes. */
function closeOpenDraft() {
  const open = getAsk(useV3Asks.getState().openId);
  if (!open) return;
  const words = open.draft.trim();
  if (words && (open.status === 'open' || open.status === 'draft') && !open.running) {
    updateAsk(open.id, { draft: '' });
    addAskMessage(open.id, { id: newAskMessageId(), role: 'user', content: [{ type: 'text', text: words }], createdAt: Date.now() });
    return;
  }
  if (open.status === 'draft' && open.messages.length === 0) removeAsk(open.id);
}
export function setAskDraft(id: string, draft: string): void { updateAsk(id, { draft }); }
export function removeAsk(id: string): void {
  useV3Asks.setState(state => ({ asks: state.asks.filter(ask => ask.id !== id), openId: state.openId === id ? null : state.openId }));
}
export function addAskMessage(id: string, message: AskMessage): void {
  updateAsk(id, ask => ({
    messages: [...ask.messages, message],
    status: ask.status === 'draft' ? 'open' : ask.status,
    title: ask.title === 'Ask' && message.role === 'user' ? titleOf(message) : ask.title,
    index: message.role === 'assistant' ? 0 : ask.index,
  }));
}
const titleOf = (message: AskMessage) => {
  const text = message.content.find((part): part is Extract<AskPart, { type: 'text' }> => part.type === 'text')?.text.trim() ?? '';
  return (text.length > 80 ? `${text.slice(0, 79)}…` : text) || 'Ask';
};

/* ---------- Reading a thread ---------- */

export const textOf = (message: AskMessage) =>
  message.content.filter((part): part is Extract<AskPart, { type: 'text' }> => part.type === 'text').map(part => part.text).join('\n');
const dataPart = (message: AskMessage, name: string) =>
  message.content.find((part): part is Extract<AskPart, { type: 'data' }> => part.type === 'data' && part.name === name);

/**
 * The options a result message offers for this element: wording variants from the server, or a local weight step
 * (US-EDIT-061: stored as the same `element-patches` result with a `fontWeight` patch; the US-EDIT-059 `ask-style`
 * part still reads). Only `content` and `fontWeight` are taken from a patch.
 */
export function optionsOf(message: AskMessage, elementId: string): AskOption[] {
  if (message.role !== 'assistant') return [];
  const style = dataPart(message, 'ask-style')?.data as { name?: unknown; patch?: unknown } | undefined;
  if (style && style.patch && typeof style.patch === 'object') return [{ name: typeof style.name === 'string' ? style.name : 'Bolder', patch: style.patch as Partial<TextElement> }];
  const tool = message.content.find((part): part is Extract<AskPart, { type: 'tool-call' }> => part.type === 'tool-call' && part.toolName === 'rewrite-text');
  const list = (tool?.result as { kind?: unknown; variants?: unknown } | null | undefined);
  if (!tool || list?.kind !== 'element-patches' || !Array.isArray(list.variants)) return [];
  return list.variants.flatMap((variant, index): AskOption[] => {
    const patch = (variant as { patches?: { id?: unknown; patch?: { content?: unknown; fontWeight?: unknown } }[] } | null)?.patches?.find(item => item?.id === elementId)?.patch;
    const content = typeof patch?.content === 'string' && patch.content.trim() ? patch.content : undefined;
    const fontWeight = typeof patch?.fontWeight === 'number' && Number.isFinite(patch.fontWeight) ? patch.fontWeight : undefined;
    if (content === undefined && fontWeight === undefined) return [];
    const name = (variant as { name?: unknown }).name;
    return [{ name: typeof name === 'string' && name ? name : `Option ${index + 1}`, patch: { ...(content !== undefined ? { content } : {}), ...(fontWeight !== undefined ? { fontWeight } : {}) } }];
  });
}
/** What a result changed, for "changed wording only": a weight step says weight. */
export const changedOf = (message: AskMessage) =>
  dataPart(message, 'ask-style') || dataPart(message, 'ask-step') ? 'weight' : 'wording';
export const handoverOf = (message: AskMessage) =>
  message.role === 'assistant' ? dataPart(message, 'handover')?.data as { text?: string; actionId?: string } | undefined : undefined;
export const errorOf = (message: AskMessage) =>
  message.role === 'assistant' ? (dataPart(message, 'error')?.data as { message?: string } | undefined)?.message ?? null : null;
export const creditsOfMessage = (message: AskMessage) => {
  const credits = (dataPart(message, 'ask-cost')?.data as { credits?: unknown } | undefined)?.credits;
  return typeof credits === 'number' && credits > 0 ? credits : 0;
};

/** The latest result with options, and its options: what the canvas previews. */
export function latestResult(ask: Ask): { message: AskMessage; options: AskOption[] } | null {
  for (let i = ask.messages.length - 1; i >= 0; i -= 1) {
    const message = ask.messages[i];
    if (message.role === 'user') continue;
    const options = optionsOf(message, ask.elementId);
    if (options.length) return { message, options };
  }
  return null;
}
/** The patch on the canvas while this Ask previews, or null. */
export function previewPatchOf(ask: Ask): Partial<TextElement> | null {
  if (ask.status !== 'open') return null;
  const result = latestResult(ask);
  if (!result) return null;
  return result.options[Math.min(ask.index, result.options.length - 1)]?.patch ?? null;
}
/** Written, not run: the last message is the person's, with no reply and nothing running. */
export const isWritten = (ask: Ask) => ask.status === 'open' && !ask.running && ask.messages.at(-1)?.role === 'user';

/**
 * Markers on the canvas: discarded never; kept only with Show asks; open, written, drafts and (US-EDIT-060) Asks
 * continued in the Assistant always, so the marker can lead to that conversation.
 */
export function visibleAsks(state: Pick<AskState, 'asks' | 'showAsks'>): Ask[] {
  return state.asks.filter(ask => ask.status !== 'discarded' && (state.showAsks || ask.status !== 'kept'));
}
/** "N asks · M open": N = Asks not discarded (drafts excluded), M = open ones, written included. */
export function askCounts(asks: Ask[]): { total: number; open: number; written: number } {
  const live = asks.filter(ask => ask.status !== 'discarded' && ask.status !== 'draft');
  return { total: live.length, open: live.filter(ask => ask.status === 'open').length, written: live.filter(isWritten).length };
}
