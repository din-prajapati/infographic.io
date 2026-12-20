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
  /** "an empty covered parking area with no vehicles" */
  parking?: string;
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

function optionsFor(h: TypicalHome): [Option, Option, Option] {
  const listed = new Set(h.features.flatMap((f) => matchPropertyFeatures(f)));
  const pool = listed.has('pool'), garden = listed.has('garden');
  const plants = h.country && WARM_CLIMATE.has(h.country) ? 'tropical plants' : 'plants';
  const lit = !h.note || EVENING.test(h.note) ? 'lit ' : '';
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
    default: return [
      { name: 'Front view', scene: `The whole front of the ${h.building}, ${
        garden ? `seen from the garden path, with the lawn and ${plants} ${pool ? 'on one side and the swimming pool on the other' : 'on both sides'}`
          : pool ? 'with the swimming pool beside it' : 'seen from the entrance path'}.` },
      pool ? { name: 'Poolside', scene: `The ${h.building} seen across the swimming pool, its ${lit}windows reflected in the still water${garden ? ', with the garden behind' : ''}.` }
        : garden ? { name: 'Garden view', scene: `The ${h.building} seen from across the garden, framed by the lawn and ${plants}.` }
          : { name: 'Side view', scene: `The ${h.building} seen at an angle, showing its front and one side.` },
      { name: 'Entrance', hides: 'pool', scene: `The entrance seen a little closer: a wide wooden front door, stone steps and ${garden ? 'garden planting' : 'potted plants'} on both sides.` },
    ];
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
  const subject = option.name === 'Entrance' ? 'The entrance' : inside ? 'The room' : h.view === 'exterior' ? 'The home' : 'The scene';
  return [
    `Photorealistic photograph of ${what}${COUNTRY_HOME[h.country ?? ''] ?? 'a'} home, ${h.home}${features.length ? ` with ${joined(features)}` : ''}${country}. Setting: ${setting}.`,
    `${option.scene}${h.parking ? ` There is ${h.parking}.` : ''}`,
    `${subject} sits in the middle of the frame and is the clear subject. ${
      inside ? 'The upper third is plain wall and ceiling. The room is quiet and still.' : `The upper third is plain, open sky. The ${h.view === 'exterior' && option.name !== 'Entrance' ? 'entrance' : 'scene'} is quiet and still, with plain, unmarked walls.`
    } Eye-level view, natural colours, realistic materials, fine detail, high-end ${inside ? 'interior' : 'architectural'} photography.`,
  ].join('\n\n');
}
