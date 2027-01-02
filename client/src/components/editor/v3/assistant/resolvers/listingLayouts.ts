import type { ListingRecord } from '@shared/listingWorkflow';
import { normalizeTemplateTransactions, type TemplateTransaction } from '@shared/templateTransactions';
import type { ResultVariation } from '../../../../../lib/api';
import type { CanvasElement, ImageElement, TextElement } from '../../../../../lib/canvasTypes';
import { fitTextToBox } from '../../../../../lib/v3FitText';
import { canvasShape, deriveOrientationFromCanvas } from '../../../../../lib/canvasState';
import { createDesignFromTemplate, type ListingCanvasDocument } from '../../../../../lib/v3TemplateWorkflow';
import { resolveCandidate, type AssistantCandidate } from '../../../../../hooks/useV3DesignPreview';
import { fitToCanvas, keepTemplateDesign } from './designIdeas';
import type { ResolvedResult } from './index';

/**
 * US-EDIT-074 — "Design from my listing" builds finished designs: a proven curated layout filled with the listing,
 * with a picture in its hero slot. Choosing the layout is free and uses fixed rules (no AI). Pure helpers, shared by
 * DesignFromListingCard and its tests. Never logs listing facts.
 */
export const HERO_SLOT = 'property.heroImage';
/** Neutral grey shown in the hero slot while a listing has no photo (preview only). */
export const PLACEHOLDER_PHOTO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#d4d4d8"/></svg>');
const MAX_LAYOUTS = 3;

/** A curated template as the gallery returns it (`canvasTemplatesApi.getAdminCurated`). */
export interface LayoutTemplate { id: string; name: string; thumbnail?: string; canvasData?: unknown; proven?: unknown; transactions?: TemplateTransaction[] }
export interface ListingLayout {
  templateId: string;
  name: string;
  thumbnail?: string;
  /** The template filled with the listing (its listing snapshot links the text on Keep). */
  document: ListingCanvasDocument;
  /** `document.elements` scaled to the current canvas. */
  elements: CanvasElement[];
  heroId: string;
}
/** A picture for the hero slot. `aiSourceUrl` marks a generated one; `aiLabel` only for illustrative images. */
export interface LayoutPicture { name: string; src: string; aiSourceUrl?: string; aiLabel?: ImageElement['aiLabel'] }

type Canvas = { width: number; height: number };
const elementsOf = (canvasData: unknown): CanvasElement[] => {
  const elements = (canvasData as { elements?: unknown } | null)?.elements;
  return Array.isArray(elements) ? elements as CanvasElement[] : [];
};
const sizeOf = (canvasData: unknown): Canvas => {
  const data = canvasData as { canvasWidth?: unknown; canvasHeight?: unknown } | null;
  return { width: Number(data?.canvasWidth) || 0, height: Number(data?.canvasHeight) || 0 };
};
const isHero = (element: CanvasElement) => element.type === 'image' && element.slot === HERO_SLOT;

/**
 * AC1 — the fixed ranking rules. Higher is better:
 *  - a price field, when the listing has a price: +1 (sale) / +2 (rent: the rent is what renters look for);
 *  - a status field, when the listing has a status: +1;
 *  - an open-house layout: +3 when the status says "open house", otherwise −2 (its date would stay empty).
 *  - a layout titled "Just Listed": +2 when the status says so, otherwise −2 (it would claim something the listing doesn't);
 *  - declared transactions: +2 when matching the listing, −2 when only the other transaction is supported.
 */
export function layoutScore(template: LayoutTemplate, record: ListingRecord): number {
  const slots = new Set(elementsOf(template.canvasData).map(element => element.slot).filter(Boolean));
  const p = record.property;
  const rent = p.transaction === 'rent';
  const status = (p.status ?? '').trim();
  const openHouse = /open\s*house/i.test(status);
  let score = 0;
  if (slots.has('property.price') && p.amount !== null && p.amount !== undefined && String(p.amount).trim() !== '') score += rent ? 2 : 1;
  if (status && slots.has('property.status')) score += 1;
  if ([...slots].some(slot => slot!.startsWith('openHouse.'))) score += openHouse ? 3 : -2;
  if (elementsOf(template.canvasData).some(element => element.type === 'text' && !element.slot && /^\s*just\s+listed\s*$/i.test(element.content))) score += /\b(just|newly)[\s-]+listed\b/i.test(status) ? 2 : -2;
  const transactions = normalizeTemplateTransactions(template.transactions);
  if (transactions) score += transactions.includes(p.transaction) ? 2 : -2;
  return score;
}

