// US-EDIT-023 AC4 (PR #100 review) contract.
//  (a) Paid starter pill fills the composer; editing works without a render loop; Send => exactly ONE POST, edited text.
//  (b) `question` event with options => one chip per option + Skip; chip => exactly one follow-up POST carrying that text;
//      Skip => exactly one follow-up POST; question without options => Skip only.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { V3AssistantPanel } from '../V3AssistantPanel';
import { openAssistant, requestAssistantHandoff, resetAssistantSession, useV3Assistant } from '../../../../../hooks/useV3Assistant';
import { createEmptyListing, formatListingPrice } from '@shared/listingWorkflow';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { createListingSnapshot } from '../../../../../lib/v3ListingWorkflow';
import { useV3ListingStore, v3ListingActions } from '../../../../../hooks/useV3ListingWorkflow';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3DesignPreview } from '../../../../../hooks/useV3DesignPreview';
import { loadTemplateById } from '../../../../../lib/storage';
import { RESULT_RESOLVERS } from '../resolvers';
import { forgetBackdropRuns } from '../resolvers/background';

vi.mock('../../../../../lib/storage', async importOriginal => ({ ...(await importOriginal<object>()), loadTemplateById: vi.fn() }));

// US-EDIT-008 AC1 (orchestrator, 2026-12-02): chips carry their cost in a `.v3-cost` span; label assertions read the
// option text without it.
const chipText = (b: Element) => { const c = b.cloneNode(true) as Element; c.querySelectorAll('.v3-cost').forEach(e => e.remove()); return c.textContent?.trim(); };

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

// US-EDIT-008: the panel reads the monthly allowance through React Query, so it renders inside a provider.
// Default quota is 3 of 3; routed by URL so the run POSTs and the quota GET never collide.
let quotaResponse: () => Response | Promise<Response>;
// Contract change (US-PAY-129): the panel reads the credit balance (GET /usage/credits) instead of the designs quota.
// The helper keeps its "designs" arguments so each test still reads as before: N designs = N × 10 credits, -1 unlimited.
const CYCLE_END = '2026-12-20T06:00:00.000Z';
const quotaJson = (remaining: number, limit = 3) => new Response(JSON.stringify(remaining === -1
  ? { organizationId: 'o1', planTier: 'API_ENTERPRISE', granted: -1, used: 0, remaining: -1, cycleStart: '2026-11-20T06:00:00.000Z', cycleEnd: CYCLE_END }
  : { organizationId: 'o1', planTier: 'FREE', granted: limit * 10, used: (limit - remaining) * 10, remaining: remaining * 10, cycleStart: '2026-11-20T06:00:00.000Z', cycleEnd: CYCLE_END }),
  { status: 200, headers: { 'Content-Type': 'application/json' } });
const isQuotaUrl = (u: unknown) => String(u).includes('/usage/credits');
let queryClient: QueryClient;
const withQuery = (ui: React.ReactElement) => <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>;

