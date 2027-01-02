import type { ListingRecord } from '@shared/listingWorkflow';
import { HERO_SLOT, tidyText } from '@/components/editor/v3/assistant/resolvers/listingLayouts';
import type { CanvasElement, ImageElement, TextElement } from '@/lib/canvasTypes';
import { V3_SLOT_CATALOG, validateListingSnapshot } from '@/lib/v3ListingWorkflow';
import { isBuiltInPropertySamplePhoto } from '@/lib/v3TemplatePhotos';
import { createDesignFromTemplate, type ListingCanvasDocument } from '@/lib/v3TemplateWorkflow';
import { hasTemplateLayout } from '@/lib/v3EditorUrl';
import type { RequestDetails } from './requestDetails';

/**
 * US-EDIT-091 — a template becomes a design for one listing, in two steps that the chat shows as they run:
 * `fillTemplate` puts the listing's facts and photos in, `tidyDesign` removes what stayed empty and makes text fit.
 * Free, pure and without AI. The template and the saved listing are never changed. Never logs listing facts.
 *
 * Values the design needs but the listing record does not hold as such (one feature per box, the chosen photo, an
 * open-house time, a SOLD label) are stored as this design's own overrides, exactly like an edit in the editor.
 */
export interface FillOptions { listingId?: string; version?: number; details?: RequestDetails; photo?: string }
export interface FillReport {
  /** Where the main photo came from; `sample` is the template's own picture, `none` means the layout has no photo. */
  photo: 'chosen' | 'listing' | 'sample' | 'none';
  /** What was filled, in plain words, for the step's details. */
  filled: string[];
  /** The label set on this design, and whether the template had a place for it. */
  label?: { text: string; placed: boolean };
  openHouse: 'filled' | 'missing' | 'no-place' | 'not-asked';
}
export interface TidyReport { emptyBoxes: number; enlargedPhoto: boolean; hidden: string[]; fitted: number }

const FEATURES = 'property.features';
const isOpenHouse = (element: CanvasElement) => !!element.slot?.startsWith('openHouse.');
const hide = <T extends CanvasElement>(element: T): T => ({ ...element, visible: false });
const centreInside = (inner: CanvasElement, outer: CanvasElement) => {
  const x = inner.x + inner.width / 2, y = inner.y + inner.height / 2;
  return x >= outer.x && x <= outer.x + outer.width && y >= outer.y && y <= outer.y + outer.height;
};

/** A title that is fixed wording in the template, such as the big "Just Listed" of those designs. */
const isJustListedTitle = (element: CanvasElement): element is TextElement => element.type === 'text' && !element.slot && /^\s*just\s+listed\s*$/i.test(element.content);

const BEDROOMS = /^\s*\d+(?:\s*(?:&|,|-|–|to|or)\s*\d+)*\s*(?:BHK|BED(?:ROOM)?S?)\b[^\n]{0,40}$/i;
/**
 * Fixed wording in a template can state something the listing does not: a bedroom count, another state's RERA site, a
 * "Replace with your QR" note. The bedroom count becomes the listing's own; the rest goes, with the box drawn round it.
 */
function replaceSampleWording(elements: CanvasElement[], { property, agent }: ListingRecord): CanvasElement[] {
  const gone: CanvasElement[] = [];
  const result = elements.map(element => {
    if (element.type !== 'text' || element.slot || element.visible === false) return element;
    const words = element.content.trim();
    if (BEDROOMS.test(words) && property.beds.trim()) return { ...element, content: `${property.beds.trim()} ${property.country === 'IN' ? 'BHK' : property.beds.trim() === '1' ? 'BEDROOM' : 'BEDROOMS'}` };
    const wrong = BEDROOMS.test(words) || /^replace with\b/i.test(words)
      || (/maharera/i.test(words) && !/^[AP]5\d/i.test(agent.license.trim())) || (/^[☎✆📞]\uFE0F?$/u.test(words) && !agent.phone.trim());
    if (!wrong) return element;
    gone.push(element);
    return hide(element);
  });
  const boxes = new Set(gone.flatMap(text => result.filter(element => element.type === 'shape' && element.visible !== false && !element.slot && centreInside(text, element) && element.width * element.height < text.width * text.height * 4
    && !result.some(other => other.type === 'text' && other.visible !== false && centreInside(other, element))).map(element => element.id)));
  return result.map(element => boxes.has(element.id) ? hide(element) : element);
}

