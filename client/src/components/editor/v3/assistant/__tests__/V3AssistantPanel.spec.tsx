// US-EDIT-023 AC4 (PR #100 review) contract.
//  (a) Paid starter pill fills the composer; editing works without a render loop; Send => exactly ONE POST, edited text.
//  (b) `question` event with options => one chip per option + Skip; chip => exactly one follow-up POST carrying that text;
//      Skip => exactly one follow-up POST; question without options => Skip only.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { V3AssistantPanel } from '../V3AssistantPanel';
import { openAssistant, resetAssistantSession } from '../../../../../hooks/useV3Assistant';
import { createEmptyListing } from '@shared/listingWorkflow';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { createListingSnapshot } from '../../../../../lib/v3ListingWorkflow';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { useV3DesignPreview } from '../../../../../hooks/useV3DesignPreview';
import { loadTemplateById } from '../../../../../lib/storage';
import { RESULT_RESOLVERS } from '../resolvers';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { generationsApi } from '../../../../../lib/api';

vi.mock('../../../../../lib/api', async importOriginal => {
  const real = await importOriginal<any>();
  return { ...real, generationsApi: { ...real.generationsApi, generate: vi.fn(), getStatus: vi.fn(), getVariations: vi.fn(), getUsageQuota: vi.fn() } };
});
vi.mock('../../../../../lib/storage', async importOriginal => ({ ...(await importOriginal<object>()), loadTemplateById: vi.fn() }));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>, errors: ReturnType<typeof vi.spyOn>;

const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const posts = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST');
const bodyOf = (i: number) => JSON.parse((posts()[i][1] as RequestInit).body as string);
const buttons = () => Array.from(node.querySelectorAll('button'));
const find = (label: string) => buttons().find(b => b.textContent?.trim().startsWith(label) || b.getAttribute('aria-label')?.startsWith(label)) as HTMLButtonElement | undefined;
const input = () => node.querySelector('textarea') as HTMLTextAreaElement;
const type = (value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input(), value);
  input().dispatchEvent(new Event('input', { bubbles: true }));
});
const send = () => act(() => (node.querySelector('.v3-assistant-send') as HTMLButtonElement).click());
const depthErrors = () => errors.mock.calls.flat().join(' ');

beforeEach(() => {
  resetAssistantSession(); openAssistant();
  fetchMock = vi.fn(async () => sse([{ type: 'done' }]));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  Element.prototype.scrollTo = Element.prototype.scrollTo ?? (() => {});
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
  act(() => root.render(<V3AssistantPanel designId="d1" propertyId="p1" listingName="12 Oak" photoCount={3} emptyCanvas={false} onPickTemplate={vi.fn()} />));
});
afterEach(() => { act(() => root.unmount()); node.remove(); vi.unstubAllGlobals(); errors.mockRestore(); resetAssistantSession(); });

describe('US-EDIT-023 AC4 paid starter pill', () => {
  it('fills the composer, allows editing without a render loop, and Send issues exactly one POST with the edited text', async () => {
    act(() => find('Generate a background')!.click());
    expect(input().value).toBe('Generate a background');
    type('Generate a background of a sunny lounge');
    await flush();
    expect(input().value).toBe('Generate a background of a sunny lounge');
    expect(depthErrors()).not.toMatch(/Maximum update depth/);
    expect(posts()).toHaveLength(0);
    send();
    await flush();
    expect(posts()).toHaveLength(1);
    expect(JSON.stringify(bodyOf(0).request)).toContain('Generate a background of a sunny lounge');
    expect(depthErrors()).not.toMatch(/Maximum update depth/);
  });
});

describe('US-EDIT-023 AC4 question options', () => {
  const OPTIONS = ['Sun 15 Nov · 4–6 pm', 'Sat 21 Nov · 11 am–1 pm'];
  const ask = async (question: object) => {
    fetchMock.mockImplementationOnce(async () => sse([question, { type: 'done' }]));
    act(() => find('Design ideas from my listing')!.click()); // free starter: sends immediately, no composer typing
    await flush();
  };
  const chipLabels = () => Array.from(node.querySelectorAll('.v3-assistant-chips button')).map(b => b.textContent?.trim());

  it('renders one chip per option plus Skip', async () => {
    await ask({ type: 'question', text: 'When is the open house?', options: OPTIONS });
    expect(chipLabels()).toEqual([...OPTIONS, 'Skip']);
  });
  it('choosing a chip sends exactly one follow-up request carrying that text', async () => {
    await ask({ type: 'question', text: 'When is the open house?', options: OPTIONS });
    act(() => find(OPTIONS[1])!.click());
    await flush();
    expect(posts()).toHaveLength(2);
    expect(bodyOf(1).request).toMatchObject({ kind: 'message', text: OPTIONS[1] });
  });
  it('Skip sends exactly one follow-up request', async () => {
    await ask({ type: 'question', text: 'When is the open house?', options: OPTIONS });
    act(() => find('Skip')!.click());
    await flush();
    expect(posts()).toHaveLength(2);
  });
  it('a question without options renders Skip only', async () => {
    await ask({ type: 'question', text: 'Which room?' });
    expect(chipLabels()).toEqual(['Skip']);
  });
});

