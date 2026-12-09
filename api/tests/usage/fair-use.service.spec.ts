// US-PAY-121 — fair-use caps on free AI actions: 5 a day on Free, 20 a day per user on paid plans, 20 a minute burst,
// counted on the server from the usage ledger, reset at 00:00 IST, failing open.
import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  usageLedger: { count: vi.fn(), createMany: vi.fn() },
  property: { findFirst: vi.fn() },
  infographic: { findFirst: vi.fn() },
  assistantRun: { create: vi.fn(), update: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { FAIR_USE } from '@shared/credits';
import type { AssistantEvent } from '@shared/assistant';
import { FairUseService, FairUseLimitError, istDay, dailyLimitFor } from '../../src/modules/usage/fair-use.service';
import { AssistantService } from '../../src/modules/assistant/assistant.service';
import { AssistantController } from '../../src/modules/assistant/assistant.controller';

const free = { id: 'u-free', organizationId: 'org-f', planTier: 'FREE' };
const paid = { id: 'u-paid', organizationId: 'org-p', planTier: 'SOLO' };
const errBody = async (p: Promise<unknown>) => { const e = await p.catch(x => x); expect(e).toBeInstanceOf(FairUseLimitError); expect(e.getStatus()).toBe(429); return e.getResponse(); };
async function collect(events: AsyncIterable<AssistantEvent>) { const out: AssistantEvent[] = []; for await (const e of events) out.push(e); return out; }

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-08T10:00:00Z')); // 15:30 IST
  warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  db.usageLedger.count.mockResolvedValue(0);
  db.usageLedger.createMany.mockResolvedValue({ count: 1 });
});
afterEach(() => vi.useRealTimers());

describe('US-PAY-121 constants and day boundary', () => {
  it('AC1 FAIR_USE holds the agreed numbers', () => {
    expect(FAIR_USE).toEqual({ freePlanDaily: 5, paidPlanDaily: 20, burstPerMinute: 20, resetTimeZone: 'Asia/Kolkata' });
  });

  it('TC-PAY-121-05 23:59 and 00:01 IST fall on different days; the day starts 18:30 UTC', () => {
    const before = istDay(new Date('2026-12-08T18:29:00Z')); // 23:59 IST on the 8th
    const after = istDay(new Date('2026-12-08T18:31:00Z')); // 00:01 IST on the 9th
    expect(before.start.toISOString()).toBe('2026-12-07T18:30:00.000Z');
    expect(after.start.toISOString()).toBe('2026-12-08T18:30:00.000Z');
    expect(before.next.toISOString()).toBe(after.start.toISOString());
  });

  it('AC2 no organization, no plan or FREE → 5; any paid plan → 20', () => {
    expect(dailyLimitFor({ id: 'a' })).toBe(5);
    expect(dailyLimitFor({ id: 'a', organizationId: 'o', planTier: null })).toBe(5);
    expect(dailyLimitFor(free)).toBe(5);
    expect(dailyLimitFor(paid)).toBe(20);
    expect(dailyLimitFor({ id: 'a', organizationId: 'o', planTier: 'agency' })).toBe(20);
  });
});

describe('US-PAY-121 FairUseService', () => {
  it('AC2 counts only today\'s free assistant rows that called a provider', async () => {
    await new FairUseService().status(paid);
    expect(db.usageLedger.count).toHaveBeenCalledWith({ where: {
      userId: 'u-paid', source: 'assistant', credits: 0, providerCalled: true,
      createdAt: { gte: new Date('2026-12-07T18:30:00Z'), lt: new Date('2026-12-08T18:30:00Z') },
    } });
  });

  it('TC-PAY-121-01 a Free user with 5 counted runs gets 429 daily_limit with resetsAt = next 00:00 IST', async () => {
    db.usageLedger.count.mockResolvedValue(5);
    expect(await errBody(new FairUseService().admit(free, true))).toEqual({ code: 'daily_limit', limit: 5, used: 5, resetsAt: '2026-12-08T18:30:00.000Z' });
  });

  it('TC-PAY-121-02 a paid user\'s 20th run proceeds and the 21st is rejected', async () => {
    const service = new FairUseService();
    db.usageLedger.count.mockResolvedValue(19);
    const release = await service.admit(paid, true);
    release();
    db.usageLedger.count.mockResolvedValue(20);
    expect(await errBody(service.admit(paid, true))).toMatchObject({ code: 'daily_limit', limit: 20, used: 20 });
  });

  it('TC-PAY-121-03 at the cap, a paid run still proceeds', async () => {
    db.usageLedger.count.mockResolvedValue(5);
    await expect(new FairUseService().admit(free, false)).resolves.toBeTypeOf('function');
    expect(db.usageLedger.count).not.toHaveBeenCalled();
  });

  it('AC6 runs admitted but not yet finished count, so N asks started together count as N', async () => {
    const service = new FairUseService();
    db.usageLedger.count.mockResolvedValue(3); // 2 left on Free
    const first = await service.admit(free, true);
    await service.admit(free, true);
    expect(await errBody(service.admit(free, true))).toMatchObject({ code: 'daily_limit', used: 5 });
    first(); first(); // releasing twice is harmless
    await expect(service.admit(free, true)).resolves.toBeTypeOf('function');
  });

  it('TC-PAY-121-06 the 21st start in 60 s from one user gets burst_limit; another user is unaffected', async () => {
    const service = new FairUseService();
    for (let i = 0; i < 20; i++) (await service.admit(paid, false))();
    expect(await errBody(service.admit(paid, false))).toEqual({ code: 'burst_limit', retryAfterSeconds: 60 });
    await expect(service.admit(free, false)).resolves.toBeTypeOf('function');
    vi.advanceTimersByTime(60_001);
    await expect(service.admit(paid, false)).resolves.toBeTypeOf('function');
  });

  it('TC-PAY-121-07 if the ledger cannot be read the run proceeds and fair_use_check_failed is logged', async () => {
    db.usageLedger.count.mockRejectedValue(new TypeError('db down'));
    await expect(new FairUseService().admit(free, true)).resolves.toBeTypeOf('function');
    expect(JSON.parse(String(warn.mock.calls[0][0]))).toEqual({ msg: 'fair_use_check_failed', userId: 'u-free', error: 'TypeError' });
  });
});

