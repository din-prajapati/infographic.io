// US-EDIT-059 T4 (board C2-5) — the ask card: a typed request runs on the element with surface `ask` and previews on the
// canvas; ‹ › flip; hold B shows before; a reply refines from the option on the canvas; Bolder is local; Keep applies
// and marks kept; Discard marks discarded; Esc closes and the Ask stays (typed words are kept as written); a request
// beyond the element offers "Only the Headline"; a paid request waits for one confirm.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ASSISTANT_CREDITS } from '@shared/assistant';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ElementPreview } from '../../../../../hooks/useV3ElementPreview';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { CREDITS_KEY } from '../../../../../hooks/useAssistantQuota';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { getAsk, resetAsks, setAskDesign, useV3Asks } from '../asks/askStore';
import { setAskTransport } from '../asks/askSync';
import { askOnElement } from '../asks/askEntry';
import { AskLayer } from '../asks/AskLayer';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const ORIGINAL = 'Spacious 3 BHK home near the park';
const VARIANTS = ['Refined 3 BHK by the park', 'Premium park-side 3 BHK', 'Quiet luxury by the park'];
let node: HTMLDivElement, root: Root, client: QueryClient, fetchMock: ReturnType<typeof vi.fn>;
let api: { create: ReturnType<typeof vi.fn>; append: ReturnType<typeof vi.fn>; patch: ReturnType<typeof vi.fn> };
const headline = { ...createTextElement(100, 100, ORIGINAL), id: 'headline', name: 'Headline', fontWeight: 400 };
const result = (contents = VARIANTS) => ({ type: 'result', actionId: 'rewrite-text', data: { kind: 'element-patches', variants: contents.map((content, i) => ({ name: `Option ${i + 1}`, patches: [{ id: 'headline', patch: { content } }] })) } });
const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const runs = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/assistant/runs')).map(([, init]) => JSON.parse(String((init as RequestInit).body)));
const card = () => document.querySelector<HTMLElement>('[data-v3-ask-card]');
const btn = (label: string) => Array.from(card()?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(b => b.getAttribute('aria-label') === label || b.textContent?.replace(/⏎/g, '').trim() === label);
const click = async (el: Element | undefined) => { await act(async () => { (el as HTMLElement).click(); }); await flush(); };
const reply = () => card()!.querySelector<HTMLInputElement>('input[aria-label="Reply to refine"]')!;
const type = async (text: string) => {
  const input = reply();
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, text); input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const submit = async () => { await act(async () => { reply().form!.requestSubmit(); }); await flush(); };
const key = (target: Element, k: string, kind: 'keydown' | 'keyup' = 'keydown') => act(() => { target.dispatchEvent(new KeyboardEvent(kind, { key: k, bubbles: true, cancelable: true })); });
const preview = () => useV3ElementPreview.getState().preview?.patch;
const content = () => (useCanvasStore.getState().elements[0] as typeof headline).content;
const askId = () => useV3Asks.getState().asks[0].id;
const table = ASSISTANT_CREDITS as unknown as Record<string, number>;
const freeRewrite = table['rewrite-text'];

beforeEach(async () => {
  resetAsks();
  setAskDesign('d1');
  api = { create: vi.fn().mockResolvedValue({}), append: vi.fn().mockResolvedValue({}), patch: vi.fn().mockResolvedValue({}) };
  setAskTransport(api);
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: {}, detached: [] } }));
  fetchMock = vi.fn(async () => sse([{ type: 'meta', runId: 'run-1' }, result(), { type: 'done' }]));
  vi.stubGlobal('fetch', fetchMock);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useCanvasStore.setState({ elements: [headline] as never, selectedElementIds: ['headline'], history: { past: [], future: [] } });
  node = document.createElement('div'); node.className = 'v3-editor'; document.body.append(node); root = createRoot(node);
  act(() => root.render(<QueryClientProvider client={client}><AskLayer zoom={1} /></QueryClientProvider>));
  await act(async () => { askOnElement('headline'); });
  await flush();
});
afterEach(() => {
  table['rewrite-text'] = freeRewrite;
  act(() => root.unmount()); node.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals();
  useV3ElementPreview.setState({ preview: null });
});