// ---- PR #100 Codex re-review additions ----
const renderPanel = (designId: string) => act(() => root.render(<V3AssistantPanel designId={designId} propertyId="p1" listingName="12 Oak" photoCount={3} emptyCanvas={false} onPickTemplate={vi.fn()} />));
const hang = () => new Response(new ReadableStream({ start() { /* never closes: run stays active */ } }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });

// AC4 Contract:
//   Expected: paid pill + edited text => Send still labelled "1 credit"; ONE POST, request.kind 'action', actionId 'generate-background', edited text as args.instruction
//   Location: Send button cost + POST body.request
//   Condition: click "Generate a background", extend the composer text, click Send
describe('US-EDIT-023 AC4 edited paid pill stays an action', () => {
  it('keeps the credit label and sends an action request carrying the edited text', async () => {
    act(() => find('Generate a background')!.click());
    type('Generate a background of a sunny lounge');
    await flush();
    expect((node.querySelector('.v3-assistant-send') as HTMLElement).textContent).toContain('1 credit');
    send();
    await flush();
    expect(posts()).toHaveLength(1);
    const request = bodyOf(0).request;
    expect(request).toMatchObject({ kind: 'action', actionId: 'generate-background' });
    expect(request.args.instruction).toBe('Generate a background of a sunny lounge');
  });
  it('negative: plain typed text without a pill is still a message', async () => {
    type('hello there'); send(); await flush();
    expect(bodyOf(0).request).toMatchObject({ kind: 'message', text: 'hello there' });
  });
  // AC4 (orchestrator-added 2026-12-01, Codex round-3 review of #100): a typed message's Send shows its static
  // cost. Routing a message is free; any paid step later carries its own cost and an explicit press (US-EDIT-051).
  it('a plain typed message shows "Free" on Send before submission', async () => {
    type('three design ideas please');
    expect((node.querySelector('.v3-assistant-send') as HTMLElement).textContent).toContain('Free');
  });
});

// AC7 Contract:
//   Expected: History is per design; switching design A -> B -> A restores A threads, selectable with messages shown
//   Location: History nav + thread messages
//   Condition: conversation on A, panel re-rendered with designId B, then A
describe('US-EDIT-023 AC7 conversations per design', () => {
  const historyItems = () => Array.from(node.querySelectorAll('.v3-assistant-history li button')).map(b => b.textContent?.trim());
  const openHistory = () => act(() => find('History')!.click());
  it('design B starts empty, records its own thread, and A is restored with usable messages', async () => {
    type('alpha question'); send(); await flush();
    renderPanel('d2'); await flush();
    openHistory();
    expect(historyItems()).toEqual([]);
    act(() => find('History')!.click());
    type('beta question'); send(); await flush();
    openHistory();
    expect(historyItems()).toEqual(['beta question']);
    renderPanel('d1'); await flush();
    if (!node.querySelector('.v3-assistant-history')) openHistory();
    expect(historyItems()).toEqual(['alpha question']);
    act(() => find('alpha question')!.click());
    await flush();
    expect(node.textContent).toContain('alpha question');
    expect(node.textContent).not.toContain('beta question');
  });
});

// AC6 Contract:
//   Expected: network failure keeps the composer text and shows the error
//   Location: composer textarea value + .v3-assistant-error
//   Condition: fetch rejects with TypeError on Send
describe('US-EDIT-023 AC6 network failure keeps the draft', () => {
  it('composer text is not cleared and an error is visible', async () => {
    fetchMock.mockImplementationOnce(async () => { throw new TypeError('Failed to fetch'); });
    type('please redesign my flyer'); send(); await flush();
    expect(posts()).toHaveLength(1);
    expect(input().value).toBe('please redesign my flyer');
    expect(node.querySelector('.v3-assistant-error')).not.toBeNull();
  });
});

