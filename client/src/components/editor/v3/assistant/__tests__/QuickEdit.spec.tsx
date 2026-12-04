// US-AI-015 T2 — Quick edit surface, exercised through <V3ElementToolbar> (AC1-AC4, AC6, AC7, AC9, AC10).
//
// Implementation contract these tests pin (names are load-bearing):
//  * V3ElementToolbar: one extra control, <button aria-label="Quick edit"> (exactly one selected element only).
//  * Clicking it renders the box: an element `[data-v3-quick-edit]` (role="dialog", aria-label "Quick edit") containing a
//    prompt <input type=text>|<textarea> and a "Run" button whose text includes the cost label ("Free").
//  * Free text: buttons aria-label "Wording" and "Language" inside the box; each opens a menu of role="menuitem" options.
//    A menu option POSTs at once as { surface:'quick-edit', request:{kind:'action', actionId:'rewrite-text',
//    args:{ targetId, tone } } } with tone shorter|premium|warmer|translate:<lang>. Typed text + Run POSTs
//    request {kind:'message', text}. selection = [{ id, type:'text', text }] (no slot for a free element).
//  * Linked element (listing snapshot binding): guard copy + "Open Listing" button, NO Wording/Language; the prompt input remains.
//  * result event { kind:'element-patches', variants:[{name, patches:[{id, patch:{content}}]}] } previews variant 0 through
//    previewElementPatch inside a ResultCard (button "Keep"); Keep commits one undo step.
//  * menus registry: menus/index.ts exports QUICK_EDIT_MENUS: { text, fit, photo } of { label, options:[{label}] };
//    menus/fit.ts and menus/photo.ts are empty stubs.
//  * handover event => openAssistant({draft: text}), the box closes, toast copy is rendered in the document, nothing auto-runs.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { V3ElementToolbar } from '../../V3ElementToolbar';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ElementPreview } from '../../../../../hooks/useV3ElementPreview';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { resetAssistantSession, useV3Assistant } from '../../../../../hooks/useV3Assistant';
import { createTextElement, createImageElement } from '../../../../../lib/canvasUtils';
import { QUICK_EDIT_MENUS } from '../quick-edit/menus';
import { ASSISTANT_CREDITS } from '@shared/assistant';

vi.mock('../../../../../lib/v3MediaUpload', () => ({ uploadV3Image: vi.fn() }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>;
const ORIGINAL = 'Spacious 3 BHK home near the park';
const VARIANTS = ['Bright 3 BHK by the park', 'Premium 3 BHK, park-facing', 'A warm 3 BHK home by the park'];
const RESULT = { type: 'result', actionId: 'rewrite-text', data: { kind: 'element-patches', variants: VARIANTS.map((content, i) => ({ name: `Option ${i + 1}`, patches: [{ id: 'T', patch: { content } }] })) } };

const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const posts = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST');
const bodyOf = (i: number) => JSON.parse((posts()[i][1] as RequestInit).body as string);
const box = () => document.querySelector<HTMLElement>('[data-v3-quick-edit]');
const labelled = (scope: ParentNode, label: string) => Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find(b => b.getAttribute('aria-label') === label || b.textContent?.trim() === label);
const toolbarButton = () => node.querySelector<HTMLButtonElement>('[role="toolbar"] button[aria-label="Quick edit"]');
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); };
const openBox = async () => { await click(toolbarButton()!); expect(box()).not.toBeNull(); };
const promptInput = () => box()!.querySelector<HTMLInputElement | HTMLTextAreaElement>('input[type="text"], textarea')!;
const typeInto = (value: string) => act(() => {
  const el = promptInput();
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
const escape = (target: Element) => act(() => { target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
// US-EDIT-008 AC1 (orchestrator, 2026-12-02): each option carries its cost in a `.v3-cost` span; options are found by
// their label without it.
const labelText = (i: Element) => { const c = i.cloneNode(true) as Element; c.querySelectorAll('.v3-cost').forEach(e => e.remove()); return c.textContent?.trim(); };
const menuItem = (label: string) => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(i => labelText(i) === label);

let element: ReturnType<typeof createTextElement>;
const mount = (el = element) => act(() => root.render(<V3ElementToolbar element={el} onEditImage={() => {}} />));
const select = (ids: string[], elements = [element]) => useCanvasStore.setState({ elements, selectedElementIds: ids, history: { past: [], future: [] } });
const bindElement = (slot: string) => useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: { [element.id]: { slot } } } }));

