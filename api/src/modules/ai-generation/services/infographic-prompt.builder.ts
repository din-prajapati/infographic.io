/**
 * Infographic Prompt Builder — pure functions, NO AI calls, NO cost.
 *
 * Single source of truth for the text that appears on every generated
 * infographic, regardless of which image model family renders it:
 *
 *   V2/V3  →  buildImagePrompt() output sent directly as the text prompt
 *   V4     →  buildImagePrompt() output sent to Ideogram magic-prompt-v4
 *             for structural conversion, then verified against
 *             buildExpectedTexts() before generation
 *
 * Experiment evidence (docs/testing/reports/ideogram-v4-experiment-2026-07-03):
 * hand-built sparse json_prompts cause V4 to invent filler panels with
 * garbled pseudo-text; the text-prompt → magic-prompt conversion produces
 * flawless output. Hence: we author text prompts, Ideogram authors JSON.
 */

import {
  LOCALES,
  type LocaleId,
  formatPriceForLocale,
  formatAreaForLocale,
  formatRoomsForLocale,
} from '@shared/locale';
import { PROPERTY_FEATURE_VOCABULARY, matchPropertyFeatures, type PropertyFeature } from '@shared/property-features';
import { buildPhotoLightPrompt, buildTypicalHomePrompt, photoOptionName, photoSubjectOf, typicalHomeOptionName, type TypicalHome } from './design-scene';
import { buildBackdropScenePrompt, type BackdropScene } from './backdrop-scene';

const COLOR_NAMES: Record<string, string> = {
  '#1F1F1F': 'charcoal black', '#D4AF37': 'gold', '#FFFFFF': 'white', '#ffffff': 'white',
  '#F5F5F5': 'off-white', '#8B7355': 'warm brown', '#0F172A': 'midnight navy',
  '#3B82F6': 'bright blue', '#60A5FA': 'sky blue', '#DBEAFE': 'pale blue',
  '#14532D': 'forest green', '#16A34A': 'emerald green', '#86EFAC': 'light green',
  '#F0FDF4': 'mint white', '#1E293B': 'dark slate', '#334155': 'slate grey',
  '#94A3B8': 'cool grey', '#E2E8F0': 'light grey', '#7C2D12': 'deep burgundy',
  '#EA580C': 'burnt orange', '#FB923C': 'warm orange', '#FED7AA': 'peach',
  '#4C1D95': 'deep purple', '#7C3AED': 'violet', '#A78BFA': 'lavender',
  '#EDE9FE': 'pale lavender', '#1F448B': 'deep navy blue', '#000000': 'black',
};

function toNumber(value?: number | string, integer = false): number | null {
  if (value === undefined || value === null || value === '') return null;
  const num =
    typeof value === 'string'
      ? (integer ? parseInt(value.replace(/[^0-9]/g, ''), 10) : parseFloat(value.replace(/[^0-9.]/g, '')))
      : value;
  return !num || isNaN(num) ? null : num;
}

/**
 * Abbreviated price — "$500K" renders more reliably than "$500,000" in image models.
 *
 * `locale` and `currencyToken` come from the client (US-GEN-003): the extraction
 * contract types `price` as a bare number, so by the time this runs the symbol the
 * user typed is long gone. Omitting both yields passthrough — digits with no invented
 * currency — rather than the old hardcoded "$".
 */
export function formatPriceShort(
  price?: number | string,
  locale: LocaleId | null = null,
  currencyToken: string | null = null,
): string {
  const num = toNumber(price);
  if (num === null) return '';
  return formatPriceForLocale(num, locale, currencyToken);
}

/** Formatted area with the locale's unit (SQ FT when unresolved). */
export function formatSqft(sqft?: number | string, locale: LocaleId | null = null): string {
  const num = toNumber(sqft, true);
  if (num === null) return '';
  return formatAreaForLocale(num, locale);
}

/** Map a hex color to a natural-language name image models understand. */
export function hexToColorName(hex: string): string {
  if (COLOR_NAMES[hex]) return COLOR_NAMES[hex];
  if (COLOR_NAMES[hex.toUpperCase()]) return COLOR_NAMES[hex.toUpperCase()];
  const c = hex.replace('#', '');
  if (c.length !== 6) return hex;
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) {
    if (l > 0.95) return 'white';
    if (l > 0.55) return 'grey';
    return 'black';
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  if (s < 0.1) {
    if (l > 0.85) return 'light grey';
    if (l > 0.25) return 'dark grey';
    return 'black';
  }
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  if (h >= 345 || h < 16) return 'warm red';
  if (h < 46) return 'orange';
  if (h < 66) return 'yellow';
  if (h < 151) return 'green';
  if (h < 201) return 'teal';
  if (h < 261) return 'blue';
  if (h < 301) return 'purple';
  return 'pink';
}

