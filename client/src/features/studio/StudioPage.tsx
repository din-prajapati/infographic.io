import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FormatPickerDialog } from '@/components/pages/FormatPickerDialog';
import { useAuth } from '@/lib/auth';
import { creditsLeftLabel, useCredits } from '@/hooks/useAssistantQuota';
import { useCanvasStore } from '@/hooks/useCanvasStore';
import { assistantConversationsApi } from '@/lib/assistantApi';
import { useTheme } from '@/lib/theme-provider';
import { buildV3EditorUrl } from '@/lib/v3EditorUrl';
import { uploadV3Image } from '@/lib/v3MediaUpload';
import { usePropertyLibrary, type SavedPropertySummary } from '../listings/listingsApi';
import { chatItem, turnsFrom, type StudioRequest, type StudioTurn } from './chats';
import { detectKind, followUpKind, matchesKind, type StudioTemplate } from './kinds';
import { namedListing, withoutName } from './requestDetails';
import { StudioComposer } from './StudioComposer';
import { StudioKinds } from './StudioKinds';
import { DesignPicker, ListingPicker, PhotoPicker, type StudioPicker } from './StudioPickers';
import { StudioSidebar } from './StudioSidebar';
import { StudioThread } from './StudioThread';
import { StudioWall } from './StudioWall';
import { adoptChat, save, setStudioOwner, startStudioRun, stopStudioRun, useStudioChats } from './studioRun';
import { studioChatsKey, useSavedChats, useStudioTemplates } from './useStudioData';
import './studio.css';

type ListingChoice = Pick<SavedPropertySummary, 'id' | 'name' | 'coverUrl'>;
/** `undefined` keeps what the chat used last; `null` means the person removed it. */
interface Draft { text: string; listing?: ListingChoice; template?: StudioTemplate | null; photo?: string | null }
const EMPTY: Draft = { text: '' };
const SMALL = '(max-width: 900px)';
/** The agent's own choice for the chat panel, kept until the page is reloaded. */
let panelChoice: boolean | null = null;

const requestTemplate = (request: StudioRequest, templates: StudioTemplate[]): StudioTemplate | null => !request.templateId ? null
  : templates.find(template => template.id === request.templateId)
    ?? { id: request.templateId, name: request.templateName ?? 'Your template', source: request.templateSource ?? 'curated' } as StudioTemplate;

