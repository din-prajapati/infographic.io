// US-EDIT-057 (board C2-2) — the floating preview bar: run on click, options on the canvas, ← → ⏎ Esc and hold B,
// running / error / notice states, "/ shorter ⏎ ⏎", and where the bar sits.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { V3ElementToolbar } from '../../V3ElementToolbar';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ElementPreview } from '../../../../../hooks/useV3ElementPreview';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { resetAssistantSession } from '../../../../../hooks/useV3Assistant';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { commitElementPatch } from '../../../../../lib/v3ElementEditing';
import { resetToolbarMode, setToolbarMode } from '../quick-edit/toolbarMode';
import { useV3EditorShortcuts } from '../../../../../hooks/useV3EditorShortcuts';

vi.mock('../../../../../lib/v3MediaUpload', () => ({ uploadV3Image: vi.fn() }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>;
let element: ReturnType<typeof createTextElement>;
const ORIGINAL = 'Spacious 3 BHK home near the park';
const VARIANTS = ['Bright 3 BHK by the park', 'Premium 3 BHK, park-facing', 'A warm 3 BHK home by the park'];
const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const result = (id: string, list = VARIANTS) => ({ type: 'result', actionId: 'rewrite-text', data: { kind: 'element-patches', variants: list.map((content, i) => ({ name: `Option ${i + 1}`, patches: [{ id, patch: { content } }] })) } });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const bar = () => document.querySelector<HTMLElement>('[data-v3-quick-edit]');
const button = (scope: ParentNode, name: string) => Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find(b => b.getAttribute('aria-label') === name || b.textContent?.trim() === name);
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); };
const key = (k: string, type: 'keydown' | 'keyup' = 'keydown', target: EventTarget = window) =>
  act(() => { target.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true })); });
const chip = (label: string) => Array.from(document.querySelectorAll<HTMLButtonElement>('[data-v3-ai-bar] .v3-ai-chip')).find(b => b.textContent === label)!;
const describeBox = () => document.querySelector<HTMLInputElement>('[data-v3-ai-describe]')!;
const preview = () => useV3ElementPreview.getState().preview;
const stored = () => useCanvasStore.getState().elements.find(item => item.id === element.id) as typeof element;
const mount = () => act(() => root.render(<V3ElementToolbar element={element} onEditImage={() => {}} />));

beforeEach(() => {
  resetAssistantSession(); resetToolbarMode(); setToolbarMode('ai');
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: {}, detached: [] } }));
  element = createTextElement(100, 100, ORIGINAL);
  fetchMock = vi.fn(async () => sse([{ type: 'meta', runId: 'run-1' }, result(element.id), { type: 'done' }]));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  const viewport = document.createElement('div');
  viewport.setAttribute('data-canvas-viewport', '');
  viewport.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 1200, bottom: 800, width: 1200, height: 800, toJSON() {} }) as DOMRect;
  document.body.append(viewport);
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
  useCanvasStore.setState({ elements: [element], selectedElementIds: [element.id], history: { past: [], future: [] } });
});
afterEach(() => { act(() => root.unmount()); node.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals(); useV3ElementPreview.setState({ preview: null }); });