/** How far a template's shape is from the canvas's (0 = same aspect ratio). */
export function shapeDistance(template: LayoutTemplate, canvas: Canvas): number {
  const size = sizeOf(template.canvasData);
  if (!(size.width > 0 && size.height > 0 && canvas.width > 0 && canvas.height > 0)) return Number.POSITIVE_INFINITY;
  return Math.abs(Math.log(size.width / size.height) - Math.log(canvas.width / canvas.height));
}

/** AC1 — proven templates with a hero image, best first: score, then closest shape, then the gallery's order. */
export function rankLayoutTemplates(templates: LayoutTemplate[], record: ListingRecord, canvas: Canvas): LayoutTemplate[] {
  return templates
    .map((template, index) => ({ template, index }))
    .filter(({ template }) => template?.proven === true && typeof template.id === 'string' && !!template.id
      && typeof template.name === 'string' && !!template.name.trim() && elementsOf(template.canvasData).some(isHero))
    .map(entry => ({ ...entry, score: layoutScore(entry.template, record), distance: shapeDistance(entry.template, canvas) }))
    .sort((a, b) => b.score - a.score || a.distance - b.distance || a.index - b.index)
    .map(entry => entry.template);
}

/** The hero slot of a layout with `picture` in it: same geometry, corners and layer; never an "AI background". */
export function layoutCandidate(layout: ListingLayout, picture: Pick<LayoutPicture, 'src' | 'aiSourceUrl' | 'aiLabel'>): AssistantCandidate {
  const elements = layout.elements.map(element => {
    if (element.id !== layout.heroId || element.type !== 'image') return element;
    const hero: ImageElement = { ...element, src: picture.src, objectFit: 'cover' };
    // Not isAiImport/aiComposition: a later AI background would remove the hero as an old background.
    delete hero.aiSourceUrl; delete hero.aiLabel; delete hero.isAiImport; delete hero.aiComposition;
    if (picture.aiSourceUrl) hero.aiSourceUrl = picture.aiSourceUrl;
    if (picture.aiLabel) hero.aiLabel = picture.aiLabel;
    return hero;
  });
  return { kind: 'design', elements, backgroundColor: layout.document.backgroundColor };
}

/** AC1 — the preview of a layout: the listing's photo in the hero slot, or the grey placeholder. */
export const layoutPreview = (layout: ListingLayout, photo: string | null) => layoutCandidate(layout, { src: photo ?? PLACEHOLDER_PHOTO });

const EDGE = 1;

/**
 * Owner feedback 2026-12-26 (browser check): a square layout on a 4:5 canvas left empty bands above and below. After
 * the even fit, the parts that touch an edge of the template (the photo, background panels, bands) are stretched to the
 * same edge of the canvas. Text and lines keep their place and size; a stretched picture covers its new box.
 */
export function fillCanvas(fitted: CanvasElement[], original: CanvasElement[], from: Canvas, canvas: Canvas): CanvasElement[] {
  if (!(from.width > 0 && from.height > 0)) return fitted;
  return fitted.map((element, i) => {
    const o = original[i];
    if (!o || element.type === 'text' || element.type === 'line') return element;
    const left = o.x <= EDGE ? 0 : element.x;
    const top = o.y <= EDGE ? 0 : element.y;
    const right = o.x + o.width >= from.width - EDGE ? canvas.width : element.x + element.width;
    const bottom = o.y + o.height >= from.height - EDGE ? canvas.height : element.y + element.height;
    if (left === element.x && top === element.y && right === element.x + element.width && bottom === element.y + element.height) return element;
    const next = { ...element, x: left, y: top, width: right - left, height: bottom - top };
    return next.type === 'image' ? { ...next, objectFit: 'cover' } as CanvasElement : next;
  });
}

/**
 * Owner feedback 2026-12-26: a field the listing leaves empty showed the editor's "Double click to edit", and a long
 * contact name ran into the phone below it. Empty listing fields are hidden (the agent can show them in Layers), and
 * text too long for its box is shrunk with the same measure as Quick edit's Fit to box. If text can't be measured yet
 * (fonts loading), it is left as it is.
 */