beforeEach(() => {
  resetAssistantSession(); openAssistant();
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  quotaResponse = () => quotaJson(3, 3);
  fetchMock = vi.fn(async (u: unknown) => (isQuotaUrl(u) ? quotaResponse() : sse([{ type: 'done' }])));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  Element.prototype.scrollTo = Element.prototype.scrollTo ?? (() => {});
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
  act(() => root.render(withQuery(<V3AssistantPanel designId="d1" propertyId="p1" listingName="12 Oak" photoCount={3} emptyCanvas={false} onPickTemplate={vi.fn()} />)));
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

// US-EDIT-051 (M-EDIT-13): the panel path on the US-EDIT-062/063 contract — one generation start per press (History and
// a remount reuse it), the live step label while waiting, and See plans on 402. Only fetch is mocked.
describe('US-EDIT-051 generate-background in the panel', () => {
  const REQUEST_ID = '9b2f6c1e-4d3a-4f2b-8e1c-7a6b5c4d3e2f';
  const result = (extra: object = {}) => sse([{ type: 'result', actionId: 'generate-background',
    data: { kind: 'background', propertyId: 'p1', mood: 'sunny lounge', requestId: REQUEST_ID, names: ['Warm dusk', 'Soft dawn', 'Calm horizon'], ...extra } }, { type: 'done' }]);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  let status: () => object;
  let start: () => Response;
  const starts = () => fetchMock.mock.calls.filter(([u, init]) => /\/infographics\/generations$/.test(String(u)) && (init as RequestInit | undefined)?.method === 'POST');
  const optionLabels = () => Array.from(node.querySelectorAll('[aria-label="Result options"] button')).map(b => chipText(b));
  const press = async () => {
    act(() => find('Generate a background')!.click());
    send(); await flush();
  };
  beforeEach(() => {
    forgetBackdropRuns();
    status = () => ({ id: 'gen1', status: 'completed', step: 5, stepLabel: 'Generation complete!', progress: 100 });
    start = () => json({ id: 'gen1', status: 'processing' });
    let assistantRuns = 0;
    fetchMock.mockImplementation(async (u: unknown, init?: RequestInit) => {
      const url = String(u);
      if (isQuotaUrl(url)) return quotaResponse();
      if (/\/infographics\/generations$/.test(url) && init?.method === 'POST') return start();
      if (/\/generations\/gen1\/status$/.test(url)) return json(status());
      if (/\/generations\/gen1\/variations$/.test(url)) return json([0, 1, 2].map(i => ({ id: `v${i}`, imageUrl: `https://media.example.com/bg-${i}.jpg`, title: '', description: '', composition: 'background', creditsCharged: 5 })));
      return assistantRuns++ === 0 ? result() : sse([{ type: 'done' }]);
    });
  });

  it('one press starts one generation with backdrop { propertyId, mood, requestId } and shows the three named options', async () => {
    await press();
    expect(starts()).toHaveLength(1);
    const body = JSON.parse((starts()[0][1] as RequestInit).body as string);
    expect(body.backdrop).toEqual({ propertyId: 'p1', mood: 'sunny lounge', requestId: REQUEST_ID });
    expect(JSON.stringify(body)).not.toMatch(/photoReference|https?:|data:/);
    expect(optionLabels()).toEqual(['Warm dusk', 'Soft dawn', 'Calm horizon']);
    expect(node.textContent).toContain('5 credits used · 30 left');
  });

  it('opening and closing History does not start a second generation', async () => {
    await press();
    act(() => find('History')!.click()); await flush();
    act(() => find('History')!.click()); await flush();
    expect(starts()).toHaveLength(1);
    expect(optionLabels()).toEqual(['Warm dusk', 'Soft dawn', 'Calm horizon']);
  });

  it('remounting the panel on the same thread does not start a second generation', async () => {
    await press();
    act(() => root.unmount()); node.remove();
    node = document.createElement('div'); document.body.append(node); root = createRoot(node);
    act(() => root.render(withQuery(<V3AssistantPanel designId="d1" propertyId="p1" listingName="12 Oak" photoCount={3} emptyCanvas={false} onPickTemplate={vi.fn()} />)));
    await flush();
    expect(starts()).toHaveLength(1);
  });

  it('shows the latest step label while the backdrops are being made', async () => {
    status = () => ({ id: 'gen1', status: 'processing', step: 3, stepLabel: 'Generating 3 images...', progress: 60 });
    await press();
    expect(node.textContent).toContain('Generating 3 images...');
    // End the run so its status polling cannot reach a later test's fetch mock.
    status = () => ({ id: 'gen1', status: 'failed', errorMessage: 'x' });
    await act(async () => { await new Promise(r => setTimeout(r, 2100)); });
    await flush();
    expect(node.textContent).toContain("The backdrops didn't finish");
  }, 10_000);

  it('402 → "Not enough credits" with See plans, which opens /pricing; no preview', async () => {
    start = () => json({ code: 'out_of_credits', message: 'Not enough credits for this action.', remaining: 0, needed: 5 }, 402);
    await press();
    expect(node.textContent).toContain('Not enough credits');
    expect(useV3DesignPreview.getState().variants).toHaveLength(0);
    act(() => find('See plans')!.click());
    expect(window.location.pathname).toBe('/pricing');
  });
});

describe('US-EDIT-023 AC4 question options', () => {
  const OPTIONS = ['Sun 15 Nov · 4–6 pm', 'Sat 21 Nov · 11 am–1 pm'];
  const ask = async (question: object) => {
    fetchMock.mockImplementationOnce(async () => sse([question, { type: 'done' }]));
    act(() => find('Design ideas from my listing')!.click()); // free starter: sends immediately, no composer typing
    await flush();
  };
  const chipLabels = () => Array.from(node.querySelectorAll('.v3-assistant-chips button')).map(chipText);

  it('renders one chip per option plus Skip', async () => {
    await ask({ type: 'question', text: 'When is the open house?', options: OPTIONS });
    expect(chipLabels()).toEqual([...OPTIONS, 'Skip this question']);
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
    expect(chipLabels()).toEqual(['Skip this question']);
  });
});

// ---- PR #100 Codex re-review additions ----
const renderPanel = (designId: string) => act(() => root.render(withQuery(<V3AssistantPanel designId={designId} propertyId="p1" listingName="12 Oak" photoCount={3} emptyCanvas={false} onPickTemplate={vi.fn()} />)));
const hang = () => new Response(new ReadableStream({ start() { /* never closes: run stays active */ } }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });

// AC4 Contract:
//   Expected: paid pill + edited text => Send still labelled "5 credits"; ONE POST, request.kind 'action', actionId 'generate-background', edited text as args.instruction
//   Location: Send button cost + POST body.request
//   Condition: click "Generate a background", extend the composer text, click Send
describe('US-EDIT-023 AC4 edited paid pill stays an action', () => {
  it('keeps the credit label and sends an action request carrying the edited text', async () => {
    act(() => find('Generate a background')!.click());
    type('Generate a background of a sunny lounge');
    await flush();
    expect((node.querySelector('.v3-assistant-send') as HTMLElement).textContent).toContain('5 credits');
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
  // M-EDIT-09 design rule: costs appear only on paid actions; a free Send shows the arrow alone.
  it('a plain typed message shows no cost on Send before submission', async () => {
    type('three design ideas please');
    const sendButton = node.querySelector('.v3-assistant-send') as HTMLElement;
    expect(sendButton.textContent).not.toMatch(/Free|credit/);
    expect(sendButton.getAttribute('aria-label')).toBe('Send');
  });
});

// AC7 Contract:
//   Expected: History is per design; switching design A -> B -> A restores A threads, selectable with messages shown
//   Location: History nav + thread messages
//   Condition: conversation on A, panel re-rendered with designId B, then A
describe('US-EDIT-023 AC7 conversations per design', () => {
  const historyItems = () => Array.from(node.querySelectorAll('.v3-assistant-history .v3-assistant-history-title')).map(b => b.textContent?.trim());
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
//   Expected: after a failed or aborted paid-pill run the composer holds the edited text, Send still says "5 credits", resend POSTs action/generate-background with args.instruction = edited text
//   Location: textarea value, .v3-assistant-send text, POST body.request
//   Condition: pill -> edit -> Send -> fetch rejects (or Stop) -> Send again
describe('US-EDIT-023 AC4/AC6 paid pill recovery', () => {
  const EDITED = 'Generate a background of a sunny lounge';
  const resendExpectations = async () => {
    expect(input().value).toBe(EDITED);
    expect(sendLabel()).toContain('5 credits');
    const before = posts().length;
    send(); await flush();
    expect(posts()).toHaveLength(before + 1);
    const request = bodyOf(before).request;
    expect(request).toMatchObject({ kind: 'action', actionId: 'generate-background' });
    expect(request.args.instruction).toBe(EDITED);
  };
  it('network failure: edited text kept, 5 credits label kept, resend is an action', async () => {
    fetchMock.mockImplementationOnce(async () => { throw new TypeError('Failed to fetch'); });
    act(() => find('Generate a background')!.click());
    type(EDITED); send(); await flush();
    expect(posts()).toHaveLength(1);
    await resendExpectations();
  });
  it('Stop (abort): edited text kept, 5 credits label kept, resend is an action', async () => {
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
    const items = Array.from(node.querySelectorAll('.v3-assistant-history .v3-assistant-history-title')).map(b => b.textContent?.trim());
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
    expect(Array.from(node.querySelectorAll('.v3-assistant-chips button')).map(chipText)).toEqual(['Sun', 'Sat', 'Skip this question']);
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

  // US-EDIT-008 AC1 (Codex round 3): a notice chip that starts Design ideas shows its cost before it runs.
  it('a notice chip that starts free Design ideas shows no cost label (M-EDIT-09: costs only on paid actions)', async () => {
    const original = RESULT_RESOLVERS['design-ideas'];
    (RESULT_RESOLVERS as any)['design-ideas'] = () => ({ status: 'notice', message: 'No status label here', actions: [{ label: 'Design ideas', action: 'design-ideas' }] });
    try {
      fetchMock.mockImplementationOnce(async () => ideasStream([{ id: 't1', name: 'Name t1' }]));
      await askIdeas();
      const chip = Array.from(node.querySelectorAll('.v3-assistant-chips button')).find(b => b.textContent?.startsWith('Design ideas'))!;
      expect(chip.querySelector('.v3-cost')).toBeNull();
      expect(chip.textContent).toBe('Design ideas');
    } finally { (RESULT_RESOLVERS as any)['design-ideas'] = original; }
  });
});

// ---- US-EDIT-008 cost + monthly allowance ----
// AC2 Contract: header text "N of M AI designs left" from GET /infographics/generations/usage/quota (location: panel header)
// AC4 Contract: remaining 0 => paid pill (Generate a background) disabled, "No AI designs left · See plans" is a link to /pricing; free pills stay enabled
// AC5 Contract: quota 500 => no "N of M AI designs" text anywhere, every pill enabled
// AC6 Contract: typing "a Diwali backdrop" => Send shows "5 credits", no POST until Send is pressed
// US-EDIT-058: the background now costs 5 credits (shared credit cost table); these expectations said 1 before.
// Contract change (US-PAY-129 AC1/AC3): the header reads "N credits left · ≈ M designs" and 0 left reads "Out of
// credits · refills on <date> · See plans"; test names below keep the old design counts they are built from.
// US-EDIT-058 AC8: allowance texts said "AI designs", which is what the server counted until the credits migration;
// these expectations said "credits" before.
describe('US-EDIT-008 cost labels and monthly allowance', () => {
  const remount = async (response: () => Response | Promise<Response>) => {
    act(() => root.unmount()); node.remove();
    quotaResponse = response;
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    node = document.createElement('div'); document.body.append(node); root = createRoot(node);
    renderPanel('d1'); await flush();
  };
  const quotaCalls = () => fetchMock.mock.calls.filter(([u]) => isQuotaUrl(u)).length;

  it('AC1/AC2: the paid card carries 5 credits, free cards carry no cost, and the header reads "3 of 3 AI designs left"', async () => {
    await flush();
    expect(node.textContent).toContain('30 credits left · ≈ 3 designs');
    expect(find('Design ideas from my listing')!.textContent).not.toMatch(/Free|credit/);
    expect(find('Generate a background')!.textContent).toContain('5 credits');
    expect(quotaCalls()).toBeGreaterThanOrEqual(1);
  });
  it('AC2: shows the server numbers, not constants ("1 of 50 AI designs left")', async () => {
    await remount(() => quotaJson(1, 50));
    expect(node.textContent).toContain('10 credits left · ≈ 1 design');
    expect(node.textContent).not.toContain('3 of 3');
  });
  it('AC4: 0 left disables the paid pill with a See plans link to /pricing; free pills stay enabled', async () => {
    await remount(() => quotaJson(0, 3));
    expect(find('Generate a background')!.disabled).toBe(true);
    const link = Array.from(node.querySelectorAll('a')).find(a => /Out of credits · refills on 20 Dec/.test(a.textContent ?? '') && /See plans/.test(a.textContent ?? ''));
    expect(link, 'See plans link').toBeDefined();
    expect(link!.getAttribute('href')).toBe('/pricing');
    expect(find('Design ideas from my listing')!.disabled).toBe(false);
    act(() => find('Design ideas from my listing')!.click()); await flush();
    expect(posts()).toHaveLength(1);
  });
  it('AC4: with 0 left a paid typed request cannot be sent, a free typed message still can', async () => {
    await remount(() => quotaJson(0, 3));
    type('a Diwali backdrop'); await flush();
    expect((node.querySelector('.v3-assistant-send') as HTMLButtonElement).disabled).toBe(true);
    type('shorter headline'); await flush();
    expect((node.querySelector('.v3-assistant-send') as HTMLButtonElement).disabled).toBe(false);
  });
  it('AC4 negative: with 1 left nothing is disabled and no See plans link shows', async () => {
    await remount(() => quotaJson(1, 3));
    expect(find('Generate a background')!.disabled).toBe(false);
    expect(node.textContent).not.toContain('See plans');
  });
  // AC2 (Codex round 3): unlimited plans report remaining = limit = -1.
  it('AC2: an unlimited plan shows "Unlimited AI designs" and keeps paid actions enabled', async () => {
    await remount(() => quotaJson(-1, -1));
    expect(node.textContent).toContain('Unlimited credits');
    expect(node.textContent).not.toMatch(/-1 of -1/);
    expect(find('Generate a background')!.disabled).toBe(false);
  });
  it('AC5: quota endpoint 500 => no count text, actions enabled', async () => {
    await remount(() => new Response('{"message":"boom"}', { status: 500, headers: { 'Content-Type': 'application/json' } }));
    expect(node.textContent).not.toMatch(/credits left/);
    expect(find('Generate a background')!.disabled).toBe(false);
    expect(find('Design ideas from my listing')!.disabled).toBe(false);
  });
  it('AC5: quota request that never answers => no count text, actions enabled', async () => {
    await remount(() => new Promise<Response>(() => {}));
    expect(node.textContent).not.toMatch(/credits left/);
    expect(find('Generate a background')!.disabled).toBe(false);
  });
  it('AC6: typing "a Diwali backdrop" puts "5 credits" on Send and starts nothing until Send', async () => {
    await flush();
    type('a Diwali backdrop'); await flush();
    expect(sendLabel()).toContain('5 credits');
    expect(posts()).toHaveLength(0);
    send(); await flush();
    expect(posts()).toHaveLength(1);
  });
  it('AC6 negative: free wording shows no cost on Send', async () => {
    type('shorter headline'); await flush();
    expect(sendLabel()).toBe(''); expect(node.querySelector('.v3-assistant-send')!.getAttribute('aria-label')).toBe('Send');
    expect(sendLabel()).not.toContain('credit');
  });
});

// ---- PR #103 Opus review: make-version client/server connection ----
// Contract: Expected: answering the open-house question posts {kind:'action', actionId:'make-version', args:{kind:'open-house', time}}; Skip posts args {kind:'open-house', skip:true}
describe('US-EDIT-048 open-house answer is an action request', () => {
  const TIME = 'Sun 15 Nov · 4–6 pm';
  const askOpenHouse = async () => {
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'question', text: 'When is the open house?', options: [TIME] }, { type: 'done' }]));
    act(() => find('Open house')!.click());
    await flush();
    expect(posts()).toHaveLength(1);
  };
  it('a chip answer sends args.kind open-house with the time', async () => {
    await askOpenHouse();
    act(() => find(TIME)!.click()); await flush();
    expect(posts()).toHaveLength(2);
    expect(bodyOf(1).request).toMatchObject({ kind: 'action', actionId: 'make-version', args: { kind: 'open-house', time: TIME } });
  });
  it('a typed answer sends args.kind open-house with the typed time', async () => {
    await askOpenHouse();
    type('Sat 5 pm'); send(); await flush();
    expect(posts()).toHaveLength(2);
    expect(bodyOf(1).request).toMatchObject({ kind: 'action', actionId: 'make-version', args: { kind: 'open-house', time: 'Sat 5 pm' } });
  });
  it('Skip sends args {kind:open-house, skip:true}', async () => {
    await askOpenHouse();
    act(() => find('Skip')!.click()); await flush();
    expect(posts()).toHaveLength(2);
    const r = bodyOf(1).request;
    expect(r).toMatchObject({ kind: 'action', actionId: 'make-version', args: { kind: 'open-house', skip: true } });
    expect(r.args.time).toBeUndefined();
  });
});

// Contract: Expected: Price improved chip sends args.pendingPrice = staged pending amount; Condition: pending amount differs from applied
describe('US-EDIT-048 Price improved carries the pending price', () => {
  afterEach(() => { useV3ListingStore.setState({ snapshot: createListingSnapshot() }); });
  it('includes pendingPrice from the staged listing', async () => {
    const rec = createEmptyListing(); rec.property.amount = '900000'; rec.property.currency = 'USD'; rec.property.name = 'L1';
    const snap = createListingSnapshot(rec, [], 'L1'); snap.selectedListingVersion = 1;
    snap.pending.property.amount = '950000';
    useV3ListingStore.setState({ snapshot: snap });
    act(() => find('Price improved')!.click());
    await flush();
    expect(posts()).toHaveLength(1);
    expect(bodyOf(0).request).toMatchObject({ kind: 'action', actionId: 'make-version', args: { pendingPrice: '950000' } });
  });
});

// ---- PR #103 Codex review blockers (added 2026-12-02) ----
describe('US-EDIT-048 Codex review: Price improved eligibility and failure', () => {
  const NOTICE = { type: 'result', actionId: 'make-version', data: { kind: 'make-version-notice', message: 'Update the price in Listing first.', action: 'open-listing' } };
  const el = (id: string, slot: string, content: string) => ({ ...createTextElement(10, 10, content), id, name: id, slot });
  const setup = (applied: string, pendingAmount: string) => {
    const rec = createEmptyListing(); rec.property.amount = applied; rec.property.currency = 'USD'; rec.property.name = 'L1';
    const elements = [el('status', 'property.status', 'Active'), el('price', 'property.price', '$900,000')] as any[];
    const snap = createListingSnapshot(rec, elements, 'L1'); snap.selectedListingVersion = 1;
    snap.pending.property.amount = pendingAmount;
    useCanvasStore.setState({ elements, selectedElementIds: [], history: { past: [], future: [] } });
    useV3ListingStore.setState({ active: true, snapshot: snap });
    return elements;
  };
  const priceImproved = async () => { act(() => find('Price improved')!.click()); await flush(); };
  afterEach(() => { useV3ListingStore.setState({ snapshot: createListingSnapshot() }); useV3DesignPreview.setState({ variants: [] } as any); });

  // Contract: Expected: no preview, notice with working Open Listing; Condition: pending amount == applied amount
  it('no pending price change: no preview and an Open Listing notice that works', async () => {
    setup('900000', '900000');
    const rail = document.createElement('nav'); rail.setAttribute('aria-label', 'Editor sections');
    const listing = document.createElement('button'); listing.textContent = 'Listing'; const clicked = vi.fn(); listing.addEventListener('click', clicked);
    rail.append(listing); document.body.append(rail);
    try {
      fetchMock.mockImplementation(async () => sse([NOTICE, { type: 'done' }]));
      await priceImproved();
      expect(useV3DesignPreview.getState().variants).toHaveLength(0);
      const open = find('Open Listing');
      expect(open).toBeTruthy();
      act(() => open!.click());
      expect(clicked).toHaveBeenCalled();
    } finally { rail.remove(); }
  });

  // Contract: Expected: pendingPrice sent and preview shown; Condition: pending (== saved Property) differs from applied
  it('saved-but-unapplied price counts as a pending change', async () => {
    setup('900000', '950000');
    fetchMock.mockImplementation(async () => sse([{ type: 'result', actionId: 'make-version', data: { kind: 'make-version', status: 'PRICE IMPROVED', price: 'US$950,000' } }, { type: 'done' }]));
    await priceImproved();
    expect(posts()).toHaveLength(1);
    expect(bodyOf(0).request.args).toMatchObject({ pendingPrice: '950000' });
    expect(useV3DesignPreview.getState().variants.length).toBeGreaterThan(0);
  });

  // AC7 Contract: Expected: visible failure message (not the generic "isn't available yet"), canvas unchanged, no history; Condition: invalid pending listing
  it('AC7 invalid pending listing shows an action-failure message and leaves the canvas alone', async () => {
    const elements = setup('900000', '900000');
    const snap = useV3ListingStore.getState().snapshot;
    useV3ListingStore.setState({ snapshot: { ...snap, pending: { ...snap.pending, property: { ...snap.pending.property, amount: 'not-a-number' } } } });
    fetchMock.mockImplementation(async () => sse([{ type: 'result', actionId: 'make-version', data: { kind: 'make-version', status: 'SOLD' } }, { type: 'done' }]));
    act(() => find('Sold')!.click()); await flush();
    expect(useV3DesignPreview.getState().variants).toHaveLength(0);
    expect(node.textContent).toMatch(/couldn.t|could not/i);
    expect(node.textContent).not.toContain("This isn't available yet");
    expect(useCanvasStore.getState().elements).toEqual(elements);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });
});

// ---- PR #103 Codex round-3 review (added 2026-12-02) ----
describe('US-EDIT-048 Codex round 3: routed question, typed price, Keep failure', () => {
  const el = (id: string, slot: string, content: string) => ({ ...createTextElement(10, 10, content), id, name: id, slot });
  const setup = (applied: string, pendingAmount: string) => {
    const rec = createEmptyListing(); rec.property.amount = applied; rec.property.currency = 'USD'; rec.property.name = 'L1';
    const elements = [el('status', 'property.status', 'Active'), el('price', 'property.price', '$900,000')] as any[];
    const snap = createListingSnapshot(rec, elements, 'L1'); snap.selectedListingVersion = 1;
    snap.pending.property.amount = pendingAmount;
    useCanvasStore.setState({ elements, selectedElementIds: [], history: { past: [], future: [] } });
    useV3ListingStore.setState({ active: true, snapshot: snap });
    return elements;
  };
  const version = (status: string, extra: object = {}) => sse([{ type: 'result', actionId: 'make-version', data: { kind: 'make-version', status, ...extra } }, { type: 'done' }]);
  afterEach(() => { vi.restoreAllMocks(); useV3ListingStore.setState({ snapshot: createListingSnapshot() }); useV3DesignPreview.setState({ variants: [] } as any); });

  // (a) Contract: Expected: the answer/Skip is a make-version open-house action and the version previews;
  //   Location: POST body.request + useV3DesignPreview.variants; Condition: question text does NOT contain "open house",
  //   the originating request was the make-version action (pill: instruction 'Open house') or the question carries the source action.
  const QUESTION = 'What day and time is the viewing?';
  const askRouted = async () => {
    setup('900000', '900000');
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'question', text: QUESTION, options: ['Sun 4 pm'] }, { type: 'done' }]));
    act(() => find('Open house')!.click()); await flush();
    expect(posts()).toHaveLength(1);
    fetchMock.mockImplementation(async () => version('OPEN HOUSE · Sun 4 pm', { ctaText: 'Come and see it' }));
  };
  it('chip answer to a reworded question from a make-version action sends the open-house action and previews', async () => {
    await askRouted();
    act(() => find('Sun 4 pm')!.click()); await flush();
    expect(bodyOf(1).request).toMatchObject({ kind: 'action', actionId: 'make-version', args: { kind: 'open-house', time: 'Sun 4 pm' } });
    expect(useV3DesignPreview.getState().variants.length).toBeGreaterThan(0);
  });
  it('Skip on a reworded question sends the open-house skip action and previews', async () => {
    await askRouted();
    act(() => find('Skip')!.click()); await flush();
    expect(bodyOf(1).request).toMatchObject({ kind: 'action', actionId: 'make-version', args: { kind: 'open-house', skip: true } });
    expect(useV3DesignPreview.getState().variants.length).toBeGreaterThan(0);
  });
  it('typed message routed to make-version: question carries its source action; the answer is an open-house action', async () => {
    setup('900000', '900000');
    const q = { type: 'question', text: QUESTION, options: ['Sun 4 pm'], actionId: 'make-version', args: { kind: 'open-house' } };
    fetchMock.mockImplementationOnce(async () => sse([q, { type: 'done' }]));
    type('host a sunday viewing'); send(); await flush();
    fetchMock.mockImplementation(async () => version('OPEN HOUSE · Sun 4 pm'));
    act(() => find('Sun 4 pm')!.click()); await flush();
    expect(bodyOf(1).request).toMatchObject({ kind: 'action', actionId: 'make-version', args: { kind: 'open-house', time: 'Sun 4 pm' } });
    expect(useV3DesignPreview.getState().variants.length).toBeGreaterThan(0);
  });
  // TC-EDIT-051-14: the "not in your listing" question is answered as the same background request plus the choice.
  const askUnlisted = async () => {
    setup('900000', '900000');
    fetchMock.mockImplementationOnce(async () => sse([{
      type: 'question', text: "The pool isn't in your listing. Do you still want it in the background?", options: ['Yes, include it', 'No, leave it out'],
      actionId: 'generate-background', args: { prompt: 'Diwali with a pool' },
    }, { type: 'done' }]));
    type('a diwali scene with a pool'); send(); await flush();
    fetchMock.mockImplementation(async () => sse([{ type: 'text', text: 'ok' }, { type: 'done' }]));
  };
  it.each([['Yes, include it', 'include'], ['No, leave it out', 'leave-out']])('%s → unlisted: %s, with no Skip', async (chip, unlisted) => {
    await askUnlisted();
    expect(find('Skip')).toBeFalsy();
    act(() => find(chip)!.click()); await flush();
    expect(bodyOf(1).request).toMatchObject({ kind: 'action', actionId: 'generate-background', args: { prompt: 'Diwali with a pool', unlisted } });
  });
  it.each([['yes', 'include'], ['No.', 'leave-out']])('typed "%s" answers it too', async (typed, unlisted) => {
    await askUnlisted();
    type(typed); send(); await flush();
    expect(bodyOf(1).request).toMatchObject({ kind: 'action', actionId: 'generate-background', args: { prompt: 'Diwali with a pool', unlisted } });
  });
  it('any other typed text is a new request', async () => {
    await askUnlisted();
    type('make it a rainy garden instead'); send(); await flush();
    expect(bodyOf(1).request.kind).toBe('message');
  });
  it('negative: a non-make-version question (design ideas) is still answered as a plain message', async () => {
    setup('900000', '900000');
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'question', text: QUESTION, options: ['Sun 4 pm'] }, { type: 'done' }]));
    act(() => find('Design ideas from my listing')!.click()); await flush();
    act(() => find('Sun 4 pm')!.click()); await flush();
    expect(bodyOf(1).request).toMatchObject({ kind: 'message', text: 'Sun 4 pm' });
  });

  // (b) Contract: Expected: request carries pendingPrice '950000' and the new price previews; Condition: typed "price improved", pending != applied
  it('typed "price improved" carries pendingPrice and previews the new price', async () => {
    setup('900000', '950000');
    fetchMock.mockImplementation(async () => version('PRICE IMPROVED', { price: 'US$950,000' }));
    type('price improved'); send(); await flush();
    expect(posts()).toHaveLength(1);
    const request = bodyOf(0).request;
    expect(JSON.stringify(request)).toContain('pendingPrice');
    expect(JSON.stringify(request)).toContain('950000');
    expect(useV3DesignPreview.getState().variants.length).toBeGreaterThan(0);
  });
  it('negative: typed "price improved" with no pending change does not claim a pendingPrice', async () => {
    setup('900000', '900000');
    type('price improved'); send(); await flush();
    expect(JSON.stringify(bodyOf(0).request)).not.toContain('pendingPrice');
  });

  // (c) AC7 Contract: Expected: visible "couldn't/could not" failure on the card, canvas unchanged, no history; Condition: applyToDesign -> {ok:false}
  it('AC7 Keep with a failing applyToDesign shows a visible failure and leaves the canvas alone', async () => {
    const elements = setup('900000', '900000');
    fetchMock.mockImplementation(async () => version('SOLD'));
    act(() => find('Sold')!.click()); await flush();
    expect(useV3DesignPreview.getState().variants.length).toBeGreaterThan(0);
    expect(node.textContent).not.toMatch(/couldn.t|could not/i);
    vi.spyOn(v3ListingActions, 'applyToDesign').mockReturnValue({ ok: false } as any);
    act(() => (node.querySelector('.v3-result-keep') as HTMLButtonElement).click()); await flush();
    expect(node.textContent).toMatch(/couldn.t|could not/i);
    expect(useCanvasStore.getState().elements).toEqual(elements);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });
});

