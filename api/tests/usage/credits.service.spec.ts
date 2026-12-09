// US-PAY-126 — the organization's credit balance: one pool per org, granted lazily per cycle (no rollover), a 402
// out_of_credits refusal before any provider call, and an in-flight reservation so the last credits can't be spent twice.
import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

type Entry = { organizationId: string; kind: string; credits: number; tier?: string; cycleStart: Date; idempotencyKey: string };
const { db, store } = vi.hoisted(() => {
  const store: { entries: Entry[] } = { entries: [] };
  const match = (e: Entry, where: any) =>
    e.organizationId === where.organizationId && (!where.kind || e.kind === where.kind) && e.cycleStart.getTime() === where.cycleStart.getTime();
  const db = {
    subscription: { findFirst: vi.fn() },
    creditEntry: {
      aggregate: vi.fn(async ({ where }: any) => ({ _sum: { credits: store.entries.filter(e => match(e, where)).reduce((a, e) => a + e.credits, 0) || null } })),
      createMany: vi.fn(async ({ data }: any) => {
        let count = 0;
        for (const d of data) {
          if (store.entries.some(e => e.organizationId === d.organizationId && e.kind === d.kind && e.idempotencyKey === d.idempotencyKey)) continue;
          store.entries.push(d); count++;
        }
        return { count };
      }),
      groupBy: vi.fn(async ({ where }: any) => {
        const kinds = [...new Set(store.entries.filter(e => match(e, where)).map(e => e.kind))];
        return kinds.map(kind => ({ kind, _sum: { credits: store.entries.filter(e => match(e, where) && e.kind === kind).reduce((a, e) => a + e.credits, 0) } }));
      }),
    },
  };
  return { db, store };
});
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { UsageLimitService } from '../../src/modules/infographics/services/usage-limit.service';
import { CreditsService, OutOfCreditsError, addMonthsUTC, istMonth, monthlyCycle } from '../../src/modules/usage/credits.service';

let tier = 'SOLO';
let warn: ReturnType<typeof vi.spyOn>;
const anchor = new Date('2026-11-20T06:00:00Z');