// AC8 Contract:
//   Expected: closing (Collapse button / Escape) mid-run leaves the fetch signal un-aborted and never replays the request on reopen
//   Location: fetch init.signal; POST count
//   Condition: run active (stream never ends), panel closed then reopened
describe('US-EDIT-023 AC8 closing never aborts or replays a run', () => {
  const start = async () => {
    let signal: AbortSignal | undefined;
    fetchMock.mockImplementationOnce(async (_u: unknown, init: RequestInit) => { signal = init.signal as AbortSignal; return hang(); });
    type('long running ask'); send(); await flush();
    expect(posts()).toHaveLength(1);
    return () => signal!;
  };
  it('Collapse keeps the run alive and reopening does not re-POST', async () => {
    const sig = await start();
    act(() => find('Close Assistant')!.click()); await flush();
    expect(sig().aborted).toBe(false);
    openAssistant(); await flush();
    expect(sig().aborted).toBe(false);
    expect(posts()).toHaveLength(1);
  });
  it('Escape keeps the run alive and reopening does not re-POST', async () => {
    const sig = await start();
    act(() => { input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
    await flush();
    expect(sig().aborted).toBe(false);
    openAssistant(); await flush();
    expect(sig().aborted).toBe(false);
    expect(posts()).toHaveLength(1);
  });
});

// ---- PR #100 Codex round-3 additions ----
const sendLabel = () => (node.querySelector('.v3-assistant-send') as HTMLElement).textContent ?? '';

// AC4/AC6 Contract:
//   Expected: after a failed or aborted paid-pill run the composer holds the edited text, Send still says "1 credit", resend POSTs action/generate-background with args.instruction = edited text
//   Location: textarea value, .v3-assistant-send text, POST body.request
//   Condition: pill -> edit -> Send -> fetch rejects (or Stop) -> Send again
describe('US-EDIT-023 AC4/AC6 paid pill recovery', () => {
  const EDITED = 'Generate a background of a sunny lounge';
  const resendExpectations = async () => {
    expect(input().value).toBe(EDITED);
    expect(sendLabel()).toContain('1 credit');
    const before = posts().length;
    send(); await flush();
    expect(posts()).toHaveLength(before + 1);
    const request = bodyOf(before).request;
    expect(request).toMatchObject({ kind: 'action', actionId: 'generate-background' });
    expect(request.args.instruction).toBe(EDITED);
  };
  it('network failure: edited text kept, 1 credit label kept, resend is an action', async () => {
    fetchMock.mockImplementationOnce(async () => { throw new TypeError('Failed to fetch'); });
    act(() => find('Generate a background')!.click());
    type(EDITED); send(); await flush();
    expect(posts()).toHaveLength(1);
    await resendExpectations();
  });
  it('Stop (abort): edited text kept, 1 credit label kept, resend is an action', async () => {
    fetchMock.mockImplementationOnce(async () => hang());
    act(() => find('Generate a background')!.click());
    type(EDITED); send(); await flush();
    act(() => find('Stop')!.click()); await flush();
    await resendExpectations();
  });
});

// AC7 Contract:
//   Expected: History + thread messages for design A survive unmounting the panel (A -> unmount -> B -> unmount -> A)
//   Location: History nav + thread text
//   Condition: streamed text reply on A, full unmount/mount cycles
describe('US-EDIT-023 AC7 conversations survive unmount', () => {
  const mount = (designId: string) => { node = document.createElement('div'); document.body.append(node); root = createRoot(node); renderPanel(designId); };
  const unmount = () => { act(() => root.unmount()); node.remove(); };
  it('restores A thread content (user + assistant messages) after A -> B -> A remounts', async () => {
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'text', text: 'alpha answer here' }, { type: 'done' }]));
    type('alpha question'); send(); await flush();
    expect(node.textContent).toContain('alpha answer here');
    unmount(); mount('d2'); await flush();
    unmount(); mount('d1'); await flush();
    if (!node.querySelector('.v3-assistant-history')) act(() => find('History')!.click());
    const items = Array.from(node.querySelectorAll('.v3-assistant-history li button')).map(b => b.textContent?.trim());
    expect(items).toEqual(['alpha question']);
    act(() => find('alpha question')!.click()); await flush();
    expect(node.textContent).toContain('alpha question');
    expect(node.textContent).toContain('alpha answer here');
  });
  it('negative: design B never shows A messages after remount', async () => {
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'text', text: 'alpha answer here' }, { type: 'done' }]));
    type('alpha question'); send(); await flush();
    unmount(); mount('d2'); await flush();
    expect(node.textContent).not.toContain('alpha answer here');
  });
});

