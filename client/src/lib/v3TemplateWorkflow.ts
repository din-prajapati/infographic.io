import { createEmptyListing, type ListingRecord } from '@shared/listingWorkflow';
import { isBuiltInPropertySamplePhoto } from './v3TemplatePhotos';
import type { CanvasElement } from './canvasTypes';
import { applySlotFormat } from './slotFormatting';
import { designMarket } from '@shared/locale';
import { applyListingSnapshot, createListingSnapshot, resolveSlot, V3_SLOT_CATALOG, type V3ListingSnapshot } from './v3ListingWorkflow';

export interface ListingCanvasDocument {
  elements: CanvasElement[]; canvasWidth: number; canvasHeight: number;
  backgroundColor?: string; backgroundPaint?: unknown; listing?: unknown;
  v3Listing?: V3ListingSnapshot;
  v3Template?: { version: 1; bindings: Record<string, { slot: string }> };
  [key: string]: unknown;
}

/** Reusable content is explicit static content plus empty mapped fields. */
export function createReusableTemplate(source: ListingCanvasDocument): ListingCanvasDocument {
  const doc = structuredClone(source);
  const snapshot = source.v3Listing ?? createListingSnapshot(createEmptyListing(), source.elements);
  const bindings = structuredClone(snapshot.bindings);
  doc.elements = doc.elements.map(element => {
    const slot = bindings[element.id]?.slot;
    if (snapshot.detached.includes(element.id)) return { ...element, slot: undefined };
    if (!slot) return element;
    if (element.type === 'text') {
      const label = V3_SLOT_CATALOG.find(field => field.slot === slot)?.label ?? 'Template field';
      const content = `[${label}]`;
      return { ...element, slot, content: element.slotFormat?.includes('{}') ? element.slotFormat.replace('{}', content) : content };
    }
    if (element.type === 'image') return { ...element, slot, src: '', aiSourceUrl: undefined, aiComposition: undefined, isAiImport: undefined };
    return element;
  });
  delete doc.listing; delete doc.v3Listing; delete doc.timestamp;
  doc.v3Template = { version: 1, bindings };
  return doc;
}

/**
 * Without a saved listing most linked text has no fact yet, and a template would open with blank lines. Each such line
 * shows the sample home's value instead, or its field name, and is recorded in `samples` so export review can ask for it.
 */
function withSampleText(doc: ListingCanvasDocument, sample: ListingRecord): void {
  const { bindings } = doc.v3Listing!;
  const market = designMarket(sample);
  const slots = Object.values(bindings).map(binding => binding.slot);
  const boxes = doc.elements.filter(element => bindings[element.id]?.slot === 'property.features').sort((a, b) => a.y - b.y || a.x - b.x).map(element => element.id);
  const samples: Record<string, string> = {};
  doc.elements = doc.elements.map(element => {
    const slot = bindings[element.id]?.slot;
    if (element.type !== 'text' || !slot || element.content) return element;
    // The sale/rent line already says it.
    if (slot === 'property.status' && slots.includes('property.intent')) return element;
    const value = slot === 'property.features' && boxes.length > 1 ? sample.property.features[boxes.indexOf(element.id)] ?? '' : resolveSlot(sample, slot);
    const content = applySlotFormat(element.slotFormat, value || `[${V3_SLOT_CATALOG.find(field => field.slot === slot)?.label ?? 'Template field'}]`, market);
    if (!content) return element;
    samples[element.id] = content;
    return { ...element, content };
  });
  doc.v3Listing!.samples = samples;
}

/** Always creates an independent payload; saving it must use a fresh design ID. `sample` fills what has no fact yet. */
export function createDesignFromTemplate(source: ListingCanvasDocument, record: ListingRecord, listingId?: string, version?: number, sample?: ListingRecord): ListingCanvasDocument {
  const doc = createReusableTemplate(source);
  // Reusable-template saving still clears private photos. Only creating a design
  // restores built-in property samples from the independent source payload.
  const sourceImages = new Map(source.elements.filter(element => element.type === 'image').map(element => [element.id, element]));
  const cleanElements = doc.elements.map(element => {
    const slot = doc.v3Template?.bindings[element.id]?.slot;
    if (element.type !== 'image' || !slot) return element;
    const original = sourceImages.get(element.id);
    return { ...element, src: original?.type === 'image' && isBuiltInPropertySamplePhoto(slot, original.src) ? original.src : '' };
  });
  const snapshot = createListingSnapshot(record, cleanElements, listingId);
  snapshot.selectedListingVersion = version;
  snapshot.bindings = structuredClone(doc.v3Template!.bindings);
  const applied = applyListingSnapshot(snapshot, cleanElements);
  doc.elements = applied.elements;
  doc.v3Listing = applied.snapshot;
  delete doc.v3Template;
  if (sample && !listingId) withSampleText(doc, sample);
  return doc;
}