/** US-EDIT-089 to 091 — Buildographic Studio: pick a template, have it filled with a listing, open it in the editor. */
export default function StudioPage() {
  const [location, navigate] = useLocation();
  const chatId = /^\/studio\/c\/([A-Za-z0-9_-]{8,64})\/?$/.exec(location)?.[1];
  const { user } = useAuth();
  const owner = user?.id ?? 'anonymous';
  const { resolvedTheme } = useTheme();
  const queryClient = useQueryClient();
  const credits = useCredits();
  const loadCanvas = useCanvasStore(state => state.loadCanvas);

  useEffect(() => { setStudioOwner(owner); }, [owner]);
  const local = useStudioChats(state => state.owner === owner ? state.chats : null);
  const chat = chatId ? local?.[chatId] : undefined;
  const savedChats = useSavedChats(owner);
  const opened = useQuery({
    queryKey: ['studio', owner, 'chat', chatId], enabled: !!chatId && !!local && !chat, staleTime: 0,
    queryFn: () => assistantConversationsApi.get(chatId!), retry: (count, error) => (error as { status?: number }).status !== 404 && count < 2,
  });
  useEffect(() => {
    if (!opened.data || opened.data.id !== chatId || opened.data.surface !== 'studio' || !local) return;
    const turns = turnsFrom(opened.data);
    adoptChat({ id: opened.data.id, title: opened.data.title, turns, leaf: turns.length ? `${turns[turns.length - 1].id}-a` : null, updatedAt: new Date(opened.data.updatedAt).getTime() });
  }, [opened.data, chatId, local]);
  const missing = !!chatId && !chat && ((opened.error as { status?: number } | null)?.status === 404 || (!!opened.data && opened.data.surface !== 'studio'));
  const chats = useMemo(() => {
    const here = Object.values(local ?? {});
    const ids = new Set(here.map(item => item.id));
    return [...here.map(({ id, title, updatedAt }) => ({ id, title, updatedAt })), ...(savedChats.data ?? []).filter(item => !ids.has(item.id)).map(chatItem)];
  }, [local, savedChats.data]);

  const gallery = useStudioTemplates(owner);
  const library = usePropertyLibrary('');
  const listings = useMemo(() => library.data?.pages.flatMap(page => page.items) ?? [], [library.data]);

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [wallOpen, setWallOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [picker, setPicker] = useState<StudioPicker | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const reset = () => { setDraft(EMPTY); setWallOpen(false); setNotice(null); };
  // A new chat keeps nothing from the one before; sending from a new chat resets through the same path.
  useEffect(() => { reset(); input.current?.focus({ preventScroll: true }); }, [chatId]);

  const [small, setSmall] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(SMALL).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(SMALL);
    const update = () => setSmall(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const [panel, setPanel] = useState(panelChoice);
  const choosePanel = (next: boolean | null) => { panelChoice = next; setPanel(next); };
  const panelOpen = panel ?? (!wallOpen && !small);

  const last = chat?.turns.at(-1);
  const busy = last?.status === 'running';
  const lastListing = last ? listings.find(item => item.id === last.request.listingId) ?? { id: last.request.listingId, name: last.request.listingName, coverUrl: last.request.listingCover ?? null } : undefined;
  const listing: ListingChoice | null = draft.listing ?? lastListing ?? listings[0] ?? null;
  const template = draft.template !== undefined ? draft.template : last ? requestTemplate(last.request, gallery.templates) : null;
  const photo = draft.photo !== undefined ? draft.photo : (last && listing?.id === last.request.listingId ? last.request.photo : undefined) ?? null;
  const kind = detectKind(withoutName(draft.text, listing?.name));
  const canSend = !busy && !!listing && !!local && (!chatId || !!chat) && !(gallery.loading && !template) && (!!draft.text.trim() || !!draft.template || !!draft.photo);

  const setText = (text: string) => {
    setNotice(null);
    setDraft(current => {
      const named = namedListing(text, listings, current.listing?.id ?? listing?.id);
      return { ...current, text, ...(named ? { listing: named, photo: null } : {}) };
    });
    if (!chatId && !draft.text && text) setWallOpen(true);
  };
  const chooseKind = (starter: string) => { setText(starter); setWallOpen(true); input.current?.focus(); };
  const pickTemplate = (picked: StudioTemplate) => { setDraft(current => ({ ...current, template: template?.id === picked.id ? null : picked })); input.current?.focus({ preventScroll: true }); };
  const upload = async (file: File) => {
    setNotice(null);
    try { const saved = await uploadV3Image(file); setDraft(current => ({ ...current, photo: saved.src })); } catch (error) { setNotice(error instanceof Error ? error.message : 'The photo could not be uploaded. Try again.'); }
  };

  const onSaved = () => { void queryClient.invalidateQueries({ queryKey: studioChatsKey(owner) }); };
  const send = () => {
    if (!canSend || !listing) return;
    const typed = draft.text.trim();
    const text = !typed ? `Use ${draft.template ? draft.template.name : 'this photo'} for ${listing.name}` : /\bfor$/i.test(typed) ? `${typed} ${listing.name}` : typed;
    // In a follow-up, naming another kind of design replaces the template kept from before, not one just picked.
    const wanted = draft.template === undefined ? followUpKind(withoutName(typed, listing.name)) : null;
    const used = template && wanted && !(template.canvasData && matchesKind(template, wanted)) ? null : template;
    const request: StudioRequest = {
      listingId: listing.id, listingName: listing.name, ...(listing.coverUrl ? { listingCover: listing.coverUrl } : {}),
      ...(used ? { templateId: used.id, templateName: used.name, templateSource: used.source } : {}), ...(photo ? { photo } : {}),
    };
    const id = startStudioRun({ text, request, template: used, templates: gallery.templates }, { chatId, onSaved });
    reset();
    if (!chatId) navigate(`/studio/c/${id}`);
  };
  const retry = (turn: StudioTurn) => {
    if (!chatId) return;
    startStudioRun({ text: turn.text, request: turn.request, template: requestTemplate(turn.request, gallery.templates), templates: gallery.templates }, { chatId, replaceTurn: turn.id, onSaved });
  };
  const newChat = () => { if (chatId) navigate('/studio'); else reset(); if (small) choosePanel(null); input.current?.focus(); };

  const firstName = (user?.name ?? '').trim().split(/\s+/)[0];
  const home = !chatId && !wallOpen;
  return (
    <div className="studio" data-theme={resolvedTheme} data-view={wallOpen ? 'wall' : chatId ? 'thread' : 'home'}>
      <StudioSidebar open={panelOpen} onToggle={() => choosePanel(!panelOpen)} chats={chats} loading={savedChats.isLoading} failed={savedChats.isError} onRetry={() => void savedChats.refetch()} activeId={chatId}
        onCreate={() => setCreateOpen(true)} onNewChat={newChat} onOpenChat={() => { if (small) choosePanel(null); }} />
      {small && panelOpen && <button type="button" className="studio-scrim" aria-label="Close chats" onClick={() => choosePanel(null)} />}
      <section className="studio-main" onKeyDown={event => { if (event.key === 'Escape' && wallOpen && !event.defaultPrevented) setWallOpen(false); }}>
        {!wallOpen && credits && <p className="studio-credits">{creditsLeftLabel(credits)}</p>}
        {wallOpen && <StudioWall templates={gallery.templates} market={gallery.market} kind={chatId ? followUpKind(draft.text) : kind} selectedId={template?.id} loading={gallery.loading} failed={gallery.failed} onRetry={gallery.retry} onPick={pickTemplate} onClose={() => setWallOpen(false)} />}
        {home && (
          <div className="studio-home">
            <div className="studio-greet">
              <h1>What shall we market today{firstName ? `, ${firstName}` : ''}?</h1>
              <p>Pick a template you like, or begin with a property.</p>
              <div className="studio-start">
                <button type="button" onClick={() => setWallOpen(true)}>Start from a template</button>
                <button type="button" onClick={() => { if (library.isSuccess && !listings.length) navigate('/listings/new'); else setPicker('listing'); }}>Start from a listing</button>
              </div>
            </div>
            <StudioKinds onChoose={chooseKind} />
          </div>
        )}
        {chatId && !wallOpen && (chat ? <StudioThread chat={chat} market={gallery.market} templateOf={turn => requestTemplate(turn.request, gallery.templates)} onRetry={retry} onSave={() => void save(chat.id, onSaved)} />
          : <div className="studio-opening">{missing ? <><h1>This chat isn’t available</h1><p>It may have been deleted, or it belongs to another account.</p><button type="button" className="ws-btn" onClick={newChat}>Start a new chat</button></>
            : opened.isError ? <p role="alert">The chat couldn’t be opened. <button type="button" className="studio-link" onClick={() => void opened.refetch()}>Try again</button></p> : <p role="status">Opening your chat…</p>}</div>)}
        {!missing && <StudioComposer inputRef={input} value={draft.text} onChange={setText} placeholder={busy ? 'You can ask for more when this design is ready' : chatId ? 'How can I help?' : 'Describe your idea or choose above'}
          attached={!chatId || wallOpen || draft.listing !== undefined || draft.template !== undefined || draft.photo !== undefined} listing={listing} noListings={library.isSuccess && !listings.length} listingsFailed={library.isError} template={template} market={gallery.market} photo={photo}
          busy={busy} canSend={canSend} notice={notice} onSend={send} onStop={() => stopStudioRun(chatId!)}
          onRemoveTemplate={() => setDraft(current => ({ ...current, template: null }))} onRemovePhoto={() => setDraft(current => ({ ...current, photo: null }))}
          onChooseTemplate={() => setWallOpen(true)} onChooseListing={() => setPicker('listing')} onChoosePhoto={() => setPicker('photo')} onChooseDesign={() => setPicker('design')} onUpload={file => void upload(file)} />}
      </section>
      {picker === 'listing' && <ListingPicker currentId={listing?.id} onClose={() => setPicker(null)} onPick={picked => { setDraft(current => ({ ...current, listing: picked, photo: null })); setPicker(null); }} />}
      {picker === 'photo' && listing && <PhotoPicker listingId={listing.id} onClose={() => setPicker(null)} onPick={src => { setDraft(current => ({ ...current, photo: src })); setPicker(null); }} />}
      {picker === 'design' && <DesignPicker onClose={() => setPicker(null)} onPick={design => { setDraft(current => ({ ...current, template: { ...design, source: 'design' } as unknown as StudioTemplate })); setPicker(null); }} />}
      <FormatPickerDialog open={createOpen} onOpenChange={setCreateOpen} onSelect={(width, height, _template, format) => {
        setCreateOpen(false);
        loadCanvas({ elements: [], canvasWidth: width, canvasHeight: height, backgroundColor: '#FFFFFF', zoom: 1 });
        navigate(buildV3EditorUrl({ canvasSize: { width, height }, format, studio: chatId ?? 'new' }));
      }} />
    </div>
  );
}