// Contract: two identical-text `question` events across turns => only the latest question renders chips/Skip
describe('US-EDIT-023 duplicate question text', () => {
  it('only the latest question message renders chips', async () => {
    const q = { type: 'question', text: 'When is the open house?', options: ['Sun', 'Sat'] };
    fetchMock.mockImplementationOnce(async () => sse([q, { type: 'done' }]));
    fetchMock.mockImplementationOnce(async () => sse([q, { type: 'done' }]));
    act(() => find('Design ideas from my listing')!.click()); await flush();
    act(() => find('Sun')!.click()); await flush();
    expect(posts()).toHaveLength(2);
    const groups = node.querySelectorAll('.v3-assistant-chips');
    expect(groups).toHaveLength(1);
    expect(Array.from(node.querySelectorAll('.v3-assistant-chips button')).map(b => b.textContent?.trim())).toEqual(['Sun', 'Sat', 'Skip']);
  });
});

// ---- US-EDIT-047 Opus review (PR #102) panel additions ----
const ideasDoc = (id: string) => ({ id, name: `Name ${id}`, canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#fff',
  elements: [{ ...createTextElement(10, 10, '[Price]'), id: `${id}-price`, slot: 'property.price' }] } });
const applyListingForIdeas = () => {
  const rec = createEmptyListing(); rec.property.amount = '900000'; rec.property.currency = 'USD'; rec.property.name = 'L1';
  const snap = createListingSnapshot(rec, [], 'L1'); snap.selectedListingVersion = 1;
  useV3ListingStore.setState({ snapshot: snap });
};
const ideasStream = (templates: object[], extra: object[] = []) => sse([...extra, { type: 'result', actionId: 'design-ideas', data: { kind: 'design-ideas', templates, assumed: 'x' } }, { type: 'done' }]);
const askIdeas = async () => { act(() => find('Design ideas from my listing')!.click()); await flush(); };
const count = (needle: RegExp) => (node.textContent?.match(new RegExp(needle.source, 'gi')) ?? []).length;

describe('US-EDIT-047 design-ideas panel behaviour', () => {
  beforeEach(() => {
    applyListingForIdeas();
    vi.mocked(loadTemplateById).mockReset();
    vi.mocked(loadTemplateById).mockImplementation(async id => ideasDoc(id) as never);
  });
  afterEach(() => { useV3ListingStore.setState({ snapshot: createListingSnapshot() }); });

  // Contract: server zero-template text + empty-templates result => the "no usable template" message renders exactly once
  it('zero templates shows the no-template message exactly once', async () => {
    fetchMock.mockImplementationOnce(async () => ideasStream([], [{ type: 'text', text: 'No proven templates are available. Pick a template to get started.' }]));
    await askIdeas();
    expect(count(/no (proven|usable) templates?/)).toBe(1);
  });

  // Contract: an equal-but-new result object for the same message does not re-fetch templates or restart the preview
  it('re-rendering with an equal result resolves once and does not restart the preview', async () => {
    fetchMock.mockImplementationOnce(async () => ideasStream([{ id: 't1', name: 'Name t1' }, { id: 't2', name: 'Name t2' }]));
    const variantRefs = new Set<unknown>();
    const unsub = useV3DesignPreview.subscribe(s => { if (s.variants.length) variantRefs.add(s.variants); });
    await askIdeas();
    expect(vi.mocked(loadTemplateById).mock.calls.length).toBe(2);
    renderPanel('d1'); await flush();
    unsub();
    expect(vi.mocked(loadTemplateById).mock.calls.length).toBe(2);
    expect(variantRefs.size).toBe(1);
  });

  // Contract: a synchronous resolver result renders with no transient "Loading result…" status
  it('a synchronous resolver never flashes the Loading result status', async () => {
    const original = RESULT_RESOLVERS['design-ideas'];
    (RESULT_RESOLVERS as any)['design-ideas'] = () => ({ status: 'notice', message: 'Sync notice here', actions: [{ label: 'Pick a template', action: 'pick-template' }] });
    let sawLoading = false;
    const obs = new MutationObserver(() => {
      if (Array.from(node.querySelectorAll('[role="status"]')).some(e => /Loading result/.test(e.textContent ?? ''))) sawLoading = true;
    });
    obs.observe(node, { childList: true, subtree: true, characterData: true });
    try {
      fetchMock.mockImplementationOnce(async () => ideasStream([{ id: 't1', name: 'Name t1' }]));
      await askIdeas();
      expect(node.textContent).toContain('Sync notice here');
      expect(sawLoading).toBe(false);
    } finally { obs.disconnect(); (RESULT_RESOLVERS as any)['design-ideas'] = original; }
  });
});

