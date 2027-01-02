import type { ListingRecord } from '@shared/listingWorkflow';
import { headlineFromFacts, validateListingRecord } from '@shared/listingWorkflow';
import { designMarket, MARKETS, type MarketId } from '@shared/locale';
import type { CanvasElement } from './canvasTypes';
import { isSampleText, resolveSlot } from './v3ListingWorkflow';
import { isBuiltInPropertySamplePhoto } from './v3TemplatePhotos';
import { applySlotFormat } from './slotFormatting';

export interface ReviewDocument {
  elements: CanvasElement[];
  canvasWidth: number;
  canvasHeight: number;
  backgroundColor?: string;
  backgroundPaint?: unknown;
  v3Listing?: {
    pending: ListingRecord; applied: ListingRecord;
    bindings: Record<string, { slot: string }>;
    appliedBindings: Record<string, { slot: string }>;
    overrides: Record<string, string>; skipped: string[];
    selectedListingId?: string; appliedListingId?: string;
    unreviewedOverrides?: string[];
    samples?: Record<string, string>;
  };
}
export interface ExportFinding { code: string; message: string; elementId?: string }

export function reviewV3Advisories(
  listing: ListingRecord, market: MarketId | null,
): { code: 'missing-registration'; message: string }[] {
  if (!market || !MARKETS[market].compliance.required || listing.agent.license.trim()) return [];
  const { label, compliance: { idLabel } } = MARKETS[market];
  const article = /^[AEIO]/i.test(label) ? 'an' : 'a';
  return [{
    code: 'missing-registration',
    message: `This is ${article} ${label} listing. Add your ${idLabel} number — agents usually show it on listing marketing.`,
  }];
}

/** Sample artwork is advisory only; decorative/agent/brand images do not qualify. */
export function reviewV3SamplePhotoAdvisories(
  doc: Pick<ReviewDocument, 'elements'> & Partial<Pick<ReviewDocument, 'v3Listing'>>,
): { code: 'sample-photo'; message: string }[] {
  const hasSample = doc.elements.some(element => element.type === 'image'
    && isBuiltInPropertySamplePhoto(doc.v3Listing ? doc.v3Listing.bindings[element.id]?.slot : element.slot, element.src));
  return hasSample ? [{ code: 'sample-photo', message: 'This design still uses a sample photo. Replace it with a photo of your property before you share it.' }] : [];
}

/** A review approves document contents, never viewport, selection or capture time. */
export function exportRevision(doc: ReviewDocument): string {
  return JSON.stringify([doc.elements, doc.canvasWidth, doc.canvasHeight, doc.backgroundColor, doc.backgroundPaint, doc.v3Listing]);
}

export function reviewV3Export(doc: ReviewDocument, overflowingIds: string[] = []): ExportFinding[] {
  const findings: ExportFinding[] = [];
  const add = (code: string, message: string, elementId?: string) => findings.push({ code, message, ...(elementId ? { elementId } : {}) });
  const workspace = doc.v3Listing;
  if (workspace) {
    const { applied: record, pending } = workspace;
    if (JSON.stringify(pending) !== JSON.stringify(record) || JSON.stringify(workspace.bindings) !== JSON.stringify(workspace.appliedBindings) || workspace.selectedListingId !== workspace.appliedListingId) {
      add('pending', 'Apply pending listing updates before exporting.');
    }
    for (const error of validateListingRecord(record)) add('invalid', error);
    // US-EDIT-084: with no typed headline the design shows one built from the facts, so only a listing with no facts
    // to build one from asks for a headline. Keeps this review and "Check before you send" in agreement.
    if (!record.property.headline.trim() && !headlineFromFacts(record.property)) add('headline', 'Add the property headline.');
    if (!record.property.address.trim()) add('address', 'Add the property address.');
    if (record.property.amount === null || record.property.amount === '') add('price', 'Enter a valid sale price or rent.');
    if (!record.agent.name.trim()) add('agent', 'Select or enter the agent name.');
    if (!record.agent.phone.trim() && !record.agent.email.trim()) add('contact', 'Add an agent phone number or email.');
    const status = record.property.status.toLowerCase();
    if (record.property.transaction === 'sale' && /rent|let/.test(status) || record.property.transaction === 'rent' && /sold|sale/.test(status)) add('lifecycle', 'Review the listing status and sale/rent intent.');
    for (const warning of workspace.skipped) add('skipped', warning);
    for (const id of workspace.unreviewedOverrides ?? []) add('photo-source', 'Re-select this design photo to confirm it belongs to the selected listing.', id);
    for (const element of doc.elements) {
      const binding = workspace.appliedBindings[element.id];
      if (!binding || !element.visible || Object.prototype.hasOwnProperty.call(workspace.overrides, element.id)) continue;
      const raw = resolveSlot(record, binding.slot);
      if (element.type === 'image') {
        if (!element.src || (!raw && !isBuiltInPropertySamplePhoto(binding.slot, element.src))) add('image', `Choose an image for ${element.name || binding.slot}.`, element.id);
        else if (raw && element.src !== raw) add('stale', `Update the linked image ${element.name || binding.slot}.`, element.id);
      } else if (element.type === 'text') {
        const expected = applySlotFormat(element.slotFormat, raw, designMarket(record));
        // Sample text with no fact behind it is reported as a sample below: there is nothing to apply.
        if (element.content !== expected && (raw || !isSampleText(workspace, element))) add('stale', `Apply the current linked value to ${element.name || binding.slot}.`, element.id);
      }
    }
  }
  for (const element of doc.elements) {
    if (!element.visible) continue;
    if (element.type === 'text' && /\[[^\]]+\]/.test(element.content)) add('placeholder', `Replace the placeholder in ${element.name || 'text'}.`, element.id);
    else if (isSampleText(workspace, element)) add('sample-text', `Replace the sample text in ${element.name || 'text'}.`, element.id);
    if (element.type === 'image' && !element.src) add('image', `Add an image to ${element.name || 'this frame'}.`, element.id);
    if (overflowingIds.includes(element.id)) add('overflow', `Text overflows ${element.name || 'its frame'}. Resize the frame or shorten the text.`, element.id);
    if (element.type === 'image' && element.aiComposition === 'poster' && workspace) {
      // A flat poster's printed facts cannot be certified from editable source fields.
      add('printed', 'Review this flat poster through Make editable or regeneration before a checked listing export.', element.id);
    }
  }
  return findings;
}

export async function prepareReviewedPng(
  approvedRevision: string, capture: () => ReviewDocument, render: () => Promise<string | null>,
): Promise<string> {
  if (exportRevision(capture()) !== approvedRevision) throw new Error('The design changed. Review it again before exporting.');
  const result = await render();
  if (exportRevision(capture()) !== approvedRevision) throw new Error('The design changed while rendering. Review it again before exporting.');
  if (!result) throw new Error('Unable to render the PNG. Check the images and retry.');
  return result;
}

/** DOM measurement uses rendered content with the same fonts, width and tracking. */
export function overflowingV3TextIds(): string[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-canvas-container] [data-element-id]')).filter(frame => {
    const text = frame.querySelector<HTMLElement>('[data-text-content]');
    return !!text && (text.scrollHeight > frame.clientHeight + 2 || text.scrollWidth > frame.clientWidth + 2);
  }).map(frame => frame.dataset.elementId!).filter(Boolean);
}