describe('US-PAY-121 in the Assistant run', () => {
  const llm = () => ({ route: vi.fn().mockResolvedValue({ type: 'question', text: 'Which one?' }), streamText: vi.fn() });
  const message = { request: { kind: 'message', text: 'shorter' }, selection: [], idempotencyKey: 'k1', surface: 'quick-edit' } as any;

  it('AC3 a free run at the cap is rejected before any model call', async () => {
    db.usageLedger.count.mockResolvedValue(5);
    const model = llm();
    const service = new AssistantService(model as any, undefined, new FairUseService());
    const err = await service.run({ user: free as any, body: message, signal: new AbortController().signal }).catch(e => e);
    expect(err).toBeInstanceOf(FairUseLimitError);
    expect(model.route).not.toHaveBeenCalled();
    expect(db.assistantRun.create).not.toHaveBeenCalled();
  });

  it('AC5 a paid action is never capped; a run under the cap streams and releases its hold when done', async () => {
    db.usageLedger.count.mockResolvedValue(4);
    db.assistantRun.create.mockResolvedValue({ id: 'run-1' });
    db.assistantRun.update.mockResolvedValue({});
    const fairUse = new FairUseService();
    // Contract change (US-PAY-129): a paid action also checks credits (402 when short); this test is about fair use, so
    // the balance always covers it.
    const service = new AssistantService(llm() as any, undefined, fairUse, { assertCanSpend: vi.fn().mockResolvedValue(() => undefined) } as any);
    const events = await collect(await service.run({ user: free as any, body: message, signal: new AbortController().signal }));
    expect(events.map(e => e.type)).toContain('question');
    // The hold is released after the run: the ledger (count 4, mocked) is again the only source of the count.
    await expect(fairUse.status(free)).resolves.toMatchObject({ used: 4, remaining: 1 });

    db.usageLedger.count.mockResolvedValue(5);
    const paidAction = { request: { kind: 'action', actionId: 'generate-background', args: {} }, selection: [], idempotencyKey: 'k2', surface: 'panel' } as any;
    await expect(service.run({ user: free as any, body: paidAction, signal: new AbortController().signal })).resolves.toBeDefined();
  });
});

describe('US-PAY-121 GET /assistant/fair-use', () => {
  it('AC7 returns limit, used, remaining and resetsAt for the signed-in user, using the session plan', async () => {
    db.usageLedger.count.mockResolvedValue(7);
    const controller = new AssistantController({} as any, {} as any, {} as any, new FairUseService());
    const req = { user: { id: 'u-paid', organizationId: 'org-p', organization: { planTier: 'PRO' } } } as any;
    await expect(controller.fairUseStatus(req)).resolves.toEqual({ limit: 20, used: 7, remaining: 13, resetsAt: '2026-12-08T18:30:00.000Z' });
  });

  it('is a JWT-guarded GET at assistant/fair-use (401 when signed out comes from the class guard)', () => {
    expect(Reflect.getMetadata('path', AssistantController.prototype.fairUseStatus)).toBe('fair-use');
    expect(Reflect.getMetadata('method', AssistantController.prototype.fairUseStatus)).toBe(0); // RequestMethod.GET
    expect((Reflect.getMetadata('__guards__', AssistantController) ?? []).length).toBeGreaterThan(0);
  });
});