// ---- PR #103 Codex round-4 review (added 2026-12-02) ----
describe('US-EDIT-048 Codex round 4: notice shows the local listing price', () => {
  afterEach(() => { useV3ListingStore.setState({ snapshot: createListingSnapshot() }); });
  // AC3 Contract: Expected: notice text contains formatListingPrice(local price), not "no price" nor the server's stale amount;
  //   Condition: populated local listing, no saved Property (no selectedListingVersion), no pending price change
  it('AC3 notice shows the current design listing price when there is no saved Property', async () => {
    const rec = createEmptyListing(); rec.property.amount = '900000'; rec.property.currency = 'USD'; rec.property.name = 'L1';
    const snap = createListingSnapshot(rec, [], 'L1');
    useV3ListingStore.setState({ active: true, snapshot: snap });
    const local = formatListingPrice(rec.property);
    expect(local).not.toBe('');
    const notice = { type: 'result', actionId: 'make-version', data: { kind: 'make-version-notice', message: 'Update the price in Listing first. Your listing still says no price.', action: 'open-listing' } };
    fetchMock.mockImplementation(async () => sse([notice, { type: 'done' }]));
    act(() => find('Price improved')!.click());
    await flush();
    expect(node.textContent).toContain(local);
    expect(node.textContent).not.toMatch(/no price/i);
  });
});