// ---- US-EDIT-051 generate-background full path (pill -> SSE result -> mocked generation -> 3 options -> Keep -> Undo) ----
describe('US-EDIT-051 generate-background panel path', () => {
  const g = generationsApi as unknown as Record<'generate' | 'getStatus' | 'getVariations' | 'getUsageQuota', ReturnType<typeof vi.fn>>;
  const img = (id: string, src: string, extra: object = {}) => ({ ...createTextElement(0, 0, ''), type: 'image', id, name: id, src, isAiImport: true, aiComposition: 'background',
    aiSourceUrl: src, width: 800, height: 600, zIndex: 0, objectFit: 'cover', cornerRadius: 0, flipHorizontal: false, flipVertical: false, colorOverlay: null,
    filters: { brightness: 100, contrast: 100, saturation: 100 }, ...extra });
  const textEls = () => useCanvasStore.getState().elements.filter((e: any) => e.type === 'text');
  const bgUrl = () => (useCanvasStore.getState().elements.find((e: any) => e.id === 'bg') as any)?.aiSourceUrl;
  beforeEach(() => {
    useCanvasStore.setState({ elements: [img('bg', 'https://old.example.com/bg.png'), { ...createTextElement(10, 10, '$900,000'), id: 'price', zIndex: 2 }],
      canvasWidth: 800, canvasHeight: 600, canvasOrigin: null, history: { past: [], future: [] } } as never);
    (['generate', 'getStatus', 'getVariations', 'getUsageQuota'] as const).forEach(k => g[k].mockReset());
    g.generate.mockResolvedValue({ id: 'gen1', status: 'pending' });
    g.getStatus.mockResolvedValue({ id: 'gen1', status: 'completed' });
    g.getVariations.mockResolvedValue([0, 1, 2].map(i => ({ id: `v${i}`, imageUrl: `https://img.example.com/bg-${i}.png`, title: '', description: '', composition: 'background' })));
    g.getUsageQuota.mockResolvedValue({ organizationId: 'o', planTier: 'SOLO', current: 39, limit: 50, remaining: 11 });
  });
  it('Generate a background -> 3 named options -> Keep changes only the backdrop -> Undo restores it', async () => {
    const texts = JSON.stringify(textEls());
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'result', actionId: 'generate-background',
      data: { kind: 'background', prompt: 'Text-free dusk backdrop', names: ['Warm dusk', 'Diya glow', 'Soft sky'], photoReference: 'https://cdn.example.com/m.jpg' } }, { type: 'done' }]));
    act(() => find('Generate a background')!.click());
    send();
    await flush();
    expect(g.generate).toHaveBeenCalledTimes(1);
    const options = Array.from(node.querySelectorAll('[aria-label="Result options"] button')).map(b => b.textContent?.trim());
    expect(options).toEqual(['Warm dusk', 'Diya glow', 'Soft sky']);
    expect(node.textContent).toContain('Not touched: photo, wording, facts');
    expect(node.textContent).toContain('1 credit used · 11 left');
    expect(bgUrl()).toBe('https://old.example.com/bg.png'); // preview is not committed
    act(() => find('Diya glow')!.click());
    act(() => find('Keep')!.click());
    await flush();
    expect(bgUrl()).toBe('https://img.example.com/bg-1.png');
    expect(JSON.stringify(textEls())).toBe(texts);
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    act(() => useCanvasStore.getState().undo());
    expect(bgUrl()).toBe('https://old.example.com/bg.png');
    expect(JSON.stringify(textEls())).toBe(texts);
  });
  it('quota error from the generation shows "0 left this month" with a See plans button and no options', async () => {
    const { ApiError } = await import('../../../../../lib/queryClient');
    g.generate.mockRejectedValue(new ApiError('limit', 402));
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'result', actionId: 'generate-background',
      data: { kind: 'background', prompt: 'p', names: ['a', 'b', 'c'] } }, { type: 'done' }]));
    act(() => find('Generate a background')!.click());
    send();
    await flush();
    expect(node.textContent).toContain('0 left this month');
    expect(find('See plans')).toBeTruthy();
    expect(node.querySelector('[aria-label="Result options"]')).toBeNull();
    expect(bgUrl()).toBe('https://old.example.com/bg.png');
  });
});
