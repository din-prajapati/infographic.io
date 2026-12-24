import { CREDIT_COSTS } from '@shared/credits';
import { matchPropertyFeatures, listingHasFeature, type PropertyFeature } from '@shared/property-features';
import { formatListingPrice, type ListingRecord } from '@shared/listingWorkflow';
import { generationsApi, getApiUrl, type GenerateFromChatInput, type IllustrativePropertyInput, type ResultVariation } from '../../../../../lib/api';
import { ApiError } from '../../../../../lib/queryClient';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { canvasShape, deriveOrientationFromCanvas, splitElementsForAiBackground } from '../../../../../lib/canvasState';
import { keepCandidate } from '../../../../../lib/v3AssistantApply';
import type { AssistantCandidate } from '../../../../../hooks/useV3DesignPreview';
import type { CanvasElement, ImageElement } from '../../../../../lib/canvasTypes';
import type { ResolvedResult } from './index';

/**
 * US-EDIT-068 (ADR-007 §3) — "Design from my listing" in V3: photo first; only when the agent chooses, an
 * illustrative image from the Listing and three quick answers. Pure helpers and the run, shared by
 * DesignFromListingCard and its tests. Never logs listing facts or the note.
 */
export const AI_DESIGN_CREDITS = CREDIT_COSTS['ai-design'];
export const AI_DESIGN_COST_LABEL = `${AI_DESIGN_CREDITS} credits`;
/** Exact legal wording (ADR-007 §3, BL-72). Do not change without the owner. */
export const ACKNOWLEDGEMENT_LINE = "This creates an illustrative image, not a photo of the property. I'll disclose it where required.";
export const FAILED_RUN_MESSAGE = "The designs didn't finish. Your design is unchanged. No credits were used.";
export const OUT_OF_CREDITS_MESSAGE = 'Not enough credits';
export const PHOTO_FIRST_MESSAGE = 'Add a listing photo for the best result';
export const SAVE_LISTING_FIRST_MESSAGE = 'Save this listing first, so I can design from it.';
/** US-EDIT-074 — the layout, picture and confirmation steps. */
export const PICK_LAYOUT_MESSAGE = 'Pick a layout. It is filled with your listing. Free: nothing is made or charged yet.';
export const NO_LAYOUTS_MESSAGE = "No layouts could be loaded, so the picture goes behind your current design.";
export const PICK_PICTURE_MESSAGE = 'Choose the picture for the layout.';
export const AS_IT_IS_LABEL = 'Your photo as it is · Free';
export const NEW_LIGHT_LABEL = `Your photo in new light · ${AI_DESIGN_COST_LABEL}`;
export const CONFIRM_PICTURES_MESSAGE = "I'll make 3 pictures of your photo in new light: Golden hour, Blue dusk and Clear morning.";
export const MAKE_PICTURES_LABEL = `Make 3 pictures · ${AI_DESIGN_COST_LABEL}`;

export type Answers = IllustrativePropertyInput['answers'];
/** Skip uses these (AC3): exterior, apartment, modern, no features. */
export const DEFAULT_ANSWERS: Answers = { view: 'exterior', homeType: 'apartment', style: 'modern', features: [] };

export const VIEW_OPTIONS: [Answers['view'], string][] = [['exterior', 'Exterior'], ['living-room', 'Living room'], ['bedroom', 'Bedroom'], ['balcony-view', 'Balcony or view'], ['amenities', 'Amenities']];
export const HOME_TYPE_OPTIONS: [Answers['homeType'], string][] = [['apartment', 'Apartment'], ['villa', 'Villa'], ['independent-house', 'Independent house'], ['row-house', 'Row house'], ['penthouse', 'Penthouse'], ['studio', 'Studio']];
export const STYLE_OPTIONS: [Answers['style'], string][] = [['modern', 'Modern'], ['classic', 'Classic'], ['traditional-indian', 'Traditional Indian'], ['minimal', 'Minimal']];
/** Apartments, penthouses and studios are on a floor; the rest have storeys. */
export const usesFloor = (homeType: Answers['homeType']) => homeType === 'apartment' || homeType === 'penthouse' || homeType === 'studio';

