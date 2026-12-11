import { MARKETS, type MarketId, type PhotoSetId } from '@shared/locale';

interface TemplateMarketData {
  thumbnail?: string;
  photoSets?: Partial<Record<PhotoSetId, Record<string, string>>>;
  canvasData?: unknown;
}

/** Resolve sample photos on an independent template; no market is a passthrough. */
export function resolveTemplateForMarket<T extends TemplateMarketData>(
  template: T,
  market?: MarketId | null,
): T & { market?: MarketId } {
  if (market == null) return template;

  const resolved = structuredClone(template);
  const sources = template.photoSets?.[MARKETS[market].photoSet];
  const us = template.photoSets?.us;
  const ownSource = (set: Record<string, string> | undefined, key: string): string | undefined => {
    if (!set || !Object.prototype.hasOwnProperty.call(set, key)) return undefined;
    const src = set[key];
    return typeof src === 'string' ? src : undefined;
  };
  const replacement = (key: string): string | undefined => ownSource(sources, key) ?? ownSource(us, key);

  const thumbnail = replacement('thumbnail');
  if (thumbnail != null) resolved.thumbnail = thumbnail;

  const walkElements = (elements: unknown): void => {
    if (!Array.isArray(elements)) return;
    for (const value of elements) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      const element = value as Record<string, unknown>;
      if (element.type === 'image' && typeof element.id === 'string') {
        const src = replacement(element.id);
        if (src != null) element.src = src;
      }
      // Shipped canvases are flat; retain any nested group/children structure.
      walkElements(element.children);
    }
  };
  if (resolved.canvasData && typeof resolved.canvasData === 'object') {
    walkElements((resolved.canvasData as { elements?: unknown }).elements);
  }

  return { ...resolved, market };
}
