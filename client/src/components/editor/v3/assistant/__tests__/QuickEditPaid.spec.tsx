// US-EDIT-058 (board C2-3) — a paid Quick edit option asks once before it runs. No paid option ships yet, so these
// tests make `rewrite-text` a stub paid action by changing its entry in ASSISTANT_CREDITS for the test only.
//  * Choosing it opens the floating bar as a quote: "Uses N credits", Run (focused) and Cancel. Nothing is sent.
//  * Run sends exactly one request and the result previews with Keep / Discard; Cancel and Esc send nothing.
//  * A cost above two designs adds "about N designs' worth".
//  * Contract change (US-PAY-129): with a known balance the quote reads "Uses N · M left"; when the balance can't cover
//    it, or after a 402, "Out of credits · refills on <date> · See plans" replaces Run; free options still run.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { V3ElementToolbar } from '../../V3ElementToolbar';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ElementPreview } from '../../../../../hooks/useV3ElementPreview';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { resetAssistantSession } from '../../../../../hooks/useV3Assistant';
import { CREDITS_KEY, resetOutOfCredits } from '../../../../../hooks/useAssistantQuota';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { ASSISTANT_CREDITS } from '@shared/assistant';
import { resetToolbarMode } from '../quick-edit/toolbarMode';

vi.mock('../../../../../lib/v3MediaUpload', () => ({ uploadV3Image: vi.fn() }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>, client: QueryClient;
let element: ReturnType<typeof createTextElement>;
const ORIGINAL = 'Spacious 3 BHK home near the park';
const VARIANTS = ['Bright 3 BHK by the park', 'Premium 3 BHK, park-facing'];
const result = () => ({ type: 'result', actionId: 'rewrite-text', data: { kind: 'element-patches', variants: VARIANTS.map((content, i) => ({ name: `Option ${i + 1}`, patches: [{ id: element.id, patch: { content } }] })) } });

const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const posts = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST');
const bar = () => document.querySelector<HTMLElement>('[data-v3-quick-edit]');
const button = (label: string) => Array.from(bar()?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(b => b.getAttribute('aria-label') === label || b.textContent?.replace(/⏎|Esc/g, '').trim() === label);
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); };
const chip = (label: string) => Array.from(document.querySelectorAll<HTMLButtonElement>('[data-v3-ai-bar] .v3-ai-chip')).find(b => b.firstChild?.textContent === label);
// At jsdom's toolbar width one top action fits; other options come from ⋯ All AI actions.
const fromMenu = async (label: string) => {
  if (!document.querySelector('[role="menu"][aria-label="All AI actions"]')) await click(document.querySelector('button[aria-label="All AI actions"]')!);
  await click(Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(i => i.firstChild?.textContent === label)!);
  await flush();
};
const openAi = async () => { await click(node.querySelector('[role="radiogroup"][aria-label="Toolbar mode"] [role="radio"]:last-child')!); };
const escape = (target: Element) => act(() => { target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
// Contract change (US-PAY-129): the quote reads the credit balance (GET /usage/credits), not the designs quota.
// The refill date must stay in the future: a past one is not shown, and the hard-coded 2026-12-20 expired on that day.
const setQuota = (remaining: number, limit = 50) => client.setQueryData(CREDITS_KEY, { remaining, granted: limit, used: limit - remaining, cycleEnd: '2099-12-20T06:00:00.000Z' });
const mount = () => act(() => root.render(<QueryClientProvider client={client}><V3ElementToolbar element={element} onEditImage={() => {}} /></QueryClientProvider>));

const table = ASSISTANT_CREDITS as unknown as Record<string, number>;
const original = table['rewrite-text'];
const paid = (credits: number) => { table['rewrite-text'] = credits; };

beforeEach(() => {
  resetAssistantSession();
  resetOutOfCredits();
  resetToolbarMode();
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: {} } }));
  fetchMock = vi.fn(async () => sse([result(), { type: 'done' }]));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  element = createTextElement(100, 100, ORIGINAL);
  useCanvasStore.setState({ elements: [element], selectedElementIds: [element.id], history: { past: [], future: [] } });
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
});
afterEach(() => {
  table['rewrite-text'] = original;
  act(() => root.unmount()); node.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals();
  useV3ElementPreview.setState({ preview: null });
});

