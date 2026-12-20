import { PROPERTY_FEATURES, matchPropertyFeatures, type PropertyFeature } from '@shared/property-features';
import { LISTING_COUNTRY_LABELS } from '@shared/listingWorkflow';

/**
 * US-EDIT-062 — the scene prompt for a generated background with a mood (owner decisions 2026-12-20, ADR-007 §2a).
 *
 * The same master prompt was tried by the owner on another image model first. Its variables: country, home type and
 * visible features come from the Listing; the mood from the agent; the scene differs per option, so the three options are
 * three pictures and match their names ("Diya glow", "Rangoli warmth", "Lantern evening"). It never carries a price,
 * address, size, room count, contact or name, and never names what must not appear: that is the negative prompt's job.
 */
export interface BackdropScene {
  /** A phrase from HOME_TYPES, never the Listing's own free text. */
  homeType: string;
  /** ISO 3166-1 alpha-2, or null when unknown. */
  country: string | null;
  /** Canonical names of Listing features that can be seen from outside. */
  features: PropertyFeature[];
}

const HOME_TYPES: ReadonlyArray<[RegExp, string]> = [
  [/\b(?:row ?house|town ?house|terraced)/i, 'modern townhouse'],
  [/\bpent ?house/i, 'modern penthouse apartment building'],
  [/\b(?:apartment|flat|condo|studio)/i, 'modern apartment building'],
  [/\bfarm ?house/i, 'modern farmhouse'],
  [/\bbungalow/i, 'modern bungalow'],
  [/\bvilla/i, 'modern villa'],
];
/** Types with no home to show: these keep the decorative background. */
const NOT_A_HOME = /\b(?:plot|land|commercial|office|shop|retail|warehouse|industrial)\b/i;

const VISIBLE_FEATURES: ReadonlySet<PropertyFeature> = new Set<PropertyFeature>([
  'pool', 'garden', 'terrace', 'rooftop', 'sea view', 'lake view', 'river view',
]);

/** The Listing facts a scene may use, reduced to fixed words; null when the Listing isn't a home. */
export function backdropSceneOf(listing: { type: string; country?: string | null; features: readonly string[] }): BackdropScene | null {
  if (NOT_A_HOME.test(listing.type)) return null;
  const listed = new Set(listing.features.flatMap((f) => matchPropertyFeatures(f)));
  const country = listing.country?.trim().toUpperCase();
  return {
    homeType: HOME_TYPES.find(([pattern]) => pattern.test(listing.type))?.[1] ?? 'modern house',
    country: country && country in LISTING_COUNTRY_LABELS ? country : null,
    features: PROPERTY_FEATURES.filter((f) => listed.has(f) && VISIBLE_FEATURES.has(f)),
  };
}

export const COUNTRY_HOME: Record<string, string> = {
  IN: 'an Indian', US: 'an American', GB: 'a British', CA: 'a Canadian', AE: 'an Emirati', DE: 'a German', FR: 'a French',
  ES: 'a Spanish', IT: 'an Italian', NL: 'a Dutch', IE: 'an Irish', PT: 'a Portuguese', BE: 'a Belgian', AT: 'an Austrian',
};

interface Occasion { test: RegExp; light: string; scenes: readonly [string, string, string] }
/** What an occasion looks like. The model gets the prompt as written (magic prompt off), so a bare "Diwali" shows little. */
const OCCASIONS: readonly Occasion[] = [
  {
    test: /\b(?:diwali|deepavali|diyas?)\b/i,
    light: 'Deep blue dusk sky, warm golden light glowing from the windows and the decorations.',
    scenes: [
      'Dozens of lit clay diya oil lamps line both sides of the entrance path and every front step, their small flames reflecting on the polished stone. Marigold garlands hang over the front door.',
      'A large, colourful circular rangoli made of flower petals and coloured powder covers the ground in front of a carved wooden door. Thick orange and yellow marigold garlands frame the doorway, and a ring of lit clay diyas surrounds the rangoli.',
      'Glowing star-shaped paper lanterns, the traditional akash kandil, hang from the balcony and porch. Long strings of warm fairy lights drape across the front of the home, with a few lit clay diyas on the steps.',
    ],
  },
  {
    test: /\b(?:christmas|xmas)\b/i,
    light: 'Deep blue evening sky, warm golden light glowing from the windows and the decorations.',
    scenes: [
      'A tall fir tree covered in warm lights and red and gold baubles stands beside the entrance, with an evergreen wreath on the front door.',
      'Thick evergreen garlands with pine cones and red ribbons frame the doorway, with glowing lanterns on the front steps.',
      'Long strings of warm fairy lights follow the roofline, porch and trees, with a wreath on the front door.',
    ],
  },
  {
    test: /\bholi\b/i,
    light: 'Bright, clear spring daylight.',
    scenes: [
      'Soft clouds of pink, yellow and turquoise powder drift across the entrance, settling on the front steps.',
      'Brass plates heaped with brightly coloured powder are arranged on the front steps, among fresh flower petals.',
      'Garlands of bright spring flowers frame the doorway, with a colourful flower-petal rangoli on the ground in front.',
    ],
  },
  {
    test: /\beid\b/i,
    light: 'Soft twilight sky with a thin crescent moon, warm golden light glowing from the windows.',
    scenes: [
      'Ornate metal lanterns with patterned light line the entrance path and front steps.',
      'Glowing golden lanterns hang at different heights around the doorway, casting soft patterns on the walls.',
      'Long strings of warm fairy lights drape across the front of the home, with a few ornate lanterns by the door.',
    ],
  },
];
/** Any other mood: the mood sets the light, and each option is a different view. */
const VIEWS = [
  'The whole front of the home, seen from the entrance path.',
  'The welcoming entrance and doorway, seen a little closer.',
  'The home seen at an angle, framed by the plants and open space around it.',
] as const;

const joined = (words: readonly string[]) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0]);

/** The prompt for one option. `mood` is already cleaned: no facts, contacts, names or digits. */
export function buildBackdropScenePrompt(scene: BackdropScene, mood: string, index: number, colors = ''): string {
  // A feature the agent named is already in the mood.
  const named = new Set<string>(matchPropertyFeatures(mood));
  const features = scene.features.filter((f) => !named.has(f)).map((f) => `a ${f}`);
  const home = `${COUNTRY_HOME[scene.country ?? ''] ?? 'a'} home, a ${scene.homeType}${features.length ? ` with ${joined(features)}` : ''}`;
  const occasion = OCCASIONS.find(({ test }) => test.test(mood));
  const subject = occasion
    ? 'The festive decorations are the main subject and sit in the middle of the frame, rich and clearly visible.'
    : 'The home sits in the middle of the frame, and the mood is clear in the light, the weather and the surroundings.';
  return [
    `Photorealistic photograph of ${home}${scene.country ? `, with architecture and planting typical of ${LISTING_COUNTRY_LABELS[scene.country]}` : ''}. Setting: ${mood}.${occasion ? ` ${occasion.light}` : ''}`,
    (occasion?.scenes ?? VIEWS)[index % 3],
    `${subject} The upper third is plain, open sky. The entrance is quiet and still, with plain, unmarked walls.${colors ? ` Small accents in ${colors}.` : ''} Eye-level view, natural colours, realistic materials, fine detail, high-end architectural photography.`,
  ].join('\n\n');
}