describe('ask card', () => {
  it('AC2: shows the header, chips, reply box and footer; nothing runs until asked', () => {
    expect(card()?.getAttribute('aria-label')).toBe('Ask about Headline');
    expect(card()!.querySelector('.v3-ask-head')?.textContent).toContain('@Headline');
    expect(card()!.querySelector('.v3-ask-head')?.textContent).toContain('text · wording only');
    expect(Array.from(card()!.querySelectorAll('[aria-label="Refine"] > button, [aria-label="Refine"] .v3-ask-menu-anchor > button')).map(b => b.textContent)).toEqual(['Shorter', 'Bolder', 'Translate']);
    expect(card()!.querySelector('.v3-ask-foot')?.textContent).toContain('Esc closes · ask stays');
    expect(btn('Keep')?.disabled).toBe(true);
    expect(runs()).toHaveLength(0);
  });

  it('AC3: a typed request runs on the element with surface ask and previews; ‹ › flip; hold B shows before', async () => {
    await type('Make it feel more premium, under 6 words'); await submit();
    expect(runs()).toHaveLength(1);
    expect(runs()[0]).toMatchObject({ surface: 'ask', designId: 'd1', request: { kind: 'message', text: 'Make it feel more premium, under 6 words', sourceText: ORIGINAL }, selection: [{ id: 'headline', type: 'text' }] });
    expect(preview()).toEqual({ content: VARIANTS[0] });
    expect(card()!.textContent).toContain('Buildographic · changed wording only · free');
    expect(card()!.textContent).toContain('Option 1 of 3');
    expect(card()!.textContent).toContain('Previewing on canvas');
    await click(btn('Next option'));
    expect(preview()).toEqual({ content: VARIANTS[1] });
    const next = btn('Next option')!;
    key(next, 'ArrowLeft');
    expect(preview()).toEqual({ content: VARIANTS[0] });
    key(next, 'b');
    await flush();
    expect(preview()).toBeUndefined();
    key(next, 'b', 'keyup');
    await flush();
    expect(preview()).toEqual({ content: VARIANTS[0] });
    expect(content()).toBe(ORIGINAL);
  });

  it('AC4: a reply refines from the option on the canvas; messages are stored in order with the run linked', async () => {
    await type('premium'); await submit();
    await click(btn('Next option'));
    fetchMock.mockImplementation(async () => sse([{ type: 'meta', runId: 'run-2' }, result(['Warm 3 BHK by the park']), { type: 'done' }]));
    await type('warmer'); await submit();
    expect(runs()[1].request).toMatchObject({ kind: 'message', text: 'warmer', sourceText: VARIANTS[1] });
    expect(preview()).toEqual({ content: 'Warm 3 BHK by the park' });
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(api.create.mock.calls[0][0]).toMatchObject({ surface: 'ask', anchor: { elementId: 'headline' } });
    expect(api.append.mock.calls.map(call => [call[1].role, call[1].runId ?? null])).toEqual([['user', null], ['assistant', 'run-1'], ['user', null], ['assistant', 'run-2']]);
  });

  it('AC4: Shorter and Translate are wording changes on this element; Bolder is a local weight step with no run', async () => {
    await click(btn('Shorter'));
    expect(runs()[0].request).toEqual({ kind: 'action', actionId: 'rewrite-text', args: { targetId: 'headline', sourceText: ORIGINAL, tone: 'shorter' } });
    await click(btn('Translate'));
    await click(Array.from(card()!.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).find(b => b.textContent === 'हिन्दी'));
    expect(runs()[1].request.args.tone).toBe('translate:हिन्दी');
    await click(btn('Bolder'));
    expect(runs()).toHaveLength(2);
    expect(preview()).toEqual({ content: VARIANTS[0], fontWeight: 500 });
    expect(card()!.textContent).toContain('changed weight only · free');
    // US-EDIT-061: stored as an element-patches result with no run, so the panel can preview it after a handoff.
    const step = api.append.mock.calls.map(call => call[1]).filter(body => body.role === 'assistant').at(-1);
    expect(step.runId).toBeUndefined();
    expect(step.parts[0]).toMatchObject({ type: 'tool-call', toolName: 'rewrite-text', result: { kind: 'element-patches', variants: [{ name: 'Bolder', patches: [{ id: 'headline', patch: { content: VARIANTS[0], fontWeight: 500 } }] }] } });
    expect(card()!.textContent).toContain('weight 500');
  });

  it('AC5: Keep applies the option as one undo step, marks the Ask kept and closes the card', async () => {
    await type('premium'); await submit();
    await click(btn('Next option'));
    await click(card()!.querySelector('.v3-ask-keep')!);
    expect(content()).toBe(VARIANTS[1]);
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    expect(getAsk(askId())?.status).toBe('kept');
    expect(card()).toBeNull();
    expect(api.patch).toHaveBeenCalledWith(askId(), { status: 'kept' });
  });

  it('AC5: Enter in an empty reply box keeps', async () => {
    await type('premium'); await submit();
    key(reply(), 'Enter');
    await flush();
    expect(content()).toBe(VARIANTS[0]);
  });

  it('AC5: Discard removes the preview and marks the Ask discarded; its marker goes', async () => {
    await type('premium'); await submit();
    await click(btn('Discard'));
    expect(preview()).toBeUndefined();
    expect(content()).toBe(ORIGINAL);
    expect(getAsk(askId())?.status).toBe('discarded');
    expect(document.querySelector('.v3-ask-marker')).toBeNull();
    expect(api.patch).toHaveBeenCalledWith(askId(), { status: 'discarded' });
  });

  it('AC5: Esc closes the card and removes the preview; the Ask stays and reopens with its preview', async () => {
    await type('premium'); await submit();
    key(reply(), 'Escape'); await flush();
    expect(card()).toBeNull();
    expect(preview()).toBeUndefined();
    expect(getAsk(askId())?.status).toBe('open');
    await click(document.querySelector('.v3-ask-marker')!);
    expect(card()).not.toBeNull();
    expect(preview()).toEqual({ content: VARIANTS[0] });
  });

  it('AC5: words typed but not sent are kept as Written, not run', async () => {
    await type('Make it warmer');
    await click(btn('Close ask'));
    const ask = getAsk(askId())!;
    expect(ask.messages.map(m => [m.role, m.content])).toEqual([['user', [{ type: 'text', text: 'Make it warmer' }]]]);
    expect(document.querySelector('.v3-ask-marker')?.getAttribute('data-ask-state')).toBe('written');
    expect(runs()).toHaveLength(0);
    expect(api.append).toHaveBeenCalledTimes(1);
  });

  it('AC6: a request beyond the element runs nothing on it and offers Only the Headline', async () => {
    fetchMock.mockImplementation(async () => sse([{ type: 'meta', runId: 'run-h' }, { type: 'handover', text: 'Also make the whole poster feel warmer.' }, { type: 'done' }]));
    await type('Also make the whole poster feel warmer.'); await submit();
    expect(preview()).toBeUndefined();
    expect(card()!.textContent).toContain('That changes more than the Headline. The Assistant can plan it across the design.');
    fetchMock.mockImplementation(async () => sse([result(['Warm, refined 3 BHK by the park']), { type: 'done' }]));
    await click(btn('Only the Headline'));
    expect(runs()[1].request).toEqual({ kind: 'action', actionId: 'rewrite-text', args: { targetId: 'headline', sourceText: ORIGINAL, instruction: 'Also make the whole poster feel warmer.' } });
    expect(preview()).toEqual({ content: 'Warm, refined 3 BHK by the park' });
  });

  it('a failed run shows an error and previews nothing', async () => {
    fetchMock.mockImplementation(async () => sse([{ type: 'error', code: 'internal', message: 'x' }, { type: 'done' }]));
    await type('premium'); await submit();
    expect(card()!.querySelector('[role="alert"]')?.textContent).toBe("Couldn't change this — try again");
    expect(preview()).toBeUndefined();
  });

  it('AC9: a paid request shows the confirm (cost only) and sends nothing until Run; Cancel sends nothing', async () => {
    table['rewrite-text'] = 5;
    // Contract change (US-PAY-129 AC2): the confirm reads the credit balance and shows the balance after the action.
    client.setQueryData(CREDITS_KEY, { remaining: 12, granted: 50, used: 38, cycleEnd: '2026-12-20T06:00:00.000Z' });
    await click(btn('Shorter'));
    expect(runs()).toHaveLength(0);
    const bar = card()!.querySelector('.v3-preview-bar')!;
    expect(bar.textContent).toContain('Uses 5 · 7 left');
    await click(Array.from(bar.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Cancel'));
    expect(card()!.querySelector('.v3-preview-bar')).toBeNull();
    expect(runs()).toHaveLength(0);
    await click(btn('Shorter'));
    await click(Array.from(card()!.querySelectorAll<HTMLButtonElement>('.v3-preview-bar button')).find(b => b.textContent?.startsWith('Run')));
    expect(runs()).toHaveLength(1);
    expect(preview()).toEqual({ content: VARIANTS[0] });
    expect(card()!.textContent).toContain('changed wording only · 5 credits');
  });

  it('a linked fact offers style only: no Shorter or Translate', async () => {
    useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: { headline: { slot: 'property.name' } } } }));
    await click(btn('Close ask'));
    await act(async () => { askOnElement('headline'); }); await flush();
    expect(card()!.querySelector('.v3-ask-head')?.textContent).toContain('style only');
    expect(btn('Shorter')).toBeUndefined();
    expect(btn('Translate')).toBeUndefined();
    expect(btn('Bolder')).toBeDefined();
  });

  it('selecting another element closes the card; the Ask stays', async () => {
    await type('premium'); await submit();
    await act(async () => { useCanvasStore.setState({ selectedElementIds: [] }); }); await flush();
    expect(card()).toBeNull();
    expect(getAsk(askId())?.status).toBe('open');
  });
});
