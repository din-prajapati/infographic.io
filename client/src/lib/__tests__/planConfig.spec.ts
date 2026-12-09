import { describe, it, expect } from 'vitest';
import { PLAN_CONFIG } from '@shared/schema';

// US-PAY-102 — PRO/AGENCY tier extension

describe('PLAN_CONFIG — PRO/AGENCY tiers (US-PAY-102)', () => {
  // Contract changed in US-PAY-125 (EPIC-PAY-06 plans, 2026-12-08/09): plans sell credits at new prices; the old
  // design-count prices (Solo ₹5,499 / 50, Pro ₹10,999 / 100, Team ₹21,999, Agency ₹43,999 / 400) are replaced, and the
  // retired Brokerage mirrors Agency instead of being a separate 1,000-design tier. The full table is pinned in
  // api/tests/payments/plan-config-v2.spec.ts; this file keeps the client-side guards.
  it('AC1 / TC-PAY-102-01: PRO matches the agreed plan exactly', () => {
    // Rupees, not paise — subscription code does `price * 100` itself when building a payment amount.
    expect(PLAN_CONFIG.PRO.price).toBe(5999);
    expect(PLAN_CONFIG.PRO.monthlyCredits).toBe(550);
    expect(PLAN_CONFIG.PRO.limit).toBe(55);
  });

  it('AC1 / TC-PAY-102-01: AGENCY matches the agreed plan exactly', () => {
    expect(PLAN_CONFIG.AGENCY.price).toBe(24999);
    expect(PLAN_CONFIG.AGENCY.monthlyCredits).toBe(2000);
    expect(PLAN_CONFIG.AGENCY.userLimit).toBe(10);
  });

  it('SOLO / TEAM / STARTER carry the agreed prices', () => {
    expect(PLAN_CONFIG.STARTER.price).toBe(1499);
    expect(PLAN_CONFIG.SOLO.price).toBe(2999);
    expect(PLAN_CONFIG.TEAM.price).toBe(11999);
  });

  it('the deprecated editableLimit is derived from credits (Solo 25, Team 95) until editable is charged in credits', () => {
    expect(PLAN_CONFIG.SOLO.editableLimit).toBe(25);
    expect(PLAN_CONFIG.TEAM.editableLimit).toBe(95);
  });

  it('the retired BROKERAGE mirrors AGENCY so an organization still on it keeps Agency limits', () => {
    expect(PLAN_CONFIG.BROKERAGE.limit).toBe(PLAN_CONFIG.AGENCY.limit);
    expect(PLAN_CONFIG.BROKERAGE.monthlyCredits).toBe(PLAN_CONFIG.AGENCY.monthlyCredits);
  });

  it('AC4 / TC-PAY-102-03: every PLAN_CONFIG price is an integer rupee amount (never a float)', () => {
    for (const [tier, config] of Object.entries(PLAN_CONFIG)) {
      expect(Number.isInteger(config.price), `${tier}.price should be an integer`).toBe(true);
    }
  });
});
