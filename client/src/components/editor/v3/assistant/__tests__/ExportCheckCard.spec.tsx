// Fix N things before export: the Assistant home lists Export review's findings, each with its fix.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { v3ListingActions } from '../../../../../hooks/useV3ListingWorkflow';
import { createTextElement } from '../../../../../lib/canvasUtils';
import type { ExportFinding } from '../../../../../lib/v3ExportReview';
import { ExportCheckCard, exportFixes } from '../ExportCheckCard';
import { QUICK_EDIT_RUN_EVENT } from '../quickEditEvents';

const review = vi.hoisted(() => ({ findings: [] as ExportFinding[] }));
vi.mock('../../../../../lib/v3ExportReview', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../../../lib/v3ExportReview')>()),
  reviewV3Export: () => review.findings,
  overflowingV3TextIds: () => [],
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let node: HTMLDivElement, root: Root;
const flush = async () => { for (let i = 0; i < 6; i++) await act(async () => { await new Promise(r => setTimeout(r, 20)); }); };
const button = (label: string) => Array.from(node.querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent?.trim() === label || b.getAttribute('aria-label') === label);
const expand = async () => { const toggle = node.querySelector<HTMLButtonElement>('.v3-assistant-export-toggle'); if (toggle?.getAttribute('aria-expanded') === 'false') await act(async () => toggle.click()); };
const mount = async (onOpenListing = vi.fn()) => { await act(() => root.render(<ExportCheckCard onOpenListing={onOpenListing} />)); await flush(); return onOpenListing; };

beforeEach(() => {
  node = document.createElement('div'); document.body.appendChild(node); root = createRoot(node);
  useCanvasStore.setState({ elements: [], selectedElementIds: [] });
  review.findings = [];
});
afterEach(() => { act(() => root.unmount()); node.remove(); vi.restoreAllMocks(); });

describe('exportFixes', () => {
  it('TC-01 collapses pending and stale findings into one Apply row', () => {
    const fixes = exportFixes([
      { code: 'pending', message: 'Apply pending listing updates before exporting.' },
      { code: 'stale', message: 'a', elementId: 'a' }, { code: 'stale', message: 'b', elementId: 'b' },
    ]);
    expect(fixes).toEqual([{ key: 'updates', kind: 'apply-updates', action: 'Apply', message: '2 linked fields are out of date' }]);
  });

  it('TC-02 maps missing facts to Open Listing, overflow to Fit to box and element findings to Show', () => {
    const fixes = exportFixes([
      { code: 'price', message: 'Enter a valid sale price or rent.' },
      { code: 'overflow', message: 'Text overflows Headline.', elementId: 'h' },
      { code: 'placeholder', message: 'Replace the placeholder.', elementId: 'p' },
    ]);
    expect(fixes.map(fix => [fix.kind, fix.action, fix.elementId])).toEqual([
      ['open-listing', 'Open Listing', undefined], ['fit', 'Fit to box', 'h'], ['select', 'Show', 'p'],
    ]);
  });
});

describe('ExportCheckCard', () => {
  it('TC-03 renders nothing when the design is ready to export', async () => {
    await mount();
    expect(node.textContent).toBe('');
  });

  it('TC-04 shows the count and a two-item summary collapsed, and expands to all', async () => {
    review.findings = [
      { code: 'headline', message: 'Add the property headline.' },
      { code: 'address', message: 'Add the property address.' },
      { code: 'agent', message: 'Select or enter the agent name.' },
      { code: 'contact', message: 'Add an agent phone number or email.' },
    ];
    await mount();
    expect(node.querySelector('section')?.getAttribute('aria-label')).toBe('Fix 4 things before export');
    expect(node.querySelector('.v3-assistant-export-count')?.textContent).toBe('4');
    expect(node.querySelectorAll('li')).toHaveLength(0);
    expect(node.textContent).toContain('Add the property headline · Add the property address · +2 more');
    await act(async () => button('Show all 4')!.click());
    expect(node.querySelectorAll('li')).toHaveLength(4);
  });

  it('TC-05 Open Listing calls the panel navigation', async () => {
    review.findings = [{ code: 'price', message: 'Enter a valid sale price or rent.' }];
    const open = await mount();
    await expand();
    await act(async () => button('Open Listing')!.click());
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('TC-06 Apply and Fix all apply listing updates', async () => {
    const apply = vi.spyOn(v3ListingActions, 'applyToDesign').mockReturnValue({ ok: true });
    review.findings = [{ code: 'stale', message: 'x', elementId: 'x' }, { code: 'price', message: 'Enter a valid sale price or rent.' }];
    await mount();
    await expand();
    await act(async () => button('Apply')!.click());
    await act(async () => button('Fix all')!.click());
    expect(apply).toHaveBeenCalledTimes(2);
    expect(node.textContent).toContain('Listing updates applied');
  });

  it('TC-07 Fit to box selects the element and asks Quick edit to fit it', async () => {
    const element = createTextElement(10, 10, 'Long headline');
    useCanvasStore.setState({ elements: [element], selectedElementIds: [] });
    review.findings = [{ code: 'overflow', message: 'Text overflows Headline.', elementId: element.id }];
    const events: unknown[] = [];
    const listener = (event: Event) => events.push((event as CustomEvent).detail);
    window.addEventListener(QUICK_EDIT_RUN_EVENT, listener);
    await mount();
    await expand();
    await act(async () => button('Fit to box')!.click());
    await flush();
    window.removeEventListener(QUICK_EDIT_RUN_EVENT, listener);
    expect(useCanvasStore.getState().selectedElementIds).toEqual([element.id]);
    expect(events).toEqual([{ elementId: element.id, option: 'Fit to box' }]);
  });
});