beforeEach(() => {
  resetAssistantSession();
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: {} } }));
  fetchMock = vi.fn(async () => sse([{ type: 'done' }]));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  element = createTextElement(100, 100, ORIGINAL);
  RESULT.data.variants.forEach(v => { v.patches[0].id = element.id; });
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
  select([element.id]);
});
afterEach(() => { act(() => root.unmount()); node.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals(); useV3ElementPreview.setState({ preview: null }); });

// AC1 / TC-07 Contract:
//   Expected: Quick edit button present for exactly one selected element, absent for two
//   Location: V3ElementToolbar role=toolbar
describe('AC1 Quick edit button', () => {
  it('shows for one selected element and opens the box with prompt input and a Run button with no cost (free)', async () => {
    mount();
    expect(toolbarButton()).not.toBeNull();
    expect(box()).toBeNull();
    await openBox();
    expect(promptInput()).toBeTruthy();
    const run = labelled(box()!, 'Run') ?? Array.from(box()!.querySelectorAll('button')).find(b => b.textContent?.startsWith('Run'));
    expect(run?.textContent).toBe('Run');
  });

  it('negative: hidden when two elements are selected', async () => {
    const other = createTextElement(10, 10, 'second');
    select([element.id, other.id], [element, other]);
    mount();
    expect(toolbarButton()).toBeNull();
    expect(box()).toBeNull();
  });

  it('shows for a non-text single selection too (menus come from the registry; image has none yet)', async () => {
    const image = createImageElement('photo');
    select([image.id], [image as never]);
    act(() => root.render(<V3ElementToolbar element={image} onEditImage={() => {}} />));
    expect(toolbarButton()).not.toBeNull();
  });
});

// AC2 / TC-01 Contract:
//   Expected: free text => Wording (Shorter, More premium, Warmer) + Language (हिन्दी, मराठी, ગુજરાતી, Hinglish); an option POSTs once at once
describe('AC2 free text menus', () => {
  it('Wording and Language menus list their options', async () => {
    mount(); await openBox();
    await click(labelled(box()!, 'Wording')!);
    expect(['Shorter', 'More premium', 'Warmer'].map(l => !!menuItem(l))).toEqual([true, true, true]);
    await escape(document.activeElement ?? document.body);
    await click(labelled(box()!, 'Language')!);
    expect(['हिन्दी', 'मराठी', 'ગુજરાતી', 'Hinglish'].map(l => !!menuItem(l))).toEqual([true, true, true, true]);
  });

  it('a Wording option runs at once: exactly one POST, surface quick-edit, rewrite-text action for this element', async () => {
    fetchMock.mockImplementationOnce(async () => sse([RESULT, { type: 'done' }]));
    mount(); await openBox();
    await click(labelled(box()!, 'Wording')!);
    await click(menuItem('Shorter')!); await flush();
    expect(posts()).toHaveLength(1);
    const body = bodyOf(0);
    expect(body.surface).toBe('quick-edit');
    expect(body.request).toMatchObject({ kind: 'action', actionId: 'rewrite-text', args: { targetId: element.id, tone: 'shorter' } });
    expect(body.selection).toEqual([{ id: element.id, type: 'text', text: ORIGINAL }]);
  });

  it('a Language option runs at once with translate:<lang>', async () => {
    fetchMock.mockImplementationOnce(async () => sse([RESULT, { type: 'done' }]));
    mount(); await openBox();
    await click(labelled(box()!, 'Language')!);
    await click(menuItem('Hinglish')!); await flush();
    expect(posts()).toHaveLength(1);
    expect(bodyOf(0).request.args).toMatchObject({ targetId: element.id, tone: 'translate:Hinglish' });
  });

  it('typed text runs only on Run, as a message', async () => {
    mount(); await openBox();
    typeInto('make it punchier');
    await flush();
    expect(posts()).toHaveLength(0);
    await click(Array.from(box()!.querySelectorAll('button')).find(b => b.textContent?.startsWith('Run'))!); await flush();
    expect(posts()).toHaveLength(1);
    expect(bodyOf(0)).toMatchObject({ surface: 'quick-edit', request: { kind: 'message', text: 'make it punchier' } });
  });

  // Contract: result previews variant 0 in place via ResultCard; Keep commits exactly one undo step; element content becomes the variant
  it('previews the variants inline and Keep commits one undo step', async () => {
    fetchMock.mockImplementationOnce(async () => sse([RESULT, { type: 'done' }]));
    mount(); await openBox();
    await click(labelled(box()!, 'Wording')!); await click(menuItem('Warmer')!); await flush();
    const card = document.querySelector('.v3-result-card');
    expect(card).not.toBeNull();
    expect(useV3ElementPreview.getState().preview?.patch).toEqual({ content: VARIANTS[0] });
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: ORIGINAL });
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
    await click(Array.from(card!.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Keep')!); await flush();
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: VARIANTS[0] });
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    expect(useV3ElementPreview.getState().preview).toBeNull();
  });

  it('picking another variant previews it, still without committing', async () => {
    fetchMock.mockImplementationOnce(async () => sse([RESULT, { type: 'done' }]));
    mount(); await openBox();
    await click(labelled(box()!, 'Wording')!); await click(menuItem('Warmer')!); await flush();
    const options = document.querySelectorAll('.v3-result-card [role="group"] button');
    expect(options).toHaveLength(3);
    await click(options[2]);
    expect(useV3ElementPreview.getState().preview?.patch).toEqual({ content: VARIANTS[2] });
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });
});

