// US-EDIT-058 AC6 (board C2-4) — a linked fact's ⋯ list has a Style group with Bolder and Lighter. They run in the
// browser for free, preview the next weight step with Keep / Discard, never change the value, and are recorded as
// local quick-edit runs (`bolder`, `lighter`). At the end of the scale the bar says so and nothing previews.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { V3ElementToolbar } from '../../V3ElementToolbar';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ElementPreview } from '../../../../../hooks/useV3ElementPreview';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { resetAssistantSession } from '../../../../../hooks/useV3Assistant';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { resetToolbarMode } from '../quick-edit/toolbarMode';
import { nextFontWeight } from '../quick-edit/menus/style';

vi.mock('../../../../../lib/v3MediaUpload', () => ({ uploadV3Image: vi.fn() }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>;
let element: ReturnType<typeof createTextElement>;
const PRICE = '₹1.2 Cr';
const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); };
const bar = () => document.querySelector<HTMLElement>('[data-v3-quick-edit]');
const button = (label: string) => Array.from(bar()?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(b => b.getAttribute('aria-label') === label);
const group = (label: string) => document.querySelector<HTMLElement>(`[role="menu"][aria-label="All AI actions"] [role="group"][aria-label="${label}"]`);
const openAll = async () => {
  if (!document.querySelector('[data-v3-ai-bar]')) await click(node.querySelector('[role="radiogroup"][aria-label="Toolbar mode"] [role="radio"]:last-child')!);
  if (!document.querySelector('[role="menu"][aria-label="All AI actions"]')) await click(document.querySelector('button[aria-label="All AI actions"]')!);
};
const pick = async (label: string) => {
  await openAll();
  await click(Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(i => i.textContent?.trim() === label)!);
  await flush();
};
const localRuns = () => fetchMock.mock.calls.filter(([url]) => String(url).includes('/assistant/runs/local'))
  .map(([, init]) => JSON.parse((init as RequestInit).body as string));
const stored = () => useCanvasStore.getState().elements[0] as ReturnType<typeof createTextElement>;
const mount = (weight: number) => {
  element = { ...createTextElement(100, 100, PRICE), fontWeight: weight };
  useCanvasStore.setState({ elements: [element], selectedElementIds: [element.id], history: { past: [], future: [] } });
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: { [element.id]: { slot: 'property.price' } }, detached: [] } }));
  act(() => root.render(<V3ElementToolbar element={element} onEditImage={() => {}} />));
};

beforeEach(() => {
  resetAssistantSession();
  resetToolbarMode();
  window.history.replaceState({}, '', '/editor?designId=d1');
  fetchMock = vi.fn(async () => json({ id: 'run-1' }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
});
afterEach(() => {
  act(() => root.unmount()); node.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals();
  useV3ElementPreview.setState({ preview: null }); window.history.replaceState({}, '', '/');
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: {} } }));
});

describe('US-EDIT-058 Bolder / Lighter on a linked fact', () => {
  it('the ⋯ list has a Style group with Bolder and Lighter, free, beside Size', async () => {
    mount(400); await openAll();
    expect(Array.from(group('Style')!.querySelectorAll('[role="menuitem"]')).map(i => i.textContent)).toEqual(['Bolder', 'Lighter']);
    expect(group('Size')).not.toBeNull();
  });

  it('Bolder previews the next weight; Keep commits it as one undo step, leaves the value and records a local run', async () => {
    mount(400); await pick('Bolder');
    expect(useV3ElementPreview.getState().preview).toMatchObject({ id: element.id, patch: { fontWeight: 500 } });
    expect(stored().fontWeight).toBe(400);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/assistant/run'))).toHaveLength(0);
    await click(button('Keep')!); await flush();
    expect(stored()).toMatchObject({ fontWeight: 500, content: PRICE });
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    expect(localRuns()).toEqual([expect.objectContaining({ designId: 'd1', elementId: element.id, variant: 'bolder', decision: 'kept' })]);
  });

  it('Lighter then Discard leaves the element alone and records the discard', async () => {
    mount(600); await pick('Lighter');
    expect(useV3ElementPreview.getState().preview).toMatchObject({ patch: { fontWeight: 500 } });
    await click(button('Discard')!); await flush();
    expect(stored().fontWeight).toBe(600);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
    expect(localRuns()).toEqual([expect.objectContaining({ variant: 'lighter', decision: 'discarded' })]);
  });

  it('at the end of the scale the bar says so and nothing previews or is recorded', async () => {
    mount(800); await pick('Bolder');
    expect(bar()!.textContent).toContain('Already the boldest weight');
    expect(useV3ElementPreview.getState().preview).toBeNull();
    await click(button('Dismiss')!);
    mount(300); await pick('Lighter');
    expect(bar()!.textContent).toContain('Already the lightest weight');
    expect(localRuns()).toHaveLength(0);
  });

  it('weight steps: 300 → 400 → … → 800, odd weights move to the next step', () => {
    expect([300, 400, 500, 600, 700].map(w => nextFontWeight(w, 'bolder'))).toEqual([400, 500, 600, 700, 800]);
    expect(nextFontWeight(800, 'bolder')).toBeNull();
    expect(nextFontWeight(650, 'bolder')).toBe(700);
    expect(nextFontWeight(650, 'lighter')).toBe(600);
    expect(nextFontWeight(300, 'lighter')).toBeNull();
    expect(nextFontWeight(900, 'lighter')).toBe(800);
  });
});