/**
 * Extraction sometimes defaults the agent name to the literal string "Agent".
 * Rendering that placeholder onto the image is a bug — treat it as absent.
 */
function realAgentName(name?: string): string {
  const n = (name || '').trim();
  return n && n.toLowerCase() !== 'agent' ? n : '';
}

/** The exact strings that must appear on the finished infographic. */
export interface ExpectedText {
  /** Field identity, used in repair logs. */
  key: 'headline' | 'address' | 'price' | 'stats' | 'agentName' | 'brokerage';
  value: string;
}

/** Everything derived from property data that both prompt paths need. */
interface PromptParts {
  headline: string;
  /** "FOR RENT" for rentals; empty otherwise, so sale prompts stay byte-identical to the proven format. */
  intent: string;
  address: string;
  price: string;
  stats: string;
  agentName: string;
  brokerage: string;
  colors: string;
}

const RENTAL_PERIODS = ['month', 'week', 'year', 'day'];

function derivePromptParts(propertyData: any, headline: string): PromptParts {
  const rawColors: string[] = propertyData.agent?.brandColors || [];

  // Resolved client-side and carried on the DTO — see formatPriceShort's note.
  const locale: LocaleId | null =
    propertyData.locale && propertyData.locale in LOCALES ? propertyData.locale : null;
  const currencyToken: string | null = propertyData.currencyToken ?? null;

  const rooms = formatRoomsForLocale(propertyData.beds, propertyData.baths, locale);
  const statParts: string[] = [];
  if (rooms) statParts.push(rooms);
  if (propertyData.sqft) statParts.push(formatSqft(propertyData.sqft, locale));
  // US-PROP-007: a rental prints its period with the price ("₹50K / month"), the same form the editor's
  // formatListingPrice uses, so the price check (buildExpectedTexts) covers the period too.
  const isRent = propertyData.listingType === 'for_rent';
  const basePrice = formatPriceShort(propertyData.price, locale, currencyToken);
  const period = isRent && RENTAL_PERIODS.includes(propertyData.rentalPeriod) ? propertyData.rentalPeriod : '';
  return {
    // Truncate — short headlines render more reliably in image models
    headline: headline.length > 32 ? headline.slice(0, 32).trimEnd() + '…' : headline,
    intent: isRent ? 'FOR RENT' : '',
    address: propertyData.address || '',
    price: basePrice && period ? `${basePrice} / ${period}` : basePrice,
    stats: statParts.join(' | '),
    agentName: realAgentName(propertyData.agent?.name),
    brokerage: (propertyData.agent?.brokerage || '').trim(),
    colors: rawColors.length > 0 ? rawColors.map(hexToColorName).join(', ') : '',
  };
}

/**
 * Build the canonical infographic text prompt.
 *
 * This exact format is production-proven: pasted into the Ideogram web UI it
 * produces clean, garble-free output on every model family. Do not restructure
 * it without re-running the experiment in docs/testing/reports/.
 */
export function buildImagePrompt(propertyData: any, headline: string): string {
  const p = derivePromptParts(propertyData, headline);
  const agentLine = [p.agentName, p.brokerage].filter(Boolean).join(', ');

  const lines = [`Professional real estate listing infographic:`];
  lines.push(`- Headline: "${p.headline}"`);
  if (p.intent) lines.push(`- Listing: ${p.intent}`);
  if (p.address) lines.push(`- Address: ${p.address}`);
  if (p.price) lines.push(`- Price: ${p.price}`);
  if (p.stats) lines.push(`- Details: ${p.stats}`);
  if (agentLine) lines.push(`- Agent: ${agentLine}`);
  if (p.colors) lines.push(`- Color scheme: use ${p.colors} as the primary colors throughout the design`);
  lines.push(
    `- Style: modern luxury real estate marketing, photo-overlay layout, editorial typography`,
    `- Layout: property photo as full background, text elements overlaid with strong hierarchy`,
    `- Render every text element accurately and legibly`,
  );
  return lines.join('\n');
}

