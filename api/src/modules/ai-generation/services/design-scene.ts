import { matchPropertyFeatures } from '@shared/property-features';
import { LISTING_COUNTRY_LABELS } from '@shared/listingWorkflow';
import { COUNTRY_HOME } from './backdrop-scene';

/**
 * "Design from my listing" prompts (owner decision 2026-12-20; the owner tried both on Ideogram's site first).
 * Three options are three different pictures, and each has a name the card shows. Neither prompt carries a price,
 * address, size, contact or name, and neither names what must not appear: that is the negative prompt's job.
 */

// ── With a listing photo: the same home, only the light and sky change ─────────────────────────────────────────

/** Words for the photo's subject. Only types whose photo shows the house itself; anything else is "home". */
const PHOTO_SUBJECTS: ReadonlyArray<[RegExp, string]> = [
  [/\b(?:row ?house|town ?house)/i, 'townhouse'], [/\bfarm ?house/i, 'farmhouse'], [/\bbungalow/i, 'bungalow'], [/\bvilla/i, 'villa'],
  [/\b(?:property|plot|land|commercial|office|shop|retail|warehouse|industrial)\b/i, 'property'],
];
/** A fixed word for the Listing's free-text type, so the text itself never reaches the prompt. */
export const photoSubjectOf = (type: unknown): string =>
  (typeof type === 'string' && PHOTO_SUBJECTS.find(([pattern]) => pattern.test(type))?.[1]) || 'home';

const PHOTO_LIGHTS = [
  { name: 'Golden hour', when: 'at golden hour', light: 'Low, warm sunlight falls across the front of the home, with soft long shadows and a clear sky fading from pale blue to warm gold.' },
  { name: 'Blue dusk', when: 'at blue dusk', light: 'Deep blue dusk sky, with warm light glowing softly from the existing windows.' },
  { name: 'Clear morning', when: 'on a clear morning', light: 'Bright, fresh morning light, crisp soft shadows and a clear blue sky with a few thin clouds.' },
] as const;
export const photoOptionName = (index: number): string => PHOTO_LIGHTS[index % 3].name;

/** It names no feature and no country: the photo shows the home, and a named feature may be drawn in. */
export function buildPhotoLightPrompt(subject: string, index: number): string {
  const { when, light } = PHOTO_LIGHTS[index % 3];
  return [
    `The same ${subject} as in the source photo, photographed ${when}. Keep the building exactly as it is: the same shape, walls, windows, doors, roof, materials, colours, surroundings and camera angle.`,
    `Only the light and sky change. ${light}`,
    'The upper third is plain, open sky. The scene is quiet and still, with plain, unmarked walls. Natural colours, realistic materials, fine detail, high-end architectural photography.',
  ].join('\n\n');
}

// ── Without a photo: a typical home from the Listing and the agent's answers ───────────────────────────────────

export type HomeView = 'exterior' | 'living-room' | 'bedroom' | 'balcony-view' | 'amenities';

export interface TypicalHome {
  view: HomeView;
  /** "a modern four-bedroom two-storey villa" */
  home: string;
  /** "villa", or "building" for a home inside one. */
  building: string;
  country: string | null;
  /** Cleaned Listing features, parking excluded. */
  features: string[];
  /**
   * A listed parking feature, shown only as a brief driveway (owner decision 2026-12-24, US-EDIT-076). Vehicles are kept
   * out by the negative prompt (cars, number plates), per US-EDIT-067 AC10.
   */
  parking?: 'open' | 'covered';
  /** The agent's cleaned note: the light and mood. */
  note: string;
}

const EVENING = /\b(?:evening|dusk|sunset|twilight|night)\b/i;
const EVENING_LIGHT = 'with a soft dusk sky and warm light glowing from the windows';
const WARM_CLIMATE = new Set(['IN', 'AE']);

const joined = (words: readonly string[]) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0]);
/** "Garden" → "a garden"; plurals and mass nouns take no article; "EV charging" keeps its capitals. */
const withArticle = (feature: string) => {
  const text = /^\p{Lu}\p{Ll}/u.test(feature) ? feature[0].toLowerCase() + feature.slice(1) : feature;
  if (/^(?:an?|the)\s/i.test(text) || /(?:s|ing|security|backup|water)$/i.test(text)) return text;
  return `${/^[aeiou]/i.test(text) ? 'an' : 'a'} ${text}`;
};

interface Option { name: string; scene: string; hides?: 'pool' }

/**
 * Exterior scenes (owner decision 2026-12-24, US-EDIT-076, after a paid run gave a small house under a huge empty sky,
 * bare boundary walls and an empty tarmac foreground): the home is seen close up and fills the width, with greenery
 * along the front; parking is only a brief driveway. What must not appear is the negative prompt's job.
 */
