import type { ListingRecord } from '@shared/listingWorkflow';
import type { ResultVariation } from '../../../../../lib/api';
import type { CanvasElement, ImageElement } from '../../../../../lib/canvasTypes';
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
export interface LayoutTemplate { id: string; name: string; thumbnail?: string; canvasData?: unknown; proven?: unknown }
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

/** AC1 — up to three ranked layouts filled with the listing and fitted to the canvas. Unusable templates are skipped. */
export function buildListingLayouts(templates: LayoutTemplate[], record: ListingRecord, options: { listingId?: string; version?: number; canvas: Canvas }): ListingLayout[] {
  const layouts: ListingLayout[] = [];
  for (const template of rankLayoutTemplates(templates, record, options.canvas)) {
    if (layouts.length >= MAX_LAYOUTS) break;
    try {
      const document = createDesignFromTemplate(template.canvasData as ListingCanvasDocument, record, options.listingId, options.version);
      const elements = fitToCanvas(document.elements, { width: document.canvasWidth, height: document.canvasHeight });
      const hero = elements.find(isHero);
      if (!hero) continue;
      const layout: ListingLayout = { templateId: template.id, name: template.name, document, elements, heroId: hero.id,
        ...(typeof template.thumbnail === 'string' && template.thumbnail ? { thumbnail: template.thumbnail } : {}) };
      if (!resolveCandidate(layoutPreview(layout, null)).document) continue;
      layouts.push(layout);
    } catch { /* A broken template is skipped, never shown. */ }
  }
  return layouts;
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
