/**
 * US-EDIT-058 — the one table of credit costs. The API, the confirm bars and the Assistant's cost labels read it;
 * no other file writes a credit number. Source: "Buildographic — Credits, Pricing & Margin" (proposal, 2026-12-04).
 * The numbers are a proposal until the usage ledger has 4–6 weeks of data, which is why they live only here.
 */
export const CREDIT_COSTS = {
  /** One AI design (3 options). */
  'ai-design': 10,
  'regenerate-design': 10,
  'make-editable': 5,
  'background-image': 5,
  /** Upscale, remove background, sky or twilight, remove object, stage a room. */
  'photo-pixel-action': 5,
  /** Six formats from one design. */
  'listing-kit': 20,
  /** Solo and above only. */
  'premium-design': 85,
} as const satisfies Record<string, number>;
export type CreditItem = keyof typeof CREDIT_COSTS;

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
