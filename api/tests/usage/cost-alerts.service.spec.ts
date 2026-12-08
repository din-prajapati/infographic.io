// US-PAY-123 — Cost alert job: TC-PAY-123-03, TC-PAY-123-04, TC-PAY-123-05 (margin), TC-PAY-123-06.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

// ─── Prisma + Sentry mocks (hoisted so factory runs before module imports) ────
const { db, sentryCapture } = vi.hoisted(() => ({
  db: { $queryRaw: vi.fn() },
  sentryCapture: vi.fn(),
}));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));
vi.mock('@sentry/nestjs', () => ({ captureMessage: sentryCapture }));

import { CostAlertsService } from '../../src/modules/usage/cost-alerts.service';

// ─── Helpers ─────────────────────────────────────────────────────────────────
let warnSpy: ReturnType<typeof vi.spyOn>;
let service: CostAlertsService;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('USD_INR_RATE', '100');
  warnSpy = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  service = new CostAlertsService();
});

// ─── TC-PAY-123-03 ────────────────────────────────────────────────────────────
describe('TC-PAY-123-03 tier cost > ₹2.30 per credit', () => {
  it('logs one cost_alert and calls Sentry once when standard-tier cost is ₹2.40', async () => {
    db.$queryRaw
      // checkTierCostPerCredit: 10 credits, 0.24 USD → INR 24, per credit = 2.4 > 2.30
      .mockResolvedValueOnce([
        { tier: 'standard', providerCostUsd: 0.24, credits: BigInt(10) },
      ])
      // checkFreeAssistantAvgCost: no rows → no alert
      .mockResolvedValueOnce([
        { count: BigInt(0), providerCostUsd: 0 },
      ])
      // checkPlanMargins: cost rows — empty so no margin alert
      .mockResolvedValueOnce([])
      // checkPlanMargins: org count rows
      .mockResolvedValueOnce([]);

    await service.runAlerts();

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logged = JSON.parse(String(warnSpy.mock.calls[0][0]));
    expect(logged).toMatchObject({ msg: 'cost_alert', alert: 'tier_cost_per_credit', group: 'standard', threshold: 2.30 });
    expect(logged.value).toBeGreaterThan(2.30);
    expect(sentryCapture).toHaveBeenCalledTimes(1);
  });
});

// ─── TC-PAY-123-04 ────────────────────────────────────────────────────────────
describe('TC-PAY-123-04 all within thresholds — no alert', () => {
  it('fires no alert when every metric is within threshold', async () => {
    db.$queryRaw
      // tier cost: 5 credits, 0.01 USD → INR 1.0, per credit = 0.2 < 2.30
      .mockResolvedValueOnce([
        { tier: 'standard', providerCostUsd: 0.01, credits: BigInt(5) },
      ])
      // free assistant: 10 calls, 0.001 USD → avg INR 0.01 < 0.15
      .mockResolvedValueOnce([
        { count: BigInt(10), providerCostUsd: 0.001 },
      ])
      // plan cost rows for margin check
      .mockResolvedValueOnce([
        { planTier: 'SOLO', providerCostUsd: 0.001 },
      ])
      // org count rows: 1 SOLO org with active subscription
      .mockResolvedValueOnce([
        { planTier: 'SOLO', count: BigInt(1) },
      ]);

    await service.runAlerts();

    expect(warnSpy).not.toHaveBeenCalled();
    expect(sentryCapture).not.toHaveBeenCalled();
  });
});

// ─── TC-PAY-123-05 (margin side) ─────────────────────────────────────────────
describe('TC-PAY-123-05 plan with no paying orgs — no margin alert', () => {
  it('fires no alert when marginPct is null (zero paying orgs)', async () => {
    db.$queryRaw
      // tier: no rows
      .mockResolvedValueOnce([])
      // free assistant: no rows
      .mockResolvedValueOnce([{ count: BigInt(0), providerCostUsd: 0 }])
      // plan cost rows exist for SOLO
      .mockResolvedValueOnce([
        { planTier: 'SOLO', providerCostUsd: 1.0 },
      ])
      // org count rows: ZERO paying orgs for SOLO
      .mockResolvedValueOnce([]);

    await service.runAlerts();

    expect(warnSpy).not.toHaveBeenCalled();
    expect(sentryCapture).not.toHaveBeenCalled();
  });
});

// ─── TC-PAY-123-06 ────────────────────────────────────────────────────────────
describe('TC-PAY-123-06 free assistant avg cost > ₹0.15', () => {
  it('fires free_assistant_avg_cost alert when average is ₹0.20', async () => {
    db.$queryRaw
      // tier: no alert
      .mockResolvedValueOnce([])
      // free assistant: 10 calls, 0.020 USD → avg INR 0.20 > 0.15
      .mockResolvedValueOnce([
        { count: BigInt(10), providerCostUsd: 0.020 },
      ])
      // plan margins: no data
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    await service.runAlerts();

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logged = JSON.parse(String(warnSpy.mock.calls[0][0]));
    expect(logged).toMatchObject({
      msg: 'cost_alert',
      alert: 'free_assistant_avg_cost',
      group: 'assistant:credits=0',
      threshold: 0.15,
    });
    expect(logged.value).toBeCloseTo(0.20);
    expect(sentryCapture).toHaveBeenCalledTimes(1);
  });
});
