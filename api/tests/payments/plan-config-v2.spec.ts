// US-PAY-125 — the agreed EPIC-PAY-06 plans are the one plan definition: credits, prices (before GST), annual prices,
// seats; Starter added; Brokerage retired (not sellable, treated as Agency).
import { describe, expect, it } from 'vitest';
import { PLAN_CONFIG, SELLABLE_TIERS, effectivePlanTier, isSellableTier, type PlanTier } from '@shared/schema';
import { PLAN_TIER_MONTHLY_LIMITS } from '../../src/modules/infographics/services/usage-limit.service';

const AGREED: Array<[PlanTier, number, number, number, number]> = [
  // tier, monthly ₹, annual ₹, credits, seats
  ['FREE', 0, 0, 30, 1],
  ['STARTER', 1499, 14399, 100, 1],
  ['SOLO', 2999, 28799, 250, 1],
  ['PRO', 5999, 57599, 550, 1],
  ['TEAM', 11999, 115199, 950, 5],
  ['AGENCY', 24999, 239999, 2000, 10],
];

describe('US-PAY-125 PLAN_CONFIG v2', () => {
  it.each(AGREED)('TC-PAY-125-01 %s: ₹%i / ₹%i annual / %i credits / %i seats', (tier, price, annual, credits, seats) => {
    expect(PLAN_CONFIG[tier]).toMatchObject({ price, annualPrice: annual, monthlyCredits: credits, userLimit: seats, currency: 'INR' });
  });

  it('AC6 the deprecated designs-per-month limit is credits ÷ 10 for every sellable tier and Free', () => {
    for (const tier of ['FREE', ...SELLABLE_TIERS] as PlanTier[]) {
      expect(PLAN_CONFIG[tier].limit).toBe(Math.floor(PLAN_CONFIG[tier].monthlyCredits / 10));
    }
  });

  it('AC4 / TC-PAY-125-02 Brokerage is not sellable and is treated as Agency', () => {
    expect(isSellableTier('BROKERAGE')).toBe(false);
    expect(effectivePlanTier('BROKERAGE')).toBe('AGENCY');
    expect(PLAN_TIER_MONTHLY_LIMITS.brokerage).toBe(PLAN_CONFIG.AGENCY.limit);
    expect(SELLABLE_TIERS).toEqual(['STARTER', 'SOLO', 'PRO', 'TEAM', 'AGENCY']);
  });

  it('AC3 / TC-PAY-125-03 no tier still sells "AI Marketing Designs/month"; paid tiers list no watermark, Free lists it', () => {
    for (const tier of Object.keys(PLAN_CONFIG) as PlanTier[]) {
      expect(PLAN_CONFIG[tier].features.join(' ')).not.toMatch(/AI Marketing Designs\/month/);
    }
    for (const tier of SELLABLE_TIERS) expect(PLAN_CONFIG[tier].features).toContain('No watermark');
    expect(PLAN_CONFIG.FREE.features.join(' ')).toMatch(/watermark/);
  });

  it('AC3 every sellable tier says its credits and "≈ N designs" with N = credits ÷ 10', () => {
    for (const tier of SELLABLE_TIERS) {
      const designs = Math.floor(PLAN_CONFIG[tier].monthlyCredits / 10);
      expect(PLAN_CONFIG[tier].features[0]).toContain(`≈ ${designs} designs`);
    }
  });
});
