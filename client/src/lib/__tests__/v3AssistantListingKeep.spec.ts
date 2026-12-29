// Owner decision 2026-12-29 — Keep on a confirmed rewrite of listing-linked text writes the wording to Listing.
// Contract: after keepInListing('property.headline') the Listing pending AND applied headline equal the kept option,
// the canvas text equals it, the element is still bound to property.headline, and no override was recorded.
import { beforeEach, describe, expect, it } from 'vitest';
import { useCanvasStore } from '../../hooks/useCanvasStore';
import { startPreview, useV3DesignPreview, discardPreview } from '../../hooks/useV3DesignPreview';
import { activateV3ListingWorkflow, deactivateV3ListingWorkflow, useV3ListingStore } from '../../hooks/useV3ListingWorkflow';
import { keepInListing } from '../v3AssistantListingKeep';
import { resolveResult } from '../../components/editor/v3/assistant/resolvers';
import type { CanvasElement } from '../canvasTypes';
import { createTextElement } from '../canvasUtils';

const option = (content: string) => ({ kind: 'patches' as const, patches: [{ id: 'headline', patch: { content } as Partial<CanvasElement> }] });

beforeEach(() => {
  discardPreview();
  deactivateV3ListingWorkflow();
  useCanvasStore.setState({ elements: [{ ...createTextElement(0, 0, 'Old'), id: 'headline', slot: 'property.headline' } as CanvasElement], history: { past: [], future: [] } });
  activateV3ListingWorkflow();
});

describe('keepInListing', () => {
  it('writes the kept option to the listing field and keeps the text linked', () => {
    startPreview([option('Lake-view living'), option('Wake up to the lake')]);
    expect(keepInListing('property.headline')).toEqual({ kept: true, skipped: [] });
    const { snapshot } = useV3ListingStore.getState();
    expect(snapshot.pending.property.headline).toBe('Lake-view living');
    expect(snapshot.applied.property.headline).toBe('Lake-view living');
    expect(snapshot.bindings.headline?.slot).toBe('property.headline');
    expect(snapshot.overrides).toEqual({});
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: 'Lake-view living' });
    expect(useV3DesignPreview.getState().variants).toEqual([]);
  });

  it('negative: with no preview nothing changes', () => {
    expect(keepInListing('property.headline')).toMatchObject({ kept: false });
    expect(useV3ListingStore.getState().snapshot.pending.property.headline).not.toBe('Lake-view living');
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: 'Old' });
  });

  it('negative: a detached element is not written to Listing and the preview stays', () => {
    useV3ListingStore.setState(state => ({ snapshot: { ...state.snapshot, detached: ['headline'] } }));
    startPreview([option('Lake-view living')]);
    const outcome = keepInListing('property.headline');
    expect(outcome.kept).toBe(false);
    expect(outcome.message).toMatch(/no longer linked/);
    expect(useV3DesignPreview.getState().variants).toHaveLength(1);
  });
});

describe('element-patches resolver with listingSlot', () => {
  it('names the field, notes the Listing write and commits through Listing', () => {
    const value = resolveResult('rewrite-text', { kind: 'element-patches', listingSlot: 'property.headline', variants: [
      { name: 'Option 1', patches: [{ id: 'headline', patch: { content: 'Lake-view living' } }] },
    ] }) as { status: string; title: string; changed: string[]; note: string; commit?: () => unknown };
    expect(value).toMatchObject({ status: 'ready', title: 'New headline', changed: ['wording', 'Listing headline'] });
    expect(value.note).toMatch(/changes the headline in Listing/);
    startPreview([option('Lake-view living')]);
    expect(value.commit?.()).toEqual({ kept: true, skipped: [] });
    expect(useV3ListingStore.getState().snapshot.applied.property.headline).toBe('Lake-view living');
  });

  it('negative: without listingSlot the result has no Listing commit', () => {
    const value = resolveResult('rewrite-text', { kind: 'element-patches', variants: [{ patches: [{ id: 'headline', patch: { content: 'x' } }] }] }) as { commit?: unknown; title: string };
    expect(value.commit).toBeUndefined();
    expect(value.title).toBe('New wording');
  });
});