const MASS_NOUNS = new Set<PropertyFeature>(['parking']);
const withArticle = (feature: string) => (MASS_NOUNS.has(feature as PropertyFeature) ? feature : `a ${feature}`);
/** AC3 — under the note, for a feature the Listing doesn't have. */
export const unlistedNoteMessage = (feature: string) => `Your listing doesn't have ${withArticle(feature)}, so it won't be in the image.`;
/** AC5 — on the result, for features the server left out. */
export const leftOutMessage = (features: string[]) => `I left out ${features.map(f => `the ${f}`).join(' and ')}: ${features.length === 1 ? "it isn't" : "they aren't"} in your listing.`;
export const addToListingLabel = (feature: string) => `Add ${feature} to Listing`;

/** The vocabulary features the note names that the Listing doesn't list (the same check the server makes). */
export function unlistedNoteFeatures(note: string, listingFeatures: string[]): PropertyFeature[] {
  return matchPropertyFeatures(note).filter(feature => !listingHasFeature(listingFeatures, feature));
}

/** First listing photo the server can use: a durable https image (never a data: URL). */
export function durableListingPhoto(record: ListingRecord | null | undefined): string | null {
  return record?.photos?.find(photo => /^https:\/\//.test(photo.src))?.src ?? null;
}

/** Pre-fill (AC3): all of the Listing's features chosen; everything else at the defaults. */
export function initialAnswers(record: ListingRecord | null | undefined): Answers {
  return { ...DEFAULT_ANSWERS, features: [...(record?.property.features ?? [])] };
}

/** AC4 — the request. `acknowledged: true` because pressing Generate is the acknowledgement. */
export function buildIllustrativeRequest(propertyId: string, answers: Answers, note: string): IllustrativePropertyInput {
  const trimmed = note.trim().slice(0, 300);
  const clean: Answers = { view: answers.view, homeType: answers.homeType, style: answers.style, features: [...answers.features] };
  if (usesFloor(answers.homeType)) { if (Number.isInteger(answers.floor)) clean.floor = answers.floor; }
  else if (Number.isInteger(answers.storeys)) clean.storeys = answers.storeys;
  return { propertyId, acknowledged: true, answers: clean, ...(trimmed ? { note: trimmed } : {}) };
}

/** The chat prompt the server's extraction reads on the photo path (address and price are required there). */
export function listingPrompt(record: ListingRecord): string {
  const p = record.property;
  return [p.headline || p.name, p.address, formatListingPrice(p), p.beds ? `${p.beds} bed` : '', p.baths ? `${p.baths} bath` : '',
    p.area ? `${p.area} ${p.areaUnit}` : ''].filter(Boolean).join(', ') || 'Design from my listing';
}

/** The picture shape for a design without a layout: the canvas's (US-EDIT-067). */
export function canvasRequestShape(): Pick<GenerateFromChatInput, 'orientation' | 'shape'> {
  const { canvasWidth, canvasHeight } = useCanvasStore.getState();
  const shape = canvasShape(canvasWidth, canvasHeight);
  return { orientation: deriveOrientationFromCanvas(canvasWidth, canvasHeight), ...(shape ? { shape } : {}) };
}

/** Long edge sent for a design: more than any canvas shows, and far lighter than a camera original. */
const PHOTO_MAX_EDGE = 2560;

/**
 * The listing photo as a JPEG. Listings accept WebP, AVIF and GIF (whatever the file is named), but the design endpoint
 * takes only JPEG and PNG, so such a photo failed every time. If this browser can't read it, it is sent as it is.
 */
export async function asJpeg(photo: Blob): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(photo);
    const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d')!;
    // JPEG has no transparency; without this, see-through areas turn black.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('encode'))), 'image/jpeg', 0.92));
  } catch { return photo; }
}

/** Uploads the listing photo (through the same-origin image proxy) for the real-photo path; returns its photo id. */
export async function uploadListingPhoto(src: string, fetcher: typeof fetch = fetch): Promise<string> {
  const image = await fetcher(`/api/proxy-image?url=${encodeURIComponent(src)}`);
  if (!image.ok) throw new Error('photo_unreadable');
  const original = await image.blob();
  const blob = await asJpeg(original);
  const form = new FormData();
  form.append('photo', blob, blob === original && /\.png(\?|$)/i.test(src) ? 'listing.png' : 'listing.jpg');
  const token = localStorage.getItem('auth_token');
  const res = await fetcher(getApiUrl('/infographics/upload-photo'), { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form });
  if (!res.ok) throw new Error('photo_upload_failed');
  const body = await res.json() as { photoId?: string };
  if (!body.photoId) throw new Error('photo_upload_failed');
  return body.photoId;
}

