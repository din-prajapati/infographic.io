import { assertListingRecord, createEmptyListing, formatListingPrice, formatSpecifications, headlineFromFacts, validateListingRecord, type ListingRecord } from '@shared/listingWorkflow';
import { designMarket, formatAreaForLocale, formatPriceForLocale, formatRoomsForLocale, groupDigits, localeForMarket, localeFromCurrencyToken, LOCALES, MARKETS, marketForLocale, resolveLocale, type MarketId } from '@shared/locale';
import type { BindingDescriptor, CanvasElement } from './canvasTypes';
import { isBuiltInPropertySamplePhoto } from './v3TemplatePhotos';
import { applySlotFormat } from './slotFormatting';
import { fitTextToBox } from './v3FitText';

/** Infer only a timezone market, leaving unknown or unavailable zones unresolved. */
export function timezoneDesignMarket(timezone?: string): MarketId | null {
  if (timezone === undefined) {
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      // An unavailable browser timezone leaves no fallback to infer.
      return null;
    }
  }
  return marketForLocale(resolveLocale({ timezone }).id);
}

/** The listing country wins; the browser timezone supplies only a fallback. */
export function listingDesignMarket(record: ListingRecord, timezone?: string): MarketId | null {
  return designMarket(record, timezoneDesignMarket(timezone));
}

export interface V3ListingBinding { slot: string }
export interface V3ListingSnapshot {
  version: 1; pending: ListingRecord; applied: ListingRecord;
  bindings: Record<string, V3ListingBinding>; appliedBindings: Record<string, V3ListingBinding>;
  overrides: Record<string, string>; detached: string[]; skipped: string[];
  selectedListingId?: string; selectedListingVersion?: number; appliedListingId?: string;
  unreviewedOverrides?: string[];
  /** Made-up text a template opened with, by element. It stands in for facts not given yet and is never one of them. */
  samples?: Record<string, string>;
}
/** True while the element still shows its template's sample text. */
export const isSampleText = (snapshot: Pick<V3ListingSnapshot, 'samples'> | undefined, element: CanvasElement): boolean =>
  element.type === 'text' && !!element.content && snapshot?.samples?.[element.id] === element.content;
