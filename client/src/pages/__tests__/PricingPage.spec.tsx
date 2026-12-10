/**
 * PricingPage.tsx test-mode banner — US-PAY-104
 *
 * TC-PAY-104-01  AC2: PLAN_CONFIG.SOLO/TEAM price mutated → banner text tracks it,
 *                     zero code edits required.
 *
 * getTestModeBannerAmounts() is a pure function extracted from the JSX so this can be
 * tested without rendering the full page (auth/query/Razorpay mocking) — same pattern as
 * client/vitest.config.ts's documented choice for canvas helpers (US-DEPLOY-007 AC6).
 * Run with: cd client && npx vitest run src/pages/__tests__/PricingPage.spec.tsx
 */

import { describe, it, expect } from 'vitest';
import { getTestModeBannerAmounts, computePricingCardDisplay, buildComparisonRows, PUBLIC_TIERS, planCardFacts, annualToggleVisible, LAUNCH_PRICING_TERMS } from '@/pages/PricingPage';
import { PLAN_CONFIG } from '@shared/schema';
import type { EffectivePriceResult } from '@/lib/api';

// ─── TC-PAY-104-01: AC2 — banner text derives from PLAN_CONFIG, tracks mutation ──────

describe('getTestModeBannerAmounts — AC2 (TC-PAY-104-01)', () => {
  it('reflects the real PLAN_CONFIG SOLO/TEAM prices by default', () => {
    expect(getTestModeBannerAmounts()).toEqual({
      solo: PLAN_CONFIG.SOLO.price.toLocaleString(),
      team: PLAN_CONFIG.TEAM.price.toLocaleString(),
    });
  });

  it('updates when a PLAN_CONFIG price value changes — no code edit needed', () => {
    const mutatedConfig = {
      SOLO: { ...PLAN_CONFIG.SOLO, price: 4999 },
      TEAM: { ...PLAN_CONFIG.TEAM, price: 12999 },
    };

    expect(getTestModeBannerAmounts(mutatedConfig)).toEqual({
      solo: '4,999',
      team: '12,999',
    });
  });
});

// ─── computePricingCardDisplay — US-PAY-112 ──────────────────────────────────────────

function priceResult(overrides: Partial<EffectivePriceResult> = {}): EffectivePriceResult {
  return { regularPrice: 5499, effectivePrice: 5499, campaignId: null, badge: undefined, ...overrides };
}

describe('computePricingCardDisplay (US-PAY-112)', () => {
  it('AC2: no active campaign — hasFoundingPrice is false, no strikethrough', () => {
    const monthly = priceResult();
    const annual = priceResult({ regularPrice: 54990, effectivePrice: 54990 });
    const result = computePricingCardDisplay(monthly, annual, false, false);
    expect(result.hasFoundingPrice).toBe(false);
    expect(result.displayEffective).toBe(5499);
  });

  it('AC1: active founding campaign — hasFoundingPrice true, regular/effective both surfaced', () => {
    const monthly = priceResult({ regularPrice: 5499, effectivePrice: 3999, campaignId: 'FOUNDING100', badge: 'Founding 100' });
    const annual = priceResult({ regularPrice: 54990, effectivePrice: 39990, campaignId: 'FOUNDING100', badge: 'Founding 100' });
    const result = computePricingCardDisplay(monthly, annual, false, false);
    expect(result.hasFoundingPrice).toBe(true);
    expect(result.displayEffective).toBe(3999);
    expect(result.displayRegular).toBe(5499);
  });

  it('a campaignId with effectivePrice === regularPrice (redemption cap reached) is not treated as a founding price', () => {
    const monthly = priceResult({ regularPrice: 5499, effectivePrice: 5499, campaignId: 'FOUNDING100' });
    const annual = priceResult({ regularPrice: 54990, effectivePrice: 54990, campaignId: 'FOUNDING100' });
    const result = computePricingCardDisplay(monthly, annual, false, false);
    expect(result.hasFoundingPrice).toBe(false);
  });

  it('annual mode divides the annual EffectivePriceResult by 12 for the monthly-equivalent display', () => {
    const monthly = priceResult({ regularPrice: 5499, effectivePrice: 5499 });
    const annual = priceResult({ regularPrice: 54990, effectivePrice: 54990 });
    const result = computePricingCardDisplay(monthly, annual, true, false);
    expect(result.displayEffective).toBe(Math.round(54990 / 12));
    expect(result.annualEffectiveTotal).toBe(54990);
  });

  it('annualSavings is exactly 12x monthly regular minus the annual regular (the x10 formula leaves 2 months free)', () => {
    const monthly = priceResult({ regularPrice: 5499 });
    const annual = priceResult({ regularPrice: 54990 });
    const result = computePricingCardDisplay(monthly, annual, true, false);
    expect(result.annualSavings).toBe(5499 * 12 - 54990);
    expect(result.annualSavings).toBe(5499 * 2); // x10 formula = 2 months free
  });

  it('showAnnualToggle is false for a free tier (regularPrice 0)', () => {
    const monthly = priceResult({ regularPrice: 0, effectivePrice: 0 });
    const annual = priceResult({ regularPrice: 0, effectivePrice: 0 });
    const result = computePricingCardDisplay(monthly, annual, false, false);
    expect(result.showAnnualToggle).toBe(false);
  });

  it('the static Enterprise card never shows a toggle or a founding price, regardless of input', () => {
    const monthly = priceResult({ regularPrice: 5499, effectivePrice: 3999, campaignId: 'FOUNDING100' });
    const annual = priceResult({ regularPrice: 54990, effectivePrice: 39990, campaignId: 'FOUNDING100' });
    const result = computePricingCardDisplay(monthly, annual, false, true);
    expect(result.showAnnualToggle).toBe(false);
    expect(result.hasFoundingPrice).toBe(false);
  });

  it('handles undefined monthly/annual (pricing API not yet loaded) without throwing', () => {
    const result = computePricingCardDisplay(undefined, undefined, false, false);
    expect(result.displayEffective).toBe(0);
    expect(result.displayRegular).toBe(0);
    expect(result.hasFoundingPrice).toBe(false);
    expect(result.showAnnualToggle).toBe(false);
  });
});

