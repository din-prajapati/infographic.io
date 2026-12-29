import type { CanvasElement } from '../../../../../lib/canvasTypes';
import { isValidElementPatch } from '../../../../../hooks/useV3ElementPreview';
import { listingFieldLabel } from '@shared/assistant';
import { keepInListing } from '../../../../../lib/v3AssistantListingKeep';
import { unavailableResult, type ResolvedResult, type ResultResolver } from './index';

/**
 * US-EDIT-060 — wording results (`element-patches`) in the panel, so an Ask continued in the Assistant keeps its
 * preview there: each option previews on the canvas and Keep applies it. US-EDIT-061: a weight step (`fontWeight`, from
 * an Ask's Bolder / Lighter) is accepted too. Only `content` and `fontWeight` are taken, and a patch must pass the
 * editor's patch validation; anything else (a photo re-centre, which needs the image's size) reads "This isn't
 * available yet".
 */
type Patch = { content?: string; fontWeight?: number };
function readPatch(raw: unknown): Patch | null {
  const value = raw as { content?: unknown; fontWeight?: unknown } | null;
  const patch: Patch = {
    ...(typeof value?.content === 'string' && value.content.trim() ? { content: value.content } : {}),
    // CSS weights run 100–900; the shared patch validation does not bound fontWeight, so it is bounded here.
    ...(typeof value?.fontWeight === 'number' && Number.isFinite(value.fontWeight) && value.fontWeight >= 100 && value.fontWeight <= 900 ? { fontWeight: value.fontWeight } : {}),
  };
  if (!Object.keys(patch).length) return null;
  try { return isValidElementPatch(patch as Partial<CanvasElement>) ? patch : null; } catch { return null; }
}

export const resolveElementPatches: ResultResolver = (data: unknown): ResolvedResult => {
  const result = data as { kind?: unknown; variants?: unknown; listingSlot?: unknown } | null;
  if (result?.kind !== 'element-patches' || !Array.isArray(result.variants)) return unavailableResult();
  const options = result.variants.flatMap((variant, index) => {
    const patches = ((variant as { patches?: unknown } | null)?.patches ?? []) as { id?: unknown; patch?: unknown }[];
    const valid = (Array.isArray(patches) ? patches : []).flatMap(item => {
      const patch = typeof item?.id === 'string' && item.id ? readPatch(item.patch) : null;
      return patch ? [{ id: item.id as string, patch: patch as Partial<CanvasElement> }] : [];
    });
    if (!valid.length) return [];
    const name = (variant as { name?: unknown }).name;
    return [{ name: typeof name === 'string' && name ? name : `Option ${index + 1}`, patches: valid }];
  });
  if (!options.length) return unavailableResult();
  const all = options.flatMap(option => option.patches.map(item => item.patch as Patch));
  const wording = all.some(patch => patch.content !== undefined);
  const weight = all.some(patch => patch.fontWeight !== undefined);
  // A confirmed listing-field rewrite (owner decision 2026-12-29): Keep writes the wording to Listing and applies it.
  const listingSlot = typeof result.listingSlot === 'string' && result.listingSlot ? result.listingSlot : null;
  if (listingSlot && wording) return {
    status: 'ready',
    title: `New ${listingFieldLabel(listingSlot)}`,
    candidates: options.map(option => ({ kind: 'patches' as const, patches: option.patches })),
    variants: options.map(option => ({ name: option.name })),
    changed: ['wording', `Listing ${listingFieldLabel(listingSlot)}`],
    notTouched: ['font', 'colour', 'position', 'other listing facts'],
    note: `Keep also changes the ${listingFieldLabel(listingSlot)} in Listing, so this text stays linked.`,
    costLabel: 'Free',
    commit: () => keepInListing(listingSlot),
  };
  return {
    status: 'ready',
    title: weight && !wording ? 'Text weight' : weight ? 'New wording and weight' : 'New wording',
    candidates: options.map(option => ({ kind: 'patches' as const, patches: option.patches })),
    variants: options.map(option => ({ name: option.name })),
    changed: [...(wording ? ['wording'] : []), ...(weight ? ['weight'] : [])],
    notTouched: weight ? ['colour', 'position'] : ['font', 'colour', 'position'],
    costLabel: 'Free',
  };
};
