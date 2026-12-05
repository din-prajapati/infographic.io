// US-EDIT-050 — Quick edit photo menus (Light + Framing), through <V3ElementToolbar> (AC1-AC5, menu half).
//
// Implementation contract these tests pin (names are load-bearing):
//  * menus/photo.ts: PHOTO_MENUS includes { label: 'Light', options: ['Brighten', 'Warmer tone'] } and a { label: 'Framing' } menu.
//    QuickEdit shows them as buttons (aria-label "Light" / "Framing") for an IMAGE element, including a listing-linked one
//    (slot e.g. property.heroImage / agent.photo); icon (SVG) elements get none of them.
//  * Light: Brighten / Warmer tone run at once with NO request; preview patch = brightenPatch / warmerPatch (lib/v3PhotoAdjust);
//    a "Keep" button commits one undo step.
//  * Framing: option "Re-centre on the home" (photo) or "Re-centre on the face" (slot agent.photo). One POST:
//    surface 'quick-edit', request { kind:'action', actionId:'photo-adjust', args:{ elementId, subject:'home'|'face', imageUrl } }.
//    imageUrl = aiSourceUrl if set, else an https src. Natural image size is read with `new Image()` (naturalWidth/Height,
//    stubbed here to 2000x1000). Result {kind:'photo-adjust', focalPoint} -> preview { crop: focalPointToCrop(focal, natural, box) }.
//  * data: src -> "Re-centre needs the photo uploaded" and NO request; Light still works.
//  * Listing photo (linked image) shows "Listing photo. I can re-frame it and adjust the light. I won't add, remove or re-angle anything."
//  * Bad focal point (outside 0-1) or an error event -> "Couldn't find the subject", nothing previewed.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { V3ElementToolbar } from '../../V3ElementToolbar';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ElementPreview } from '../../../../../hooks/useV3ElementPreview';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { resetAssistantSession } from '../../../../../hooks/useV3Assistant';
import { createImageElement } from '../../../../../lib/canvasUtils';
import { brightenPatch, warmerPatch, focalPointToCrop } from '../../../../../lib/v3PhotoAdjust';
import { QUICK_EDIT_MENUS } from '../quick-edit/menus';
import { resetToolbarMode } from '../quick-edit/toolbarMode';

vi.mock('../../../../../lib/v3MediaUpload', () => ({ uploadV3Image: vi.fn() }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const NATURAL = { width: 2000, height: 1000 };
const HTTPS = 'https://cdn.example.com/home.jpg';
const GUARD = "Listing photo. I can re-frame it and adjust the light. I won't add, remove or re-angle anything.";

let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>;
let element: ReturnType<typeof createImageElement>;

const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const posts = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST');
const bodyOf = (i: number) => JSON.parse((posts()[i][1] as RequestInit).body as string);
const box = () => document.querySelector<HTMLElement>('[data-v3-quick-edit]');
const labelled = (scope: ParentNode, label: string) => Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find(b => b.getAttribute('aria-label') === label || b.textContent?.trim() === label);
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); };
// US-EDIT-008 AC1 (orchestrator, 2026-12-02): options carry their cost in a `.v3-cost` span; match the label without it.
const labelText = (i: Element) => { const c = i.cloneNode(true) as Element; c.querySelectorAll('.v3-cost').forEach(e => e.remove()); return c.textContent?.trim(); };
const menuItem = (label: string) => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(i => labelText(i) === label);
const mount = () => act(() => root.render(<V3ElementToolbar element={element} onEditImage={() => {}} />));
const select = () => useCanvasStore.setState({ elements: [element as never], selectedElementIds: [element.id], history: { past: [], future: [] } });
const aiBar = () => document.querySelector<HTMLElement>('[data-v3-ai-bar]');
// US-EDIT-056 (board C2-1): Quick edit lives in the toolbar's ✦ AI mode; options sit in "⋯ All AI actions", grouped.
const openBox = async () => { await click(document.querySelector<HTMLButtonElement>('[role="radiogroup"][aria-label="Toolbar mode"] [role="radio"]:last-child')!); expect(aiBar()).not.toBeNull(); };
const allMenu = () => document.querySelector<HTMLElement>('[role="menu"][aria-label="All AI actions"]');
const openAll = async () => { if (!allMenu()) await click(document.querySelector<HTMLButtonElement>('button[aria-label="All AI actions"]')!); };
const group = (label: string) => document.querySelector<HTMLElement>(`[role="menu"][aria-label="All AI actions"] [role="group"][aria-label="${label}"]`);
const pickAi = async (label: string) => { await openAll(); await click(menuItem(label)!); await flush(); };
const promptInput = () => document.querySelector<HTMLInputElement>('[data-v3-ai-describe]')!;
const submitTyped = async () => { await act(async () => { promptInput().form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); await flush(); };
const choose = async (_menu: string, option: string) => { await pickAi(option); };
const preview = () => useV3ElementPreview.getState().preview;
const stored = () => useCanvasStore.getState().elements[0] as typeof element;
const keepButton = () => labelled(box()!, 'Keep');
const bind = (slot: string) => useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: { [element.id]: { slot } } } }));
const focalResult = (focalPoint: unknown, subject = 'home') => ({ type: 'result', actionId: 'photo-adjust', data: { kind: 'photo-adjust', subject, focalPoint } });
const expectedCrop = (focal: { x: number; y: number }) => focalPointToCrop(focal, NATURAL, { width: element.width, height: element.height });