export const V3_SLOT_CATALOG: { slot: string; label: string; type: 'text' | 'image' }[] = [
  ...Object.entries({ 'property.name': 'Property name', 'property.headline': 'Headline', 'property.location': 'Address', 'property.price': 'Price', 'property.intent': 'Sale / rent', 'property.status': 'Listing status', 'property.specs': 'Specifications', 'property.beds': 'Bedrooms', 'property.baths': 'Bathrooms', 'property.area': 'Area', 'property.description': 'Description', 'property.features': 'Features', 'agent.name': 'Agent name', 'agent.phone': 'Agent phone', 'agent.email': 'Agent email', 'agent.agency': 'Agency', 'agent.rera': 'Agent licence', 'brand.name': 'Brand name', 'brand.tagline': 'Brand tagline', 'agent.cta': 'Call to action' }).map(([slot, label]) => ({ slot, label, type: 'text' as const })),
  { slot: 'property.heroImage', label: 'Property photo', type: 'image' }, { slot: 'property.galleryImage', label: 'Property photo', type: 'image' }, { slot: 'agent.photo', label: 'Agent photo', type: 'image' }, { slot: 'brand.logo', label: 'Brand logo', type: 'image' },
];
export function isCompatibleListingSlot(element: CanvasElement, slot: string): boolean {
  const known = V3_SLOT_CATALOG.find(item => item.slot === slot || (slot === 'property.facts' && item.slot === 'property.specs'));
  return !!known && element.type === known.type && !element.frameOf;
}
export function listingBindingDescriptor(slot: string, type: 'text' | 'image'): BindingDescriptor {
  return type === 'image' ? { kind: 'image', slot } : ['property.specs', 'property.facts'].includes(slot) ? { kind: 'compound', slot, parts: ['beds', 'baths', 'area', 'areaUnit'] } : { kind: 'field', slot };
}
export function resolveSlot(record: ListingRecord, slot: string): string {
  const { property: p, agent: a, brand: b } = record;
  const market = designMarket(record);
  const words = market ? MARKETS[market].listingWords : undefined;
  const locale = localeForMarket(market);
  const matchingCurrency = locale !== null && localeFromCurrencyToken(p.currency) === locale;
  let price = formatListingPrice(p);
  if (price && matchingCurrency && locale && market && market !== 'IN' && market !== 'US') {
    const conventions = LOCALES[locale];
    const amount = groupDigits(Number(p.amount), conventions.digitGrouping);
    const parts = conventions.symbolPosition === 'before'
      ? [conventions.currencySymbol, amount] : [amount, conventions.currencySymbol];
    const marketPrice = market === 'AE'
      ? formatPriceForLocale(Number(p.amount), locale)
      : parts.join(conventions.symbolSpace ? ' ' : '');
    price = marketPrice && p.transaction === 'rent' ? `${marketPrice} / ${p.rentalPeriod}` : marketPrice;
  }
  const rentalPrice = matchingCurrency && market === 'GB' && p.transaction === 'rent' && p.rentalPeriod === 'month'
    ? price.replace(/ \/ month$/, ` ${MARKETS.GB.listingWords.rentPeriod}`)
    : price;
  let area = p.area ? `${p.area} ${p.areaUnit}` : '';
  let specs = formatSpecifications(p);
  if (locale && market && market !== 'IN' && market !== 'US') {
    const localizedArea = formatAreaForLocale(p.area === '' ? undefined : Number(p.area), locale);
    // The locale supplies grouping, but the listing owns the unit; never convert.
    const areaUnit = p.areaUnit === 'sq m' ? 'm²' : p.areaUnit;
    area = localizedArea ? localizedArea.slice(0, -LOCALES[locale].areaUnit.length) + areaUnit : '';
    const rooms = formatRoomsForLocale(
      p.beds === '' ? undefined : Number(p.beds),
      p.baths === '' ? undefined : Number(p.baths),
      locale,
    );
    specs = [...rooms.split(' | '), area].filter(Boolean).join(' · ');
  }
  const values: Record<string, string> = {
    'property.name': p.name, // US-EDIT-084: no typed headline → one built from the facts.
    'property.headline': p.headline.trim() ? p.headline : headlineFromFacts(p), 'property.location': p.address, 'property.address': p.address,
    'property.price': rentalPrice, 'property.intent': p.transaction === 'rent' ? words?.rent ?? 'FOR RENT' : words?.sale ?? 'FOR SALE',
    'property.status': p.status, 'property.specs': specs, 'property.facts': specs,
    'property.beds': p.beds, 'property.baths': p.baths, 'property.area': area,
    'property.description': p.description, 'property.features': p.features.join('\n'),
    'agent.name': a.name, 'agent.phone': a.phone, 'agent.email': a.email, 'agent.agency': a.agency, 'agent.rera': a.license,
    'brand.name': b.name, 'brand.tagline': b.tagline, 'agent.cta': b.tagline, 'agent.photo': a.photo, 'brand.logo': b.logo,
    // Property photos are assigned explicitly; no ordering/ranking fallback.
    'property.heroImage': '', 'property.galleryImage': '',
  };
  return values[slot] ?? '';
}
export function createListingSnapshot(record: ListingRecord = createEmptyListing(), elements: CanvasElement[] = [], listingId?: string): V3ListingSnapshot {
  assertListingRecord(record);
  const bindings = Object.fromEntries(elements.filter(el => el.slot && isCompatibleListingSlot(el, el.slot)).map(el => [el.id, { slot: el.slot! }]));
  return { version: 1, pending: structuredClone(record), applied: structuredClone(record), bindings, appliedBindings: structuredClone(bindings), overrides: {}, detached: [], skipped: [], ...(listingId ? { selectedListingId: listingId, appliedListingId: listingId } : {}) };
}
export function validateListingSnapshot(value: unknown): string[] {
  if (!value || typeof value !== 'object') return ['v3Listing: expected snapshot'];
  const v = value as Partial<V3ListingSnapshot>;
  const errors = [...validateListingRecord(v.pending).map(e => `pending.${e}`), ...validateListingRecord(v.applied).map(e => `applied.${e}`)];
  if (v.version !== 1) errors.push('v3Listing.version: unsupported version');
  for (const key of ['bindings', 'appliedBindings'] as const) {
    const bindings = v[key];
    if (!bindings || typeof bindings !== 'object' || Array.isArray(bindings) || Object.keys(bindings).length > 5000 || Object.values(bindings).some(b => !b || typeof b.slot !== 'string' || !V3_SLOT_CATALOG.some(c => c.slot === b.slot || (b.slot === 'property.facts' && c.slot === 'property.specs')))) errors.push(`v3Listing.${key}: invalid field links`);
  }
  if (!v.overrides || typeof v.overrides !== 'object' || Array.isArray(v.overrides) || Object.values(v.overrides).some(text => typeof text !== 'string' || text.length > 2 * 1024 * 1024)) errors.push('v3Listing.overrides: invalid customizations');
  if (v.samples !== undefined && (!v.samples || typeof v.samples !== 'object' || Array.isArray(v.samples) || Object.keys(v.samples).length > 5000 || Object.values(v.samples).some(text => typeof text !== 'string' || text.length > 20000))) errors.push('v3Listing.samples: invalid sample text');
  for (const key of ['skipped', 'detached'] as const) if (!Array.isArray(v[key]) || v[key]!.some(id => typeof id !== 'string')) errors.push(`v3Listing.${key}: invalid element ids`);
  if (v.unreviewedOverrides !== undefined && (!Array.isArray(v.unreviewedOverrides) || v.unreviewedOverrides.length > 5000 || v.unreviewedOverrides.some(id => typeof id !== 'string'))) errors.push('v3Listing.unreviewedOverrides: invalid photo review state');
  for (const key of ['selectedListingId', 'appliedListingId'] as const) if (v[key] !== undefined && (typeof v[key] !== 'string' || v[key]!.length > 100)) errors.push(`v3Listing.${key}: invalid identity`);
  if (v.selectedListingVersion !== undefined && (!Number.isInteger(v.selectedListingVersion) || v.selectedListingVersion < 1)) errors.push('v3Listing.selectedListingVersion: invalid version');
  return errors;
}
function formatValue(format: string | undefined, value: string, market: MarketId | null): string {
  return applySlotFormat(format, value, market);
}
export function applyListingSnapshot(snapshot: V3ListingSnapshot, elements: CanvasElement[]): { snapshot: V3ListingSnapshot; elements: CanvasElement[]; skipped: string[] } {
  const errors = validateListingSnapshot(snapshot);
  if (errors.length) throw new Error(errors.join('; '));
  const skipped: string[] = [];
  const market = designMarket(snapshot.pending);
  const next = elements.map(element => {
    const binding = snapshot.bindings[element.id];
    if (!binding || snapshot.detached.includes(element.id) || !isCompatibleListingSlot(element, binding.slot) || Object.prototype.hasOwnProperty.call(snapshot.overrides, element.id)) return element;
    const value = resolveSlot(snapshot.pending, binding.slot);
    // Sample text waits for its fact, but never stands beside the facts of a saved listing.
    if (!value && !snapshot.selectedListingId && isSampleText(snapshot, element)) return element;
    if (element.type === 'text') return { ...element, slot: binding.slot, binding: listingBindingDescriptor(binding.slot, 'text'), content: formatValue(element.slotFormat, value, market) };
    if (element.type === 'image') {
      if (!value) {
        if (!isBuiltInPropertySamplePhoto(binding.slot, element.src)) skipped.push(element.id);
        return element;
      }
      return { ...element, slot: binding.slot, binding: listingBindingDescriptor(binding.slot, 'image'), src: value };
    }
    return element;
  });
  return { elements: next, skipped, snapshot: { ...structuredClone(snapshot), applied: structuredClone(snapshot.pending), appliedBindings: structuredClone(snapshot.bindings), appliedListingId: snapshot.selectedListingId, skipped } };
}
/**
 * What a reopened design should do with the latest copy of its shared listing (US-PROP-006 AC5):
 *   'none'   — not linked to this listing, the saved version is current, or nothing differs;
 *   'stage'  — the listing changed since the design was saved: load it as pending (artwork changes only on Apply);
 *   'review' — it changed, but the design already holds unapplied listing edits, which must not be overwritten.
 */
