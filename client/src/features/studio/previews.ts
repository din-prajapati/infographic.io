import { useEffect, useState } from 'react';
import type { MarketId } from '@shared/locale';
import { exportCanvasToImage, type CanvasSource } from '@/lib/canvasExport';
import { isRentOnly, sampleIndex, sampleListing } from '@/lib/sampleListing';
import type { ListingCanvasDocument } from '@/lib/v3TemplateWorkflow';
import { fillTemplate, tidyDesign } from './adaptTemplate';
import { canvasOf, type StudioTemplate } from './kinds';

/**
 * US-EDIT-090 — pictures of templates and designs, drawn from their own document with the export renderer, because a
 * curated thumbnail shows only the background photo (QA-09). One at a time, so a full wall never blocks the page.
 */
const MAX_CACHED = 80;
const cache = new Map<string, Promise<string | null>>();
let queue: Promise<unknown> = Promise.resolve();
const idle = () => new Promise<void>(resolve => { setTimeout(resolve, 0); });

/** A web font is only downloaded once something on the page uses it, so a picture asks for the ones its text needs. */
async function loadFonts({ elements }: ListingCanvasDocument): Promise<void> {
  const fonts = new Set(elements.flatMap(element => element.type === 'text' && element.visible !== false ? [`${element.bold ? 'bold' : element.fontWeight} 16px "${element.fontFamily}"`] : []));
  await Promise.all([...fonts].map(font => window.document.fonts?.load(font).catch(() => [])));
}

export async function drawDocument(document: ListingCanvasDocument, width: number, format: 'jpg' | 'png' = 'jpg'): Promise<string | null> {
  await loadFonts(document);
  const source = { ...document, backgroundColor: document.backgroundColor ?? '#FFFFFF' } as unknown as CanvasSource;
  return exportCanvasToImage(format, 0.88, width / document.canvasWidth, undefined, { thumbnail: true, source });
}
/** My Designs' own thumbnail size: 320px on the longer side. */
export const drawThumbnail = (document: ListingCanvasDocument) =>
  drawDocument(document, document.canvasWidth * Math.min(1, 320 / Math.max(document.canvasWidth, document.canvasHeight)), 'png');

export function preview(key: string, build: () => ListingCanvasDocument, width: number): Promise<string | null> {
  const known = cache.get(key);
  if (known) return known;
  const made = queue.then(idle).then(() => drawDocument(build(), width)).catch(() => null);
  queue = made;
  cache.set(key, made);
  // A picture that could not be drawn (a photo that timed out, say) is tried again next time.
  void made.then(src => { if (!src) cache.delete(key); });
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
  return made;
}

/** The drawn picture, or null while drawing and when it cannot be drawn (the caller shows its fallback). */
export function usePreview(key: string | null, build: () => ListingCanvasDocument, width: number): { src: string | null; failed: boolean } {
  const [state, setState] = useState<{ key: string | null; src: string | null; failed: boolean }>({ key: null, src: null, failed: false });
  useEffect(() => {
    if (!key) return;
    let live = true;
    void preview(key, build, width).then(src => { if (live) setState({ key, src, failed: !src }); });
    return () => { live = false; };
    // `build` belongs to the key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, width]);
  return state.key === key ? state : { src: null, failed: false };
}

export function templatePreview(template: StudioTemplate, market: MarketId | null): { key: string; build: () => ListingCanvasDocument } {
  const source = template.canvasData as ListingCanvasDocument;
  const index = sampleIndex(template.id);
  return {
    key: `${template.source}:${template.id}:${template.updatedAt ?? ''}:${market ?? '-'}`,
    // A past design is shown as it is; a template is shown filled with a sample home.
    build: () => template.source === 'design' ? source
      : tidyDesign(fillTemplate(source, sampleListing(market, index, isRentOnly(template.transactions)), { photo: template.source === 'mine' ? '/template-assets/in/luxury-portrait-alt.jpg' : undefined, details: { openHouse: { day: 'SUNDAY', time: '4 – 6 PM' }, label: null } }).document).document,
  };
}