describe('result', () => {
  it('TC-01 a click runs at once and previews option 1 with the C2-2 bar', async () => {
    mount(); await click(chip('Shorter')); await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(preview()?.patch).toEqual({ content: VARIANTS[0] });
    expect(bar()!.getAttribute('role')).toBe('toolbar');
    expect(bar()!.getAttribute('aria-label')).toBe('Preview of Shorter');
    expect(bar()!.getAttribute('title')).toBe('Changes text · not font, colour or position');
    expect(bar()!.textContent).toContain('Option 1 of 3');
    expect(['Previous option', 'Next option', 'Keep', 'Discard'].map(name => !!button(bar()!, name))).toEqual([true, true, true, true]);
    expect(bar()!.textContent).toContain('Hold B for before');
    expect(document.querySelector('.v3-result-card')).toBeNull();
  });

  it('TC-02 ← → flip options on the canvas and stop at the ends; nothing is committed', async () => {
    mount(); await click(chip('Shorter')); await flush();
    await key('ArrowRight'); await key('ArrowRight'); await key('ArrowRight');
    expect(preview()?.patch).toEqual({ content: VARIANTS[2] });
    expect(bar()!.textContent).toContain('Option 3 of 3');
    await key('ArrowLeft');
    expect(preview()?.patch).toEqual({ content: VARIANTS[1] });
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  // Contract: with the editor's own shortcuts mounted and focus on the page (as after a Translate ▾ or ⋯ pick),
  // ← → flip options; they never nudge the element (x stays 100) or drop the preview.
  it('TC-02b ← → from the page flip options instead of nudging the element', async () => {
    function Editor() { useV3EditorShortcuts({ enabled: true }); return <V3ElementToolbar element={element} onEditImage={() => {}} />; }
    act(() => root.render(<Editor />)); await click(chip('Shorter')); await flush();
    await key('ArrowRight', 'keydown', document.body);
    expect(preview()?.patch).toEqual({ content: VARIANTS[1] });
    expect(bar()!.textContent).toContain('Option 2 of 3');
    await key('ArrowLeft', 'keydown', document.body);
    expect(preview()?.patch).toEqual({ content: VARIANTS[0] });
    expect(stored().x).toBe(100);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('TC-03 Enter keeps the option on the canvas as one undo step', async () => {
    mount(); await click(chip('Shorter')); await flush();
    await key('ArrowRight'); await key('Enter'); await flush();
    expect(stored().content).toBe(VARIANTS[1]);
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    expect(bar()).toBeNull();
    act(() => useCanvasStore.getState().undo());
    expect(stored().content).toBe(ORIGINAL);
  });

  it('TC-04 Esc discards and changes nothing', async () => {
    mount(); await click(chip('Shorter')); await flush();
    await key('Escape'); await flush();
    expect(preview()).toBeNull();
    expect(bar()).toBeNull();
    expect(stored().content).toBe(ORIGINAL);
  });

  it('TC-05 holding B shows the element before the change; releasing shows the preview again', async () => {
    mount(); await click(chip('Shorter')); await flush();
    await key('b');
    expect(preview()).toBeNull();
    expect(bar()).not.toBeNull();
    await key('b', 'keyup');
    expect(preview()?.patch).toEqual({ content: VARIANTS[0] });
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('TC-06 keys typed in a field never flip, keep or hide the preview', async () => {
    mount(); await click(chip('Shorter')); await flush();
    const field = document.createElement('input'); document.body.append(field);
    for (const k of ['ArrowRight', 'Enter', 'b']) await key(k, 'keydown', field);
    expect(preview()?.patch).toEqual({ content: VARIANTS[0] });
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('TC-07 starting the next action keeps the open preview first (C2-2)', async () => {
    mount(); await click(chip('Shorter')); await flush();
    fetchMock.mockImplementation(async () => sse([{ type: 'meta', runId: 'run-2' }, result(element.id, ['Premium park home']), { type: 'done' }]));
    await click(chip('More premium')); await flush();
    expect(stored().content).toBe(VARIANTS[0]);
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    expect(preview()?.patch).toEqual({ content: 'Premium park home' });
    expect(bar()!.getAttribute('aria-label')).toBe('Preview of More premium');
  });

  it('TC-08 "/ shorter ⏎ ⏎": Enter again on the same typed text keeps the preview', async () => {
    mount(); await flush();
    const input = describeBox();
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'shorter');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const submit = () => act(async () => { input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    await submit(); await flush();
    expect(preview()?.patch).toEqual({ content: VARIANTS[0] });
    expect(bar()!.getAttribute('aria-label')).toBe('Preview of shorter');
    await submit(); await flush();
    const runs = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/assistant/runs'));
    expect(runs).toHaveLength(1);
    expect(stored().content).toBe(VARIANTS[0]);
  });
});

describe('states', () => {
  it('TC-09 while running the bar says Working… with Cancel, which stops and changes nothing', async () => {
    fetchMock.mockImplementation(async () => new Response(new ReadableStream({ start() { /* never answers */ } }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    mount(); await click(chip('Shorter')); await flush();
    expect(bar()!.textContent).toContain('Working…');
    await click(button(bar()!, 'Cancel')!); await flush();
    expect(bar()).toBeNull();
    expect(stored().content).toBe(ORIGINAL);
  });

  it('TC-10 an error offers Try again, which runs the same action once more', async () => {
    fetchMock.mockImplementation(async () => sse([{ type: 'error', code: 'model_unavailable', message: 'x' }, { type: 'done' }]));
    mount(); await click(chip('Shorter')); await flush();
    expect(bar()!.textContent).toContain("Couldn't rewrite this — try again");
    expect(button(bar()!, 'Keep')).toBeUndefined();
    await click(button(bar()!, 'Try again')!); await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).request).toMatchObject({ kind: 'action', args: { tone: 'shorter' } });
  });

  it('TC-11 a server reply shows as a notice with Dismiss and previews nothing', async () => {
    fetchMock.mockImplementation(async () => sse([{ type: 'text', text: 'How much shorter?' }, { type: 'done' }]));
    mount(); await click(chip('Shorter')); await flush();
    expect(bar()!.textContent).toContain('How much shorter?');
    expect(preview()).toBeNull();
    await click(button(bar()!, 'Dismiss')!);
    expect(bar()).toBeNull();
  });
});

describe('placement', () => {
  it('TC-12 the bar sits just below the element, inside the canvas', async () => {
    const original = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.dataset.elementId === element.id) return { x: 300, y: 200, left: 300, top: 200, right: 600, bottom: 260, width: 300, height: 60, toJSON() {} } as DOMRect;
      if (this.hasAttribute('data-v3-quick-edit')) return { x: 0, y: 0, left: 0, top: 0, right: 420, bottom: 40, width: 420, height: 40, toJSON() {} } as DOMRect;
      return original.call(this);
    });
    const art = document.createElement('div'); art.dataset.elementId = element.id; document.body.append(art);
    mount(); await click(chip('Shorter')); await flush();
    expect(parseFloat(bar()!.style.top)).toBe(270);
    expect(parseFloat(bar()!.style.left)).toBe(240);
    vi.restoreAllMocks();
  });
});

describe('commitElementPatch allowUnselected (click away keeps)', () => {
  it('TC-13 commits a patch for an element that is no longer selected only when asked to', () => {
    useCanvasStore.setState({ selectedElementIds: [] });
    expect(commitElementPatch(element.id, { content: 'x' })).toBe(false);
    expect(commitElementPatch(element.id, { content: 'x' }, { allowUnselected: true })).toBe(true);
    expect(stored().content).toBe('x');
    useCanvasStore.setState(state => ({ elements: state.elements.map(item => ({ ...item, locked: true })) }));
    expect(commitElementPatch(element.id, { content: 'y' }, { allowUnselected: true })).toBe(false);
  });
});
