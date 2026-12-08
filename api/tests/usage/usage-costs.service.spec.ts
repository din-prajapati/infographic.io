// US-PAY-123 — Cost aggregation service: groupBy=tier, groupBy=plan, edge-cases.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ─── Prisma mock ──────────────────────────────────────────────────────────────
const { db } = vi.hoisted(() => ({
  db: { $queryRaw: vi.fn() },
}));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { UsageCostsService } from '../../src/modules/usage/usage-costs.service';

// ─── Helpers ─────────────────────────────────────────────────────────────────
/** Build a raw row as the DB would return it. bigint for integer aggregates. */
function rawRow(overrides: {
  group?: string | null;
  calls?: bigint | number;
  providerCalls?: bigint | number;
  credits?: bigint | number;
  providerCostUsd?: number;
}) {
  return {
    group:          overrides.group  ?? 'standard',
    calls:          BigInt(overrides.calls          ?? 10),
    providerCalls:  BigInt(overrides.providerCalls  ?? 8),
    credits:        BigInt(overrides.credits        ?? 5),
    providerCostUsd: overrides.providerCostUsd ?? 0.012,
  };
}

let service: UsageCostsService;
beforeEach(() => {
  vi.resetAllMocks();
  // Deterministic rate for all tests.
  vi.stubEnv('USD_INR_RATE', '100');
  service = new UsageCostsService();
});

// ─── TC-PAY-123-01 ────────────────────────────────────────────────────────────
describe('TC-PAY-123-01 groupBy=tier', () => {
  it('returns credits, cost and cost-per-credit per tier', async () => {
    db.$queryRaw.mockResolvedValue([
      rawRow({ group: 'standard', calls: 10, providerCalls: 8, credits: 5, providerCostUsd: 0.010 }),
      rawRow({ group: 'hd',       calls: 2,  providerCalls: 2, credits: 3, providerCostUsd: 0.030 }),
    ]);

    const results = await service.aggregate({ from: '2026-12-01', to: '2026-12-07', groupBy: 'tier' });

    expect(results).toHaveLength(2);

    const std = results.find(r => r.group === 'standard')!;
    expect(std.calls).toBe(10);
    expect(std.providerCalls).toBe(8);
    expect(std.credits).toBe(5);
    // providerCostUsd 0.010, rate 100 → INR 1.0, costPerCredit = 1.0 / 5 = 0.2
    expect(std.providerCostInr).toBeCloseTo(1.0);
    expect(std.costPerCreditInr).toBeCloseTo(0.2);

    const hd = results.find(r => r.group === 'hd')!;
    // INR 3.0, credits 3 → cost per credit = 1.0
    expect(hd.providerCostInr).toBeCloseTo(3.0);
    expect(hd.costPerCreditInr).toBeCloseTo(1.0);
  });

  it('returns zeros (not errors) when no rows exist', async () => {
    db.$queryRaw.mockResolvedValue([]);
    const results = await service.aggregate({ from: '2026-12-01', to: '2026-12-07', groupBy: 'tier' });
    expect(results).toEqual([]);
  });
});

// ─── TC-PAY-123-05 ────────────────────────────────────────────────────────────
describe('TC-PAY-123-05 groupBy=plan — plan with no paying orgs', () => {
  it('returns revenueInr 0 and marginPct null for a plan with zero paying orgs', async () => {
    // Ledger rows exist for SOLO plan tier.
    db.$queryRaw
      // First call: ledger aggregation by plan
      .mockResolvedValueOnce([
        rawRow({ group: 'SOLO', calls: 20, providerCalls: 20, credits: 10, providerCostUsd: 0.05 }),
      ])
      // Second call: active paying org counts — ZERO for SOLO
      .mockResolvedValueOnce([]);

    const results = await service.aggregate({ from: '2026-12-01', to: '2026-12-07', groupBy: 'plan' });

    expect(results).toHaveLength(1);
    const solo = results[0];
    expect(solo.group).toBe('SOLO');
    // No paying orgs → revenue 0, margin null (AC6).
    expect(solo.revenueInr).toBe(0);
    expect(solo.marginPct).toBeNull();
  });

  it('computes marginPct correctly when paying orgs exist', async () => {
    db.$queryRaw
      .mockResolvedValueOnce([
        rawRow({ group: 'SOLO', calls: 50, providerCalls: 50, credits: 50, providerCostUsd: 0.001 }),
      ])
      .mockResolvedValueOnce([
        { planTier: 'SOLO', count: BigInt(1) },
      ]);

    // period 2026-12-01 to 2026-12-07 = 7 days. SOLO price = 5499 INR.
    // revenue = 5499 * 1 * (7/30) ≈ 1283.1 INR. providerCostInr = 0.001 * 100 = 0.1 INR.
    // marginPct = (1283.1 - 0.1) / 1283.1 * 100 ≈ 99.99%
    const results = await service.aggregate({ from: '2026-12-01', to: '2026-12-07', groupBy: 'plan' });

    const solo = results[0];
    expect(solo.marginPct).not.toBeNull();
    expect(solo.marginPct!).toBeGreaterThan(99);
  });
});
