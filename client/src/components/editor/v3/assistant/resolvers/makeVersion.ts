import { formatListingPrice } from '@shared/listingWorkflow';
import { unavailableResult, type ResolvedResult, type ResultResolver } from './index';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ListingStore, v3ListingActions } from '../../../../../hooks/useV3ListingWorkflow';
import { applyListingSnapshot, validateListingSnapshot, type V3ListingSnapshot } from '../../../../../lib/v3ListingWorkflow';
import type { CanvasElement, TextElement } from '../../../../../lib/canvasTypes';
import { createTextElement } from '../../../../../lib/canvasUtils';

const NO_CTA_NOTE = 'Button wording left as it was';
const KEEP_FAILED = "I couldn't keep this version. Your design was not changed.";
const KEEP_STALE = 'Your listing changed since this preview, so it was not applied. Try again.';
const KEEP_OTHER_LISTING = 'A different listing is selected than the one on this design, so this version was not applied. Switch back to the design’s listing and try again.';
const FAILED: ResolvedResult = { status: 'unavailable', message: "I couldn't make this version. Check the listing details and try again." };

const slotElements = (snapshot: V3ListingSnapshot, elements: CanvasElement[], slot: string) =>
  elements.filter(el => snapshot.bindings[el.id]?.slot === slot && !snapshot.detached.includes(el.id));
// An unbound free-text element named "CTA" is reworded in place; a bound one goes through the listing tagline.
const unboundCta = (snapshot: V3ListingSnapshot, elements: CanvasElement[]) =>
  elements.filter(el => el.type === 'text' && !snapshot.bindings[el.id] && !el.frameOf && el.name.trim().toLowerCase() === 'cta');

/**
 * A design without a status label gets one: a text element linked to Listing → Status, placed above the largest
 * free text (the headline) in its font and colour. The id is fixed per result, so preview and Keep add the same element.
 */
function statusBadge(id: string, elements: CanvasElement[]): TextElement {
  const texts = elements.filter((el): el is TextElement => el.type === 'text' && el.visible !== false && !el.frameOf);
  // The headline (by link or name) anchors the label; otherwise the largest unlinked text.
  const bindings = useV3ListingStore.getState().snapshot.bindings ?? {};
  const isHeadline = (el: TextElement) => (el.slot || bindings[el.id]?.slot) === 'property.headline' || /headline|title/i.test(el.name ?? '');
  const unlinked = texts.filter(el => !el.slot && !bindings[el.id]);
  const anchor = texts.find(isHeadline)
    ?? (unlinked.length ? unlinked : texts).reduce<TextElement | undefined>((best, el) => (!best || el.fontSize > best.fontSize ? el : best), undefined);
  const canvasWidth = useCanvasStore.getState().canvasWidth || 800;
  const fontSize = Math.max(14, Math.min(48, Math.round((anchor?.fontSize ?? 32) * 0.5)));
  const height = Math.round(fontSize * 1.4);
  const x = anchor ? anchor.x : 40;
  const y = anchor ? Math.max(16, anchor.y - height - Math.round(fontSize * 0.4)) : 40;
  const base = createTextElement(x, y, '');
  return {
    ...base, id, name: 'Status label', x, y, height,
    width: Math.max(120, Math.min(canvasWidth - x - 16, anchor?.width ?? 240)),
    zIndex: Math.max(0, ...elements.map(el => el.zIndex ?? 0)) + 1,
    fontSize, fontWeight: 700, bold: true, textTransform: 'uppercase',
    ...(anchor ? { fontFamily: anchor.fontFamily, color: anchor.color } : {}),
    slot: 'property.status',
  };
}

/** The version's own changes, layered on the APPLIED record so unrelated pending edits are never drawn. */
function plan(status: string, ctaText: string | undefined, priceImproved: boolean, badgeId: string) {
  const snapshot = useV3ListingStore.getState().snapshot;
  const elements = useCanvasStore.getState().elements;
  const linked = slotElements(snapshot, elements, 'property.status');
  // No status label on the design: add one rather than stopping at a notice.
  const added = linked.length ? null : statusBadge(badgeId, elements);
  const statusEls = added ? [added] : linked;
  const boundCta = ctaText ? slotElements(snapshot, elements, 'agent.cta') : [];
  const freeCta = ctaText ? unboundCta(snapshot, elements) : [];
  const priceEls = priceImproved ? slotElements(snapshot, elements, 'property.price') : [];
  const targets = new Set([...statusEls, ...boundCta, ...priceEls].map(el => el.id));
  const target = structuredClone(snapshot);
  if (added) target.bindings[added.id] = { slot: 'property.status' };
  target.pending = structuredClone(snapshot.applied);
  target.pending.property.status = status;
  if (ctaText && boundCta.length) target.pending.brand.tagline = ctaText;
  if (priceImproved) {
    const { amount, currency, country, rentalPeriod } = snapshot.pending.property;
    Object.assign(target.pending.property, { amount, currency, country, rentalPeriod });
  }
  // Hand-edited targets would otherwise keep their own text and ignore the new value.
  for (const id of targets) delete target.overrides[id];
  return { snapshot, elements, target, targets, added, boundCtaCount: boundCta.length, freeCtaIds: freeCta.map(el => el.id) };
}

