/**
 * US-EDIT-083 — which listings each proven template suits. Templates carry no property-type or sale/rent metadata, so
 * the fit lives here in code, keyed by the template's name. A template not in the table scores neutral on type and
 * deal; size and market come from the template itself.
 */
export type PropertyKind = 'apartment' | 'villa' | 'plot' | 'commercial';
export type DealKind = 'sale' | 'rent';
export interface TemplateFit { kinds: readonly PropertyKind[]; deals: readonly DealKind[] }

export const DESIGN_IDEAS_FIT: Readonly<Record<string, TemplateFit>> = {
  'Premium Listing — Story': { kinds: ['apartment', 'villa'], deals: ['sale'] },
  'Luxury Home Showcase': { kinds: ['villa'], deals: ['sale'] },
  'Open House Flyer — Print Ready': { kinds: ['villa', 'apartment'], deals: ['sale'] },
  'Market Report — Email Header': { kinds: ['apartment', 'villa', 'plot', 'commercial'], deals: ['sale', 'rent'] },
  'MLS Listing Sheet': { kinds: ['villa', 'apartment', 'plot', 'commercial'], deals: ['sale', 'rent'] },
  'WhatsApp Listing Post': { kinds: ['apartment', 'villa', 'plot'], deals: ['sale', 'rent'] },
  'WhatsApp Listing Status': { kinds: ['apartment'], deals: ['sale', 'rent'] },
  'India Tower Story': { kinds: ['apartment'], deals: ['sale'] },
};

/** The property kind a listing's free-text type (and its BHK count) describes, or null when it says nothing. */
export function propertyKind(type: string | undefined | null): PropertyKind | null {
  const text = (type ?? '').toLowerCase();
  if (/\b(?:apartment|flat|tower|condo(?:minium)?|penthouse|studio|bhk|duplex)\b/.test(text)) return 'apartment';
  if (/\b(?:villa|house|bungalow|home|townhouse|row ?house|cottage|farmhouse)\b/.test(text)) return 'villa';
  if (/\b(?:plot|land|acre|site)\b/.test(text)) return 'plot';
  if (/\b(?:office|shop|retail|commercial|warehouse|showroom|industrial)\b/.test(text)) return 'commercial';
  return null;
}

/** `deals`: the template's own sale/rent metadata (US-TPL-011 `transactions`), which wins over the table (US-EDIT-086). */
export interface IdeaCandidate { id: string; name: string; width?: unknown; height?: unknown; markets?: unknown; deals?: readonly DealKind[] }
export interface IdeaListing { kind: PropertyKind | null; deal: DealKind | null; country: string | null }
export interface IdeaSize { width: number; height: number }

/** Size 4, kind 2 (neutral 1), deal 2 (neutral 1), market 1. Only what is known counts. */
export function ideaScore(template: IdeaCandidate, listing: IdeaListing | null, size: IdeaSize | null): number {
  let score = 0;
  if (size && template.width === size.width && template.height === size.height) score += 4;
  if (!listing) return score;
  const fit = DESIGN_IDEAS_FIT[template.name];
  if (listing.kind) score += !fit ? 1 : fit.kinds.includes(listing.kind) ? 2 : 0;
  const deals = template.deals?.length ? template.deals : fit?.deals;
  if (listing.deal) score += !deals ? 1 : deals.includes(listing.deal) ? 2 : 0;
  if (listing.country && Array.isArray(template.markets) && template.markets.includes(listing.country)) score += 1;
  return score;
}

/** The top `count`, highest score first; equal scores keep the order they came in. */
export function rankIdeas<T extends IdeaCandidate>(templates: T[], listing: IdeaListing | null, size: IdeaSize | null, count = 3): T[] {
  return templates
    .map((template, index) => ({ template, index, score: ideaScore(template, listing, size) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, count)
    .map(item => item.template);
}

const COUNTRY_NAMES: Readonly<Record<string, string>> = {
  IN: 'India', US: 'the US', GB: 'the UK', CA: 'Canada', AE: 'the UAE', DE: 'Germany', FR: 'France', ES: 'Spain',
  IT: 'Italy', NL: 'the Netherlands', IE: 'Ireland', PT: 'Portugal', BE: 'Belgium', AT: 'Austria',
};
const article = (word: string) => /^[aeiou]/i.test(word) ? 'an' : 'a';

/** One plain sentence saying what the pick was based on, and what was missing. */
export function ideasSentence(listing: (IdeaListing & { type?: string; beds?: string }) | null, size: IdeaSize | null): string {
  const at = size ? `your ${size.width} × ${size.height} size` : '';
  if (!listing) return size ? 'No listing applied, so these fit your canvas size only.' : 'No listing applied and no canvas size, so these are proven templates in their usual order.';
  const typeWord = (listing.type?.trim() || listing.kind || 'property').toLowerCase().replace(/^\d+\s*bhk\s*/i, '');
  const beds = listing.beds?.trim() && /^\d+$/.test(listing.beds.trim())
    ? (listing.country === 'IN' ? `${listing.beds.trim()} BHK ` : `${listing.beds.trim()}-bedroom `) : '';
  const subject = `${beds}${typeWord}`;
  const deal = listing.deal ? ` for ${listing.deal}` : '';
  const market = listing.country && COUNTRY_NAMES[listing.country] ? ` in ${COUNTRY_NAMES[listing.country]}` : '';
  const picked = `Picked for ${article(subject)} ${subject}${deal}${market}`;
  return size ? `${picked}, at ${at}.` : `${picked}. Your canvas size is unknown, so size was not used.`;
}

/** Template sale/rent metadata as US-TPL-011 stores it; anything malformed is treated as missing. */
export function templateDeals(value: unknown): DealKind[] | undefined {
  if (!Array.isArray(value) || !value.length || !value.every(item => item === 'sale' || item === 'rent')) return undefined;
  return [...new Set(value as DealKind[])];
}