beforeEach(() => {
  store.entries = [];
  tier = 'SOLO';
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-09T10:00:00Z'));
  vi.spyOn(UsageLimitService.prototype, 'getEffectiveTier').mockImplementation(async () => ({ planTier: tier } as any));
  db.subscription.findFirst.mockResolvedValue({ currentPeriodStart: anchor });
  warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const charge = (orgId: string, credits: number, cycleStart: Date, key: string) =>
  store.entries.push({ organizationId: orgId, kind: 'charge', credits: -credits, cycleStart, idempotencyKey: key });

describe('US-PAY-126 cycles', () => {
  it('addMonthsUTC clamps to the last day of a short month', () => {
    expect(addMonthsUTC(new Date('2026-01-31T00:00:00Z'), 1).toISOString()).toBe('2026-02-28T00:00:00.000Z');
  });

  it('AC2 Free uses the IST calendar month', () => {
    // 2026-11-30T19:00Z is 00:30 IST on 1 Dec, so it already belongs to December.
    const c = istMonth(new Date('2026-11-30T19:00:00Z'));
    expect(c.start.toISOString()).toBe('2026-11-30T18:30:00.000Z');
    expect(c.end.toISOString()).toBe('2026-12-31T18:30:00.000Z');
  });

  it('AC2 paid plans use the billing month; annual plans are cut into months from the same anchor', () => {
    const c = monthlyCycle(new Date('2026-01-15T00:00:00Z'), new Date('2026-12-09T00:00:00Z'));
    expect(c.start.toISOString()).toBe('2026-11-15T00:00:00.000Z');
    expect(c.end.toISOString()).toBe('2026-12-15T00:00:00.000Z');
  });
});

describe('US-PAY-126 balance and grants', () => {
  it('AC2/AC3 first read grants the plan credits for this cycle only', async () => {
    const b = await new CreditsService().balance('org-1');
    expect(b).toMatchObject({ organizationId: 'org-1', planTier: 'SOLO', granted: 250, used: 0, remaining: 250,
      cycleStart: '2026-11-20T06:00:00.000Z', cycleEnd: '2026-12-20T06:00:00.000Z' });
  });

  it('AC3 repeated reads grant once', async () => {
    const s = new CreditsService();
    await s.balance('org-1'); await s.balance('org-1'); await s.grantAfterPayment('org-1');
    expect(store.entries.filter(e => e.kind === 'grant')).toHaveLength(1);
  });

  it('AC2 no rollover: unused credits do not carry into the next cycle', async () => {
    const s = new CreditsService();
    await s.balance('org-1');
    vi.setSystemTime(new Date('2026-12-21T00:00:00Z'));
    const b = await s.balance('org-1');
    expect(b).toMatchObject({ granted: 250, remaining: 250, cycleStart: '2026-12-20T06:00:00.000Z' });
  });

  it('AC3 an upgrade mid-cycle tops up the difference once; a downgrade never claws back', async () => {
    const s = new CreditsService();
    await s.balance('org-1');
    charge('org-1', 200, anchor, 'a1');
    tier = 'PRO';
    expect(await s.balance('org-1')).toMatchObject({ granted: 550, used: 200, remaining: 350 });
    await s.balance('org-1');
    expect(store.entries.filter(e => e.kind === 'grant').map(e => e.credits)).toEqual([250, 300]);
    tier = 'STARTER';
    expect(await s.balance('org-1')).toMatchObject({ granted: 550, remaining: 350 });
  });

  it('AC2 Free gets 30 credits on the IST month; a paid org without a subscription row also uses the IST month', async () => {
    tier = 'FREE';
    expect(await new CreditsService().balance('org-f')).toMatchObject({ planTier: 'FREE', granted: 30, cycleStart: '2026-11-30T18:30:00.000Z' });
    tier = 'TEAM';
    db.subscription.findFirst.mockResolvedValue(null);
    expect(await new CreditsService().balance('org-t')).toMatchObject({ granted: 950, cycleStart: '2026-11-30T18:30:00.000Z' });
  });

  it('retired Brokerage is granted as Agency', async () => {
    tier = 'BROKERAGE';
    expect(await new CreditsService().balance('org-b')).toMatchObject({ planTier: 'AGENCY', granted: 2000 });
  });

  it('API Enterprise is unlimited (-1) and writes no grant', async () => {
    tier = 'API_ENTERPRISE';
    expect(await new CreditsService().balance('org-e')).toMatchObject({ granted: -1, remaining: -1 });
    expect(store.entries).toHaveLength(0);
  });

  it('refunds give credits back', async () => {
    const s = new CreditsService();
    await s.balance('org-1');
    charge('org-1', 10, anchor, 'a1');
    store.entries.push({ organizationId: 'org-1', kind: 'refund', credits: 10, cycleStart: anchor, idempotencyKey: 'a1' });
    expect(await s.balance('org-1')).toMatchObject({ used: 0, remaining: 250 });
  });

  it('AC3 grantAfterPayment logs and swallows a failure (the next read grants lazily)', async () => {
    db.subscription.findFirst.mockRejectedValueOnce(new Error('db down'));
    await expect(new CreditsService().grantAfterPayment('org-1')).resolves.toBeUndefined();
    expect(String(warn.mock.calls[0][0])).toContain('credit_grant_failed');
    await expect(new CreditsService().grantAfterPayment(null)).resolves.toBeUndefined();
  });
});

describe('US-PAY-126 spending', () => {
  it('AC4 a short balance is refused with 402 out_of_credits and the refill time', async () => {
    tier = 'FREE';
    const s = new CreditsService();
    await s.balance('org-f');
    charge('org-f', 25, istMonth(new Date()).start, 'a1');
    const err = await s.assertCanSpend('org-f', 10).catch(e => e);
    expect(err).toBeInstanceOf(OutOfCreditsError);
    expect(err.getStatus()).toBe(402);
    expect(err.getResponse()).toMatchObject({ code: 'out_of_credits', remaining: 5, needed: 10, resetsAt: '2026-12-31T18:30:00.000Z' });
  });

  it('AC6 two actions started together cannot both spend the last credits; release frees the reservation once', async () => {
    tier = 'FREE';
    const s = new CreditsService();
    await s.balance('org-f');
    charge('org-f', 15, istMonth(new Date()).start, 'a1'); // 15 left
    const [a, b] = await Promise.allSettled([s.assertCanSpend('org-f', 10), s.assertCanSpend('org-f', 10)]);
    expect([a.status, b.status].sort()).toEqual(['fulfilled', 'rejected']);
    const release = (a.status === 'fulfilled' ? a.value : (b as PromiseFulfilledResult<() => void>).value);
    release(); release();
    await expect(s.assertCanSpend('org-f', 10)).resolves.toBeTypeOf('function');
  });

  it('AC6 reservations are per organization', async () => {
    tier = 'FREE';
    const s = new CreditsService();
    await s.assertCanSpend('org-a', 30);
    await expect(s.assertCanSpend('org-b', 30)).resolves.toBeTypeOf('function');
  });

  it('unlimited plans always pass', async () => {
    tier = 'API_ENTERPRISE';
    await expect(new CreditsService().assertCanSpend('org-e', 10_000)).resolves.toBeTypeOf('function');
  });
});