/** The server only knows the saved Property; the notice quotes the price on the design's listing. */
function withLocalPrice(message: string): string {
  const local = formatListingPrice(useV3ListingStore.getState().snapshot.applied.property);
  return local ? message.replace(/Your listing still says .*\.$/, `Your listing still says ${local}.`) : message;
}
const planKey = (p: NonNullable<ReturnType<typeof plan>>) => JSON.stringify([p.target.pending, p.target.overrides, [...p.targets], p.freeCtaIds]);

// The listing hook restores artwork-side metadata on Undo/Redo; the fields this version itself touched are re-applied on top,
// so later unrelated pending edits (contact, specs) are never rolled back.
interface Touched {
  pendingStatus: string; appliedStatus: string; pendingTagline: string; appliedTagline: string;
  appliedPrice: Pick<V3ListingSnapshot['applied']['property'], 'amount' | 'currency' | 'country' | 'rentalPeriod'>;
  overrides: Record<string, string | undefined>;
}
const touchedOf = (snapshot: V3ListingSnapshot, ids: string[]): Touched => {
  const { amount, currency, country, rentalPeriod } = snapshot.applied.property;
  return {
    pendingStatus: snapshot.pending.property.status, appliedStatus: snapshot.applied.property.status,
    pendingTagline: snapshot.pending.brand.tagline, appliedTagline: snapshot.applied.brand.tagline,
    appliedPrice: { amount, currency, country, rentalPeriod },
    overrides: Object.fromEntries(ids.map(id => [id, snapshot.overrides[id]])),
  };
};
const withTouched = (snapshot: V3ListingSnapshot, t: Touched, priceTouched: boolean, taglineTouched: boolean): V3ListingSnapshot => {
  const next = structuredClone(snapshot);
  next.pending.property.status = t.pendingStatus; next.applied.property.status = t.appliedStatus;
  // Only a version that rewrote the bound button wording restores it; otherwise a later tagline edit would be rolled back.
  if (taglineTouched) { next.pending.brand.tagline = t.pendingTagline; next.applied.brand.tagline = t.appliedTagline; }
  if (priceTouched) Object.assign(next.applied.property, t.appliedPrice);
  for (const [id, value] of Object.entries(t.overrides)) { if (value === undefined) delete next.overrides[id]; else next.overrides[id] = value; }
  return next;
};
const beforeKeep = new WeakMap<CanvasElement[], { touched: Touched; price: boolean; tagline: boolean }>();
const afterKeep = new WeakMap<CanvasElement[], { touched: Touched; price: boolean; tagline: boolean }>();
useCanvasStore.subscribe((next, previous) => {
  const undoing = next.elements === previous.history.past.at(-1) && next.history.past.length === previous.history.past.length - 1;
  const redoing = next.elements === previous.history.future[0] && next.history.future.length === previous.history.future.length - 1;
  const saved = (undoing ? beforeKeep : redoing ? afterKeep : null)?.get(next.elements);
  if (saved) useV3ListingStore.setState({ snapshot: withTouched(useV3ListingStore.getState().snapshot, saved.touched, saved.price, saved.tagline) });
});

function preview(p: NonNullable<ReturnType<typeof plan>>, ctaText: string | undefined) {
  const base = p.added ? [...p.elements, p.added] : p.elements;
  const applied = applyListingSnapshot(p.target, structuredClone(base)).elements;
  return applied.map((el, i) => {
    const before = base[i];
    if (p.freeCtaIds.includes(el.id)) return { ...before, content: ctaText } as CanvasElement;
    return p.targets.has(el.id) ? el : before;
  });
}

