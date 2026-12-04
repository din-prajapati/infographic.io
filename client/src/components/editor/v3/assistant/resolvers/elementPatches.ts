import type { CanvasElement } from '../../../../../lib/canvasTypes';
import { unavailableResult, type ResolvedResult, type ResultResolver } from './index';

/**
 * US-EDIT-060 — wording results (`element-patches`) in the panel, so an Ask continued in the Assistant keeps its
 * preview there: each option previews on the canvas and Keep applies it. Only text content patches are accepted;
 * anything else (a photo re-centre, which needs the image's size) still reads "This isn't available yet".
 */
export const resolveElementPatches: ResultResolver = (data: unknown): ResolvedResult => {
  const result = data as { kind?: unknown; variants?: unknown } | null;
  if (result?.kind !== 'element-patches' || !Array.isArray(result.variants)) return unavailableResult();
  const options = result.variants.flatMap((variant, index) => {
    const patches = ((variant as { patches?: unknown } | null)?.patches ?? []) as { id?: unknown; patch?: { content?: unknown } }[];
    const valid = Array.isArray(patches) ? patches.filter(item => typeof item?.id === 'string' && item.id && typeof item.patch?.content === 'string' && item.patch.content.trim()) : [];
    if (!valid.length) return [];
    const name = (variant as { name?: unknown }).name;
    return [{
      name: typeof name === 'string' && name ? name : `Option ${index + 1}`,
      patches: valid.map(item => ({ id: item.id as string, patch: { content: item.patch!.content as string } as Partial<CanvasElement> })),
    }];
  });
  if (!options.length) return unavailableResult();
  return {
    status: 'ready',
    title: 'New wording',
    candidates: options.map(option => ({ kind: 'patches' as const, patches: option.patches })),
    variants: options.map(option => ({ name: option.name })),
    changed: ['wording'],
    notTouched: ['font', 'colour', 'position'],
    costLabel: 'Free',
  };
};