// ─── buildComparisonRows — US-PAY-113 AC2 ────────────────────────────────────────────

describe('buildComparisonRows (US-PAY-113)', () => {
  it('produces one row per distinct feature, in first-seen order across plans', () => {
    const plans = [
      { features: ['A', 'B'] },
      { features: ['B', 'C'] },
    ];
    const rows = buildComparisonRows(plans);
    expect(rows.map((r) => r.feature)).toEqual(['A', 'B', 'C']);
  });

  it('marks presence per plan in the same order the plans were given', () => {
    const plans = [
      { features: ['A', 'B'] },
      { features: ['B', 'C'] },
    ];
    const rows = buildComparisonRows(plans);
    expect(rows.find((r) => r.feature === 'A')!.presence).toEqual([true, false]);
    expect(rows.find((r) => r.feature === 'B')!.presence).toEqual([true, true]);
    expect(rows.find((r) => r.feature === 'C')!.presence).toEqual([false, true]);
  });

  it('never fabricates a feature not present in any input plan', () => {
    const plans = [{ features: ['Only this one'] }];
    const rows = buildComparisonRows(plans);
    expect(rows).toEqual([{ feature: 'Only this one', presence: [true] }]);
  });

  it('an empty plan list produces an empty row set, not an error', () => {
    expect(buildComparisonRows([])).toEqual([]);
  });

  it('against the real PLAN_CONFIG public tiers: every row has a presence entry per plan, no crashes', () => {
    const realPlans = (["FREE", "SOLO", "PRO", "TEAM", "AGENCY"] as const).map((tier) => ({
      features: PLAN_CONFIG[tier].features,
    }));
    const rows = buildComparisonRows(realPlans);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.presence).toHaveLength(realPlans.length);
    }
  });
});

// ─── US-PAY-131 — pricing page v2 ─────────────────────────────────────────────────────────
// Contract: the six v2 plans in order, each card's facts read from PLAN_CONFIG / CREDIT_COSTS / FAIR_USE /
// @shared/quality (planCardFacts), "+18% GST" on paid plans, Team and Agency as "seats + shared pool", no Ultra while
// it is off, and the annual toggle only when the server says annual plans are on sale.
describe('US-PAY-131 pricing page v2', () => {
  it('TC-PAY-131-01 shows Free, Starter, Solo, Pro, Team, Agency — no Brokerage', () => {
    expect(PUBLIC_TIERS).toEqual(['FREE', 'STARTER', 'SOLO', 'PRO', 'TEAM', 'AGENCY']);
    expect(PUBLIC_TIERS).not.toContain('BROKERAGE');
  });

  it('TC-PAY-131-01 each plan shows credits, ≈ designs and +18% GST (Free has no GST note)', () => {
    expect(PUBLIC_TIERS.map(t => [planCardFacts(t).credits, planCardFacts(t).designs, planCardFacts(t).gstNote])).toEqual([
      ['30 credits / mo', '≈ 3 designs', ''],
      ['100 credits / mo', '≈ 10 designs', '+18% GST'],
      ['250 credits / mo', '≈ 25 designs', '+18% GST'],
      ['550 credits / mo', '≈ 55 designs', '+18% GST'],
      ['950 shared credits / mo', '≈ 95 designs', '+18% GST'],
      ['2,000 shared credits / mo', '≈ 200 designs', '+18% GST'],
    ]);
  });

  it('AC4 Team and Agency are "seats + shared pool"; single-seat plans say 1 seat', () => {
    expect(PUBLIC_TIERS.map(t => planCardFacts(t).seats)).toEqual(['1 seat', '1 seat', '1 seat', '1 seat', '5 seats + shared pool', '10 seats + shared pool']);
  });

  it('AC1 free AI actions a day, quality tiers (no Ultra while off) and watermark-free export', () => {
    expect(planCardFacts('FREE')).toMatchObject({ freeAiActions: '5 free AI actions a day', quality: 'Standard · HD (1 trial)', watermark: 'Exports carry a small Buildographic mark' });
    expect(planCardFacts('STARTER')).toMatchObject({ freeAiActions: '20 free AI actions a day', quality: 'Standard · HD', watermark: 'Watermark-free export' });
    expect(planCardFacts('TEAM').freeAiActions).toBe('20 free AI actions a day per seat');
    for (const tier of PUBLIC_TIERS) expect(planCardFacts(tier).quality).not.toMatch(/Ultra/);
  });

  it('AC1 make editable is priced in credits on every plan', () => {
    for (const tier of PUBLIC_TIERS) expect(planCardFacts(tier).editable).toBe('Make any design editable — 2 credits (6 for each extra version)');
  });

  it('TC-PAY-131-02 the annual toggle shows only when the server reports annual plans enabled', () => {
    expect(annualToggleVisible(undefined)).toBe(false);
    expect(annualToggleVisible({})).toBe(false);
    expect(annualToggleVisible({ annualEnabled: false })).toBe(false);
    expect(annualToggleVisible({ annualEnabled: true })).toBe(true);
  });

  it('AC2 the launch-pricing terms line', () => {
    expect(LAUNCH_PRICING_TERMS).toBe("Models and credit costs may change with 30 days' notice; credits already granted for a month are kept; we use third-party AI models.");
  });
});
