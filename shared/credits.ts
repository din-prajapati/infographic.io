/**
 * US-EDIT-058 — the one table of credit costs. The API, the confirm bars and the Assistant's cost labels read it;
 * no other file writes a credit number. Source: "Buildographic — Credits, Pricing & Margin" (proposal, 2026-12-04).
 * The numbers are a proposal until the usage ledger has 4–6 weeks of data, which is why they live only here.
 */
export const CREDIT_COSTS = {
  /** One AI design (3 options). */
  'ai-design': 10,
  'regenerate-design': 10,
  /** US-PAY-127: the first editable version of a design; later opens of the same version are cached and free. */
  'make-editable': 2,
  /** US-PAY-127: each further editable version of the same design. */
  'extra-editable': 6,
  'background-image': 5,
  /** Upscale, remove background, sky or twilight, remove object, stage a room. */
  'photo-pixel-action': 5,
  /** US-PAY-128: a photo action at HD. */
  'hd-photo-action': 10,
  /** Six formats from one design. */
  'listing-kit': 20,
} as const satisfies Record<string, number>;
export type CreditItem = keyof typeof CREDIT_COSTS;

/**
 * US-PAY-128 — AI design and regenerate are priced by quality tier (Standard 10 · HD 20 · Ultra 40). `CREDIT_COSTS`
 * keeps the Standard price under the same keys for the readers that do not know a tier.
 */
export const TIER_CREDIT_COSTS = {
  'ai-design': { standard: 10, hd: 20, ultra: 40 },
  'regenerate-design': { standard: 10, hd: 20, ultra: 40 },
} as const satisfies Record<string, Record<'standard' | 'hd' | 'ultra', number>>;
export type TieredCreditItem = keyof typeof TIER_CREDIT_COSTS;

/** The credits for an action at a tier; an unknown or missing tier is Standard. */
export function creditsFor(item: TieredCreditItem, tier?: string | null): number {
  const prices = TIER_CREDIT_COSTS[item];
  return tier === 'hd' || tier === 'ultra' ? prices[tier] : prices.standard;
}

/** "Free", "1 credit" or "N credits". Anything that is not a positive whole number reads as free. */
export function creditsLabel(credits: number | undefined): string {
  if (typeof credits !== 'number' || !Number.isFinite(credits) || credits <= 0) return 'Free';
  return credits === 1 ? '1 credit' : `${credits} credits`;
}

/** "about N designs' worth" for a cost above two designs, so a large cost reads in the unit people buy; else null. */
export function designsWorth(credits: number): string | null {
  const design = CREDIT_COSTS['ai-design'];
  if (!Number.isFinite(credits) || credits <= design * 2) return null;
  return `about ${Math.floor(credits / design)} designs' worth`;
}

/**
 * US-PAY-121 — fair use on FREE AI actions (credits 0: Quick edit, Ask, panel wording). Counted per user per day on the
 * server from the usage ledger, only for runs that actually called a provider. Paid actions, local browser presets and
 * manual editing are never capped. The day resets at 00:00 Asia/Kolkata for every user (EPIC-PAY-06, 2026-12-08).
 */
export const FAIR_USE = {
  freePlanDaily: 5,
  paidPlanDaily: 20,
  burstPerMinute: 20,
  resetTimeZone: 'Asia/Kolkata',
} as const;