// ---- PR #106 Codex review ----
// AC1: each Make a version choice shows "Free"; question-answer chips show their cost label.
// AC4/AC6: with 0 left, "design ideas for a sunset" is free (Send enabled, no paid label); "a Diwali backdrop" / "generate a background" stay paid and disabled.
// AC5: cached 0 left + stalled refetch => paid actions enabled.
// AC3 wiring: paid completion refetches quota (header "2 of 3"); free completion does not.
describe('US-EDIT-008 PR #106 review', () => {
  const quotaCount = () => fetchMock.mock.calls.filter(([u]) => isQuotaUrl(u)).length;
  const remountWith = async (response: () => Response | Promise<Response>) => {
    act(() => root.unmount()); node.remove();
    quotaResponse = response;
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    node = document.createElement('div'); document.body.append(node); root = createRoot(node);
    renderPanel('d1'); await flush();
  };
  const sendBtn = () => node.querySelector('.v3-assistant-send') as HTMLButtonElement;

  it('AC1: Open house / Sold / Price improved are free, so they show no cost label', async () => {
    await flush();
    for (const label of ['Open house', 'Sold', 'Price improved']) expect(find(label)!.textContent, label).toBe(label);
  });
  it('AC1: question-answer chips show their cost label', async () => {
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'question', text: 'When?', options: ['Sun 4 pm'] }, { type: 'done' }]));
    act(() => find('Design ideas from my listing')!.click()); await flush();
    const chip = Array.from(node.querySelectorAll('.v3-assistant-chips button')).find(b => b.textContent?.includes('Sun 4 pm'))!;
    // A free action's answer carries no cost label (only paid answers show one).
    expect(chip.textContent).toBe('Sun 4 pm');
  });
  it('AC4/AC6: 0 left, "design ideas for a sunset" is free and sendable', async () => {
    await remountWith(() => quotaJson(0, 3));
    type('design ideas for a sunset'); await flush();
    expect(sendBtn().disabled).toBe(false);
    expect(sendLabel()).not.toContain('credit');
  });
  it.each(['a Diwali backdrop', 'generate a background'])('AC4/AC6: 0 left, "%s" is paid and disabled', async text => {
    await remountWith(() => quotaJson(0, 3));
    type(text); await flush();
    expect(sendLabel()).toContain('5 credits');
    expect(sendBtn().disabled).toBe(true);
  });
  it('AC5: cached 0 left + a refetch that stalls => paid pill and paid typed Send are enabled', async () => {
    await remountWith(() => quotaJson(0, 3));
    expect(find('Generate a background')!.disabled).toBe(true);
    quotaResponse = () => new Promise<Response>(() => {});
    act(() => { void queryClient.invalidateQueries({ queryKey: ['/api/v1/usage/credits'] }); });
    await flush();
    expect(find('Generate a background')!.disabled).toBe(false);
    type('a Diwali backdrop'); await flush();
    expect(sendBtn().disabled).toBe(false);
  });
  it('AC3: a completed paid run refetches quota and the header reads "2 of 3"', async () => {
    await flush();
    expect(node.textContent).toContain('30 credits left · ≈ 3 designs');
    const before = quotaCount();
    quotaResponse = () => quotaJson(2, 3);
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'result', actionId: 'generate-background', data: { kind: 'background' } }, { type: 'done' }]));
    act(() => find('Generate a background')!.click());
    send(); await flush();
    expect(posts()).toHaveLength(1);
    expect(quotaCount()).toBeGreaterThan(before);
    expect(node.textContent).toContain('20 credits left · ≈ 2 designs');
  });
  it('AC3 negative: a free completion (design-ideas) causes no extra quota fetch', async () => {
    await flush();
    const before = quotaCount();
    fetchMock.mockImplementationOnce(async () => ideasStream([{ id: 't1', name: 'Name t1' }]));
    act(() => find('Design ideas from my listing')!.click()); await flush();
    expect(posts()).toHaveLength(1);
    expect(quotaCount()).toBe(before);
  });
});

// Codex round 2 (orchestrator, 2026-12-02)
// Contract 1: Expected: with 0 left and an Open house question pending, typing a theme word ("sunset") shows Send "Free", enabled; Send posts the make-version open-house action.
//   (a pending answer is priced by the action that asked it.)
// Contract 2: Expected: header count hides only when a refetch takes longer than 1500 ms; paid controls stay enabled during any refetch.
describe('US-EDIT-008 Codex round 2', () => {
  const remountWith = async (response: () => Response | Promise<Response>) => {
    act(() => root.unmount()); node.remove();
    quotaResponse = response;
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    node = document.createElement('div'); document.body.append(node); root = createRoot(node);
    renderPanel('d1'); await flush();
  };
  const sendBtn = () => node.querySelector('.v3-assistant-send') as HTMLButtonElement;
  const KEY = ['/api/v1/usage/credits'];
  afterEach(() => { vi.useRealTimers(); });

  it('0 left + pending Open house question: typing "sunset" is free (no cost), enabled, and posts the open-house action', async () => {
    await remountWith(() => quotaJson(0, 3));
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'question', text: 'When is the open house?', options: ['Sun 4 pm'] }, { type: 'done' }]));
    act(() => find('Open house')!.click());
    await flush();
    expect(posts()).toHaveLength(1);
    type('sunset'); await flush();
    expect(sendLabel()).toBe(''); expect(node.querySelector('.v3-assistant-send')!.getAttribute('aria-label')).toBe('Send');
    expect(sendLabel()).not.toContain('credit');
    expect(sendBtn().disabled).toBe(false);
    send(); await flush();
    expect(posts()).toHaveLength(2);
    expect(bodyOf(1).request).toMatchObject({ kind: 'action', actionId: 'make-version', args: { kind: 'open-house', time: 'sunset' } });
  });

  it('AC5: a refetch stalled past 1500 ms hides the header count; paid controls stay enabled', async () => {
    await remountWith(() => quotaJson(1, 3));
    expect(node.textContent).toContain('10 credits left · ≈ 1 design');
    vi.useFakeTimers();
    quotaResponse = () => new Promise<Response>(() => {});
    act(() => { void queryClient.invalidateQueries({ queryKey: KEY }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1600); });
    expect(node.textContent).not.toMatch(/credits left/);
    expect(find('Generate a background')!.disabled).toBe(false);
    type('a Diwali backdrop');
    expect(sendBtn().disabled).toBe(false);
  });

  it('AC5 negative: a refetch answering within 1500 ms never hides the count (no flicker)', async () => {
    await remountWith(() => quotaJson(1, 3));
    vi.useFakeTimers();
    let release!: () => void;
    quotaResponse = () => new Promise<Response>(r => { release = () => r(quotaJson(1, 3)); });
    act(() => { void queryClient.invalidateQueries({ queryKey: KEY }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(node.textContent).toContain('10 credits left · ≈ 1 design');
    expect(find('Generate a background')!.disabled).toBe(false);
    release();
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(node.textContent).toContain('10 credits left · ≈ 1 design');
  });
});

// ---- M-EDIT-08 whole-milestone verify (Codex) ----
describe('M-EDIT-08 verify: result card ownership and retry', () => {
  const el = (id: string, slot: string, content: string) => ({ ...createTextElement(10, 10, content), id, name: id, slot });
  const setup = () => {
    const rec = createEmptyListing(); rec.property.amount = '900000'; rec.property.currency = 'USD'; rec.property.name = 'L1';
    const elements = [el('status', 'property.status', 'Active'), el('price', 'property.price', '$900,000')] as any[];
    const snap = createListingSnapshot(rec, elements, 'L1'); snap.selectedListingVersion = 1;
    useCanvasStore.setState({ elements, selectedElementIds: [], history: { past: [], future: [] } });
    useV3ListingStore.setState({ active: true, snapshot: snap });
    return elements;
  };
  const version = (status: string, extra: object = {}) => sse([{ type: 'result', actionId: 'make-version', data: { kind: 'make-version', status, ...extra } }, { type: 'done' }]);
  const TIME = 'Sun 4 pm';
  const keeps = () => Array.from(node.querySelectorAll('.v3-result-keep')) as HTMLButtonElement[];
  const pill = async (label: string) => { act(() => find(label)!.click()); await flush(); };
  const soldThenOpenHouse = async () => {
    fetchMock.mockImplementationOnce(async () => version('SOLD'));
    await pill('Sold');
    // Starter pills are gone once the thread has messages, so the second request is typed; the question names its source action.
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'question', text: 'When is the open house?', options: [TIME], actionId: 'make-version', args: { kind: 'open-house' } }, { type: 'done' }]));
    type('make an open house version'); send(); await flush();
    fetchMock.mockImplementationOnce(async () => version('OPEN HOUSE - ' + TIME));
    act(() => find(TIME)!.click()); await flush();
  };
  afterEach(() => { vi.restoreAllMocks(); useV3ListingStore.setState({ snapshot: createListingSnapshot() }); useV3DesignPreview.setState({ variants: [] } as any); });

  // Contract: Expected: Keep on the OLDER Sold card commits nothing (elements unchanged, no history); Condition: Open house preview is active
  it('Keep on an older card does not commit the newer active preview', async () => {
    const elements = setup();
    await soldThenOpenHouse();
    expect(keeps().length).toBeGreaterThanOrEqual(2);
    expect(useV3DesignPreview.getState().variants.length).toBeGreaterThan(0);
    act(() => keeps()[0].click()); await flush();
    expect(useCanvasStore.getState().elements).toEqual(elements);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });
  // Contract: Expected: Keep on a Discarded card commits nothing
  it('Keep on a discarded card does not commit', async () => {
    const elements = setup();
    fetchMock.mockImplementationOnce(async () => version('SOLD'));
    await pill('Sold');
    expect(keeps()).toHaveLength(1);
    const discard = buttons().find(b => b.textContent?.trim() === 'Discard')!;
    act(() => discard.click()); await flush();
    const k = keeps()[0];
    // Opus review (PR #108): Keep stays on a discarded card; pressing it must not commit.
    expect(k).toBeDefined();
    act(() => k.click());
    await flush();
    expect(useCanvasStore.getState().elements).toEqual(elements);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });
  // Contract: Expected: Try again on an open-house result re-sends {kind:'action', actionId:'make-version', args:{kind:'open-house', time}}; Condition: card stale (design changed)
  it('Try again on an open-house result re-sends the action request, not a bare message', async () => {
    setup();
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'question', text: 'When is the open house?', options: [TIME] }, { type: 'done' }]));
    await pill('Open house');
    fetchMock.mockImplementationOnce(async () => version('OPEN HOUSE - ' + TIME));
    act(() => find(TIME)!.click()); await flush();
    expect(posts()).toHaveLength(2);
    act(() => { useCanvasStore.setState({ backgroundColor: '#123456' }); }); await flush();
    const again = find('Try again')!;
    expect(again).toBeTruthy();
    act(() => again.click()); await flush();
    expect(posts()).toHaveLength(3);
    expect(bodyOf(2).request).toMatchObject({ kind: 'action', actionId: 'make-version', args: { kind: 'open-house', time: TIME } });
  });
});