export const resolveMakeVersion: ResultResolver = data => {
  const payload = data as { kind?: unknown; status?: unknown; ctaText?: unknown; assumed?: unknown; message?: unknown; action?: unknown } | null;
  if (payload?.kind === 'make-version-notice') {
    if (typeof payload.message !== 'string' || !payload.message.trim() || payload.action !== 'open-listing') return unavailableResult();
    return { status: 'notice', message: withLocalPrice(payload.message), actions: [{ label: 'Open Listing', action: 'open-listing' }] };
  }
  if (payload?.kind !== 'make-version' || typeof payload.status !== 'string' || !payload.status.trim()) return unavailableResult();
  const status = payload.status.trim();
  const ctaText = typeof payload.ctaText === 'string' && payload.ctaText.trim() ? payload.ctaText.trim() : undefined;
  const priceImproved = status.toUpperCase().startsWith('PRICE IMPROVED');
  if (priceImproved) {
    const { pending, applied } = useV3ListingStore.getState().snapshot;
    const same = (['amount', 'currency', 'country', 'rentalPeriod'] as const).every(k => pending.property[k] === applied.property[k]);
    if (same) {
      return { status: 'notice', message: withLocalPrice('Update the price in Listing first. Your listing still says no price.'),
        actions: [{ label: 'Open Listing', action: 'open-listing' }] };
    }
  }
  let previewedKey = '';
  const badgeId = `status-label-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  let built: ReturnType<typeof plan>;
  let elements: CanvasElement[] = [];
  try {
    if (validateListingSnapshot(useV3ListingStore.getState().snapshot).length) return FAILED;
    built = plan(status, ctaText, priceImproved, badgeId);
    if (built) { elements = preview(built, ctaText); previewedKey = planKey(built); }
  } catch { return FAILED; }
  if (!built) return FAILED;
  const addedBadge = !!built.added;
  const reworded = built.boundCtaCount > 0 || built.freeCtaIds.length > 0;
  return {
    status: 'ready',
    title: status.toUpperCase().startsWith('OPEN HOUSE') ? 'Open house version' : priceImproved ? 'Price improved version' : status.toUpperCase() === 'SOLD' ? 'Sold version' : status.toUpperCase() === 'JUST LISTED' ? 'Just listed version' : 'New version',
    candidates: [{ kind: 'design', elements }],
    variants: [{ name: status }],
    changed: [addedBadge ? 'Status label (added)' : 'Status', ...(reworded ? ['Button wording'] : []), ...(priceImproved ? ['Price'] : [])],
    notTouched: [...(priceImproved ? [] : ['Price']), 'Specs', 'Contact', 'Photos'],
    assumed: typeof payload.assumed === 'string' ? payload.assumed : undefined,
    note: ctaText ? undefined : NO_CTA_NOTE,
    costLabel: 'Free',
    commit: () => {
      const fail = (message: string, stale = false) => ({ kept: false, skipped: [] as string[], message, stale });
      try {
        const { selectedListingId, appliedListingId } = useV3ListingStore.getState().snapshot;
        if (selectedListingId && appliedListingId && selectedListingId !== appliedListingId) return fail(KEEP_OTHER_LISTING, true);
        const current = plan(status, ctaText, priceImproved, badgeId);
        if (!current) return fail(KEEP_FAILED);
        // Keep applies exactly what was previewed: changed inputs mean this card is out of date.
        if (planKey(current) !== previewedKey) return fail(KEEP_STALE, true);
        const before = current.elements;
        const keepPending = structuredClone(current.snapshot.pending);
        keepPending.property.status = status;
        if (ctaText && current.boundCtaCount) keepPending.brand.tagline = ctaText;
        // A new status label joins the canvas first, so the apply below links and fills it in the same step.
        if (current.added) useCanvasStore.setState({ elements: [...before, current.added] });
        // Apply the version's record to the design, then put the user's real pending edits back.
        useV3ListingStore.setState({ snapshot: current.target });
        const result = v3ListingActions.applyToDesign();
        if (!result.ok) {
          if (current.added) useCanvasStore.setState({ elements: before });
          useV3ListingStore.setState({ snapshot: current.snapshot });
          return fail(KEEP_FAILED);
        }
        if (current.added) {
          // One undo step: the apply recorded the canvas with the empty label; Undo must return to the design without it.
          const history = useCanvasStore.getState().history;
          const last = history.past.at(-1);
          if (last && last.length === before.length + 1 && last.some(el => el.id === current.added!.id)) {
            useCanvasStore.setState({ history: { ...history, past: [...history.past.slice(0, -1), before] } });
          }
        }
        const applied = useCanvasStore.getState().elements;
        const overrides = useV3ListingStore.getState().snapshot.overrides;
        // Same history step: every other element stays exactly as drawn.
        useCanvasStore.setState({ elements: applied.map((el, i) => current.freeCtaIds.includes(el.id) && el.type === 'text'
          ? { ...el, content: ctaText! } : current.targets.has(el.id) ? el : before[i]) });
        useV3ListingStore.setState({ snapshot: { ...useV3ListingStore.getState().snapshot, overrides }, lastApply: null });
        v3ListingActions.setPending(keepPending);
        // Undo/redo restore what this version changed in the listing along with the artwork.
        const ids = [...current.targets];
        const tagline = Boolean(ctaText && current.boundCtaCount);
        beforeKeep.set(before, { touched: touchedOf(current.snapshot, ids), price: priceImproved, tagline });
        afterKeep.set(useCanvasStore.getState().elements, { touched: touchedOf(useV3ListingStore.getState().snapshot, ids), price: priceImproved, tagline });
        return { kept: true, skipped: [] as string[] };
      } catch { return fail(KEEP_FAILED); }
    },
  };
};