export type ListingRefresh = 'none' | 'stage' | 'review';
export function listingRefreshOnReopen(snapshot: V3ListingSnapshot, latest: { id: string; version: number; record: ListingRecord }): ListingRefresh {
  const linkedId = snapshot.appliedListingId ?? snapshot.selectedListingId;
  if (!linkedId || latest.id !== linkedId) return 'none';
  const savedVersion = snapshot.selectedListingId === latest.id ? snapshot.selectedListingVersion : undefined;
  if (savedVersion !== undefined && latest.version <= savedVersion) return 'none';
  if (JSON.stringify(latest.record) === JSON.stringify(snapshot.pending)) return 'none';
  return listingPendingChanges(snapshot) > 0 ? 'review' : 'stage';
}
export function listingPendingChanges(snapshot: V3ListingSnapshot): number {
  let count = 0;
  for (const key of ['property', 'agent', 'brand', 'photos'] as const) {
    if (key === 'photos') { if (JSON.stringify(snapshot.pending.photos) !== JSON.stringify(snapshot.applied.photos)) count++; }
    else for (const field of Object.keys(snapshot.pending[key])) if (JSON.stringify((snapshot.pending[key] as unknown as Record<string, unknown>)[field]) !== JSON.stringify((snapshot.applied[key] as unknown as Record<string, unknown>)[field])) count++;
  }
  if (JSON.stringify(snapshot.bindings) !== JSON.stringify(snapshot.appliedBindings)) count++;
  if (snapshot.selectedListingId !== snapshot.appliedListingId) count++;
  return count;
}

/** US-EDIT-084 AC5: Apply never shrinks linked text below this share of its size before Apply. */
export const APPLY_FIT_FLOOR = 0.6;
/**
 * US-EDIT-084 AC5/AC6: linked text that Apply changed and that now overflows its box is shrunk to fit, down to 60% of
 * its size before Apply. Text that still overflows there, locked text, and text that cannot be measured keep their size.
 */
export function fitAppliedText(before: CanvasElement[], after: CanvasElement[], measure?: (element: Extract<CanvasElement, { type: 'text' }>) => number): CanvasElement[] {
  const previous = new Map(before.map(element => [element.id, element]));
  return after.map(element => {
    const old = previous.get(element.id);
    if (element.type !== 'text' || old?.type !== 'text' || element.locked || !element.slot || old.content === element.content) return element;
    const fit = measure ? fitTextToBox(element, measure) : fitTextToBox(element);
    if (fit.status !== 'fitted' || fit.fontSize < old.fontSize * APPLY_FIT_FLOOR) return element;
    return { ...element, fontSize: fit.fontSize };
  });
}