// AC3 / TC-02 Contract:
//   Expected: linked fact => guard copy + Open Listing, no Wording/Language
describe('AC3 linked fact guard', () => {
  beforeEach(() => { element = { ...element, content: '₹1.45 Cr' }; select([element.id], [element]); bindElement('property.price'); });

  it('shows the listing copy and Open Listing, with no Wording or Language menu', async () => {
    mount(); await openBox();
    expect(box()!.textContent).toContain('₹1.45 Cr comes from your listing. I can change how it looks, not what it says.');
    expect(labelled(box()!, 'Open Listing')).toBeTruthy();
    expect(labelled(box()!, 'Wording')).toBeUndefined();
    expect(labelled(box()!, 'Language')).toBeUndefined();
  });

  it('negative: nothing is sent to the server just by opening the guard', async () => {
    mount(); await openBox(); await flush();
    expect(posts()).toHaveLength(0);
  });

  // AC10 Contract: the server refusal (text event) is shown in the box; the element is not changed
  it('AC3/AC10: asking to change the value shows the server Listing refusal and leaves the element alone', async () => {
    const refusal = 'Listing facts like price, size and contact details come from Listing. Change them in Listing and the design updates.';
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'text', text: refusal }, { type: 'done' }]));
    mount(); await openBox();
    typeInto('make the price 95 lakh');
    await click(Array.from(box()!.querySelectorAll('button')).find(b => b.textContent?.startsWith('Run'))!); await flush();
    expect(posts()).toHaveLength(1);
    expect(bodyOf(0).selection[0]).toMatchObject({ id: element.id, slot: 'property.price' });
    expect(bodyOf(0).selection[0].text).toBeUndefined();
    expect(document.body.textContent).toContain(refusal);
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: '₹1.45 Cr' });
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  // AC9 / TC-10 Contract: a style request on a linked fact is not blocked client-side
  it('AC9: "make the price bigger" is sent to the server (style request), not refused by the UI', async () => {
    mount(); await openBox();
    typeInto('make the price bigger');
    await click(Array.from(box()!.querySelectorAll('button')).find(b => b.textContent?.startsWith('Run'))!); await flush();
    expect(posts()).toHaveLength(1);
    expect(bodyOf(0).request).toMatchObject({ kind: 'message', text: 'make the price bigger' });
  });
});

