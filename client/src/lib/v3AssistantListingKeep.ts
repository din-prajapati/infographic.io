import { useCanvasStore } from '../hooks/useCanvasStore';
import { discardPreview, useV3DesignPreview } from '../hooks/useV3DesignPreview';
import { stageV3LinkedTextEdit, v3ListingActions } from '../hooks/useV3ListingWorkflow';
import { listingFieldLabel } from '@shared/assistant';

export type ListingKeepOutcome = { kept: boolean; skipped: string[]; message?: string };

/**
 * Owner decision 2026-12-29 — Keep for a confirmed rewrite of listing-linked text. The kept wording goes into the
 * Listing field first and the listing is then applied, the same path as typing into the linked text box and pressing
 * Apply to design. The text box keeps its link instead of becoming a one-off override.
 */
export function keepInListing(slot: string): ListingKeepOutcome {
  const preview = useV3DesignPreview.getState();
  const skipped = [...preview.skipped];
  const candidate = preview.candidate;
  if (!candidate || candidate.kind !== 'patches' || !preview.document || preview.stale || preview.error) return { kept: false, skipped };
  const contentOf = (patch: object) => (patch as { content?: unknown }).content;
  const item = candidate.patches.find(entry => typeof contentOf(entry.patch) === 'string');
  const element = item ? useCanvasStore.getState().elements.find(el => el.id === item.id) : undefined;
  if (!item || !element || element.type !== 'text') return { kept: false, skipped };

  // Staged before the preview is discarded, so a refused value leaves the preview in place to pick another option.
  const staged = stageV3LinkedTextEdit(item.id, contentOf(item.patch) as string, element.slotFormat);
  const field = listingFieldLabel(slot);
  if (!staged) return { kept: false, skipped, message: `This text is no longer linked to the listing ${field}. Discard and try again.` };
  if (!staged.ok) return { kept: false, skipped, message: staged.error };

  discardPreview();
  const applied = v3ListingActions.applyToDesign();
  if (!applied.ok) return { kept: false, skipped, message: `The listing ${field} changed, but the design could not update: ${applied.error}` };
  return { kept: true, skipped };
}
