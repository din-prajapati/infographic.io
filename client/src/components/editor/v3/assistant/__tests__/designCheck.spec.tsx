// US-EDIT-081 — "Check before you send" in the panel: the start card's request, the answer, the canvas dots, the fixes,
// the handled count, Review & export running the check first, and the failure path.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DesignCheckResultData } from '@shared/assistant';
import { V3AssistantPanel } from '../V3AssistantPanel';
import { CheckDots } from '../CheckDots';
import { CHECK_BEFORE_EXPORT_EVENT, OPEN_EXPORT_REVIEW_EVENT, buildCheckArgs, isPriceSmall, useDesignCheck } from '../designCheck';
import { openAssistant, resetAssistantSession } from '../../../../../hooks/useV3Assistant';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>, errors: ReturnType<typeof vi.spyOn>;
let runResponse: () => Response;
const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const flush = async () => { for (let i = 0; i < 14; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const posts = () => fetchMock.mock.calls.filter(([u, init]) => (init as RequestInit | undefined)?.method === 'POST' && String(u).includes('/runs'));
const bodyOf = (i: number) => JSON.parse((posts()[i][1] as RequestInit).body as string);
const buttons = () => Array.from(node.querySelectorAll('button'));
const find = (label: string) => buttons().find(b => b.textContent?.trim().startsWith(label)) as HTMLButtonElement | undefined;
const click = (button: HTMLButtonElement | undefined) => act(() => { expect(button).toBeDefined(); button!.click(); });
const credits = () => new Response(JSON.stringify({ organizationId: 'o1', planTier: 'FREE', granted: 30, used: 0, remaining: 30, cycleStart: '2026-11-20T06:00:00.000Z', cycleEnd: '2026-12-20T06:00:00.000Z' }),
  { status: 200, headers: { 'Content-Type': 'application/json' } });

const text = (id: string, slot: string | undefined, content: string, fontSize: number) => ({ ...createTextElement(10, 20, content), id, name: id, ...(slot ? { slot } : {}), fontSize });
const ELEMENTS = [
  text('headline', 'property.headline', 'Sunrise Residency', 72),
  text('price', 'property.price', '₹1.5 Cr', 28),
  text('phone', 'agent.phone', '[Phone]', 24),
];
const RESULT: DesignCheckResultData = {
  kind: 'design-check', matched: ['rera', 'address'], found: 3, worded: false,
  problems: [
    { n: 1, code: 'wrong-fact', group: 'fact', fact: 'price', elementId: 'price', listingValue: '₹1.2 Cr', found: '₹1.5 Cr', title: "The price doesn't match your listing", text: 'The design shows "₹1.5 Cr", but your listing has ₹1.2 Cr.', fix: 'use-listing-value' },
    { n: 2, code: 'placeholder-text', group: 'placeholder', elementId: 'phone', title: 'The phone is still a placeholder', text: '"[Phone]" was never filled in.', fix: 'open-agent' },
    { n: 3, code: 'small-price', group: 'layout', elementId: 'price', title: 'The price is hard to find', text: 'It is under half the size of the headline.', fix: 'price-stand-out' },
  ],
  looked: { listing: 'Listing: Sunrise Residency · 3 BHK · ₹1.2 Cr · for sale', design: 'Design: 3 elements · 1080 × 1920', checks: 'Export checks: 1 placeholder', notUsed: 'Not used: photos (none on the design)' },
};
const checkReply = (data: DesignCheckResultData = RESULT) => sse([
  { type: 'step', label: 'Reading your request' }, { type: 'step', label: 'Checking listing facts: price, RERA, address, phone' },
  { type: 'result', actionId: 'check-design', data }, { type: 'done', modelCalls: data.problems.length ? 1 : 0 }]);
const CLEAN: DesignCheckResultData = { ...RESULT, matched: ['price', 'rera', 'address', 'phone'], problems: [], found: 0 };
let onOpenPanel: ReturnType<typeof vi.fn>;
let exportOpened: number;
const countExport = () => { exportOpened += 1; };

beforeEach(() => {
  resetAssistantSession(); openAssistant();
  useDesignCheck.getState().clear();
  useCanvasStore.setState({ elements: ELEMENTS.map(element => ({ ...element })), selectedElementIds: [], history: { past: [], future: [] } } as never);
  runResponse = () => checkReply();
  fetchMock = vi.fn(async (u: unknown) => (String(u).includes('/usage/credits') ? credits() : runResponse()));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  Element.prototype.scrollTo = Element.prototype.scrollTo ?? (() => {});
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  exportOpened = 0;
  window.addEventListener(OPEN_EXPORT_REVIEW_EVENT, countExport);
  onOpenPanel = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
  act(() => root.render(<QueryClientProvider client={client}>
    <div data-canvas-container><CheckDots zoom={0.5} /></div>
    <V3AssistantPanel designId="d1" propertyId="p1" listingName="Sunrise Residency" photoCount={3} emptyCanvas={false} onPickTemplate={vi.fn()} onOpenPanel={onOpenPanel} />
  </QueryClientProvider>));
});
afterEach(() => {
  act(() => root.unmount()); node.remove(); vi.unstubAllGlobals(); errors.mockRestore(); resetAssistantSession();
  window.removeEventListener(OPEN_EXPORT_REVIEW_EVENT, countExport);
  useDesignCheck.getState().clear();
});

const dots = () => Array.from(node.querySelectorAll<HTMLElement>('.v3-check-dot')).map(dot => [dot.textContent, dot.dataset.elementId]);
const runCheck = async () => { await click(find('Check before you send')); await flush(); };

describe('US-EDIT-081 check before you send', () => {
  it('TC-EDIT-081-01 the start card comes first and sends check-design with the elements and layout codes', async () => {
    await flush();
    const cards = Array.from(node.querySelectorAll('.v3-assistant-cards > .v3-assistant-card'));
    expect(cards[0].textContent).toContain('Check before you send');
    expect(cards[0].textContent).toContain('Also runs when you press Review & export · Free');
    expect(cards[0].querySelector('.v3-assistant-cost')).toBeNull();
    await runCheck();
    expect(posts()).toHaveLength(1);
    const request = bodyOf(0).request;
    expect(request.kind).toBe('action');
    expect(request.actionId).toBe('check-design');
    expect(request.args.elements).toEqual([
      { id: 'headline', type: 'text', slot: 'property.headline', name: 'headline', text: 'Sunrise Residency' },
      { id: 'price', type: 'text', slot: 'property.price', name: 'price', text: '₹1.5 Cr' },
      { id: 'phone', type: 'text', slot: 'agent.phone', name: 'phone', text: '[Phone]' },
    ]);
    // 28 is under half of 72, so the price is reported as small.
    expect(request.args.layout).toContainEqual({ code: 'small-price', elementId: 'price' });
  });

  it('small-price is only sent when the price font is under half the headline font', () => {
    const doc = (price: number) => ({ elements: [text('h', 'property.headline', 'H', 60), text('p', 'property.price', '₹1 Cr', price)], canvasWidth: 1080, canvasHeight: 1080 }) as never;
    expect(isPriceSmall(doc(29))).toBe('p');
    expect(isPriceSmall(doc(30))).toBeNull();
    expect(buildCheckArgs(doc(40), []).layout).toEqual([]);
    expect(buildCheckArgs(doc(40), ['h']).layout).toEqual([{ code: 'overflow', elementId: 'h' }]);
  });

  it('TC-EDIT-081-02 the answer: matched line, numbered problems in order, folded What I looked at, one fix each, dots on the canvas', async () => {
    await runCheck();
    expect(node.querySelector('.v3-check-matched')?.textContent).toBe('RERA number and address match your listing.');
    const items = Array.from(node.querySelectorAll('.v3-check-problems li'));
    expect(items.map(li => li.getAttribute('data-group'))).toEqual(['fact', 'placeholder', 'layout']);
    expect(items.map(li => li.querySelector('.v3-check-number')?.textContent)).toEqual(['1', '2', '3']);
    expect(items[0].textContent).toContain("The price doesn't match your listing");
    const looked = node.querySelector('details.v3-check-looked') as HTMLDetailsElement;
    expect(looked.open).toBe(false);
    expect(looked.querySelector('summary')?.textContent).toBe('What I looked at');
    expect(looked.textContent).toContain('Not used: photos (none on the design)');
    expect(Array.from(node.querySelectorAll('.v3-check-fixes button')).map(b => b.textContent)).toEqual(['1 · Use the listing value', '2 · Open Agent', '3 · Make the price stand out']);
    expect(dots()).toEqual([['1', 'price'], ['2', 'phone'], ['3', 'price']]);
    expect((node.querySelector('.v3-check-dot') as HTMLElement).style.left).toBe('5px');
    expect(node.querySelector('.v3-check-anyway')?.textContent).toBe('Review & export anyway');
  });

  it('TC-EDIT-081-03 Shorter headline reuses the rewrite action on that element and asks before changing listing text', async () => {
    runResponse = () => checkReply({ ...RESULT, problems: [{ n: 1, code: 'overflow', group: 'layout', elementId: 'headline', title: "The headline doesn't fit", text: 'It runs past its box.', fix: 'shorter-headline' }], found: 1 });
    await runCheck();
    runResponse = () => sse([{ type: 'step', label: 'Reading your request' }, { type: 'question', text: 'This text is your listing\'s headline. Change it there too?', options: ['Yes, update the listing', 'No, only this design'], actionId: 'rewrite-text', args: { elementId: 'headline', tone: 'shorter' } }, { type: 'done' }]);
    await click(find('1 · Shorter headline'));
    await flush();
    expect(posts()).toHaveLength(2);
    expect(bodyOf(1).request).toMatchObject({ kind: 'action', actionId: 'rewrite-text', args: { elementId: 'headline', tone: 'shorter', sourceText: 'Sunrise Residency' } });
    expect(useCanvasStore.getState().selectedElementIds).toEqual(['headline']);
    expect(node.textContent).toContain('Change it there too?');
    expect(useCanvasStore.getState().elements.find(e => e.id === 'headline')).toMatchObject({ content: 'Sunrise Residency' });
  });

  it('TC-EDIT-081-04 Make the price stand out changes the price on the design, with Undo, and sends nothing', async () => {
    await runCheck();
    await click(find('3 · Make the price stand out'));
    const price = () => useCanvasStore.getState().elements.find(e => e.id === 'price') as { fontSize: number; fontWeight: number };
    expect(price().fontSize).toBe(44);
    expect(price().fontWeight).toBe(700);
    expect(posts()).toHaveLength(1);
    await click(Array.from(node.querySelectorAll<HTMLButtonElement>('.v3-check-notice button')).find(b => b.textContent === 'Undo'));
    expect(price().fontSize).toBe(28);
  });

  it('TC-EDIT-081-05 one fix counts as handled; all fixes handled shows ready with Review & export', async () => {
    await runCheck();
    await click(find('1 · Use the listing value'));
    expect(useCanvasStore.getState().elements.find(e => e.id === 'price')).toMatchObject({ content: '₹1.2 Cr' });
    expect(node.querySelector('.v3-check-progress')?.textContent).toBe('1 of 3 suggestions handled');
    expect(Array.from(node.querySelectorAll('.v3-check-fixes button')).map(b => b.textContent)).toEqual(['2 · Open Agent', '3 · Make the price stand out']);
    expect(dots().map(([n]) => n)).toEqual(['2', '3']);
    await click(find('2 · Open Agent'));
    expect(onOpenPanel).toHaveBeenCalledWith('Agent');
    await click(find('3 · Make the price stand out'));
    expect(node.querySelector('.v3-check-progress')?.textContent).toBe('3 of 3 suggestions handled');
    expect(node.querySelector('.v3-check-ready')?.textContent).toContain('ready to export');
    expect(dots()).toEqual([]);
    await click(node.querySelector<HTMLButtonElement>('.v3-check-export')!);
    expect(exportOpened).toBe(1);
  });

  it('TC-EDIT-081-06 Review & export runs the check; a clean check opens the export review', async () => {
    runResponse = () => checkReply(CLEAN);
    await flush();
    await act(async () => { window.dispatchEvent(new CustomEvent(CHECK_BEFORE_EXPORT_EVENT)); });
    await flush();
    expect(posts()).toHaveLength(1);
    expect(bodyOf(0).request.actionId).toBe('check-design');
    expect(exportOpened).toBe(1);
    expect(node.querySelector('.v3-check-matched')?.textContent).toBe('Price, RERA number, address and phone match your listing.');
  });

  it('TC-EDIT-081-07 Review & export twice with no change runs the check once', async () => {
    runResponse = () => checkReply(CLEAN);
    await flush();
    await act(async () => { window.dispatchEvent(new CustomEvent(CHECK_BEFORE_EXPORT_EVENT)); });
    await flush();
    await act(async () => { window.dispatchEvent(new CustomEvent(CHECK_BEFORE_EXPORT_EVENT)); });
    await flush();
    expect(posts()).toHaveLength(1);
    expect(exportOpened).toBe(2);
    // A change to the design checks again.
    act(() => useCanvasStore.getState().updateElement('headline', { content: 'Sunrise Residency, Baner' } as never));
    await act(async () => { window.dispatchEvent(new CustomEvent(CHECK_BEFORE_EXPORT_EVENT)); });
    await flush();
    expect(posts()).toHaveLength(2);
  });

  it('a check with problems does not open the review; its answer offers Review & export anyway', async () => {
    await flush();
    await act(async () => { window.dispatchEvent(new CustomEvent(CHECK_BEFORE_EXPORT_EVENT)); });
    await flush();
    expect(exportOpened).toBe(0);
    await click(node.querySelector<HTMLButtonElement>('.v3-check-anyway')!);
    expect(exportOpened).toBe(1);
  });

  it('TC-EDIT-081-08 a failed check shows Didn\'t finish and no dots; Review & export still opens the review', async () => {
    runResponse = () => sse([{ type: 'step', label: 'Reading your request' }, { type: 'error', code: 'internal', message: 'Something went wrong. Try again.' }, { type: 'done' }]);
    await flush();
    await act(async () => { window.dispatchEvent(new CustomEvent(CHECK_BEFORE_EXPORT_EVENT)); });
    await flush();
    expect(node.querySelector('.v3-assistant-failed')?.textContent).toContain("Didn't finish");
    expect(dots()).toEqual([]);
    expect(exportOpened).toBe(1);
  });

  it('TC-EDIT-081-09 a new conversation removes the dots', async () => {
    await runCheck();
    expect(dots()).toHaveLength(3);
    await click(buttons().find(b => b.getAttribute('aria-label') === 'New chat'));
    await flush();
    expect(dots()).toEqual([]);
  });
});

// US-EDIT-084 — the bedroom fix and empty linked text.
describe('US-EDIT-084 in the panel', () => {
  it('TC-EDIT-084-05 Use the listing value replaces only the bedroom phrase, as one undoable change', async () => {
    useCanvasStore.setState({ elements: [text('sky', undefined, '3 & 4 BHK SKY RESIDENCES', 40)], history: { past: [], future: [] } } as never);
    runResponse = () => checkReply({ ...RESULT, matched: [], found: 1, problems: [{ n: 1, code: 'wrong-fact', group: 'fact', fact: 'beds', elementId: 'sky', found: '3 & 4 BHK', listingValue: '3 BHK', title: "The bedroom count doesn't match your listing", text: 'The design says 3 & 4 BHK, but your listing is a 3 BHK.', fix: 'use-listing-value' }] });
    await runCheck();
    await click(find('1 · Use the listing value'));
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: '3 BHK SKY RESIDENCES' });
    await click(Array.from(node.querySelectorAll<HTMLButtonElement>('.v3-check-notice button')).find(b => b.textContent === 'Undo'));
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: '3 & 4 BHK SKY RESIDENCES' });
  });

  it('TC-EDIT-084-03 an empty linked text is sent with its slot and no text, so the server can name it', () => {
    const args = buildCheckArgs({ elements: [text('h', 'property.headline', '', 72)], canvasWidth: 1080, canvasHeight: 1920 } as never, []);
    expect(args.elements).toEqual([{ id: 'h', type: 'text', slot: 'property.headline', name: 'h' }]);
  });

  it('the matched line names bedrooms', async () => {
    runResponse = () => checkReply({ ...CLEAN, matched: ['price', 'beds'] });
    await runCheck();
    expect(node.querySelector('.v3-check-matched')?.textContent).toBe('Price and bedrooms match your listing.');
  });
});