// Review gap Contract: detached element is free text (menus + free selection even with stale binding)
describe('detached element is free text', () => {
  it('shows Wording + Language and sends no slot', async () => {
    fetchMock.mockImplementationOnce(async () => sse([RESULT, { type: 'done' }]));
    bindElement('property.price');
    useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, detached: [element.id] } }));
    mount(); await openBox();
    expect(labelled(box()!, 'Wording')).toBeTruthy();
    expect(labelled(box()!, 'Language')).toBeTruthy();
    expect(labelled(box()!, 'Open Listing')).toBeUndefined();
    await click(labelled(box()!, 'Wording')!); await click(menuItem('Shorter')!); await flush();
    expect(bodyOf(0).selection).toEqual([{ id: element.id, type: 'text', text: ORIGINAL }]);
    expect(bodyOf(0).selection[0].slot).toBeUndefined();
  });
});

// Review gap Contract: style request on linked fact shows the server's non-refusal response, no refusal copy
describe('linked style request renders the server response', () => {
  it('"make the price bigger" with a server question shows the question and no Listing refusal', async () => {
    const QUESTION = 'How much bigger should the price be?';
    element = { ...element, content: '₹1.45 Cr' }; select([element.id], [element]); bindElement('property.price');
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'text', text: QUESTION }, { type: 'done' }]));
    mount(); await openBox();
    typeInto('make the price bigger');
    await click(Array.from(box()!.querySelectorAll('button')).find(b => b.textContent?.startsWith('Run'))!); await flush();
    expect(box()!.textContent).toContain(QUESTION);
    expect(document.body.textContent).not.toMatch(/come from Listing\. Change them/);
    expect(box()!.textContent).not.toMatch(/Change them in Listing/);
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: '₹1.45 Cr' });
  });
});

// Review gap Contract: box stays inside the viewport when the element is near the bottom
describe('positioning', () => {
  it('top + height <= window.innerHeight for an element near the viewport bottom', async () => {
    const H = 600, BOX_H = 220;
    vi.stubGlobal('innerHeight', H);
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const isBox = this.hasAttribute('data-v3-quick-edit');
      const h = isBox ? BOX_H : 30;
      const top = isBox ? 0 : H - 40;
      return { x: 100, y: top, left: 100, top, width: 300, height: h, right: 400, bottom: top + h, toJSON() {} } as DOMRect;
    });
    try {
      mount(); await openBox();
      const el = box()!;
      const top = parseFloat(el.style.top);
      expect(Number.isFinite(top)).toBe(true);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top + BOX_H).toBeLessThanOrEqual(H);
    } finally { spy.mockRestore(); }
  });
});

// AC4 / TC-03 Contract:
//   Expected: server `handover` => openAssistant draft filled, Quick edit closed, toast shown, nothing auto-runs (no 2nd POST)
describe('AC4 hand-over to the Assistant panel', () => {
  it('opens the panel with the typed draft, closes Quick edit and runs nothing', async () => {
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'handover', text: 'new background', actionId: 'generate-background' }, { type: 'done' }]));
    mount(); await openBox();
    typeInto('new background');
    await click(Array.from(box()!.querySelectorAll('button')).find(b => b.textContent?.startsWith('Run'))!); await flush();
    expect(posts()).toHaveLength(1);
    expect(useV3Assistant.getState().open).toBe(true);
    expect(useV3Assistant.getState().draft).toBe('new background');
    expect(box()).toBeNull();
    expect(document.body.textContent).toContain('That changes the whole design, so it is in the Assistant now. Press Enter to run it.');
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('negative: without a handover event the panel stays closed with an empty draft', async () => {
    mount(); await openBox();
    typeInto('make it shorter');
    await click(Array.from(box()!.querySelectorAll('button')).find(b => b.textContent?.startsWith('Run'))!); await flush();
    expect(useV3Assistant.getState().open).toBe(false);
    expect(useV3Assistant.getState().draft).toBe('');
  });
});