export function fillTemplate(source: ListingCanvasDocument, record: ListingRecord, options: FillOptions = {}): { document: ListingCanvasDocument; report: FillReport } {
  const document = createDesignFromTemplate(source, record, options.listingId, options.version);
  const snapshot = document.v3Listing!;
  const { details } = options;
  const override = <T extends TextElement | ImageElement>(element: T, value: string): T => {
    if (snapshot.bindings[element.id]) snapshot.overrides[element.id] = value;
    snapshot.skipped = snapshot.skipped.filter(id => id !== element.id);
    return element.type === 'text' ? { ...element, content: value }
      : { ...element, src: value, objectFit: 'cover', crop: undefined, aiSourceUrl: undefined, aiLabel: undefined, isAiImport: undefined, aiComposition: undefined };
  };

  // Photos: the chosen one (or the listing's first) leads; smaller property pictures take the next ones in turn.
  const listingPhotos = record.photos.map(photo => photo.src).filter(Boolean);
  const photos = options.photo ? [options.photo, ...listingPhotos.filter(src => src !== options.photo)] : listingPhotos;
  let gallery = 0;
  let photo = 'none' as FillReport['photo'];
  document.elements = document.elements.map(element => {
    if (element.type !== 'image') return element;
    if (element.slot === HERO_SLOT) {
      photo = photos.length ? (options.photo ? 'chosen' : 'listing') : 'sample';
      return photos.length ? override(element, photos[0]) : element;
    }
    if (element.slot === 'property.galleryImage' && photos.length) return override(element, photos[++gallery % photos.length]);
    return element;
  });

  // A template with several feature boxes gets one feature in each, instead of the whole list in every box.
  const boxes = document.elements.filter((element): element is TextElement => element.type === 'text' && snapshot.bindings[element.id]?.slot === FEATURES);
  const features = record.property.features.map(feature => feature.trim()).filter(Boolean);
  if (boxes.length > 1) {
    const order = new Map([...boxes].sort((a, b) => a.y - b.y || a.x - b.x).map((element, index) => [element.id, index]));
    document.elements = document.elements.map(element => element.type === 'text' && order.has(element.id) ? override(element, features[order.get(element.id)!] ?? '') : element);
  }

  // Open house: the slots are not listing facts, so the typed day and time go in as this design's text.
  const asked = details?.openHouse ?? null;
  const places = document.elements.filter(isOpenHouse);
  const separateTime = places.some(element => element.slot === 'openHouse.time');
  document.elements = document.elements.map(element => {
    if (element.type !== 'text' || !isOpenHouse(element)) return element;
    const lines = element.slot === 'openHouse.time' ? [asked?.time] : separateTime ? [asked?.day] : [asked?.day, asked?.time];
    return { ...element, content: lines.filter(Boolean).join('\n') };
  });

  // A label such as SOLD belongs to this design only. It replaces the FOR SALE text, or else the status text, and the
  // other one goes: a design must never say SOLD and FOR SALE together, nor the same words twice.
  const on = (slot: string) => document.elements.filter((element): element is TextElement => element.type === 'text' && element.visible !== false && snapshot.bindings[element.id]?.slot === slot);
  const intents = on('property.intent'), statuses = on('property.status');
  let label: FillReport['label'];
  const titled = document.elements.some(isJustListedTitle);
  if (details?.label && titled) {
    // The title says it: "Just Listed" already does, and SOLD or RENTED takes its place instead of standing beside it.
    if (details.label !== 'JUST LISTED') {
      const words = details.label;
      const replaced = new Set([...intents, ...statuses].map(element => element.id));
      document.elements = document.elements.map(element => isJustListedTitle(element) ? { ...element, content: words } : replaced.has(element.id) ? hide(element) : element);
    }
    label = { text: details.label, placed: true };
  } else if (details?.label) {
    const targets = new Set((intents.length ? intents : statuses).map(element => element.id));
    document.elements = document.elements.map(element => element.type === 'text' && targets.has(element.id) ? override(element, details.label!) : element);
    label = { text: details.label, placed: targets.size > 0 };
  }

  const said = new Set(intents.map(element => element.content.trim().toLowerCase()));
  const repeated = new Set(intents.length ? statuses.filter(element => (details?.label && !titled) || said.has(element.content.trim().toLowerCase())).map(element => element.id) : []);
  document.elements = document.elements.map(element => repeated.has(element.id) ? hide(element) : element);
  document.elements = replaceSampleWording(document.elements, record);

  const shown = (slot: string) => document.elements.some(element => element.type === 'text' && snapshot.bindings[element.id]?.slot === slot && !!element.content.trim());
  const filled = [
    photo === 'chosen' ? 'Put in the photo you chose' : photo === 'listing' ? 'Put in the first photo from your listing' : photo === 'sample' ? 'Kept the template’s sample photo: your listing has none' : '',
    shown('property.price') ? 'Added the price' : '',
    shown('property.name') || shown('property.headline') || shown('property.location') ? 'Added the property’s name and address' : '',
    shown('property.specs') || shown('property.facts') || shown('property.beds') || shown(FEATURES) ? 'Added the home’s details' : '',
    shown('agent.name') || shown('agent.phone') || shown('agent.email') ? 'Added your contact details' : '',
    asked && places.length ? 'Added the open house day and time' : '',
    label?.placed ? `Set the label to ${label.text}` : '',
  ].filter(Boolean);
  return { document, report: { photo, filled, ...(label ? { label } : {}), openHouse: asked ? (places.length ? 'filled' : 'no-place') : places.length ? 'missing' : 'not-asked' } };
}