/** The exact strings the finished image must contain — used to verify V4 conversions. */
export function buildExpectedTexts(propertyData: any, headline: string): ExpectedText[] {
  const p = derivePromptParts(propertyData, headline);
  const expected: ExpectedText[] = [{ key: 'headline', value: p.headline }];
  if (p.address) expected.push({ key: 'address', value: p.address });
  if (p.price) expected.push({ key: 'price', value: p.price });
  if (p.stats) expected.push({ key: 'stats', value: p.stats });
  if (p.agentName) expected.push({ key: 'agentName', value: p.agentName });
  if (p.brokerage) expected.push({ key: 'brokerage', value: p.brokerage });
  return expected;
}

/**
 * US-EDIT-018 AC4 — what a poster prints, for the editor's fields. The strings
 * are exactly the canonical texts the image was asked to render (the same ones
 * `buildExpectedTexts` verifies); beds/baths/sqft are the raw numbers behind
 * the printed stats line, so the editor can fill its steppers without parsing.
 */
export interface PrintedListing {
  headline?: string;
  address?: string;
  price?: string;
  stats?: string;
  agentName?: string;
  brokerage?: string;
  beds?: number;
  baths?: number;
  sqft?: number | string;
}

export function buildPrintedListing(propertyData: any, headline: string): PrintedListing {
  const printed: PrintedListing = {};
  for (const { key, value } of buildExpectedTexts(propertyData, headline)) {
    if (value) printed[key] = value;
  }
  if (Number(propertyData.beds) > 0) printed.beds = Number(propertyData.beds);
  if (Number(propertyData.baths) > 0) printed.baths = Number(propertyData.baths);
  if (Number(propertyData.sqft) > 0) printed.sqft = propertyData.sqft;
  return printed;
}

/** Case/whitespace/linebreak-insensitive comparison form. */
function normalize(s: string): string {
  return s.toUpperCase().replace(/[\n\s]+/g, ' ').replace(/\s*\|\s*/g, ' | ').trim();
}