export type RunOutcome =
  | { status: 'ready'; generationId: string; variations: ResultVariation[] }
  | { status: 'out-of-credits' }
  | { status: 'failed' };

interface RunDeps {
  api?: Pick<typeof generationsApi, 'generate' | 'getStatus' | 'getVariations'>;
  wait?: (ms: number) => Promise<void>;
  /** Stops following the run (card closed). */
  cancelled?: () => boolean;
  maxPolls?: number;
}

/** Starts one AI design run and follows it to its variations. 402 → out of credits; anything else → failed. */
export async function runAiDesign(input: GenerateFromChatInput, deps: RunDeps = {}): Promise<RunOutcome> {
  const api = deps.api ?? generationsApi;
  const wait = deps.wait ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
  let id: string;
  try { id = (await api.generate(input)).id; }
  catch (error) { return error instanceof ApiError && error.status === 402 ? { status: 'out-of-credits' } : { status: 'failed' }; }
  for (let poll = 0; poll < (deps.maxPolls ?? 120); poll++) {
    if (deps.cancelled?.()) return { status: 'failed' };
    await wait(poll === 0 ? 1500 : 2500);
    let status: string;
    try { status = (await api.getStatus(id)).status; } catch { continue; }
    if (status === 'failed') return { status: 'failed' };
    if (status === 'completed') {
      try {
        const variations = (await api.getVariations(id)).filter(v => typeof v.imageUrl === 'string' && v.imageUrl);
        return variations.length ? { status: 'ready', generationId: id, variations } : { status: 'failed' };
      } catch { return { status: 'failed' }; }
    }
  }
  return { status: 'failed' };
}

/** The image element for one variation, full-bleed under the design's own layers; labelled when illustrative. */
export function variationImage(variation: ResultVariation, index: number, zIndex: number): ImageElement {
  const { canvasWidth, canvasHeight } = useCanvasStore.getState();
  const illustrative = variation.imageKind === 'illustrative-property';
  return {
    id: `ai-gen-${variation.id || index}`.replace(/[^A-Za-z0-9_-]/g, '-'), type: 'image', name: illustrative ? 'Illustrative image' : 'AI design background',
    src: variation.imageUrl, aiSourceUrl: variation.imageUrl, isAiImport: true, aiComposition: 'background',
    x: 0, y: 0, width: canvasWidth, height: canvasHeight, rotation: 0, opacity: 1, locked: false, visible: true, zIndex,
    objectFit: 'cover', cornerRadius: 0, flipHorizontal: false, flipVertical: false, colorOverlay: null,
    filters: { brightness: 100, contrast: 100, saturation: 100 },
    ...(illustrative && variation.auditId ? { aiLabel: { kind: 'illustrative-property' as const, on: true, auditId: variation.auditId } } : {}),
  };
}

/**
 * AC5 — up to three previewable options. Each keeps every element of the design (text stays linked to Listing) and
 * puts the generated image underneath, replacing any earlier AI background. Keep is one undo step.
 */
export function resolveDesignFromListing(variations: ResultVariation[]): ResolvedResult {
  const usable = variations.slice(0, 3);
  if (!usable.length) return { status: 'unavailable', message: FAILED_RUN_MESSAGE };
  const { retained } = splitElementsForAiBackground(useCanvasStore.getState().elements, 'background');
  const minZ = retained.length ? Math.min(...retained.map(el => el.zIndex)) : 1;
  const candidates: AssistantCandidate[] = usable.map((variation, index) => ({
    kind: 'design', elements: [variationImage(variation, index, minZ - 1), ...retained] as CanvasElement[],
  }));
  const illustrative = usable.some(v => v.imageKind === 'illustrative-property');
  return {
    status: 'ready', title: 'Designs from my listing', candidates,
    variants: usable.map((variation, index) => ({ name: variation.optionName || `Option ${index + 1}` })),
    changed: [illustrative ? 'Illustrative image' : 'Background from your photo'], notTouched: ['your listing facts', 'your text'],
    costLabel: AI_DESIGN_COST_LABEL,
    onKeep: () => keepCandidate(),
  };
}