// ---- M-EDIT-08 final verify (Codex): Discard/Escape on an older card must not drop the newer card's preview ----
describe('M-EDIT-08 final verify: older card Discard/Escape', () => {
  const el = (id: string, slot: string, content: string) => ({ ...createTextElement(10, 10, content), id, name: id, slot });
  const TIME = 'Sun 4 pm';
  const version = (status: string) => sse([{ type: 'result', actionId: 'make-version', data: { kind: 'make-version', status } }, { type: 'done' }]);
  const keeps = () => Array.from(node.querySelectorAll('.v3-result-keep')) as HTMLButtonElement[];
  const discards = () => buttons().filter(b => b.textContent?.trim() === 'Discard');
  const twoCards = async () => {
    const rec = createEmptyListing(); rec.property.amount = '900000'; rec.property.currency = 'USD'; rec.property.name = 'L1';
    const elements = [el('status', 'property.status', 'Active'), el('price', 'property.price', '$900,000')] as any[];
    const snap = createListingSnapshot(rec, elements, 'L1'); snap.selectedListingVersion = 1;
    useCanvasStore.setState({ elements, selectedElementIds: [], history: { past: [], future: [] } });
    useV3ListingStore.setState({ active: true, snapshot: snap });
    fetchMock.mockImplementationOnce(async () => version('SOLD'));
    act(() => find('Sold')!.click()); await flush();
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'question', text: 'When is the open house?', options: [TIME], actionId: 'make-version', args: { kind: 'open-house' } }, { type: 'done' }]));
    type('make an open house version'); send(); await flush();
    fetchMock.mockImplementationOnce(async () => version('OPEN HOUSE - ' + TIME));
    act(() => find(TIME)!.click()); await flush();
    expect(keeps().length).toBeGreaterThanOrEqual(2);
    expect(useV3DesignPreview.getState().variants.length).toBeGreaterThan(0);
  };
  afterEach(() => { vi.restoreAllMocks(); useV3ListingStore.setState({ snapshot: createListingSnapshot() }); useV3DesignPreview.setState({ variants: [] } as any); });

  // Contract: Expected: preview (variants + document) still present and newer Keep commits OPEN HOUSE; Condition: Discard pressed on OLDER card
  it('Discard on the older card leaves the newer card preview in place and its Keep still commits', async () => {
    await twoCards();
    act(() => discards()[0].click()); await flush();
    expect(useV3DesignPreview.getState().variants.length).toBeGreaterThan(0);
    expect(useV3DesignPreview.getState().document).not.toBeNull();
    act(() => keeps()[keeps().length - 1].click()); await flush();
    expect((useCanvasStore.getState().elements.find(e => e.id === 'status') as any).content).toContain('OPEN HOUSE');
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
  });
  // Contract: same, via Escape keydown inside the older card
  it('Escape inside the older card leaves the newer card preview in place and its Keep still commits', async () => {
    await twoCards();
    const older = keeps()[0].closest('.v3-result-card') as HTMLElement;
    act(() => { older.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); }); await flush();
    expect(useV3DesignPreview.getState().variants.length).toBeGreaterThan(0);
    expect(useV3DesignPreview.getState().document).not.toBeNull();
    act(() => keeps()[keeps().length - 1].click()); await flush();
    expect((useCanvasStore.getState().elements.find(e => e.id === 'status') as any).content).toContain('OPEN HOUSE');
  });
});