/** Field-specific patterns used to locate a conversion element that *should* hold a value. */
const REPAIR_LOCATORS: Record<ExpectedText['key'], RegExp> = {
  price: /\$/,
  stats: /\b(BED|BATH|SQ ?FT)\b/i,
  address: /\d+\s+\S+/,
  headline: /.{12,}/, // longest free-text element is almost always the headline
  agentName: /^[A-Za-z .'-]+$/,
  brokerage: /^[A-Za-z0-9 .,'\/&-]+$/,
};

export interface V4RepairResult {
  jsonPrompt: Record<string, any>;
  /** Human-readable log of what was fixed; empty when the conversion was faithful. */
  repairs: string[];
}

/**
 * Verify a magic-prompt-v4 conversion kept our exact strings; repair only on mismatch.
 *
 * CONSERVATIVE by design — experiment E4 showed blanket text replacement
 * corrupts conversions that split fields (e.g. agent name and brokerage as
 * separate styled elements). The conversion is normally faithful (E3), so:
 *   1. If an expected value already appears across the text elements → untouched.
 *   2. Missing value + a locatable corrupted element → overwrite that element only.
 *   3. Missing value + no candidate → append a minimal text element.
 */
export function verifyAndRepairV4JsonPrompt(
  jsonPrompt: Record<string, any>,
  expected: ExpectedText[],
): V4RepairResult {
  const jp = JSON.parse(JSON.stringify(jsonPrompt));
  const elements: Record<string, any>[] = jp?.compositional_deconstruction?.elements ?? [];
  const textElements = elements.filter(e => e?.type === 'text' && typeof e.text === 'string');
  const repairs: string[] = [];

  // One combined haystack — values split across elements (or wrapped with \n) still match
  const haystack = normalize(textElements.map(e => e.text).join(' '));

  const touched = new Set<Record<string, any>>();
  for (const exp of expected) {
    if (haystack.includes(normalize(exp.value))) continue; // faithful — leave alone

    // Locate the element that was *meant* to carry this value and overwrite just it
    const candidate = textElements.find(
      e => !touched.has(e) && REPAIR_LOCATORS[exp.key].test(e.text),
    );
    if (candidate) {
      repairs.push(`${exp.key}: replaced "${candidate.text}" → "${exp.value}"`);
      candidate.text = exp.value;
      touched.add(candidate);
    } else {
      repairs.push(`${exp.key}: missing from conversion — appended "${exp.value}"`);
      elements.push({
        type: 'text',
        text: exp.value,
        desc: 'Small supporting text in the existing typographic style, placed in available space near related content',
      });
    }
  }

  return { jsonPrompt: jp, repairs };
}

/**
 * BL-46 — appended to the text prompt ONLY when it goes to magic-prompt-v4.
 *
 * Left to itself the converter writes its own copy into the layout (agency
 * names, monograms, taglines, specs, and once a phone number and website).
 * Measured 2026-10-25 on one listing: without this line, invented text in 4 of
 * 4 conversions; with it, 0 of 4 — every layout carried exactly our facts.
 * Not added to buildImagePrompt itself: that prompt also feeds the V3 fallback
 * verbatim and is pinned by its own experiment.
 */
export const MAGIC_PROMPT_TEXT_ONLY_INSTRUCTION =
  '- Text: use ONLY the text listed above, exactly as written. Do not add any other words: ' +
  'no brand, agency or company names, logos, monograms or initials, taglines, calls to action, ' +
  'phone numbers, email addresses, websites, social handles, or property specifications that are not listed.';

/** The text prompt as sent to magic-prompt-v4 (BL-46). */
export function buildMagicPromptInput(imagePrompt: string): string {
  return `${imagePrompt}\n${MAGIC_PROMPT_TEXT_ONLY_INSTRUCTION}`;
}

/**
 * Upper-cased word tokens. Thousands separators are joined first ("2,400" →
 * "2400") so a number reads the same however the converter formats it.
 */
function factTokens(s: string): string[] {
  return s
    .toUpperCase()
    .replace(/(\d),(?=\d)/g, '$1')
    .split(/[^\p{L}\p{N}.₹$€£]+/u)
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);
}

export interface StripInventedTextResult {
  jsonPrompt: Record<string, any>;
  /** The text of every element removed, for the generation log. */
  removed: string[];
}

/**
 * BL-46 — drop text the magic-prompt conversion invented.
 *
 * magic-prompt-v4 art-directs well but writes its own copy into the layout:
 * measured 2026-10-25 on one listing over 4 runs, it added a fictional
 * brokerage ("LUXE ESTATES MUMBAI", "MERIDIAN ESTATES") in 3, specs that were
 * not in the prompt ("3 BHK · 2,400 SQ FT · SEA VIEW") in all 4, and in one a
 * phone number and website ("+91 98200 55500 · luxeestates.in/…") that the
 * image model then rendered legibly. A customer's listing must carry only the
 * facts the customer gave us — the BL-40 rule, applied to the poster path.
 *
 * A text element survives only if every word in it appears in one of the
 * expected values. That keeps a headline split across two lines, an address
 * reformatted with different punctuation, or "₹1.9 Cr" set as "₹1.9 CR", and
 * removes anything carrying a word we never supplied. Taglines and calls to
 * action ("SCHEDULE A VIEWING") go too: they are harmless on their own, but no
 * rule can tell a tagline from a made-up agency name, and only the second is a
 * liability.
 *
 * Run BEFORE verifyAndRepairV4JsonPrompt: a fact the converter merged with
 * invented words is removed here and then re-added cleanly by the repair step.
 * Non-text elements (shapes, rules, badges) are left alone.
 */
export function stripInventedTextElements(
  jsonPrompt: Record<string, any>,
  expected: ExpectedText[],
): StripInventedTextResult {
  const jp = JSON.parse(JSON.stringify(jsonPrompt));
  const elements: Record<string, any>[] | undefined = jp?.compositional_deconstruction?.elements;
  if (!Array.isArray(elements)) return { jsonPrompt: jp, removed: [] };

  const allowed = new Set(expected.flatMap((e) => factTokens(e.value)));
  const removed: string[] = [];

  jp.compositional_deconstruction.elements = elements.filter((el) => {
    if (el?.type !== 'text' || typeof el.text !== 'string') return true;
    const tokens = factTokens(el.text);
    if (tokens.length === 0) return true; // punctuation-only: nothing to invent
    if (tokens.every((t) => allowed.has(t))) return true;
    removed.push(el.text);
    return false;
  });

  return { jsonPrompt: jp, removed };
}

/** Style preset applied to the text prompt (V2/V3 path and V4 pre-conversion). */
export function applyStylePreset(prompt: string, style?: string): string {
  if (!style) return prompt;
  const styleModifiers: Record<string, string> = {
    modern: 'Modern, minimalist design with clean lines and contemporary typography',
    classic: 'Classic, traditional design with elegant serif fonts and timeless aesthetics',
    luxury: 'Luxury, high-end design with premium materials and sophisticated color palette',
    minimal: 'Minimalist design with lots of white space and simple, clean elements',
    vibrant: 'Vibrant, colorful design with bold typography and energetic color scheme',
    professional: 'Professional, corporate design with formal typography and conservative colors',
  };
  const modifier = styleModifiers[style] || '';
  return modifier ? `${prompt}. Style: ${modifier}` : prompt;
}

/**
 * Build a text-free background prompt for the real-photo path.
 *
 * Used ONLY when a photo reference is present (the composeWithSourceImage
 * path, US-AI-031). Baking headline/price/address onto the user's actual
 * listing photograph is undesirable regardless of what they intend to do next:
 * it is their asset, and text burned into a photo is the hardest case for
 * layer extraction to lift back off. The layout engine (US-AI-043) overlays
 * those values as live canvas elements instead.
 *
 * US-EDIT-009 changed the trigger, not the behaviour. This used to additionally
 * require renderMode='editable' — a pre-generation toggle that no longer
 * exists. Synthetic (no-photo) generations MUST still use buildImagePrompt:
 * this is not a replacement, only a narrow variant for one path
 * (US-AI-051 AC2/AC3).
 *
 * Owner decision 2026-12-20: it keeps the building as photographed and changes only the light and sky, one light per
 * option. It has no brand colours (the default navy tinted the photo) and nothing about typography.
 */
export function buildTextFreeImagePrompt(propertyData: any, _headline: string, index = 0): string {
  return buildPhotoLightPrompt(photoSubjectOf(propertyData?.homeType), index);
}

/**
 * TC-EDIT-051-07 (2026-12-16): a real no-photo backdrop rendered "Diwali REAL ESTATE". Sent as Ideogram's negative
 * prompt with a general (not design) style, so the model is not invited to add lettering.
 */
export const BACKDROP_NEGATIVE_PROMPT =
  'text, letters, words, typography, numbers, logo, watermark, signage, caption, label, title, headline, banner text, '
  // Owner decision 2026-12-17 (TC-EDIT-068-09 attempt 3): cars' number plates came back with letter-like marks.
  + 'number plates, license plates, vehicle registration, '
  // TC-EDIT-051-07 photo path (2026-12-19): "no people" in the prompt itself came back with people in one of three images.
  + 'people, person, man, woman, child, crowd';

/**
 * What a backdrop must not show. A photo-based one also excludes the features the Listing lacks: image models tend to draw
 * what a prompt names, even after "no", so these are never written into the prompt (a "no added pool" run drew water).
 */
export function backdropNegativePrompt(propertyData: any): string {
  const backdrop = (propertyData?.backdrop ?? {}) as { hasPhoto?: boolean; mood?: string; leftOutFeatures?: unknown; scene?: BackdropScene };
  if (backdrop.hasPhoto !== true && !backdrop.scene) return BACKDROP_NEGATIVE_PROMPT;
  // A feature still in the cleaned mood is one the Listing has or the agent chose to keep; a scene shows listed ones.
  const wanted = new Set<string>([...matchPropertyFeatures(backdrop.mood ?? ''), ...(backdrop.scene?.features ?? [])]);
  const leftOut = Array.isArray(backdrop.leftOutFeatures) ? backdrop.leftOutFeatures.filter((f): f is string => typeof f === 'string') : [];
  const excluded = Array.from(new Set(['pool', ...leftOut])).filter((feature) => !wanted.has(feature));
  const words: string[] = excluded.flatMap((feature) => [...(PROPERTY_FEATURE_VOCABULARY[feature as PropertyFeature] ?? [])]);
  if (excluded.includes('pool')) words.push('pond');
  return [BACKDROP_NEGATIVE_PROMPT, ...words].join(', ');
}

/** What an occasion looks like. The model gets the prompt verbatim (magic prompt off), so a bare "Diwali" shows little. */
const OCCASION_SCENES: ReadonlyArray<[RegExp, string]> = [
  [/\b(?:diwali|deepavali|diyas?)\b/i, 'many lit clay diya oil lamps, warm strings of fairy lights, marigold flower garlands, a flower-petal rangoli'],
  [/\b(?:christmas|xmas)\b/i, 'a decorated fir tree, evergreen wreaths and garlands, warm strings of fairy lights, red ribbons'],
  [/\bholi\b/i, 'soft clouds of bright coloured powder, bowls of coloured powder, fresh spring flowers'],
  [/\beid\b/i, 'glowing ornate lanterns, warm strings of fairy lights, a crescent moon in the sky'],
];
const occasionScene = (mood: string) => OCCASION_SCENES.filter(([pattern]) => pattern.test(mood)).map(([, scene]) => scene).join(', ');

/**
 * US-EDIT-062 AC2 — the text-free prompt for a backdrop (Generate a background). With the listing photo it is sent as a
 * style reference (ADR-007 §2a: a new image modelled on the photo); without a photo it asks for a decorative backdrop and never a house,
 * building or interior (ADR-007 §3: never fill a missing photo silently). The agent's mood is added after the same
 * cleaning as an illustrative note (no digits, contact details or identifying words). It never carries a headline,
 * price, address, phone, email, agent or brokerage name, and asks for no text (people are in the negative prompt).
 *
 * With a mood and a home to show, the scene prompt is used and no photo is sent (owner decision 2026-12-20): a style
 * reference passes on the photo's light and colour, not the house, so it fought the mood. `index` is the option.
 */
export function buildBackdropImagePrompt(propertyData: any, index = 0): string {
  const backdrop = (propertyData?.backdrop ?? {}) as { hasPhoto?: boolean; mood?: string; scene?: BackdropScene };
  const mood = sanitizeIllustrativeText(typeof backdrop.mood === 'string' ? backdrop.mood : '', propertyData);
  const colors = derivePromptParts({ agent: { brandColors: propertyData?.agent?.brandColors } }, '').colors;
  if (backdrop.scene && mood) return buildBackdropScenePrompt(backdrop.scene, mood, index, colors);
  const scene = occasionScene(mood);
  const lines: string[] = [];
  if (backdrop.hasPhoto === true) {
    // Owner decision 2026-12-17: no US-AI-051 "real estate listing background" framing here — it invites lettering.
    lines.push(`Background image in the style, colours and light of the reference photo, a scene with no writing in it:`);
    if (mood) lines.push(`- Mood and setting: ${mood}`);
    if (colors) lines.push(`- Accent colours: ${colors}`);
    lines.push(
      `- Keep the home itself as simple as the one in the reference photo`,
      `- Composition: clean and uncluttered, with calm empty areas`,
    );
  } else {
    // No "real estate", "marketing" or "design" framing: those words invite the model to add lettering (TC-EDIT-051-07).
    lines.push(`Decorative background image, a scene with no writing in it:`);
    if (colors) lines.push(`- Accent colours: ${colors}`);
    if (mood) lines.push(`- Mood and setting: ${mood}`);
    if (scene) lines.push(`- Show plenty of: ${scene}`);
    lines.push(
      `- Decorative scene only: light, colour, texture and seasonal or festive decoration; do not depict any house, building, interior or property`,
      `- Composition: clean and uncluttered, with calm empty areas`,
    );
  }
  lines.push(`- No text of any kind: no letters, numbers, signage, logos, watermarks, captions or labels anywhere in the image`);
  return lines.join('\n');
}

/** Per-variation prompt suffix so V2/V3 variations differ visually. */
export function getVariationModifier(index: number): string {
  const modifiers = [
    'slightly different color scheme',
    'alternative layout arrangement',
    'different typography emphasis',
    'varied visual hierarchy',
    'alternative composition',
  ];
  return modifiers[index % modifiers.length];
}

// ── US-EDIT-067 (ADR-007 §3, hard line 3) — illustrative property image, no photo ──────────────────────────────

/** What `propertyData.illustrativeProperty` holds on an illustrative-property generation row. */
export interface IllustrativePropertyRequest {
  propertyId: string;
  answers: {
    view: 'exterior' | 'living-room' | 'bedroom' | 'balcony-view' | 'amenities';
    homeType: 'apartment' | 'villa' | 'independent-house' | 'row-house' | 'penthouse' | 'studio';
    style: 'modern' | 'classic' | 'traditional-indian' | 'minimal';
    storeys?: number;
    floor?: number;
    features: string[];
  };
  /** The note with unlisted features already removed (the audit keeps it as typed). */
  note?: string;
  leftOutFeatures?: string[];
  /** ISO 3166-1 alpha-2, from the Listing or the organization; absent on runs before 2026-12-20. */
  country?: string;
}

const HOME_TYPE_PHRASE: Record<IllustrativePropertyRequest['answers']['homeType'], string> = {
  apartment: 'apartment',
  villa: 'villa',
  'independent-house': 'independent house',
  'row-house': 'row house',
  penthouse: 'penthouse',
  studio: 'studio apartment',
};
const STYLE_PHRASE: Record<IllustrativePropertyRequest['answers']['style'], string> = {
  modern: 'modern',
  classic: 'classic',
  'traditional-indian': 'traditional Indian',
  minimal: 'minimal',
};
const COUNT_WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** Counts as words, so no digit reaches the image model (it may render digits as text). Above ten: "large". */
function countWord(n: number): string {
  return Number.isInteger(n) && n > 0 && n < COUNT_WORDS.length ? COUNT_WORDS[n] : 'large';
}

function floorPhrase(floor: number): string {
  if (floor <= 0) return 'on the ground floor';
  if (floor <= 3) return 'on a low floor';
  if (floor <= 10) return 'on a middle floor';
  return 'on a high floor';
}

/**
 * Words that identify this listing or its people: address and locality, name, headline, agent and brokerage. Any
 * free text (the note, a listed feature) that carries one is cleaned before it reaches the prompt, because the image
 * model may write it into the pixels.
 */
function identifyingWords(propertyData: any): Set<string> {
  const sources = [
    propertyData?.address, propertyData?.locale, propertyData?.locality, propertyData?.name, propertyData?.headline,
    propertyData?.agent?.name, propertyData?.agent?.brokerage, propertyData?.agent?.email, propertyData?.brandName,
  ];
  const words = new Set<string>();
  for (const source of sources) {
    if (typeof source !== 'string') continue;
    for (const w of source.toLowerCase().split(/[^\p{L}]+/u)) if (w.length >= 3) words.add(w);
  }
  return words;
}

/**
 * Strips emails, links, phone numbers, every digit and every identifying word; what remains is mood and detail
 * ("morning light, warm tones"). Never throws.
 */
/** Money and area words that only make sense next to a figure ("₹4.2 Cr", "1450 sq ft"); dropped with the figure. */
const FIGURE_WORDS = new Set([
  'cr', 'crore', 'crores', 'lakh', 'lakhs', 'lac', 'lacs', 'k', 'mn', 'million', 'millions', 'bn', 'billion', 'rs', 'inr',
  'usd', 'gbp', 'cad', 'aed', 'dollars', 'rupees', 'sq', 'ft', 'sqft', 'sqm', 'sqyd', 'feet', 'foot', 'metre', 'metres',
  'meter', 'meters', 'acre', 'acres', 'bhk', 'rk', 'yards', 'gaj', 'guntha', 'cents', 'hectare', 'hectares',
]);

/** The words of each common property feature the text names ("sea view" → sea, view). */
function commonFeatureWords(text: string): string[] {
  const plain = ` ${text.toLowerCase().replace(/[^\p{L}]+/gu, ' ')} `;
  return matchPropertyFeatures(text).flatMap((f) => PROPERTY_FEATURE_VOCABULARY[f] as readonly string[])
    .map((synonym) => synonym.replace(/-/g, ' ')).filter((synonym) => plain.includes(` ${synonym} `)).flatMap((synonym) => synonym.split(' '));
}

export function sanitizeIllustrativeText(text: string, propertyData: any): string {
  if (!text) return '';
  const banned = identifyingWords(propertyData);
  // "Garden" in the headline or the project's name doesn't identify the listing, and must not cost it its garden.
  for (const w of commonFeatureWords(text)) banned.delete(w);
  for (const w of FIGURE_WORDS) banned.add(w);
  const cleaned = text
    .replace(/\S+@\S+/g, ' ')
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, ' ')
    .replace(/[\d₹$€£+²³%#]+/g, ' ')
    .split(/(\s+)/)
    .filter((token) => {
      const bare = token.toLowerCase().replace(/[^\p{L}]/gu, '');
      return !bare || !banned.has(bare);
    })
    .join('')
    .replace(/["“”'‘’`]/g, '')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/([,.;])\1+/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/^[,.;\s]+|[,;\s]+$/g, '');
  return cleaned;
}

/**
 * The text-free prompt for an illustrative image of the listing when there is no photo (US-AI-051's text-free rule,
 * extended with the agent's answers and the Listing's safe specs). It never carries price, area figures, address,
 * locality, phone, email, agent or brokerage name, and contains no digits; it asks for no text, signage or numbers.
 * The caller has already removed unlisted features from the note (AC2a) and checked chips against the Listing (AC2).
 */
/**
 * US-EDIT-067 AC10 — what an illustrative image is asked NOT to contain, sent as Ideogram's negative prompt together
 * with a realistic (non-design) style. Only illustrative-property runs send it; every other request is unchanged.
 */
export const ILLUSTRATIVE_NEGATIVE_PROMPT =
  'text, letters, words, numbers, digits, typography, signage, signs, billboards, logos, watermarks, captions, labels, price tags, '
  // Owner decision 2026-12-17 (TC-EDIT-068-09 attempt 3): cars' number plates came back with letter-like marks.
  + 'number plates, license plates, vehicle registration';
export const ILLUSTRATIVE_STYLE_OPTIONS = { styleType: 'REALISTIC' as const, negativePrompt: ILLUSTRATIVE_NEGATIVE_PROMPT };

/** The parts of an illustrative run's scene, from the Listing and the answers, cleaned. */
function typicalHomeOf(propertyData: any): TypicalHome {
  const req = propertyData?.illustrativeProperty as IllustrativePropertyRequest;
  const a = req.answers;
  const inBuilding = a.homeType === 'apartment' || a.homeType === 'penthouse' || a.homeType === 'studio';
  const beds = Number(propertyData?.beds);
  const home = [
    `a ${STYLE_PHRASE[a.style]}`,
    a.homeType !== 'studio' && beds > 0 ? (countWord(beds) === 'large' ? 'large' : `${countWord(beds)}-bedroom`) : '',
    a.storeys && a.homeType !== 'apartment' && a.homeType !== 'studio' ? `${a.storeys > 1 ? countWord(a.storeys).replace('large', 'multi') : 'single'}-storey` : '',
    HOME_TYPE_PHRASE[a.homeType],
    typeof a.floor === 'number' && inBuilding ? floorPhrase(a.floor) : '',
  ].filter(Boolean).join(' ');

  // Owner decision 2026-12-17 (US-EDIT-067 AC10): parking is shown EMPTY, with no vehicles — cars bring number
  // plates, which the model fills with letter-like marks. Since 2026-12-24 (US-EDIT-076) it is only a brief driveway
  // in the scene; the negative prompt (cars, number plates) keeps vehicles out.
  const chosen = a.features ?? [];
  const isParking = (f: string) => matchPropertyFeatures(f).includes('parking');
  const parking = chosen.filter(isParking);
  const covered = parking.some((f) => /\b(covered|garage|carport|stilt)\b/i.test(f));
  return {
    view: a.view,
    home,
    building: inBuilding ? 'building' : HOME_TYPE_PHRASE[a.homeType],
    country: req.country ?? null,
    features: chosen.filter((f) => !isParking(f)).map((f) => sanitizeIllustrativeText(f, propertyData)).filter(Boolean),
    ...(parking.length ? { parking: covered ? 'covered' as const : 'open' as const } : {}),
    note: sanitizeIllustrativeText(req.note ?? '', propertyData).replace(/[.!?\s]+$/, ''),
  };
}

export const buildIllustrativePropertyPrompt = (propertyData: any, index = 0): string => buildTypicalHomePrompt(typicalHomeOf(propertyData), index);

/** Style and negative prompt for an illustrative run. A feature the Listing lacks is excluded, as for backgrounds. */
export function illustrativeStyleOptions(propertyData: any): { styleType: 'REALISTIC'; negativePrompt: string } {
  const req = propertyData?.illustrativeProperty as IllustrativePropertyRequest;
  const shown = new Set<string>(matchPropertyFeatures([...(req.answers.features ?? []), req.note ?? ''].join(', ')));
  const excluded = Array.from(new Set(['pool', ...(req.leftOutFeatures ?? [])])).filter((f) => !shown.has(f));
  const words: string[] = excluded.flatMap((f) => [...(PROPERTY_FEATURE_VOCABULARY[f as PropertyFeature] ?? [])]);
  // The agent may ask for people ("a family on the balcony").
  const people = /\b(?:people|person|family|couple|kids?|child(?:ren)?|man|woman|friends|guests)\b/i.test(req.note ?? '') ? [] : ['people', 'crowd'];
  // Owner decision 2026-12-24 (US-EDIT-076): the paid run showed bare boundary walls, an empty road and run-down neighbours.
  const surroundings = ['boundary wall', 'empty road', 'run-down buildings'];
  return { ...ILLUSTRATIVE_STYLE_OPTIONS, negativePrompt: [ILLUSTRATIVE_STYLE_OPTIONS.negativePrompt, ...people, 'cars', ...surroundings, 'blurry', 'distorted architecture', ...words].join(', ') };
}

/** The name of each option of "Design from my listing", for the card; undefined for other runs. */
export function designOptionName(propertyData: any, index: number, fromPhoto: boolean): string | undefined {
  if (propertyData?.imageKind === 'backdrop') return undefined;
  if (propertyData?.illustrativeProperty?.answers) return typicalHomeOptionName(typicalHomeOf(propertyData), index);
  return fromPhoto ? photoOptionName(index) : undefined;
}
