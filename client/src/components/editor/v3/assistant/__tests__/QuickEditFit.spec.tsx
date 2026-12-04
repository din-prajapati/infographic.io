// US-EDIT-049 — Quick edit Size > Fit to box (menu half), through <V3ElementToolbar> (AC1-AC3, AC5-AC7).
//
// Implementation contract these tests pin (names are load-bearing):
//  * menus/fit.ts: FIT_MENUS = [{ label: 'Size', options: [{ label: 'Fit to box', ... }] }]. QuickEdit shows a "Size" button
//    (aria-label "Size") for ANY text element, free or linked (linked keeps guard copy but gains Size, no Wording/Language).
//  * Clicking menuitem "Fit to box" runs at once and makes NO request (fetch never called). It uses fitTextToBox, whose
//    default measure is measureTextElementHeight from lib/canvasExport (mocked here, deterministic).
//  * fitted -> previewElementPatch(id, { fontSize }) and a "Keep" button in the box; Keep = commitElementPatch = one undo step.
//  * already-fits -> text "It already fits" in the box, no preview.
//  * too-long -> preview fontSize 8 + note "Still longer than the box at the smallest size".
//  * error (measure throws / zero width) -> "Couldn't measure this text yet", no preview.
//  * AC7: a rewrite variant whose measured height exceeds the box shows "Longer than the box" ON ITS OWN option button in the
//    ResultCard option group; a fitting variant's option does not.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { V3ElementToolbar } from '../../V3ElementToolbar';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ElementPreview } from '../../../../../hooks/useV3ElementPreview';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { resetAssistantSession } from '../../../../../hooks/useV3Assistant';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { fitTextToBox } from '../../../../../lib/v3FitText';
import { QUICK_EDIT_MENUS } from '../quick-edit/menus';
import { resetToolbarMode } from '../quick-edit/toolbarMode';

const measure = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('../../../../../lib/canvasExport', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../../../lib/canvasExport')>()),
  measureTextElementHeight: (el: unknown) => measure.fn(el),
}));
vi.mock('../../../../../lib/v3MediaUpload', () => ({ uploadV3Image: vi.fn() }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>;
let element: ReturnType<typeof createTextElement>;

const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const box = () => document.querySelector<HTMLElement>('[data-v3-quick-edit]');
const labelled = (scope: ParentNode, label: string) => Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find(b => b.getAttribute('aria-label') === label || b.textContent?.trim() === label);
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); };
// US-EDIT-008 AC1 (orchestrator, 2026-12-02): options carry their cost in a `.v3-cost` span; match the label without it.
const labelText = (i: Element) => { const c = i.cloneNode(true) as Element; c.querySelectorAll('.v3-cost').forEach(e => e.remove()); return c.textContent?.trim(); };
const menuItem = (label: string) => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(i => labelText(i) === label);
const mount = () => act(() => root.render(<V3ElementToolbar element={element} onEditImage={() => {}} />));
const select = () => useCanvasStore.setState({ elements: [element], selectedElementIds: [element.id], history: { past: [], future: [] } });
const aiBar = () => document.querySelector<HTMLElement>('[data-v3-ai-bar]');
// US-EDIT-056 (board C2-1): Quick edit lives in the toolbar's ✦ AI mode; options sit in "⋯ All AI actions", grouped.
const openBox = async () => { await click(document.querySelector<HTMLButtonElement>('[role="radiogroup"][aria-label="Toolbar mode"] [role="radio"]:last-child')!); expect(aiBar()).not.toBeNull(); };
const allMenu = () => document.querySelector<HTMLElement>('[role="menu"][aria-label="All AI actions"]');
const openAll = async () => { if (!allMenu()) await click(document.querySelector<HTMLButtonElement>('button[aria-label="All AI actions"]')!); };
const group = (label: string) => document.querySelector<HTMLElement>(`[role="menu"][aria-label="All AI actions"] [role="group"][aria-label="${label}"]`);
const pickAi = async (label: string) => { await openAll(); await click(menuItem(label)!); await flush(); };
const promptInput = () => document.querySelector<HTMLInputElement>('[data-v3-ai-describe]')!;
const submitTyped = async () => { await act(async () => { promptInput().form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); await flush(); };
const runFit = async () => { await openBox(); await pickAi('Fit to box'); };
const preview = () => useV3ElementPreview.getState().preview;
const stored = () => useCanvasStore.getState().elements[0] as { fontSize: number; content: string };
const keepButton = () => labelled(box()!, 'Keep');

/** Box is 300x100, text is 32px. Height = fontSize * k, so the largest fitting size is floor(100 / k). */
const linear = (k: number) => (el: { fontSize: number }) => el.fontSize * k;

beforeEach(() => {
  resetAssistantSession();
  resetToolbarMode();
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: {}, detached: [] } }));
  fetchMock = vi.fn(async () => sse([{ type: 'done' }]));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  measure.fn.mockReset();
  measure.fn.mockImplementation(linear(4)); // 32px -> 128 > 100 overflows; 25px -> 100 fits
  element = { ...createTextElement(100, 100, 'Spacious 3 BHK home near the park'), width: 300, height: 100, fontSize: 32, lineHeight: 1.2 };
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
  select();
});
afterEach(() => { act(() => root.unmount()); node.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals(); useV3ElementPreview.setState({ preview: null }); });