/** When a whole row of boxes went empty, its height goes to the photo above and everything between moves down. */
function giveSpaceToPhoto(elements: CanvasElement[], removed: Set<string>): CanvasElement[] | null {
  const hero = elements.find(element => element.type === 'image' && element.slot === HERO_SLOT && element.visible);
  const gone = elements.filter(element => removed.has(element.id));
  if (!hero || !gone.length || hero.rotation) return null;
  const visible = elements.filter(element => element.visible && !removed.has(element.id));
  const heroBottom = hero.y + hero.height;
  const overlaps = (element: CanvasElement, top: number, bottom: number) => element.y < bottom && element.y + element.height > top;
  // Rows with nothing left in them, from the top one down.
  const rows = [...new Set(gone.map(element => element.y))].map(y => gone.filter(element => element.y === y))
    .map(row => ({ top: Math.min(...row.map(element => element.y)), bottom: Math.max(...row.map(element => element.y + element.height)) }))
    .filter(row => row.top >= heroBottom && !visible.some(element => element !== hero && element.height < hero.height && overlaps(element, row.top, row.bottom)));
  if (!rows.length) return null;
  const top = Math.min(...rows.map(row => row.top)), bottom = Math.max(...rows.map(row => row.bottom));
  const above = visible.filter(element => element !== hero && element.y >= heroBottom && element.y + element.height <= top);
  const inBand = visible.filter(element => element !== hero && overlaps(element, heroBottom, bottom));
  // Anything that straddles the photo's edge or the gap (a side panel, a full background) means the layout cannot simply move.
  if (inBand.some(element => !above.includes(element)) || above.some(element => element.rotation)) return null;
  const lastKept = Math.max(heroBottom, ...above.map(element => element.y + element.height));
  const space = bottom - lastKept;
  if (space < 24) return null;
  const moving = new Set(above.map(element => element.id));
  return elements.map(element => element === hero ? { ...element, height: element.height + space } : moving.has(element.id) ? { ...element, y: element.y + space } : element);
}

const fieldLabel = (slot: string) => slot.startsWith('openHouse.') ? 'Open house time'
  : V3_SLOT_CATALOG.find(field => field.slot === slot || (slot === 'property.facts' && field.slot === 'property.specs'))?.label ?? 'Sample text';

export function tidyDesign(filled: ListingCanvasDocument, measure?: (element: TextElement) => number): { document: ListingCanvasDocument; report: TidyReport } {
  const document = structuredClone(filled);
  const snapshot = document.v3Listing!;
  const sizes = new Map(document.elements.map(element => [element.id, element.type === 'text' ? element.fontSize : 0]));
  const wasVisible = new Set(document.elements.filter(element => element.visible !== false).map(element => element.id));
  const hiddenLabels = new Set<string>();

  let elements = tidyText(document.elements, measure).elements.map(element => {
    // Text the listing cannot fill and a leftover [placeholder] both read as unfinished.
    if (element.type === 'text' && element.visible !== false && !element.slot && /^\s*\[[^\]]+\]\s*$/.test(element.content)) { hiddenLabels.add('Sample text'); return hide(element); }
    if (element.type === 'image' && element.slot && !element.src) {
      snapshot.skipped = snapshot.skipped.filter(id => id !== element.id);
      hiddenLabels.add(fieldLabel(element.slot));
      return hide(element);
    }
    if (element.visible === false && wasVisible.has(element.id) && element.slot && element.slot !== FEATURES) hiddenLabels.add(fieldLabel(element.slot));
    return element;
  });

  // A shape drawn to hold a field (a chip, a box) goes when everything in it is gone.
  const removed = new Set(elements.filter(element => element.visible === false && wasVisible.has(element.id) && element.slot === FEATURES).map(element => element.id));
  elements = elements.map(element => {
    if (!element.frameOf || element.visible === false) return element;
    const inside = elements.filter(item => (item.type === 'text' || (item.type === 'image' && item.slot === element.frameOf)) && centreInside(item, element));
    if (!inside.length || inside.some(item => item.visible !== false)) return element;
    if (element.frameOf === FEATURES) removed.add(element.id);
    return hide(element);
  });
  const moved = giveSpaceToPhoto(elements, removed);
  document.elements = moved ?? elements;

  const fitted = document.elements.filter(element => element.type === 'text' && element.visible !== false && element.fontSize < (sizes.get(element.id) ?? 0)).length;
  const emptyBoxes = elements.filter(element => removed.has(element.id) && element.type === 'text').length;
  if (!hasTemplateLayout(document) || validateListingSnapshot(snapshot).length) throw new Error('This template could not be adapted. Choose another one.');
  return { document, report: { emptyBoxes, enlargedPhoto: !!moved, hidden: [...hiddenLabels], fitted } };
}

/** What the agent still has to add before sharing, in plain words. */
export function missingDetails(record: ListingRecord): string[] {
  const { agent, property } = record;
  return [
    !agent.phone.trim() && !agent.email.trim() ? 'contact details' : '',
    property.country === 'IN' && !agent.license.trim() ? 'RERA number' : '',
    property.amount === null || !String(property.amount).trim() ? 'price' : '',
  ].filter(Boolean);
}
export const usesSamplePhoto = (document: ListingCanvasDocument) => document.elements.some(element => element.type === 'image' && element.visible !== false && isBuiltInPropertySamplePhoto(element.slot, element.src));