beforeEach(() => {
  resetAssistantSession();
  resetToolbarMode();
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: {}, detached: [] } }));
  fetchMock = vi.fn(async () => sse([{ type: 'done' }]));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('Image', class {
    naturalWidth = NATURAL.width; naturalHeight = NATURAL.height;
    onload: (() => void) | null = null; onerror: (() => void) | null = null;
    set src(_v: string) { queueMicrotask(() => this.onload?.()); }
    addEventListener(type: string, cb: () => void) { if (type === 'load') this.onload = cb; }
    removeEventListener() {}
    decode() { return Promise.resolve(); }
  });
  element = { ...createImageElement(HTTPS), width: 300, height: 200 };
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
  select();
});
afterEach(() => { act(() => root.unmount()); node.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals(); useV3ElementPreview.setState({ preview: null }); });

describe('menus registry', () => {
  it('has Light (Brighten, Warmer tone) and Framing', () => {
    const labels = QUICK_EDIT_MENUS.photo.map(m => m.label);
    expect(labels).toContain('Light');
    expect(labels).toContain('Framing');
    expect(QUICK_EDIT_MENUS.photo.find(m => m.label === 'Light')!.options.map(o => o.label)).toEqual(['Brighten', 'Warmer tone']);
  });
});

// AC1 Contract:
//   Expected: preview patch equals brightenPatch/warmerPatch(element); NO request; Keep = one undo step; Undo restores
//   Condition: image element, Quick edit open
describe('AC1 Light', () => {
  it('Brighten previews brightenPatch with no request', async () => {
    mount(); await openBox(); await choose('Light', 'Brighten');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(preview()?.patch).toEqual(brightenPatch(element));
    expect(brightenPatch(element).filters).toMatchObject({ brightness: 118, saturation: 108 });
    expect(stored().filters.brightness).toBe(100);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('Brighten Keep is one undo step and Undo restores', async () => {
    mount(); await openBox(); await choose('Light', 'Brighten');
    await click(keepButton()!); await flush();
    expect(stored().filters).toMatchObject({ brightness: 118, saturation: 108, contrast: 100 });
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    expect(preview()).toBeNull();
    act(() => useCanvasStore.getState().undo());
    expect(stored().filters).toEqual({ brightness: 100, contrast: 100, saturation: 100 });
  });

  it('Warmer tone previews warmerPatch with no request; Keep sets colorOverlay, Undo clears it', async () => {
    mount(); await openBox(); await choose('Light', 'Warmer tone');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(preview()?.patch).toEqual(warmerPatch(element));
    await click(keepButton()!); await flush();
    expect(stored().colorOverlay).toEqual(warmerPatch(element).colorOverlay);
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    act(() => useCanvasStore.getState().undo());
    expect(stored().colorOverlay).toBeNull();
  });

  it('negative: Escape discards a Light preview, nothing committed', async () => {
    mount(); await openBox(); await choose('Light', 'Brighten');
    await act(async () => { box()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
    expect(preview()).toBeNull();
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  // US-EDIT-056: icons have no AI mode at all, so no photo actions can be reached.
  it('negative: icon (SVG) elements get no AI mode and no photo menus', async () => {
    element = { ...element, icon: { id: 'house', color: '#000000', strokeWidth: 1, version: 1 } } as never; select();
    mount();
    expect(document.querySelector('[role="radiogroup"][aria-label="Toolbar mode"]')).toBeNull();
    expect(aiBar()).toBeNull();
  });
});

// AC2 Contract:
//   Expected: exactly ONE POST photo-adjust {elementId, subject, imageUrl}; returned focal point -> preview { crop: focalPointToCrop(...) }
describe('AC2 Framing', () => {
  it('Re-centre on the home sends one photo-adjust request with elementId, subject and imageUrl', async () => {
    fetchMock.mockImplementationOnce(async () => sse([focalResult({ x: 0.7, y: 0.4 }), { type: 'done' }]));
    mount(); await openBox(); await choose('Framing', 'Re-centre on the home');
    expect(posts()).toHaveLength(1);
    const body = bodyOf(0);
    expect(body.surface).toBe('quick-edit');
    expect(body.request).toMatchObject({ kind: 'action', actionId: 'photo-adjust', args: { elementId: element.id, subject: 'home', imageUrl: HTTPS } });
  });

  it('prefers aiSourceUrl over a data: src for imageUrl', async () => {
    element = { ...element, src: 'data:image/png;base64,AAAA', aiSourceUrl: 'https://cdn.example.com/ai.png' }; select();
    fetchMock.mockImplementationOnce(async () => sse([focalResult({ x: 0.5, y: 0.5 }), { type: 'done' }]));
    mount(); await openBox(); await choose('Framing', 'Re-centre on the home');
    expect(posts()).toHaveLength(1);
    expect(bodyOf(0).request.args.imageUrl).toBe('https://cdn.example.com/ai.png');
  });

  it('agent.photo says "Re-centre on the face" and sends subject face', async () => {
    bind('agent.photo');
    fetchMock.mockImplementationOnce(async () => sse([focalResult({ x: 0.3, y: 0.3 }, 'face'), { type: 'done' }]));
    mount(); await openBox(); await openAll();
    expect(menuItem('Re-centre on the home')).toBeUndefined();
    await click(menuItem('Re-centre on the face')!); await flush();
    expect(bodyOf(0).request.args).toMatchObject({ elementId: element.id, subject: 'face', imageUrl: HTTPS });
  });

  // Integration (full path): SSE focal point -> preview crop -> Keep -> element crop; Undo restores
  it('full path: preview crop equals focalPointToCrop, Keep sets it as one undo step, Undo restores', async () => {
    fetchMock.mockImplementationOnce(async () => sse([focalResult({ x: 0.7, y: 0.4 }), { type: 'done' }]));
    mount(); await openBox(); await choose('Framing', 'Re-centre on the home');
    const crop = expectedCrop({ x: 0.7, y: 0.4 });
    expect(crop).not.toBeNull();
    expect(preview()?.patch).toEqual({ crop });
    expect(stored().crop).toBeUndefined();
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
    await click(keepButton()!); await flush();
    expect(stored().crop).toEqual(crop);
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    expect(preview()).toBeNull();
    act(() => useCanvasStore.getState().undo());
    expect(stored().crop).toBeUndefined();
  });

  it('works for a listing-linked home photo too', async () => {
    bind('property.heroImage');
    fetchMock.mockImplementationOnce(async () => sse([focalResult({ x: 0.7, y: 0.4 }), { type: 'done' }]));
    mount(); await openBox(); await choose('Framing', 'Re-centre on the home');
    expect(posts()).toHaveLength(1);
    expect(preview()?.patch).toEqual({ crop: expectedCrop({ x: 0.7, y: 0.4 }) });
  });
});

// AC3 Contract: a listing photo (linked image) shows the guard copy; a free image does not
describe('AC3 listing photo guard', () => {
  // US-EDIT-056: the Listing photo copy now heads the "⋯ All AI actions" list.
  it('shows the Listing photo copy and still offers Light and Framing', async () => {
    bind('property.heroImage');
    mount(); await openBox(); await openAll();
    expect(allMenu()!.textContent).toContain(GUARD);
    expect(group('Light')).not.toBeNull();
    expect(group('Framing')).not.toBeNull();
    expect(posts()).toHaveLength(0);
  });

  it('negative: a free image has no listing guard copy', async () => {
    mount(); await openBox(); await openAll();
    expect(allMenu()!.textContent).not.toContain('Listing photo.');
    expect(group('Light')).not.toBeNull();
  });
});

// AC4 Contract: data: src -> "Re-centre needs the photo uploaded", NO request; Light still works
describe('AC4 data: source', () => {
  beforeEach(() => { element = { ...element, src: 'data:image/png;base64,AAAA' }; select(); });

  it('explains the upload and sends nothing', async () => {
    mount(); await openBox(); await openAll();
    const item = menuItem('Re-centre on the home');
    if (item) await click(item);
    await flush();
    expect(document.body.textContent).toContain('Re-centre needs the photo uploaded');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(preview()).toBeNull();
  });

  it('Light still works', async () => {
    mount(); await openBox(); await choose('Light', 'Brighten');
    expect(preview()?.patch).toEqual(brightenPatch(element));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('negative: an https src never shows the upload message', async () => {
    element = { ...element, src: HTTPS }; select();
    fetchMock.mockImplementationOnce(async () => sse([focalResult({ x: 0.5, y: 0.5 }), { type: 'done' }]));
    mount(); await openBox(); await choose('Framing', 'Re-centre on the home');
    expect(document.body.textContent).not.toContain('Re-centre needs the photo uploaded');
  });
});

// AC5 Contract: focal point outside 0-1 or a model failure -> "Couldn't find the subject", nothing previews
describe('AC5 failures', () => {
  it('a focal point outside 0-1 shows the message and previews nothing', async () => {
    fetchMock.mockImplementationOnce(async () => sse([focalResult({ x: 1.5, y: 0.2 }), { type: 'done' }]));
    mount(); await openBox(); await choose('Framing', 'Re-centre on the home');
    expect(box()!.textContent).toContain("Couldn't find the subject");
    expect(preview()).toBeNull();
    expect(keepButton()).toBeUndefined();
  });

  it('a model failure shows the message and previews nothing', async () => {
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'error', code: 'model_unavailable', message: "Couldn't find the subject" }, { type: 'done' }]));
    mount(); await openBox(); await choose('Framing', 'Re-centre on the home');
    expect(box()!.textContent).toContain("Couldn't find the subject");
    expect(preview()).toBeNull();
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('negative: a valid focal point never shows the failure message', async () => {
    fetchMock.mockImplementationOnce(async () => sse([focalResult({ x: 0.5, y: 0.5 }), { type: 'done' }]));
    mount(); await openBox(); await choose('Framing', 'Re-centre on the home');
    expect(box()!.textContent).not.toContain("Couldn't find the subject");
  });
});

// Opus review bug 2 Contract:
//   Expected: clicking Retry on a failed photo ResultCard re-runs the request (second POST) and Quick edit stays open
//   Condition: Re-centre failed (model error); Retry = button named /retry|try again/i
describe('Retry on a failed Re-centre', () => {
  const retryButton = () => Array.from(box()?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(b => /retry|try again/i.test(b.textContent ?? '') || /retry|try again/i.test(b.getAttribute('aria-label') ?? ''));
  it('re-runs the request and keeps the box open', async () => {
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'error', code: 'model_unavailable', message: "Couldn't find the subject" }, { type: 'done' }]));
    fetchMock.mockImplementationOnce(async () => sse([focalResult({ x: 0.7, y: 0.4 }), { type: 'done' }]));
    mount(); await openBox(); await choose('Framing', 'Re-centre on the home');
    expect(posts()).toHaveLength(1);
    const retry = retryButton();
    expect(retry).toBeTruthy();
    await click(retry!); await flush();
    expect(posts()).toHaveLength(2);
    expect(bodyOf(1).request).toMatchObject({ actionId: 'photo-adjust', args: { subject: 'home', imageUrl: HTTPS } });
    expect(box()).not.toBeNull();
    expect(preview()?.patch).toEqual({ crop: expectedCrop({ x: 0.7, y: 0.4 }) });
  });
  it('negative: Retry does not close the box even if the second attempt fails too', async () => {
    fetchMock.mockImplementation(async () => sse([{ type: 'error', code: 'model_unavailable', message: "Couldn't find the subject" }, { type: 'done' }]));
    mount(); await openBox(); await choose('Framing', 'Re-centre on the home');
    const retry = retryButton();
    expect(retry).toBeTruthy();
    await click(retry!); await flush();
    expect(posts()).toHaveLength(2);
    expect(box()).not.toBeNull();
  });
});
