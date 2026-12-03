import { ASSISTANT_SELECTION_MAX, type AssistantSelectionItem } from '@shared/assistant';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { useV3ListingStore } from '../../../../hooks/useV3ListingWorkflow';
import type { AssistantRunContext } from './assistantAdapter';

const SELECTION_TEXT_MAX = 500;

/**
 * Selection summary for the run request: ids, element type and slot. Text is included only for
 * unlinked text elements — a listing-linked element's value is a listing fact, which the server loads itself.
 */
export function selectionSummary(): AssistantSelectionItem[] {
  return elementSummary(useCanvasStore.getState().selectedElementIds);
}

/** The same summary for any element ids (the selection, or elements named with @). */
export function elementSummary(ids: readonly string[]): AssistantSelectionItem[] {
  const { elements } = useCanvasStore.getState();
  const bindings = useV3ListingStore.getState().snapshot.bindings ?? {};
  return ids.slice(0, ASSISTANT_SELECTION_MAX).flatMap(id => {
    const element = elements.find(item => item.id === id);
    if (!element) return [];
    const slot = element.slot || bindings[id]?.slot || undefined;
    const item: AssistantSelectionItem = { id: element.id.slice(0, 200), type: element.type, ...(slot ? { slot: slot.slice(0, 100) } : {}) };
    if (element.type === 'text' && !slot && element.content) item.text = element.content.slice(0, SELECTION_TEXT_MAX);
    return [item];
  });
}

/** Ids + selection only — never listing facts (US-EDIT-045 AC3). The applied listing wins over the URL/handoff id. */
export function getAssistantContext(ids: { designId?: string | null; propertyId?: string | null }): AssistantRunContext {
  const { snapshot } = useV3ListingStore.getState();
  const propertyId = snapshot.appliedListingId || ids.propertyId;
  const pending = snapshot.pending?.property.amount;
  const pendingPrice = pending && pending !== snapshot.applied?.property.amount ? pending : undefined;
  return {
    ...(ids.designId ? { designId: ids.designId } : {}),
    ...(propertyId ? { propertyId } : {}),
    selection: selectionSummary(),
    ...(pendingPrice ? { pendingPrice } : {}),
  };
}