describe('US-EDIT-058 paid confirm (stub paid option)', () => {
  it('AC2: a paid option opens the quote with its cost, Run focused and Cancel, and sends nothing', async () => {
    paid(5); setQuota(12); mount(); await openAi();
    await click(chip('Shorter')!); await flush();
    expect(bar()!.classList.contains('v3-preview-bar--confirm')).toBe(true);
    expect(bar()!.textContent).toContain('Shorter');
    // Contract change (US-PAY-129 AC2): with a known balance the quote shows the cost and the balance after it.
    expect(bar()!.querySelector('.v3-preview-cost')!.textContent).toBe('Uses 5 · 7 left');
    expect(document.activeElement).toBe(button('Shorter'));
    expect(button('Cancel')).toBeTruthy();
    // No designs' worth for a small cost.
    expect(bar()!.textContent).not.toMatch(/12|→|designs' worth/);
    expect(posts()).toHaveLength(0);
  });

  it('AC2: Run sends exactly one request and the result previews with Keep', async () => {
    paid(5); setQuota(12); mount(); await openAi();
    await click(chip('Shorter')!); await flush();
    await click(button('Shorter')!); await flush();
    expect(posts()).toHaveLength(1);
    expect(JSON.parse((posts()[0][1] as RequestInit).body as string).request).toMatchObject({ kind: 'action', actionId: 'rewrite-text', args: { tone: 'shorter' } });
    expect(button('Keep')).toBeTruthy();
    expect(useV3ElementPreview.getState().preview).not.toBeNull();
  });

  it('AC2: Cancel and Esc close the quote and send nothing', async () => {
    paid(5); setQuota(12); mount(); await openAi();
    await click(chip('Shorter')!); await flush();
    await click(button('Cancel')!);
    expect(bar()).toBeNull();
    await fromMenu('More premium');
    await escape(button('More premium')!);
    expect(bar()).toBeNull();
    expect(posts()).toHaveLength(0);
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: ORIGINAL });
  });

  it('AC3: a cost above two designs reads in designs', async () => {
    paid(85); setQuota(12); mount(); await openAi();
    await click(chip('Shorter')!); await flush();
    expect(bar()!.querySelector('.v3-preview-cost')!.textContent).toBe('Uses 85 credits');
    expect(bar()!.textContent).toContain("about 8 designs' worth");
  });

  it('AC4: with 0 left the quote offers See plans instead of Run', async () => {
    paid(5); setQuota(0); mount(); await openAi();
    await click(chip('Shorter')!); await flush();
    const link = bar()!.querySelector<HTMLAnchorElement>('a.v3-preview-plans')!;
    // Contract change (US-PAY-129 AC3): the blocked quote says when credits refill.
    expect(link.textContent).toBe('Out of credits · refills on 20 Dec · See plans');
    expect(link.getAttribute('href')).toBe('/pricing');
    expect(button('Shorter')).toBeUndefined();
    expect(posts()).toHaveLength(0);
  });

  it('US-PAY-129 TC-PAY-129-02: a 402 out_of_credits brings the quote back blocked; free options still run', async () => {
    paid(5); setQuota(12); mount(); await openAi();
    fetchMock.mockImplementationOnce(async () => new Response(JSON.stringify({ code: 'out_of_credits', remaining: 4, needed: 5, resetsAt: '2099-12-20T06:00:00.000Z' }), { status: 402, headers: { 'Content-Type': 'application/json' } }));
    await click(chip('Shorter')!); await flush();
    await click(button('Shorter')!); await flush();
    const link = bar()!.querySelector<HTMLAnchorElement>('a.v3-preview-plans')!;
    expect(link.textContent).toBe('Out of credits · refills on 20 Dec · See plans');
    expect(link.getAttribute('href')).toBe('/pricing');
    expect(button('Shorter')).toBeUndefined();
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: ORIGINAL });
    // A free option is not blocked by being out of credits.
    paid(0);
    await click(button('Cancel')!);
    await click(chip('Shorter')!); await flush();
    expect(button('Keep')).toBeTruthy();
  });

  it('AC4: an unknown allowance blocks nothing', async () => {
    paid(5); mount(); await openAi();
    await click(chip('Shorter')!); await flush();
    expect(button('Shorter')).toBeTruthy();
    expect(bar()!.querySelector('a.v3-preview-plans')).toBeNull();
  });

  it('AC5: a free option still runs at once, even with 0 left', async () => {
    setQuota(0); mount(); await openAi();
    await click(chip('Shorter')!); await flush();
    expect(posts()).toHaveLength(1);
    expect(bar()!.classList.contains('v3-preview-bar--confirm')).toBe(false);
    expect(button('Keep')).toBeTruthy();
  });

  it('opening a quote is the next action: an open preview is kept as one undo step', async () => {
    setQuota(12); mount(); await openAi();
    await click(chip('Shorter')!); await flush();
    expect(button('Keep')).toBeTruthy();
    paid(5);
    await fromMenu('More premium');
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: VARIANTS[0] });
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    expect(bar()!.classList.contains('v3-preview-bar--confirm')).toBe(true);
    expect(posts()).toHaveLength(1);
  });
});