// AC6 / TC-05 Contract: Escape and selection change close Quick edit and discard an unkept preview
describe('AC6 Escape and selection change', () => {
  const withPreview = async () => {
    fetchMock.mockImplementationOnce(async () => sse([RESULT, { type: 'done' }]));
    mount(); await openBox();
    await click(labelled(box()!, 'Wording')!); await click(menuItem('Shorter')!); await flush();
    expect(useV3ElementPreview.getState().preview).not.toBeNull();
  };

  it('Escape discards the unkept preview, closes the box and leaves the element and history untouched', async () => {
    await withPreview();
    await escape(document.querySelector('.v3-result-card')!); await flush();
    expect(useV3ElementPreview.getState().preview).toBeNull();
    expect(box()).toBeNull();
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: ORIGINAL });
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('Escape in the empty prompt closes the box', async () => {
    mount(); await openBox();
    await escape(promptInput());
    expect(box()).toBeNull();
  });

  it('changing the selection closes the box and discards the preview', async () => {
    await withPreview();
    const other = createTextElement(0, 0, 'other');
    await act(async () => { useCanvasStore.setState({ elements: [element, other], selectedElementIds: [other.id] }); });
    await flush();
    expect(useV3ElementPreview.getState().preview).toBeNull();
    expect(box()).toBeNull();
    expect(useCanvasStore.getState().elements.find(e => e.id === element.id)).toMatchObject({ content: ORIGINAL });
  });
});

// AC7 / TC-08 Contract: failure => "Couldn't rewrite this — try again", prompt kept, element + history unchanged
describe('AC7 action error', () => {
  const ERROR = "Couldn't rewrite this — try again";
  const runTyped = async () => {
    mount(); await openBox();
    typeInto('make it shorter please');
    await click(Array.from(box()!.querySelectorAll('button')).find(b => b.textContent?.startsWith('Run'))!); await flush();
  };
  const unchanged = () => {
    expect(promptInput().value).toBe('make it shorter please');
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: ORIGINAL });
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
    expect(useV3ElementPreview.getState().preview).toBeNull();
  };

  it('server error event shows the message and keeps the prompt', async () => {
    fetchMock.mockImplementationOnce(async () => sse([{ type: 'error', code: 'model_unavailable', message: 'The assistant is not available right now.' }, { type: 'done' }]));
    await runTyped();
    expect(box()!.textContent).toContain(ERROR);
    unchanged();
  });

  it('network failure shows the same message and keeps the prompt', async () => {
    fetchMock.mockImplementationOnce(async () => { throw new TypeError('Failed to fetch'); });
    await runTyped();
    expect(box()!.textContent).toContain(ERROR);
    unchanged();
  });

  it('negative: a successful run shows no error message', async () => {
    fetchMock.mockImplementationOnce(async () => sse([RESULT, { type: 'done' }]));
    await runTyped();
    expect(document.body.textContent).not.toContain(ERROR);
  });
});

// Registry Contract (AC1): menus by element type from menus/index.ts
describe('menus registry', () => {
  it('text has Wording and Language with the specified options', () => {
    expect(QUICK_EDIT_MENUS.text.map(m => m.label)).toEqual(['Wording', 'Language']);
    expect(QUICK_EDIT_MENUS.text[0].options.map(o => o.label)).toEqual(['Shorter', 'More premium', 'Warmer']);
    expect(QUICK_EDIT_MENUS.text[1].options.map(o => o.label)).toEqual(['हिन्दी', 'मराठी', 'ગુજરાતી', 'Hinglish']);
  });
  // Retired 2026-12-02 (orchestrator): US-EDIT-049 fills Fit and US-EDIT-050 fills Photo; each is pinned by its own
  // spec (QuickEditFit.spec.tsx, QuickEditPhoto.spec.tsx). No stub expectations remain.
});

// Codex round-2 AC2 Contract: rewrite request sends args.sourceText = CURRENT full canvas content, not the truncated summary.
describe('AC2 sends current full content as args.sourceText', () => {
  it('unsaved >500-char edit in the canvas store is sent in full', async () => {
    const live = 'NEW UNSAVED WORDING ' + 'n'.repeat(700) + 'TAILMARK2';
    element = { ...element, content: live };
    select([element.id], [element]);
    mount(); await openBox();
    await click(labelled(box()!, 'Wording')!); await click(menuItem('Shorter')!); await flush();
    expect(posts()).toHaveLength(1);
    expect(bodyOf(0).request.args.sourceText).toBe(live);
    expect(bodyOf(0).selection[0].text.length).toBeLessThanOrEqual(500);
  });
});