function exteriorOptions(h: TypicalHome, pool: boolean, garden: boolean): [Option, Option, Option] {
  const warm = !!h.country && WARM_CLIMATE.has(h.country);
  const greenery = warm ? 'lush green plants, small palms and flowering shrubs' : 'lush green plants and flowering shrubs';
  const Greenery = greenery[0].toUpperCase() + greenery.slice(1);
  const lit = !h.note || EVENING.test(h.note) ? 'lit ' : '';
  const close = 'filling most of the width of the frame';
  const toDoor = `${h.parking ? `a clean stone-paved driveway leads${h.parking === 'covered' ? ' past a covered carport' : ''}` : 'a stone-paved path leads'} to a wooden front door`;
  const beside = h.parking ? `, beside a clean stone-paved driveway${h.parking === 'covered' ? ' and a covered carport' : ''}` : '';
  return [
    { name: 'Front view', scene: `The front of the ${h.building} seen close up, ${close}${pool && !garden ? ', with the swimming pool beside it' : ''}. ${
      garden ? `A neat lawn, ${greenery}` : Greenery} grow along the front${pool && garden ? ', with the swimming pool to one side' : ''}, and ${toDoor}.` },
    pool ? { name: 'Poolside', scene: `The ${h.building} seen across the swimming pool, ${close}, its ${lit}windows reflected in the still water. ${Greenery} grow around the pool${garden ? ', with a neat lawn beside it' : ''}.` }
      : garden ? { name: 'Garden view', scene: `The ${h.building} seen from across the garden, ${close}, framed by a neat lawn and ${warm ? 'tropical' : 'green'} plants in the foreground.` }
        : { name: 'Side view', scene: `The ${h.building} seen at an angle, showing its front and one side, ${close}. ${Greenery} grow along the front${beside}.` },
    { name: 'Entrance', hides: 'pool', scene: `The entrance seen close up, filling most of the frame: a wide wooden front door, stone steps and ${garden ? 'garden planting' : 'potted plants'} on both sides.` },
  ];
}

function optionsFor(h: TypicalHome): [Option, Option, Option] {
  const listed = new Set(h.features.flatMap((f) => matchPropertyFeatures(f)));
  const pool = listed.has('pool'), garden = listed.has('garden');
  switch (h.view) {
    case 'living-room': return [
      { name: 'Whole room', scene: 'The whole living room, seen from one corner, with a comfortable sofa, a low table and a large rug.' },
      { name: 'Seating area', scene: 'The seating area seen a little closer, with layered cushions, a low table and a floor lamp.' },
      { name: 'By the window', scene: 'The side of the living room by a large window, with light curtains and an armchair.' },
    ];
    case 'bedroom': return [
      { name: 'Whole room', scene: 'The whole bedroom, seen from the doorway, with a neatly made double bed as the centre.' },
      { name: 'Bedside', scene: 'The bed seen a little closer, with soft linen, a bedside table and a small lamp.' },
      { name: 'By the window', scene: 'The side of the bedroom by a large window, with light curtains and a chair.' },
    ];
    case 'balcony-view': return [
      { name: 'Open view', scene: 'The open view from the balcony, seen over a simple railing.' },
      { name: 'Seating', scene: 'The balcony with two chairs and a small table, facing the open view.' },
      { name: 'From the doorway', scene: 'The balcony seen from inside through an open door, with the view beyond.' },
    ];
    case 'amenities': return [
      { name: 'Wide view', scene: "The residential building's shared amenities in one wide view." },
      { name: 'Closer view', scene: 'The shared amenities seen a little closer, with fine materials and planting.' },
      { name: 'With the building', scene: 'The shared amenities seen at an angle, with the residential building behind.' },
    ];
    default: return exteriorOptions(h, pool, garden);
  }
}

export const typicalHomeOptionName = (h: TypicalHome, index: number): string => optionsFor(h)[index % 3].name;

export function buildTypicalHomePrompt(h: TypicalHome, index: number): string {
  const option = optionsFor(h)[index % 3];
  const features = h.features.filter((f) => !(option.hides && matchPropertyFeatures(f).includes(option.hides))).map(withArticle);
  const inside = h.view === 'living-room' || h.view === 'bedroom';
  const what = h.view === 'living-room' ? 'the living room of ' : h.view === 'bedroom' ? 'a bedroom in ' : h.view === 'balcony-view' ? 'the balcony of ' : '';
  const country = h.country ? `, with ${inside ? 'furnishing and details' : 'architecture and planting'} typical of ${LISTING_COUNTRY_LABELS[h.country]}` : '';
  // A note that only says "evening light" still gets the light it was tested with.
  const setting = h.note ? `${h.note}${!inside && EVENING.test(h.note) ? `, ${EVENING_LIGHT}` : ''}` : inside ? 'soft natural daylight' : `evening light, ${EVENING_LIGHT}`;
  const sky = `a calm strip of ${!h.note || EVENING.test(h.note) ? 'evening ' : ''}sky`;
  // Interiors are unchanged (not yet seen by the owner); outdoor scenes fill the frame (US-EDIT-076).
  const framing = inside ? 'The room sits in the middle of the frame and is the clear subject. The upper third is plain wall and ceiling. The room is quiet and still.'
    : h.view !== 'exterior' ? 'The scene fills most of the frame and is the clear subject, with a calm strip of sky above it. The scene is quiet and still.'
      : `${option.name === 'Entrance' ? 'The entrance is large in the frame and is the clear subject.' : `The ${h.building} is large in the frame and is the clear subject, with ${sky} above it.`} Textured stone and warm wood details on the walls.`;
  return [
    `Photorealistic photograph of ${what}${COUNTRY_HOME[h.country ?? ''] ?? 'a'} home, ${h.home}${features.length ? ` with ${joined(features)}` : ''}${country}. Setting: ${setting}.`,
    option.scene,
    `${framing} Eye-level view, natural colours, realistic materials, fine detail, high-end ${inside ? 'interior' : 'architectural'} photography.`,
  ].join('\n\n');
}
