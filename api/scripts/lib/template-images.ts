import { statSync } from 'node:fs';
import path from 'node:path';
import type { StarterCanvasTemplate } from '../data/premium-templates.data';

export type TemplateImageProblem = {
  template: string;
  elementId: string;
  src: string;
  reason: 'svg-data-url' | 'missing-file' | 'outside-template-assets';
};

const ASSET_PREFIX = '/template-assets/';

/** Validate every image before the seed performs any database reads or writes. */
export function validateTemplateImages(
  templates: ReadonlyArray<Pick<StarterCanvasTemplate, 'name' | 'image' | 'canvasData' | 'photoSets'>>,
  assetRoot: string,
): TemplateImageProblem[] {
  const problems: TemplateImageProblem[] = [];

  for (const tpl of templates) {
    const check = (elementId: string, src: string): void => {
      let reason: TemplateImageProblem['reason'] | undefined;
      if (/^data:image\/svg/i.test(src)) {
        reason = 'svg-data-url';
      } else if (!src.startsWith(ASSET_PREFIX) || src.includes('..')) {
        reason = 'outside-template-assets';
      } else if (!statSync(path.join(assetRoot, src.slice(ASSET_PREFIX.length)), {
        throwIfNoEntry: false,
      })?.isFile()) {
        reason = 'missing-file';
      }

      if (reason) problems.push({ template: tpl.name, elementId, src, reason });
    };

    check('thumbnail', tpl.image);
    for (const element of tpl.canvasData.elements) {
      if (element.type === 'image') {
        check(String(element.id ?? ''), String(element.src ?? ''));
      }
    }
    for (const [set, sources] of Object.entries(tpl.photoSets ?? {})) {
      for (const [key, src] of Object.entries(sources ?? {})) {
        check(`photoSets.${set}.${key}`, src);
      }
    }
  }

  return problems;
}

/** Keep row and canvas thumbnails identical on both create and refresh. */
export function templateImageFields(
  tpl: Pick<StarterCanvasTemplate, 'image'>,
): { imageUrl: string; thumbnail: string } {
  return { imageUrl: tpl.image, thumbnail: tpl.image };
}