// Codex round-2 AC7 Contract: a stream that never answers times out client-side (<= 35 s) with the same error copy.
describe('AC7 stalled rewrite', () => {
  afterEach(() => { vi.useRealTimers(); });
  it('after the client timeout shows the error, keeps the prompt, element and history untouched', async () => {
    mount(); await openBox();
    typeInto('make it shorter please');
    fetchMock.mockImplementationOnce(async () => new Response(new ReadableStream({ start() { /* never enqueues, never closes */ } }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    vi.useFakeTimers();
    await click(Array.from(box()!.querySelectorAll('button')).find(b => b.textContent?.startsWith('Run'))!);
    await act(async () => { await vi.advanceTimersByTimeAsync(35_000); });
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(posts()).toHaveLength(1);
    expect(box()!.textContent).toContain("Couldn't rewrite this — try again");
    expect(promptInput().value).toBe('make it shorter please');
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: ORIGINAL });
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
    expect(useV3ElementPreview.getState().preview).toBeNull();
  });
});

// Codex r3 Contract:
//   Expected: typed prompt + Run stays kind 'message' and carries sourceText = element's CURRENT full content (unsaved edits, >500 ok, capped 5000)
//   Location: POST body request.sourceText; Condition: quick-edit surface, one selected text element
describe('message carries sourceText', () => {
  const runTyped = async () => {
    mount(); await openBox();
    typeInto('make it punchier'); await flush();
    await click(Array.from(box()!.querySelectorAll('button')).find(b => b.textContent?.startsWith('Run'))!); await flush();
  };
  it('sends the current content (edited, over 500 chars) as request.sourceText', async () => {
    const long = 'Edited long wording. '.repeat(60);
    element = { ...element, content: long } as typeof element;
    select([element.id], [element]);
    await runTyped();
    expect(bodyOf(0).request).toMatchObject({ kind: 'message', text: 'make it punchier', sourceText: long });
  });
  // Corrected 2026-12-02 per Codex final check: oversized text is rejected visibly, never truncated
  // Contract: content > 5000 chars (ending TRAILFACT) => no request on menu OR typed Run; box shows "Too long to rewrite"; element + history unchanged
  describe('oversized text is rejected, never truncated', () => {
    const OVERSIZE = 'z'.repeat(5001) + 'TRAILFACT';
    const setup = () => { element = { ...element, content: OVERSIZE } as typeof element; select([element.id], [element]); };
    const unchanged = () => {
      expect(posts()).toHaveLength(0);
      expect(box()!.textContent).toContain('Too long to rewrite');
      expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: OVERSIZE });
      expect(useCanvasStore.getState().history.past).toHaveLength(0);
    };
    it('typed Run sends no request and shows the message', async () => {
      setup();
      await runTyped();
      unchanged();
    });
    it('menu path sends no request and shows the message', async () => {
      setup();
      mount(); await openBox();
      await click(labelled(box()!, 'Wording')!); await click(menuItem('Shorter')!); await flush();
      unchanged();
    });
    it('negative: exactly 5000 chars is still sent in full', async () => {
      element = { ...element, content: 'y'.repeat(5000) } as typeof element;
      select([element.id], [element]);
      await runTyped();
      expect(posts()).toHaveLength(1);
      expect(bodyOf(0).request.sourceText).toBe('y'.repeat(5000));
    });
  });
});