describe('M-EDIT-10 thumbs feedback', () => {
  const feedbackPosts = () => fetchMock.mock.calls.filter(([u]) => String(u).includes('/assistant/feedback'));
  const feedbackBody = (i: number) => JSON.parse((feedbackPosts()[i][1] as RequestInit).body as string);
  const route = (runEvents: object[]) => fetchMock.mockImplementation(async (u: unknown) => {
    if (isQuotaUrl(u)) return quotaResponse();
    if (String(u).includes('/assistant/feedback')) return new Response(JSON.stringify({ rating: 'down' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    return sse(runEvents);
  });

  it('TC-01 a recorded reply shows thumbs; thumbs down offers the four reasons and sends rating then reason', async () => {
    route([{ type: 'meta', runId: 'run-42' }, { type: 'text', text: 'Here is a warmer headline.' }, { type: 'done' }]);
    type('make it warmer'); await send(); await flush();
    expect(node.querySelector('[aria-label="Rate this reply"]')).not.toBeNull();
    await act(async () => find('Bad reply')!.click()); await flush();
    expect(feedbackBody(0)).toEqual({ runId: 'run-42', rating: 'down' });
    const reasons = Array.from(node.querySelectorAll('[aria-label="What went wrong?"] button')).map(b => b.textContent);
    expect(reasons).toEqual(['Wrong facts', "Didn't do what I asked", 'Looks bad', 'Other']);
    await act(async () => find('Wrong facts')!.click()); await flush();
    expect(feedbackBody(1)).toEqual({ runId: 'run-42', rating: 'down', reason: 'wrong-facts' });
    expect(node.textContent).toContain('Thanks for the feedback');
  });

  it('TC-02 a reply without a run record has no thumbs', async () => {
    route([{ type: 'text', text: 'Hello.' }, { type: 'done' }]);
    type('hello'); await send(); await flush();
    expect(node.querySelector('[aria-label="Rate this reply"]')).toBeNull();
  });

  it('TC-03 a failed send reverts the vote and says so', async () => {
    route([{ type: 'meta', runId: 'run-43' }, { type: 'text', text: 'Done.' }, { type: 'done' }]);
    type('hello'); await send(); await flush();
    fetchMock.mockImplementation(async (u: unknown) => (String(u).includes('/assistant/feedback') ? new Response('{}', { status: 500 }) : quotaResponse()));
    await act(async () => find('Good reply')!.click()); await flush();
    expect(find('Good reply')!.getAttribute('aria-pressed')).toBe('false');
    expect(node.textContent).toContain("Couldn't send that");
  });
});

describe('M-EDIT-10 server-saved chat history', () => {
  const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const calls = (method: string, part: string) => fetchMock.mock.calls.filter(([u, init]) => String(u).includes(part) && ((init as RequestInit | undefined)?.method ?? 'GET') === method);
  const saved = { headId: 'a1', messages: [
    { message: { id: 'u1', role: 'user', createdAt: '2026-12-01T10:00:00.000Z', content: [{ type: 'text', text: 'saved yesterday' }], attachments: [], metadata: { custom: {} } }, parentId: null },
    { message: { id: 'a1', role: 'assistant', createdAt: '2026-12-01T10:00:01.000Z', content: [{ type: 'text', text: 'Here is yesterday’s answer.' }], status: { type: 'complete', reason: 'stop' }, metadata: { custom: {}, unstable_state: null, unstable_annotations: [], unstable_data: [], steps: [] } }, parentId: 'u1' },
  ] };
  const route = () => fetchMock.mockImplementation(async (u: unknown, init?: RequestInit) => {
    const url = String(u);
    if (isQuotaUrl(u)) return quotaResponse();
    if (url.includes('/assistant/conversations?designId=d1')) return json([{ id: 'c_server000001', title: 'saved yesterday', designId: 'd1', updatedAt: '2026-12-01T10:00:01.000Z', messageCount: 2 }]);
    if (url.includes('/assistant/conversations/c_server000001') && (init?.method ?? 'GET') === 'GET') return json({ id: 'c_server000001', title: 'saved yesterday', designId: 'd1', updatedAt: '', messageCount: 2, thread: saved });
    if (url.includes('/assistant/conversations')) return json(init?.method === 'DELETE' ? { deleted: true } : { id: 'x' });
    return sse([{ type: 'text', text: 'Answer.' }, { type: 'done' }]);
  });
  const wait = (ms: number) => act(async () => { await new Promise(r => setTimeout(r, ms)); });

  // US-EDIT-055 AC1: saved message by message (ADR-005); the full-thread PUT is no longer used.
  it('TC-01 a settled turn creates the conversation, then appends each message once, parent first', async () => {
    route();
    type('save me'); await send(); await flush(); await wait(900);
    expect(calls('PUT', '/assistant/conversations/')).toHaveLength(0);
    const creates = fetchMock.mock.calls.filter(([u, init]) => String(u).endsWith('/assistant/conversations') && (init as RequestInit | undefined)?.method === 'POST');
    expect(creates).toHaveLength(1);
    const created = JSON.parse((creates[0][1] as RequestInit).body as string);
    expect(created).toMatchObject({ designId: 'd1', title: 'save me' });
    expect(created.id).toMatch(/^c_[A-Za-z0-9]+$/);
    const appends = calls('POST', `/assistant/conversations/${created.id}/messages`);
    const bodies = appends.map(([, init]) => JSON.parse((init as RequestInit).body as string));
    expect(bodies.map(b => b.role)).toEqual(['user', 'assistant']);
    expect(bodies[0].parentId).toBeNull();
    expect(bodies[1].parentId).toBe(bodies[0].id);
    expect(bodies[0].parts).toEqual([{ type: 'text', text: 'save me' }]);
  });

  it('TC-01b a conversation saved message by message reopens on its current branch and is not resent', async () => {
    fetchMock.mockImplementation(async (u: unknown, init?: RequestInit) => {
      const url = String(u);
      if (isQuotaUrl(u)) return quotaResponse();
      if (url.includes('/assistant/conversations?designId=d1')) return json([{ id: 'c_server000002', title: 'saved by message', designId: 'd1', updatedAt: '2026-12-04T10:00:01.000Z', messageCount: 2 }]);
      if (url.includes('/assistant/conversations/c_server000002') && (init?.method ?? 'GET') === 'GET') return json({
        id: 'c_server000002', title: 'saved by message', designId: 'd1', updatedAt: '', messageCount: 2, currentLeafId: 'a1',
        messages: [
          { id: 'u1', parentId: null, role: 'user', parts: [{ type: 'text', text: 'saved by message' }], request: null, runId: null, meta: { message: { createdAt: '2026-12-04T10:00:00.000Z' } }, createdAt: '2026-12-04T10:00:00.000Z' },
          { id: 'a1', parentId: 'u1', role: 'assistant', parts: [{ type: 'text', text: 'Stored as rows.' }], request: null, runId: null, meta: { message: { status: { type: 'complete', reason: 'stop' } } }, createdAt: '2026-12-04T10:00:01.000Z' },
        ],
      });
      if (url.includes('/assistant/conversations')) return json({ id: 'x' });
      return sse([{ type: 'text', text: 'Answer.' }, { type: 'done' }]);
    });
    await act(async () => find('History')!.click()); await flush();
    const item = Array.from(node.querySelectorAll('.v3-assistant-history li button:first-child')).find(b => b.querySelector('.v3-assistant-history-title')?.textContent === 'saved by message') as HTMLButtonElement;
    await act(async () => item.click()); await flush(); await wait(900);
    expect(node.textContent).toContain('Stored as rows.');
    expect(calls('POST', '/assistant/conversations')).toHaveLength(0);
  });

  it('TC-02 History lists saved conversations; choosing one loads it from the server', async () => {
    route();
    await act(async () => find('History')!.click()); await flush();
    const item = Array.from(node.querySelectorAll('.v3-assistant-history li button:first-child')).find(b => b.querySelector('.v3-assistant-history-title')?.textContent === 'saved yesterday') as HTMLButtonElement;
    expect(item).toBeTruthy();
    await act(async () => item.click()); await flush();
    expect(calls('GET', '/assistant/conversations/c_server000001')).toHaveLength(1);
    expect(node.textContent).toContain('Here is yesterday’s answer.');
  });

  it('TC-03 Delete removes the conversation and deletes it on the server', async () => {
    route();
    await act(async () => find('History')!.click()); await flush();
    await act(async () => find('Delete saved yesterday')!.click()); await flush();
    expect(calls('DELETE', '/assistant/conversations/c_server000001')).toHaveLength(1);
    expect(Array.from(node.querySelectorAll('.v3-assistant-history li button:first-child')).map(b => b.textContent)).not.toContain('saved yesterday');
  });
});

describe('M-EDIT-10 @ mentions', () => {
  const listbox = () => node.querySelector('[role="listbox"][aria-label="Mention"]');
  const optionLabels = () => Array.from(node.querySelectorAll('[role="option"] strong')).map(o => o.textContent);
  const keydown = (key: string) => act(() => { input().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); });
  beforeEach(() => {
    const headline = { ...createTextElement(0, 0, 'Lake View Villa'), id: 'headline', name: 'Headline' };
    useCanvasStore.setState({ elements: [headline], selectedElementIds: [] });
  });

  it('TC-01 typing @ opens the picker; Enter adds the element as a Target chip and sends it as context + selection', async () => {
    type('make @Hea');
    expect(listbox()).not.toBeNull();
    expect(optionLabels()).toContain('Headline');
    await keydown('Enter');
    expect(input().value).toBe('make @Headline ');
    const chip = node.querySelector('.v3-assistant-chip-mention');
    expect(chip?.textContent).toContain('@Headline');
    expect((chip?.querySelector('select.v3-assistant-chip-role') as HTMLSelectElement | null)?.value).toBe('target');
    type('make @Headline bigger');
    await send(); await flush();
    const body = bodyOf(0);
    expect(body.context).toEqual([{ kind: 'element', id: 'headline', role: 'target', label: 'Headline' }]);
    expect(body.selection.map((item: { id: string }) => item.id)).toEqual(['headline']);
    expect(node.querySelector('.v3-assistant-chip-mention')).toBeNull();
  });

  it('TC-02 the role switches to Reference, remove drops the chip, and Escape closes the picker without closing the panel', async () => {
    type('@Hea'); await keydown('Enter');
    const role = node.querySelector('.v3-assistant-chip-mention select.v3-assistant-chip-role') as HTMLSelectElement;
    await act(async () => { role.value = 'reference'; role.dispatchEvent(new Event('change', { bubbles: true })); });
    expect((node.querySelector('.v3-assistant-chip-mention select.v3-assistant-chip-role') as HTMLSelectElement).value).toBe('reference');
    await act(async () => find('Remove @Headline')!.click());
    expect(node.querySelector('.v3-assistant-chip-mention')).toBeNull();
    type('again @'); expect(listbox()).not.toBeNull();
    await keydown('Escape');
    expect(listbox()).toBeNull();
    expect((node.querySelector('.v3-assistant-panel') as HTMLElement).hidden).toBe(false);
  });

  it('TC-03 a request without mentions sends no context', async () => {
    type('hello'); await send(); await flush();
    expect(bodyOf(0).context).toBeUndefined();
  });
});

describe('M-EDIT-10 / skills', () => {
  const skillList = () => node.querySelector('[role="listbox"][aria-label="Skills"]');
  const skillIds = () => Array.from(node.querySelectorAll('[aria-label="Skills"] [role="option"] strong')).map(o => o.textContent);
  const keydown = (key: string) => act(() => { input().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); });

  it('TC-01 "/" lists the skills and filters as you type', async () => {
    type('/');
    // M-EDIT-11: grouped Listing lifecycle → Copy & language → Design & quality; editor-side skills sit beside the server recipes.
    expect(skillIds().filter(id => id?.startsWith('/'))).toEqual(['/just-listed', '/open-house-flyer', '/sold-announcement', '/price-improved',
      '/headline-hindi', '/headline-gujarati', '/headline-marathi', '/fresh-layouts', '/fix-before-export']);
    expect(Array.from(node.querySelectorAll('[aria-label="Skills"] [aria-disabled="true"]')).map(o => o.textContent)).toEqual(
      [expect.stringContaining('Coming soon'), expect.stringContaining('Coming soon'), expect.stringContaining('In AI Studio')]);
    type('/sold');
    expect(skillIds()).toEqual(['/sold-announcement']);
  });

  it('TC-02 Enter runs the skill as kind skill, shows its name, and clears the composer', async () => {
    type('/sold'); await keydown('Enter'); await flush();
    expect(bodyOf(0).request).toEqual({ kind: 'skill', skillId: 'sold-announcement' });
    expect(node.textContent).toContain('Sold announcement');
    expect(input().value).toBe('');
  });

  it('TC-03 Price improved carries the unsaved listing price', async () => {
    const record = createEmptyListing(); record.property.amount = '900000';
    const snapshot = createListingSnapshot(record);
    useV3ListingStore.setState({ snapshot: { ...snapshot, pending: { ...snapshot.pending, property: { ...snapshot.pending.property, amount: '850000' } } } });
    type('/price'); await keydown('Enter'); await flush();
    expect(bodyOf(0).request).toEqual({ kind: 'skill', skillId: 'price-improved', inputs: { pendingPrice: '850000' } });
  });

  it('TC-04 Escape closes the menu and keeps the text; "/" inside a sentence never opens it', async () => {
    type('/sold'); await keydown('Escape');
    expect(skillList()).toBeNull();
    expect(input().value).toBe('/sold');
    type('make it /sold');
    expect(skillList()).toBeNull();
  });
});

// M-EDIT-11 Screen A parity: listing chip ×, Rewrite the headline, home hint.
describe('M-EDIT-11 home matches mockup A', () => {
  it('removing the listing chip sends the next request without the listing; a new chat brings it back', async () => {
    await flush();
    act(() => find("Don't use 12 Oak")!.click());
    expect(find("Don't use 12 Oak")).toBeUndefined();
    type('Make it brighter');
    await flush();
    send();
    await flush();
    expect(bodyOf(0).designId).toBe("d1");
    expect(bodyOf(0).propertyId).toBeUndefined();
    await act(async () => find('New chat')!.click());
    await flush();
    expect(find("Don't use 12 Oak")).toBeTruthy();
  });

  it('Rewrite the headline selects the largest text so its suggestions show', async () => {
    const small = { ...createTextElement(0, 0, 'Call now'), fontSize: 12 };
    const big = { ...createTextElement(0, 40, '3 BHK by the park'), fontSize: 48 };
    act(() => useCanvasStore.setState({ elements: [small, big], selectedElementIds: [] }));
    await flush();
    act(() => find('Rewrite the headline')!.click());
    await flush();
    expect(useCanvasStore.getState().selectedElementIds).toEqual([big.id]);
    expect(node.querySelector('.v3-assistant-suggest')?.textContent).toContain('Shorter');
    act(() => useCanvasStore.setState({ elements: [], selectedElementIds: [] }));
  });

  it('shows the Enter to send hint on home', async () => {
    await flush();
    expect(node.querySelector('.v3-assistant-hint')?.textContent).toContain('to send');
  });
});

// M-EDIT-11 Screens B/F/G parity: header title, sent-with chips, folded steps, Regenerate.
describe('M-EDIT-11 thread matches mockups B, F and G', () => {
  const reply = () => sse([{ type: 'step', label: 'Reading your request' }, { type: 'step', label: 'Writing' }, { type: 'text', text: 'Here you go' }, { type: 'done' }]);
  it('titles the header with the conversation, shows what the request carried, and folds settled steps', async () => {
    fetchMock.mockImplementation(async (u: unknown) => (isQuotaUrl(u) ? quotaResponse() : reply()));
    type('Make it warmer');
    send();
    await flush();
    expect(node.querySelector('.v3-assistant-title')?.textContent).toBe('Make it warmer');
    expect(node.querySelector('.v3-assistant-user-context')?.textContent).toContain('12 Oak');
    expect(node.querySelector('.v3-assistant-steps-done summary')?.textContent).toContain('Done · 2 steps');
  });

  it('Regenerate replays the same request once', async () => {
    fetchMock.mockImplementation(async (u: unknown) => (isQuotaUrl(u) ? quotaResponse() : reply()));
    type('Make it warmer');
    send();
    await flush();
    await act(async () => find('Regenerate')!.click());
    await flush();
    expect(posts()).toHaveLength(2);
    expect(bodyOf(1).request).toEqual(bodyOf(0).request);
  });
});

// M-EDIT-11 Screen E parity: failure card, history search, not-enough-credits card.
describe('M-EDIT-11 states match mockup E', () => {
  it('a run that stops early shows Didn\'t finish, Nothing was charged, and Try again replays it', async () => {
    fetchMock.mockImplementation(async (u: unknown) => (isQuotaUrl(u) ? quotaResponse() : sse([{ type: 'error', code: 'internal', message: 'Something went wrong. Try again.' }, { type: 'done' }])));
    type('Make it warmer'); send(); await flush();
    expect(node.querySelector('.v3-assistant-failed')?.textContent).toContain("Didn't finish");
    expect(node.textContent).toContain('Nothing was charged.');
    await act(async () => Array.from(node.querySelectorAll('.v3-assistant-failed button')).find(b => b.textContent === 'Try again')!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await flush();
    expect(posts()).toHaveLength(2);
  });

  it('History filters by search and groups under Today', async () => {
    type('alpha question'); send(); await flush();
    await act(async () => find('New chat')!.click()); await flush();
    type('beta question'); send(); await flush();
    act(() => find('History')!.click());
    expect(node.querySelector('.v3-assistant-history-group h3')?.textContent).toBe('Today');
    const search = node.querySelector('input[type=search]') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'beta');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const titles = Array.from(node.querySelectorAll('.v3-assistant-history-title')).map(t => t.textContent);
    expect(titles).toEqual(['beta question']);
  });

  it('a paid request with no credits left shows the allowance-used-up card with See plans and Not now', async () => {
    act(() => root.unmount()); node.remove();
    quotaResponse = () => quotaJson(0, 3);
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    node = document.createElement('div'); document.body.append(node); root = createRoot(node);
    act(() => root.render(withQuery(<V3AssistantPanel designId="d9" propertyId="p1" listingName="12 Oak" photoCount={3} emptyCanvas={false} onPickTemplate={vi.fn()} />)));
    await flush();
    type('Generate a background of a garden');
    await flush();
    const card = node.querySelector('.v3-assistant-credits');
    expect(card?.textContent).toContain('Out of credits · refills on 20 Dec');
    expect(card?.textContent).toContain('Your request is saved.');
    act(() => Array.from(card!.querySelectorAll('button')).find(b => b.textContent === 'Not now')!.click());
    expect(node.querySelector('.v3-assistant-credits')).toBeNull();
    expect(input().value).toBe('Generate a background of a garden');
  });
});

// M-EDIT-11 Screens K and L: Skills panel tabs, favourites, detail card; skill run view.
describe('M-EDIT-11 skills match mockups K and L', () => {
  beforeEach(() => { try { localStorage.clear(); } catch { /* none */ } });
  it('the detail card describes the highlighted skill; starring it fills Favourites', async () => {
    type('/');
    const detail = () => node.querySelector('.v3-assistant-skill-detail');
    expect(detail()?.textContent).toContain('Just listed');
    expect(detail()?.textContent).toContain('Needs');
    expect(detail()?.textContent).toContain('or press Enter');
    act(() => (detail()!.querySelector('button[aria-pressed]') as HTMLButtonElement).click());
    act(() => Array.from(node.querySelectorAll('[role="tab"]')).find(t => t.textContent === 'Favourites')!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(Array.from(node.querySelectorAll('[aria-label="Skills"] [role="option"] strong')).map(o => o.textContent)).toEqual(['/just-listed']);
  });

  // US-EDIT-058 AC7: each skill says what it does to the design; today's skills all change this design.
  it('every row and the detail card say what the skill does to the design', async () => {
    type('/');
    const rows = Array.from(node.querySelectorAll<HTMLElement>('[aria-label="Skills"] [role="option"]:not([aria-disabled="true"])'));
    const effectOf = (id: string) => rows.find(row => row.querySelector('strong')?.textContent === id)?.querySelector('.v3-assistant-skill-effect')?.textContent;
    expect(effectOf('/just-listed')).toBe('Changes this design');
    expect(effectOf('/fresh-layouts')).toBe('Changes this design');
    expect(rows.every(row => row.querySelector('.v3-assistant-skill-effect'))).toBe(true);
    expect(node.textContent).not.toContain('A copy of this design');
    const detail = node.querySelector('.v3-assistant-skill-detail')!;
    expect(Array.from(detail.querySelectorAll('dt')).map(dt => dt.textContent)).toContain('Result');
    expect(detail.textContent).toContain('ResultChanges this design');
  });

  it('a skill run says "Use the … skill", titles the chat by the skill, and shows the skill chip', async () => {
    type('/just'); 
    await act(async () => { input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); });
    await flush();
    expect(bodyOf(0).request).toEqual({ kind: 'skill', skillId: 'just-listed' });
    expect(node.querySelector('.v3-assistant-user')?.textContent).toBe('Use the Just listed skill');
    expect(node.querySelector('.v3-assistant-title')?.textContent).toBe('Just listed');
    expect(node.querySelector('.v3-assistant-chip-skill')?.textContent).toBe('/ Just listed');
  });
});

// US-EDIT-055 AC4–AC6 (board C2-6): History tabs; quick edits are runs grouped by session, never conversations.
describe('US-EDIT-055 History: Chats and Quick edits', () => {
  const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const at = (minute: number) => new Date(Date.now() - (60 - minute) * 60_000).toISOString();
  const headline = { ...createTextElement(10, 10, 'Spacious 3 BHK'), id: 'el-headline', name: 'Headline' };
  const runs = [
    { id: 'r1', surface: 'quick-edit', requestKind: 'action', actionId: 'rewrite-text', skillId: null, elementId: 'el-headline', variant: 'shorter', decision: 'kept', outcome: 'ok', credits: 0, createdAt: at(50) },
    { id: 'r2', surface: 'quick-edit', requestKind: 'action', actionId: 'rewrite-text', skillId: null, elementId: 'el-headline', variant: 'premium', decision: 'discarded', outcome: 'ok', credits: 0, createdAt: at(52) },
    { id: 'r3', surface: 'quick-edit', requestKind: 'local', actionId: null, skillId: null, elementId: 'el-gone', variant: 'fit', decision: 'kept', outcome: 'ok', credits: 0, createdAt: at(10) },
  ];
  const tab = (name: string) => Array.from(node.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(b => b.textContent?.startsWith(name))!;
  const openHistory = async () => { await act(async () => find('History')!.click()); await flush(); };

  beforeEach(() => {
    useCanvasStore.setState({ elements: [headline as never], selectedElementIds: [] });
    fetchMock.mockImplementation(async (u: unknown) => {
      const url = String(u);
      if (isQuotaUrl(u)) return quotaResponse();
      if (url.includes('/assistant/runs?designId=d1')) return json(runs);
      if (url.includes('/assistant/conversations?designId=d1')) return json([{ id: 'c_server000003', title: 'Sold version', designId: 'd1', updatedAt: at(55), messageCount: 2 }]);
      return sse([{ type: 'done' }]);
    });
  });

  it('TC-01 All shows Chats and Quick edits; the runs are loaded for this design as quick edits', async () => {
    await openHistory();
    expect(Array.from(node.querySelectorAll('[role="tab"]')).map(b => b.textContent)).toEqual(['All', 'Chats · 1', 'Quick edits']);
    expect(tab('All').getAttribute('aria-selected')).toBe('true');
    expect(node.querySelector('.v3-assistant-history')?.textContent).toContain('Sold version');
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/assistant/runs?designId=d1&surface=quick-edit'))).toBe(true);
    const groups = Array.from(node.querySelectorAll('.v3-activity'));
    expect(groups.map(group => group.querySelector('.v3-activity-title')?.textContent)).toEqual(['Edited Headline', 'Fit to box · Removed element']);
    expect(groups[0].querySelector('.v3-activity-fold')?.textContent).toContain('Made 2 quick edits(1 discarded)');
  });

  it('TC-02 Chats hides quick edits; Quick edits hides chats', async () => {
    await openHistory();
    await act(async () => tab('Chats').click());
    expect(node.querySelector('.v3-activity')).toBeNull();
    expect(node.textContent).toContain('Sold version');
    await act(async () => tab('Quick edits').click()); await flush();
    expect(node.querySelector('.v3-activity')).not.toBeNull();
    expect(node.querySelector('.v3-assistant-history-group')).toBeNull();
  });

  it('TC-03 Locate selects the element; a removed element cannot be located or repeated', async () => {
    await openHistory();
    await act(async () => find('Locate Headline')!.click());
    expect(useCanvasStore.getState().selectedElementIds).toEqual(['el-headline']);
    await act(async () => (node.querySelectorAll<HTMLButtonElement>('.v3-activity-fold')[1]).click());
    expect(find('Locate Removed element')!.disabled).toBe(true);
    expect(find('Again: Fit to box on Removed element')!.disabled).toBe(true);
  });

  it('TC-04 Chat ↗ starts a new chat with the element selected and the action in the box', async () => {
    await openHistory();
    await act(async () => find('Chat about Shorter on Headline')!.click()); await flush();
    expect(node.querySelector('.v3-assistant-history')).toBeNull();
    expect(input().value).toBe('Shorter');
    expect(useCanvasStore.getState().selectedElementIds).toEqual(['el-headline']);
  });
});

// US-EDIT-060 (board C2-5): an Ask continued here opens its copied conversation from the server, with the element's
// @ chip (and any words that reached beyond it) in the composer, the copied wording result previewing on the canvas
// on the option the Ask showed. Nothing is sent and no run starts.
describe('US-EDIT-060 Ask handoff', () => {
  const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const VARIANTS = ['Refined 3 BHK by the park', 'Premium park-side 3 BHK'];
  const result = { kind: 'element-patches', variants: VARIANTS.map((content, i) => ({ name: `Option ${i + 1}`, patches: [{ id: 'el-headline', patch: { content } }] })) };
  beforeEach(() => {
    const headline = { ...createTextElement(10, 10, 'Spacious 3 BHK home near the park'), id: 'el-headline', name: 'Headline' };
    useCanvasStore.setState({ elements: [headline] as never, selectedElementIds: [], history: { past: [], future: [] } });
    fetchMock.mockImplementation(async (u: unknown, init?: RequestInit) => {
      const url = String(u);
      if (isQuotaUrl(u)) return quotaResponse();
      if (url.includes('/assistant/conversations/c_handoff0001') && (init?.method ?? 'GET') === 'GET') return json({
        id: 'c_handoff0001', title: 'Make it premium', designId: 'd1', updatedAt: '', messageCount: 2, currentLeafId: 'ho_1', surface: 'panel', status: 'open', anchor: null, continuedInId: null,
        messages: [
          { id: 'ho_0', parentId: null, role: 'user', parts: [{ type: 'text', text: 'Make it premium' }], request: null, runId: null, meta: { from: 'm_1', message: { createdAt: '2026-12-04T10:00:00.000Z' } }, createdAt: '2026-12-04T10:00:00.000Z' },
          { id: 'ho_1', parentId: 'ho_0', role: 'assistant', parts: [{ type: 'tool-call', toolCallId: 't1', toolName: 'rewrite-text', args: {}, argsText: '{}', result }], request: null, runId: 'run-ask', meta: { from: 'm_2' }, createdAt: '2026-12-04T10:00:01.000Z' },
        ],
      });
      if (url.includes('/assistant/conversations')) return json([]);
      return sse([{ type: 'done' }]);
    });
  });

  it('TC-HO-01 opens the copied thread with the @ chip, previews the option the Ask showed, sends nothing', async () => {
    await act(async () => requestAssistantHandoff({ conversationId: 'c_handoff0001', title: 'Make it premium', mention: { id: 'el-headline', label: 'Headline', role: 'target' }, variantIndex: 1 }));
    await flush(); await act(async () => { await new Promise(r => setTimeout(r, 200)); }); await flush();
    expect(useV3Assistant.getState().handoff).toBeNull();
    expect(useV3Assistant.getState().activeId).toBe('c_handoff0001');
    expect(node.textContent).toContain('Make it premium');
    expect(node.textContent).not.toContain("This isn't available yet");
    expect(input().value).toBe('@Headline ');
    expect(node.textContent).toContain('@Headline');
    expect(useV3DesignPreview.getState().variants).toHaveLength(2);
    expect(useV3DesignPreview.getState().variantIndex).toBe(1);
    expect(posts().filter(([u]) => String(u).endsWith('/assistant/runs'))).toHaveLength(0);
  });

  it('TC-HO-02 words that reached beyond the element wait in the composer, unsent', async () => {
    await act(async () => requestAssistantHandoff({ conversationId: 'c_handoff0001', title: 'Make it premium', mention: { id: 'el-headline', label: 'Headline', role: 'reference' }, draft: 'Also make the whole poster feel warmer.' }));
    await flush();
    expect(input().value).toBe('@Headline Also make the whole poster feel warmer.');
    expect(posts().filter(([u]) => String(u).endsWith('/assistant/runs'))).toHaveLength(0);
  });
});

// US-EDIT-082 — live progress: steps show as they arrive, with a Working timer, then fold into one Done line.
describe('US-EDIT-082 live progress', () => {
  const controlled = () => {
    let push: (event: object) => void = () => {};
    let end: () => void = () => {};
    const response = new Response(new ReadableStream({
      start(c) { const enc = new TextEncoder(); push = e => c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); end = () => c.close(); },
    }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
    return { response, push: (e: object) => push(e), end: () => end() };
  };
  const stepTexts = () => Array.from(node.querySelectorAll('.v3-assistant-steps li')).map(li => li.textContent?.trim());

  it('TC-EDIT-082-01 each step shows before the run ends, with a Working timer that counts up', async () => {
    const stream = controlled();
    fetchMock.mockImplementation(async (u: unknown) => (isQuotaUrl(u) ? quotaResponse() : stream.response));
    type('Make it warmer'); send(); await flush();
    stream.push({ type: 'step', label: 'Reading your request' }); await flush();
    expect(stepTexts()).toEqual(['Reading your request']);
    expect(node.querySelector('.v3-assistant-working')?.textContent).toMatch(/^Working · \d+s$/);
    stream.push({ type: 'step', label: 'Picking a palette' }); await flush();
    expect(stepTexts()).toEqual(['Reading your request', 'Picking a palette']);
    expect(node.querySelector('.v3-assistant-steps li[data-working] .v3-assistant-spinner')).not.toBeNull();
    stream.push({ type: 'text', text: 'Here is a warmer take' }); stream.push({ type: 'done', modelCalls: 1 }); stream.end(); await flush();
    expect(node.querySelector('.v3-assistant-working')).toBeNull();
    expect(node.querySelector('.v3-assistant-steps-done summary')?.textContent).toMatch(/^Done · 2 steps · \d+s · 1 AI request$/);
  });

  it('TC-EDIT-082-02 the Done line counts model calls from the done event; none reads "no AI request"', async () => {
    fetchMock.mockImplementation(async (u: unknown) => (isQuotaUrl(u) ? quotaResponse() : sse([
      { type: 'step', label: 'Reading your request' }, { type: 'step', label: 'Finding templates' }, { type: 'step', label: 'Picking three' },
      { type: 'text', text: 'Here are three' }, { type: 'done', modelCalls: 0 }])));
    type('Design ideas please'); send(); await flush();
    expect(node.querySelector('.v3-assistant-steps-done summary')?.textContent).toMatch(/^Done · 3 steps · \d+s · no AI request$/);
  });

  it('TC-EDIT-082-03 "Reading your request" is shown once even if the server repeats it', async () => {
    fetchMock.mockImplementation(async (u: unknown) => (isQuotaUrl(u) ? quotaResponse() : sse([
      { type: 'step', label: 'Reading your request' }, { type: 'step', label: 'Reading your request' }, { type: 'step', label: 'Writing' },
      { type: 'text', text: 'Done' }, { type: 'done' }])));
    type('Make it warmer'); send(); await flush();
    const labels = Array.from(node.querySelectorAll('.v3-assistant-steps li')).map(li => li.textContent?.trim());
    expect(labels.filter(label => label === 'Reading your request')).toHaveLength(1);
  });

  it('TC-EDIT-082-05 an error mid-run stops the timer and shows no Done line', async () => {
    fetchMock.mockImplementation(async (u: unknown) => (isQuotaUrl(u) ? quotaResponse() : sse([
      { type: 'step', label: 'Reading your request' }, { type: 'error', code: 'internal', message: 'Something went wrong. Try again.' }, { type: 'done' }])));
    type('Make it warmer'); send(); await flush();
    expect(node.querySelector('.v3-assistant-working')).toBeNull();
    expect(node.querySelector('.v3-assistant-steps-done')).toBeNull();
    expect(node.querySelector('.v3-assistant-failed')?.textContent).toContain("Didn't finish");
  });

  it('TC-EDIT-082-04 an unsupported request offers what the Assistant can do, with Export for posting', async () => {
    fetchMock.mockImplementation(async (u: unknown) => (isQuotaUrl(u) ? quotaResponse() : sse([
      { type: 'step', label: 'Reading your request' }, { type: 'error', code: 'unsupported', message: "I can't do that yet." }, { type: 'done' }])));
    type('Post this to Instagram'); send(); await flush();
    expect(node.textContent).toContain("I can't do that yet.");
    expect(node.textContent).not.toContain("I can't do that here yet.");
    const offers = Array.from(node.querySelectorAll('.v3-assistant-cant button')).map(b => b.textContent?.trim());
    expect(offers).toEqual(['Check before I send', 'Design ideas', 'Make a version', 'Export']);
  });
});

// US-EDIT-086 AC4 — a pressed action reads as an action line; its result has no avatar bubble. Typed chat keeps the bubble.
describe('US-EDIT-086 actions, not chat', () => {
  it('TC-EDIT-086-04 a card press is an action line with a result card; a typed message stays a chat bubble', async () => {
    fetchMock.mockImplementation(async (u: unknown) => (isQuotaUrl(u) ? quotaResponse() : sse([
      { type: 'step', label: 'Reading your request' }, { type: 'result', actionId: 'design-ideas', data: { kind: 'design-ideas', templates: [], assumed: 'x' } }, { type: 'done', modelCalls: 0 }])));
    await act(async () => find('Design ideas from my listing')!.click());
    await flush();
    const user = node.querySelector('.v3-assistant-user');
    expect(user?.classList.contains('v3-assistant-user--action')).toBe(true);
    expect(user?.textContent).toContain('Design ideas from my listing');
    const message = node.querySelector('.v3-assistant-message');
    expect(message?.hasAttribute('data-action-result')).toBe(true);
    expect(message?.querySelector('.v3-assistant-mark')).toBeNull();

    fetchMock.mockImplementation(async (u: unknown) => (isQuotaUrl(u) ? quotaResponse() : sse([{ type: 'step', label: 'Reading your request' }, { type: 'text', text: 'Sure' }, { type: 'done', modelCalls: 1 }])));
    type('Make it warmer'); send(); await flush();
    const users = Array.from(node.querySelectorAll('.v3-assistant-user'));
    expect(users.at(-1)?.classList.contains('v3-assistant-user--action')).toBe(false);
    const messages = Array.from(node.querySelectorAll('.v3-assistant-message'));
    expect(messages.at(-1)?.querySelector('.v3-assistant-mark')).not.toBeNull();
  });
});
