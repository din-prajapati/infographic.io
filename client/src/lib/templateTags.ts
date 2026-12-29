import { MARKETS, type MarketId } from '@shared/locale';

/** US-EDIT-088: tags compare without case, spacing or hyphens ("Real Estate", "real-estate" and "real estate" are one tag). */
export function tagKey(tag: string): string {
  return tag.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
}

const MARKET_ALIASES: Partial<Record<MarketId, string[]>> = {
  US: ['usa', 'u s', 'america'], GB: ['uk', 'u k', 'britain', 'great britain', 'england'], AE: ['uae', 'dubai'], EU: ['europe'],
};
function marketKeys(market: MarketId | null | undefined): Set<string> {
  if (!market || !MARKETS[market]) return new Set();
  return new Set([market, MARKETS[market].label, ...(MARKET_ALIASES[market] ?? [])].map(tagKey));
}

/**
 * The tags a template shows: each value once, keeping the first spelling, without one that names the template's
 * own market (its country tag already shows it). Blank and non-string tags are dropped.
 */
export function displayTags(tags: unknown, market?: MarketId | null): string[] {
  if (!Array.isArray(tags)) return [];
  const own = marketKeys(market);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of tags) {
    if (typeof tag !== 'string' || !tag.trim()) continue;
    const key = tagKey(tag);
    if (seen.has(key) || own.has(key)) continue;
    seen.add(key);
    out.push(tag.trim());
  }
  return out;
}

/** True when any of `tags` is `chip`, whatever the case or spacing. */
export function hasTag(tags: readonly string[] | undefined, chip: string): boolean {
  const key = tagKey(chip);
  return !!tags?.some(tag => tagKey(tag) === key);
}
