import { unavailableResult, type ResultResolver } from './index';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ListingStore, v3ListingActions } from '../../../../../hooks/useV3ListingWorkflow';
import { applyListingSnapshot, type V3ListingSnapshot } from '../../../../../lib/v3ListingWorkflow';
import type { CanvasElement } from '../../../../../lib/canvasTypes';

const NO_CTA_NOTE = 'Button wording left as it was';

const slotElements = (snapshot: V3ListingSnapshot, elements: CanvasElement[], slot: string) =>
  elements.filter(el => snapshot.bindings[el.id]?.slot === slot && !snapshot.detached.includes(el.id));
// An unbound free-text element named "CTA" is reworded in place; a bound one goes through the listing tagline.
const unboundCta = (snapshot: V3ListingSnapshot, elements: CanvasElement[]) =>
  elements.filter(el => el.type === 'text' && !snapshot.bindings[el.id] && !el.frameOf && el.name.trim().toLowerCase() === 'cta');

function build(status: string, ctaText: string | undefined) {
  const priceImproved = status.toUpperCase().startsWith('PRICE IMPROVED');
  const snapshot = structuredClone(useV3ListingStore.getState().snapshot);
  const elements = useCanvasStore.getState().elements;
  const statusEls = slotElements(snapshot, elements, 'property.status');
  if (!statusEls.length) return null;
  const boundCta = ctaText ? slotElements(snapshot, elements, 'agent.cta') : [];
  const freeCta = ctaText ? unboundCta(snapshot, elements) : [];
  snapshot.pending.property.status = status;
  if (ctaText && boundCta.length) snapshot.pending.brand.tagline = ctaText;
  // A hand-edited label would otherwise keep its own text and ignore the new status.
  for (const el of [...statusEls, ...boundCta]) delete snapshot.overrides[el.id];
  const applied = applyListingSnapshot(snapshot, structuredClone(elements)).elements;
  const original = new Map(elements.map(el => [el.id, el]));
  const preview = applied.map(el => {
    const before = original.get(el.id)!;
    if (freeCta.some(c => c.id === el.id)) return { ...before, content: ctaText } as CanvasElement;
    // Only Price improved may change the price; any other version leaves it exactly as drawn.
    if (!priceImproved && snapshot.bindings[el.id]?.slot === 'property.price') return before;
    const same = el.type === 'text' ? el.content === (before as typeof el).content : el.type === 'image' ? el.src === (before as typeof el).src : true;
    return same ? before : el;
  });
  return { snapshot, preview, freeCtaIds: freeCta.map(c => c.id), reworded: !!ctaText && (boundCta.length > 0 || freeCta.length > 0) };
}

export const resolveMakeVersion: ResultResolver = data => {
  const payload = data as { kind?: unknown; status?: unknown; ctaText?: unknown; assumed?: unknown; price?: unknown } | null;
  if (payload?.kind !== 'make-version' || typeof payload.status !== 'string' || !payload.status.trim()) return unavailableResult();
  const status = payload.status.trim();
  const ctaText = typeof payload.ctaText === 'string' && payload.ctaText.trim() ? payload.ctaText.trim() : undefined;
  const built = build(status, ctaText);
  if (!built) return { status: 'notice', message: 'This design has no status label',
    actions: [{ label: 'Design ideas', action: 'design-ideas' }] };
  const priceImproved = status.toUpperCase().startsWith('PRICE IMPROVED');
  return {
    status: 'ready',
    title: status.toUpperCase().startsWith('OPEN HOUSE') ? 'Open house version' : priceImproved ? 'Price improved version' : status.toUpperCase() === 'SOLD' ? 'Sold version' : 'New version',
    candidates: [{ kind: 'design', elements: built.preview }],
    variants: [{ name: status }],
    changed: ['Status', ...(built.reworded ? ['Button wording'] : []), ...(priceImproved ? ['Price'] : [])],
    notTouched: [...(priceImproved ? [] : ['Price']), 'Specs', 'Contact', 'Photos'],
    assumed: typeof payload.assumed === 'string' ? payload.assumed : undefined,
    note: ctaText ? undefined : NO_CTA_NOTE,
    costLabel: 'Free',
    commit: () => {
      // The preview was built from the canvas as it was; a changed canvas means this card is out of date.
      const current = build(status, ctaText);
      if (!current) return { kept: false, skipped: [] };
      v3ListingActions.setPending(current.snapshot.pending);
      useV3ListingStore.setState({ snapshot: { ...useV3ListingStore.getState().snapshot, overrides: current.snapshot.overrides } });
      const result = v3ListingActions.applyToDesign();
      if (!result.ok) return { kept: false, skipped: [] };
      if (current.freeCtaIds.length) {
        // Same history step as the apply: replace the current elements without pushing another entry.
        useCanvasStore.setState({ elements: useCanvasStore.getState().elements.map(el =>
          current.freeCtaIds.includes(el.id) && el.type === 'text' ? { ...el, content: ctaText! } : el) });
      }
      return { kept: true, skipped: [] };
    },
  };
};