// Codex final check AC7 Contract: an error (or disconnect) AFTER variants arrived => error copy, no ResultCard/Keep, no preview, empty history
describe('AC7 error after variants', () => {
  const ERROR = "Couldn't rewrite this — try again";
  const runMenu = async () => {
    mount(); await openBox();
    await click(labelled(box()!, 'Wording')!); await click(menuItem('Shorter')!); await flush();
  };
  const expectFailed = () => {
    expect(box()!.textContent).toContain(ERROR);
    expect(document.querySelector('.v3-result-card')).toBeNull();
    expect(Array.from(document.querySelectorAll('button')).some(b => b.textContent?.trim() === 'Keep')).toBe(false);
    expect(useV3ElementPreview.getState().preview).toBeNull();
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: ORIGINAL });
  };
  it('result then error event', async () => {
    fetchMock.mockImplementationOnce(async () => sse([RESULT, { type: 'error', code: 'model_unavailable', message: 'x' }, { type: 'done' }]));
    await runMenu();
    expectFailed();
  });
  it('result then disconnect before done', async () => {
    fetchMock.mockImplementationOnce(async () => sse([RESULT]));
    await runMenu();
    expectFailed();
  });
});

// PR #106 review AC1 Contract:
//   Expected: every menuitem inside an open Quick edit menu carries its own cost label derived from ASSISTANT_CREDITS ("Free" / "1 credit")
//   Location: [role=menuitem] textContent; Condition: text menu (rewrite-text) and photo menu (photo-adjust, Brighten)
describe('AC1 per-option cost labels in Quick edit menus', () => {
  const withCredits = async (id: 'rewrite-text' | 'photo-adjust', value: number, body: () => Promise<void>) => {
    const table = ASSISTANT_CREDITS as unknown as Record<string, number>;
    const old = table[id]; table[id] = value;
    try { await body(); } finally { table[id] = old; }
  };
  const openMenu = async (label: string) => { await openBox(); await click(labelled(box()!, label)!); };

  it('a free text menu option shows no cost label', async () => {
    mount(); await openMenu('Wording');
    expect(menuItem('Shorter')!.textContent).toBe('Shorter');
  });
  it('text menu option follows ASSISTANT_CREDITS (rewrite-text = 1 => "1 credit")', async () => {
    await withCredits('rewrite-text', 1, async () => {
      mount(); await openMenu('Wording');
      expect(menuItem('Shorter')!.textContent).toContain('1 credit');
      expect(menuItem('Shorter')!.textContent).not.toContain('Free');
    });
  });
  it('photo option Brighten is free, so it shows no cost label', async () => {
    const image = { ...createImageElement('https://example.com/p.jpg'), width: 300, height: 200 };
    select([image.id], [image as never]); mount(image as never);
    await openMenu('Light');
    expect(menuItem('Brighten')!.textContent).toBe('Brighten');
  });
});

// M-EDIT-11 Screen I: split button caret, "/" and Ctrl+K.
describe('M-EDIT-11 Quick edit split button', () => {
  it('the caret lists Quick edit…, the common edits, Translate and Ask in Assistant; Shorter runs at once', async () => {
    select([element.id]); mount(); await flush();
    const caret = node.querySelector<HTMLButtonElement>('button[aria-label="Suggested edits"]')!;
    await click(caret);
    const labels = Array.from(document.querySelectorAll('.v3-quick-edit-caret-menu > [role="menuitem"], .v3-quick-edit-caret-menu .v3-quick-edit-sub > [role="menuitem"]')).map(labelText);
    expect(labels.filter(label => !label?.startsWith('Again:'))).toEqual(['Quick edit…/', 'Shorter', 'More premium', 'Fit to box', 'Translate', 'Ask in Assistant→']);
    await click(menuItem('Shorter')!);
    await flush();
    expect(posts()).toHaveLength(1);
    expect(bodyOf(0).request).toMatchObject({ kind: 'action', actionId: 'rewrite-text', args: { tone: 'shorter' } });
  });

  it('"/" and Ctrl+K open Quick edit for the selected element, but not while typing', async () => {
    select([element.id]); mount(); await flush();
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true })); });
    expect(box()).not.toBeNull();
    await escape(box()!);
    expect(box()).toBeNull();
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true })); });
    expect(box()).not.toBeNull();
    await escape(box()!);
    const field = document.createElement('input'); document.body.append(field);
    await act(async () => { field.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true })); });
    expect(box()).toBeNull();
    field.remove();
  });
});