export function tidyText(elements: CanvasElement[], measure?: (element: TextElement) => number): { elements: CanvasElement[]; empty: number } {
  let empty = 0;
  const tidy = elements.map(element => {
    if (element.type !== 'text' || !element.slot) return element;
    if (!element.content.trim()) { empty++; return { ...element, visible: false }; }
    const fit = fitTextToBox(element, ...(measure ? [measure] as const : []));
    return fit.status === 'fitted' || fit.status === 'too-long' ? { ...element, fontSize: fit.fontSize } : element;
  });
  return { elements: tidy, empty };
}

/**
 * AC1 — up to three ranked layouts filled with the listing and fitted to the canvas. Unusable templates are skipped.
 * Between layouts of about the same shape, the one the listing fills more completely (fewer empty fields) comes first.
 * Shape stays ahead of that: a layout of another shape has to be squeezed onto the canvas.
 */
export function buildListingLayouts(templates: LayoutTemplate[], record: ListingRecord,
  options: { listingId?: string; version?: number; canvas: Canvas; measure?: (element: TextElement) => number }): ListingLayout[] {
  const built: { layout: ListingLayout; score: number; shape: number; empty: number; rank: number }[] = [];
  rankLayoutTemplates(templates, record, options.canvas).forEach((template, rank) => {
    try {
      const document = createDesignFromTemplate(template.canvasData as ListingCanvasDocument, record, options.listingId, options.version);
      const from = { width: document.canvasWidth, height: document.canvasHeight };
      const filled = fillCanvas(fitToCanvas(document.elements, from), document.elements, from, options.canvas);
      const { elements, empty } = tidyText(filled, options.measure);
      const hero = elements.find(isHero);
      if (!hero) return;
      const layout: ListingLayout = { templateId: template.id, name: template.name, document, elements, heroId: hero.id,
        ...(typeof template.thumbnail === 'string' && template.thumbnail ? { thumbnail: template.thumbnail } : {}) };
      if (!resolveCandidate(layoutPreview(layout, null)).document) return;
      // Shapes within about 10% of each other count as the same shape.
      built.push({ layout, score: layoutScore(template, record), shape: Math.round(shapeDistance(template, options.canvas) * 10), empty, rank });
    } catch { /* A broken template is skipped, never shown. */ }
  });
  return built.sort((a, b) => b.score - a.score || a.shape - b.shape || a.empty - b.empty || a.rank - b.rank).slice(0, MAX_LAYOUTS).map(entry => entry.layout);
}

/** AC4 — the picture is requested in the hero slot's shape, with the fields the server already accepts. */
export function heroRequestShape(layout: ListingLayout): { orientation: ReturnType<typeof deriveOrientationFromCanvas>; shape?: '4x5' } {
  const hero = layout.elements.find(element => element.id === layout.heroId)!;
  const shape = canvasShape(hero.width, hero.height);
  return { orientation: deriveOrientationFromCanvas(hero.width, hero.height), ...(shape ? { shape } : {}) };
}

/** AC5 — a returned variation as a hero picture. Only illustrative images are labelled (ADR-007 §2a). */
export function variationPicture(variation: ResultVariation, index: number): LayoutPicture {
  const illustrative = variation.imageKind === 'illustrative-property';
  return { name: variation.optionName || `Option ${index + 1}`, src: variation.imageUrl, aiSourceUrl: variation.imageUrl,
    ...(illustrative && variation.auditId ? { aiLabel: { kind: 'illustrative-property' as const, on: true, auditId: variation.auditId } } : {}) };
}

/** AC5 — one candidate per picture, all in the chosen layout; Keep is one undo step and links the listing. */
export function resolveLayoutResult(layout: ListingLayout, pictures: LayoutPicture[], details: { changed: string[]; costLabel: string }): ResolvedResult {
  const usable = pictures.slice(0, 3);
  const candidates = usable.map(picture => layoutCandidate(layout, picture));
  return {
    status: 'ready', title: 'Designs from my listing', candidates,
    variants: usable.map(picture => ({ name: picture.name, thumbnail: picture.src })),
    changed: ['Layout', ...details.changed], notTouched: ['your listing facts'], costLabel: details.costLabel,
    onKeep: () => keepTemplateDesign(candidates, layout.document, layout.templateId),
  };
}