describe('menus registry', () => {
  // Contract: Size menu with a single "Fit to box" option, exported from menus/fit.ts via QUICK_EDIT_MENUS.fit
  it('exposes Size > Fit to box', () => {
    expect(QUICK_EDIT_MENUS.fit.map(m => m.label)).toEqual(['Size']);
    expect(QUICK_EDIT_MENUS.fit[0].options.map(o => o.label)).toEqual(['Fit to box']);
  });
});

// AC1 Contract:
//   Expected: instant, no request; preview fontSize = fitTextToBox result (25); Keep = exactly one undo step
//   Location: element preview store, canvas store history
//   Condition: overflowing free text 300x100 at 32px
describe('AC1 Fit to box, free text', () => {
  it('Size menu offers Fit to box for free text', async () => {
    mount(); await openBox(); await openAll();
    expect(group('Size')!.textContent).toContain('Fit to box');
  });

  it('runs with NO request and previews the largest fitting size', async () => {
    mount(); await runFit();
    expect(fetchMock).not.toHaveBeenCalled();
    const expected = fitTextToBox(element as never, linear(4) as never);
    expect(expected).toEqual({ status: 'fitted', fontSize: 25 });
    expect(preview()?.patch).toMatchObject({ fontSize: 25 });
    expect(stored().fontSize).toBe(32);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('Keep commits the fitted size as one undo step, Undo restores', async () => {
    mount(); await runFit();
    await click(keepButton()!); await flush();
    expect(stored().fontSize).toBe(25);
    expect(stored().content).toBe('Spacious 3 BHK home near the park');
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    expect(preview()).toBeNull();
    act(() => useCanvasStore.getState().undo());
    expect(stored().fontSize).toBe(32);
  });

  it('negative: Escape discards the preview, nothing committed', async () => {
    mount(); await runFit();
    await act(async () => { box()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
    expect(preview()).toBeNull();
    expect(stored().fontSize).toBe(32);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });
});

// AC2 Contract: text that already fits -> "It already fits", no preview, no Keep
describe('AC2 already fits', () => {
  it('shows the message and previews nothing', async () => {
    measure.fn.mockImplementation(linear(2)); // 64 <= 100
    mount(); await runFit();
    expect(box()!.textContent).toContain('It already fits');
    expect(preview()).toBeNull();
    expect(keepButton()).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('negative: an overflowing text never says it already fits', async () => {
    mount(); await runFit();
    expect(box()!.textContent).not.toContain('It already fits');
  });
});

// AC3 Contract: never fits -> preview 8px + note "Still longer than the box at the smallest size"
describe('AC3 never fits', () => {
  it('previews 8px with the note', async () => {
    measure.fn.mockImplementation(linear(100)); // 8px -> 800 > 100
    mount(); await runFit();
    expect(preview()?.patch).toMatchObject({ fontSize: 8 });
    expect(box()!.textContent).toContain('Still longer than the box at the smallest size');
    await click(keepButton()!); await flush();
    expect(stored().fontSize).toBe(8);
  });

  it('negative: a normal fit does not show the smallest-size note', async () => {
    mount(); await runFit();
    expect(box()!.textContent).not.toContain('Still longer than the box');
  });
});

// AC6 Contract: unmeasurable -> "Couldn't measure this text yet", no preview
describe('AC6 measure failure', () => {
  it('measure throws', async () => {
    measure.fn.mockImplementation(() => { throw new Error('Text font is not ready'); });
    mount(); await runFit();
    expect(box()!.textContent).toContain("Couldn't measure this text yet");
    expect(preview()).toBeNull();
    expect(keepButton()).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('zero-width box', async () => {
    element = { ...element, width: 0 }; select();
    mount(); await runFit();
    expect(box()!.textContent).toContain("Couldn't measure this text yet");
    expect(preview()).toBeNull();
  });
});

// AC5 Contract: linked facts get Size > Fit to box too, size only, guard copy stays, no Wording/Language
describe('AC5 linked fact', () => {
  beforeEach(() => {
    element = { ...element, content: '₹1.45 Cr' }; select();
    useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: { [element.id]: { slot: 'property.price' } } } }));
  });

  // US-EDIT-056 / C2-4: the Listing guard is now "Change in Listing →" in the bar; wording is listed but disabled.
  it('shows Size but no wording actions, and keeps the way to Listing', async () => {
    mount(); await openBox();
    expect(aiBar()!.textContent).toContain('Change in Listing →');
    await openAll();
    expect(group('Size')).not.toBeNull();
    expect(menuItem('Rewrite · linked to Listing')!.hasAttribute('disabled')).toBe(true);
    expect(group('Language')).toBeNull();
  });

  // Integration: select linked price -> Quick edit -> Size > Fit to box -> Keep -> fontSize = fitTextToBox; Undo restores
  it('full path: Fit to box -> Keep sets fontSize to the fitTextToBox result, content untouched; Undo restores', async () => {
    mount(); await runFit();
    expect(fetchMock).not.toHaveBeenCalled();
    const expected = fitTextToBox(element as never, linear(4) as never);
    expect(expected.status).toBe('fitted');
    await click(keepButton()!); await flush();
    expect(stored().fontSize).toBe((expected as { fontSize: number }).fontSize);
    expect(stored().content).toBe('₹1.45 Cr');
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    act(() => useCanvasStore.getState().undo());
    expect(stored().fontSize).toBe(32);
  });
});

// AC7 Contract:
//   Expected: overflowing variant's option button contains "Longer than the box"; a fitting variant's does not
//   Location: ResultCard option group (.v3-result-card [role=group] button)
//   Condition: wording variants measured with the shared measureTextElementHeight
describe('AC7 variant overflow note', () => {
  const variantResult = (contents: string[]) => ({ type: 'result', actionId: 'rewrite-text', data: { kind: 'element-patches', variants: contents.map((content, i) => ({ name: `Option ${i + 1}`, patches: [{ id: element.id, patch: { content } }] })) } });

  it('flags only the variant that overflows', async () => {
    measure.fn.mockImplementation((el: { content: string }) => (el.content.includes('LONG') ? 999 : 10));
    fetchMock.mockImplementationOnce(async () => sse([variantResult(['Short and sweet', 'LONG ' + 'word '.repeat(30), 'Also fine']), { type: 'done' }]));
    mount(); await openBox();
    await pickAi('Warmer');
    const options = document.querySelectorAll('.v3-result-card [role="group"] button');
    expect(options).toHaveLength(3);
    expect(options[0].textContent).not.toContain('Longer than the box');
    expect(options[1].textContent).toContain('Longer than the box');
    expect(options[2].textContent).not.toContain('Longer than the box');
  });

  it('negative: all variants fit -> no option carries the note', async () => {
    measure.fn.mockImplementation(() => 10);
    fetchMock.mockImplementationOnce(async () => sse([variantResult(['One', 'Two']), { type: 'done' }]));
    mount(); await openBox();
    await pickAi('Shorter');
    expect(box()!.textContent).not.toContain('Longer than the box');
  });

  it('an overflowing variant is still offered and previewable', async () => {
    measure.fn.mockImplementation(() => 999);
    fetchMock.mockImplementationOnce(async () => sse([variantResult(['Too big for the box']), { type: 'done' }]));
    mount(); await openBox();
    await pickAi('Shorter');
    expect(preview()?.patch).toEqual({ content: 'Too big for the box' });
    expect(document.querySelectorAll('.v3-result-card [role="group"] button')[0].textContent).toContain('Longer than the box');
  });
});
