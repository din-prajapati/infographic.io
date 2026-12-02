import { unavailableResult, type ResolvedResult, type ResultResolver } from './index';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ListingStore, v3ListingActions } from '../../../../../hooks/useV3ListingWorkflow';
import { applyListingSnapshot, validateListingSnapshot, type V3ListingSnapshot } from '../../../../../lib/v3ListingWorkflow';
import type { CanvasElement } from '../../../../../lib/canvasTypes';

const NO_CTA_NOTE = 'Button wording left as it was';
const FAILED: ResolvedResult = { status: 'unavailable', message: "I couldn't make this version. Check the listing details and try again." };

const slotElements = (snapshot: V3ListingSnapshot, elements: CanvasElement[], slot: string) =>
  elements.filter(el => snapshot.bindings[el.id]?.slot === slot && !snapshot.detached.includes(el.id));
// An unbound free-text element named "CTA" is reworded in place; a bound one goes through the listing tagline.
const unboundCta = (snapshot: V3ListingSnapshot, elements: CanvasElement[]) =>
  elements.filter(el => el.type === 'text' && !snapshot.bindings[el.id] && !el.frameOf && el.name.trim().toLowerCase() === 'cta');

/** The version's own changes, layered on the APPLIED record so unrelated pending edits are never drawn. */
function plan(status: string, ctaText: string | undefined, priceImproved: boolean) {
  const snapshot = useV3ListingStore.getState().snapshot;
  const elements = useCanvasStore.getState().elements;
  const statusEls = slotElements(snapshot, elements, 'property.status');
  if (!statusEls.length) return null;
  const boundCta = ctaText ? slotElements(snapshot, elements, 'agent.cta') : [];
  const freeCta = ctaText ? unboundCta(snapshot, elements) : [];
  const priceEls = priceImproved ? slotElements(snapshot, elements, 'property.price') : [];
  const targets = new Set([...statusEls, ...boundCta, ...priceEls].map(el => el.id));
  const target = structuredClone(snapshot);
  target.pending = structuredClone(snapshot.applied);
  target.pending.property.status = status;
  if (ctaText && boundCta.length) target.pending.brand.tagline = ctaText;
  if (priceImproved) {
    const { amount, currency, country, rentalPeriod } = snapshot.pending.property;
    Object.assign(target.pending.property, { amount, currency, country, rentalPeriod });
  }
  // Hand-edited targets would otherwise keep their own text and ignore the new value.
  for (const id of targets) delete target.overrides[id];
  return { snapshot, elements, target, targets, boundCtaCount: boundCta.length, freeCtaIds: freeCta.map(el => el.id) };
}

function preview(p: NonNullable<ReturnType<typeof plan>>, ctaText: string | undefined) {
  const applied = applyListingSnapshot(p.target, structuredClone(p.elements)).elements;
  return applied.map((el, i) => {
    const before = p.elements[i];
    if (p.freeCtaIds.includes(el.id)) return { ...before, content: ctaText } as CanvasElement;
    return p.targets.has(el.id) ? el : before;
  });
}

export const resolveMakeVersion: ResultResolver = data => {
  const payload = data as { kind?: unknown; status?: unknown; ctaText?: unknown; assumed?: unknown; message?: unknown; action?: unknown } | null;
  if (payload?.kind === 'make-version-notice') {
    if (typeof payload.message !== 'string' || !payload.message.trim() || payload.action !== 'open-listing') return unavailableResult();
    return { status: 'notice', message: payload.message, actions: [{ label: 'Open Listing', action: 'open-listing' }] };
  }
  if (payload?.kind !== 'make-version' || typeof payload.status !== 'string' || !payload.status.trim()) return unavailableResult();
  const status = payload.status.trim();
  const ctaText = typeof payload.ctaText === 'string' && payload.ctaText.trim() ? payload.ctaText.trim() : undefined;
  const priceImproved = status.toUpperCase().startsWith('PRICE IMPROVED');
  let built: ReturnType<typeof plan>;
  let elements: CanvasElement[] = [];
  try {
    if (validateListingSnapshot(useV3ListingStore.getState().snapshot).length) return FAILED;
    built = plan(status, ctaText, priceImproved);
    if (built) elements = preview(built, ctaText);
  } catch { return FAILED; }
  if (!built) return { status: 'notice', message: 'This design has no status label',
    actions: [{ label: 'Design ideas', action: 'design-ideas' }] };
  const reworded = built.boundCtaCount > 0 || built.freeCtaIds.length > 0;
  return {
    status: 'ready',
    title: status.toUpperCase().startsWith('OPEN HOUSE') ? 'Open house version' : priceImproved ? 'Price improved version' : status.toUpperCase() === 'SOLD' ? 'Sold version' : 'New version',
    candidates: [{ kind: 'design', elements }],
    variants: [{ name: status }],
    changed: ['Status', ...(reworded ? ['Button wording'] : []), ...(priceImproved ? ['Price'] : [])],
    notTouched: [...(priceImproved ? [] : ['Price']), 'Specs', 'Contact', 'Photos'],
    assumed: typeof payload.assumed === 'string' ? payload.assumed : undefined,
    note: ctaText ? undefined : NO_CTA_NOTE,
    costLabel: 'Free',
    commit: () => {
      const failed = { kept: false, skipped: [] as string[] };
      try {
        const current = plan(status, ctaText, priceImproved);
        if (!current) return failed;
        const before = current.elements;
        const keepPending = structuredClone(current.snapshot.pending);
        keepPending.property.status = status;
        if (ctaText && current.boundCtaCount) keepPending.brand.tagline = ctaText;
        // Apply the version's record to the design, then put the user's real pending edits back.
        useV3ListingStore.setState({ snapshot: current.target });
        const result = v3ListingActions.applyToDesign();
        if (!result.ok) { useV3ListingStore.setState({ snapshot: current.snapshot }); return failed; }
        const applied = useCanvasStore.getState().elements;
        const overrides = useV3ListingStore.getState().snapshot.overrides;
        // Same history step: every other element stays exactly as drawn.
        useCanvasStore.setState({ elements: applied.map((el, i) => current.freeCtaIds.includes(el.id) && el.type === 'text'
          ? { ...el, content: ctaText! } : current.targets.has(el.id) ? el : before[i]) });
        useV3ListingStore.setState({ snapshot: { ...useV3ListingStore.getState().snapshot, overrides }, lastApply: null });
        v3ListingActions.setPending(keepPending);
        return { kept: true, skipped: [] as string[] };
      } catch { return failed; }
    },
  };
};
