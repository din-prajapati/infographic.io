/**
 * US-EDIT-067 AC2a (ADR-007 §3) — common property features with their synonyms, so an illustrative image never shows
 * a feature the Listing doesn't have, whether it came from a chip or from the agent's note.
 *
 * Matching is whole-word and case-insensitive. Known limit: phrasing outside this vocabulary is not caught; wider
 * refusals belong to US-EDIT-069. Shared with the V3 question card (US-EDIT-068).
 */
export const PROPERTY_FEATURE_VOCABULARY = {
  pool: ['swimming pool', 'infinity pool', 'plunge pool', 'pool'],
  garden: ['garden', 'lawn'],
  'sea view': ['sea view', 'ocean view', 'sea facing', 'sea-facing', 'beach view'],
  terrace: ['terrace'],
  rooftop: ['rooftop', 'roof top', 'roof deck'],
  gym: ['gymnasium', 'gym', 'fitness centre', 'fitness center'],
  clubhouse: ['clubhouse', 'club house'],
  parking: ['car parking', 'covered parking', 'parking', 'garage', 'car park'],
  lift: ['lift', 'elevator'],
  jacuzzi: ['jacuzzi', 'hot tub'],
  fireplace: ['fireplace'],
  'lake view': ['lake view', 'lake facing', 'lake-facing'],
  'river view': ['river view', 'river facing', 'river-facing'],
} as const satisfies Record<string, readonly string[]>;

export type PropertyFeature = keyof typeof PROPERTY_FEATURE_VOCABULARY;
export const PROPERTY_FEATURES = Object.keys(PROPERTY_FEATURE_VOCABULARY) as PropertyFeature[];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Whole-word, case-insensitive; a hyphen or space inside a synonym matches either. */
const phrase = (synonym: string) => escape(synonym).replace(/\\?[- ]/g, '[-\\s]+');
const wordRegex = (synonyms: readonly string[], flags: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...synonyms].sort((a, b) => b.length - a.length).map(phrase).join('|')})(?![\\p{L}\\p{N}])`, flags);

/** The words that lead into a feature ("with a", "by the"); they go with it, so "warm lights, with a pool" reads on. */
const LEAD_IN = '(?:(?<![\\p{L}\\p{N}])(?:with|and|plus|by|near|beside|overlooking|featuring|including|of|in|at|around)\\s+)?(?:(?<![\\p{L}\\p{N}])(?:an?|the|its|our)\\s+)?';

const MATCHERS = PROPERTY_FEATURES.map((feature) => ({
  feature,
  test: wordRegex(PROPERTY_FEATURE_VOCABULARY[feature], 'iu'),
  strip: new RegExp(LEAD_IN + wordRegex(PROPERTY_FEATURE_VOCABULARY[feature], 'iu').source, 'giu'),
}));

/** The canonical features a piece of text names, in vocabulary order, without repeats. */
export function matchPropertyFeatures(text: string): PropertyFeature[] {
  if (!text) return [];
  return MATCHERS.filter((m) => m.test.test(text)).map((m) => m.feature);
}

/** Whether the Listing's own features (free text, e.g. "Swimming Pool") include this canonical feature. */
export function listingHasFeature(listingFeatures: readonly string[], feature: PropertyFeature): boolean {
  return listingFeatures.some((f) => matchPropertyFeatures(f).includes(feature));
}

/**
 * Removes every vocabulary feature the Listing doesn't have from the note. Returns the cleaned note and the canonical
 * names left out (empty when nothing was removed). Features the Listing does have stay as typed.
 */
export function removeUnlistedFeatures(note: string, listingFeatures: readonly string[]): { note: string; leftOut: PropertyFeature[] } {
  const leftOut: PropertyFeature[] = [];
  let cleaned = note ?? '';
  for (const m of MATCHERS) {
    if (!m.test.test(cleaned) || listingHasFeature(listingFeatures, m.feature)) continue;
    leftOut.push(m.feature);
    cleaned = cleaned.replace(m.strip, ' ');
  }
  if (leftOut.length) cleaned = cleaned.replace(/^\s*(?:and|with|plus)\s+/i, '').replace(/[,;\s]+$/, '');
  return { note: cleaned.replace(/\s+([,.;!?])/g, '$1').replace(/\s{2,}/g, ' ').trim(), leftOut };
}
