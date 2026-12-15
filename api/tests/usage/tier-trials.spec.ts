/**
 * US-PAY-128 — quality tiers by plan, trials, and tier prices.
 *
 *   TC-PAY-128-01  Free asks for HD with its trial unused → allowed, trial recorded; the next HD → 403 tier_not_in_plan
 *   TC-PAY-128-02  Ultra while ULTRA_ENABLED is false → refused
 *   TC-PAY-128-03  an HD design is charged 20 credits
 */
import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn() } }));
vi.mock('fs', async () => ({ readFileSync: vi.fn() }));

type Entry = { organizationId: string; kind: string; credits: number; tier?: string | null; cycleStart: Date; idempotencyKey: string; userId?: string | null };
const { db, store, impl } = vi.hoisted(() => {
  const store: { entries: Entry[] } = { entries: [] };
  const same = (e: Entry, w: any) => e.organizationId === w.organizationId && (!w.kind || e.kind === w.kind)
    && (!w.tier || e.tier === w.tier) && (!w.cycleStart || e.cycleStart.getTime() === w.cycleStart.getTime());
  const impl = {
    aggregate: async ({ where }: any) => ({ _sum: { credits: store.entries.filter(e => same(e, where)).reduce((a, e) => a + e.credits, 0) || null } }),
    groupBy: async ({ where }: any) => [...new Set(store.entries.filter(e => same(e, where)).map(e => e.kind))]
      .map(kind => ({ kind, _sum: { credits: store.entries.filter(e => same(e, where) && e.kind === kind).reduce((a, e) => a + e.credits, 0) } })),
    count: async ({ where }: any) => store.entries.filter(e => same(e, where)).length,
    createMany: async ({ data }: any) => {
      let count = 0;
      for (const d of data) {
        if (store.entries.some(e => e.organizationId === d.organizationId && e.kind === d.kind && e.idempotencyKey === d.idempotencyKey)) continue;
        store.entries.push(d); count++;
      }
      return { count };
    },
  };
  const db = {
    subscription: { findFirst: vi.fn() },
    usageLedger: { createMany: vi.fn(), findUnique: vi.fn() },
    creditEntry: { aggregate: vi.fn(), groupBy: vi.fn(), count: vi.fn(), createMany: vi.fn(), findUnique: vi.fn() },
  };
  return { db, store, impl };
});
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { creditsFor, TIER_CREDIT_COSTS } from '@shared/credits';
import { QUALITY_TIER_PLANS, QUALITY_TIER_TRIALS, tierInPlan } from '@shared/quality';
import { UsageLimitService } from '../../src/modules/infographics/services/usage-limit.service';
import { CreditsService, TierNotInPlanError } from '../../src/modules/usage/credits.service';
import { CreditsController } from '../../src/modules/usage/credits.controller';
import { GenerationsService } from '../../src/modules/infographics/services/generations.service';
import { AiOrchestrator } from '../../src/modules/ai-generation/services/ai-orchestrator.service';
import { IdeogramService } from '../../src/modules/ai-generation/services/ideogram.service';
import { OpenAiService } from '../../src/modules/ai-generation/services/openai.service';
import { LayerExtractionService } from '../../src/modules/ai-generation/services/layer-extraction.service';

let plan = 'FREE';
const IMAGE = 'https://cdn.ideogram.ai/compositions/abc/output.jpg';
// Contract change (US-EDIT-067 AC4): generation needs a listing photo or the illustrative choice.
const PHOTO = '3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f.jpg';
const flush = () => new Promise(r => setTimeout(r, 0));
const trials = (tier: string) => store.entries.filter(e => e.kind === 'trial' && e.tier === tier);

beforeEach(() => {
  vi.resetAllMocks();
  store.entries = [];
  plan = 'FREE';
  for (const [k, fn] of Object.entries(impl)) (db.creditEntry as any)[k].mockImplementation(fn);
  vi.spyOn(UsageLimitService.prototype, 'getEffectiveTier').mockImplementation(async () => ({ planTier: plan } as any));
  db.subscription.findFirst.mockResolvedValue({ currentPeriodStart: new Date('2026-11-20T06:00:00Z') });
  db.usageLedger.createMany.mockResolvedValue({ count: 1 });
  db.usageLedger.findUnique.mockResolvedValue({ id: 'ledger-1' });
  for (const m of ['log', 'warn', 'error'] as const) vi.spyOn(console, m).mockImplementation(() => undefined);
  for (const m of ['log', 'warn', 'error'] as const) vi.spyOn(Logger.prototype, m).mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe('US-PAY-128 tables', () => {
  it('AC1 tier prices: Standard 10 · HD 20 · Ultra 40 for design and regenerate; unknown tier is Standard', () => {
    expect(TIER_CREDIT_COSTS['ai-design']).toEqual({ standard: 10, hd: 20, ultra: 40 });
    expect(TIER_CREDIT_COSTS['regenerate-design']).toEqual({ standard: 10, hd: 20, ultra: 40 });
    expect([creditsFor('ai-design', 'hd'), creditsFor('ai-design', undefined), creditsFor('ai-design', 'bogus')]).toEqual([20, 10, 10]);
  });

  it('AC3 plan matrix and trials', () => {
    expect(QUALITY_TIER_PLANS.hd).toEqual(['STARTER', 'SOLO', 'PRO', 'TEAM', 'AGENCY']);
    expect(QUALITY_TIER_PLANS.ultra).toEqual(['PRO', 'TEAM', 'AGENCY']);
    expect(QUALITY_TIER_TRIALS.hd).toEqual({ FREE: { count: 1, per: 'account' } });
    expect(QUALITY_TIER_TRIALS.ultra).toEqual({ STARTER: { count: 1, per: 'month' }, SOLO: { count: 3, per: 'month' } });
    expect([tierInPlan('standard', 'FREE'), tierInPlan('hd', 'FREE'), tierInPlan('hd', 'starter'), tierInPlan('ultra', 'SOLO')]).toEqual([true, false, true, false]);
  });
});

describe('US-PAY-128 CreditsService tier access', () => {
  it('TC-PAY-128-01 Free: one HD trial per account, then 403 tier_not_in_plan', async () => {
    const s = new CreditsService();
    const first = await s.assertTierAccess('org-f', 'hd');
    expect(first.trial).toBe(true);
    // While the first is running, its trial is held: a second request cannot take it too.
    await expect(s.assertTierAccess('org-f', 'hd')).rejects.toBeInstanceOf(TierNotInPlanError);
    await s.recordTrial('org-f', 'u-1', 'hd', 'inf-1');
    first.release();
    const err = await s.assertTierAccess('org-f', 'hd').catch(e => e);
    expect(err).toBeInstanceOf(TierNotInPlanError);
    expect(err.getStatus()).toBe(403);
    expect(err.getResponse()).toMatchObject({ code: 'tier_not_in_plan', tier: 'hd' });
  });

  it('AC4 a trial is a 0-credit trial entry, idempotent on the design id, and leaves the balance alone', async () => {
    const s = new CreditsService();
    await s.recordTrial('org-f', 'u-1', 'hd', 'inf-1');
    await s.recordTrial('org-f', 'u-1', 'hd', 'inf-1');
    expect(trials('hd')).toEqual([expect.objectContaining({ credits: 0, userId: 'u-1', idempotencyKey: 'inf-1' })]);
    expect((await s.balance('org-f')).remaining).toBe(30);
  });

  it('a released trial that was never recorded (failed run) is still available', async () => {
    const s = new CreditsService();
    (await s.assertTierAccess('org-f', 'hd')).release();
    await expect(s.assertTierAccess('org-f', 'hd')).resolves.toMatchObject({ trial: true });
  });

  it('AC3 HD is in the plan from Starter up: no trial is used', async () => {
    plan = 'STARTER';
    await expect(new CreditsService().assertTierAccess('org-s', 'hd')).resolves.toMatchObject({ trial: false });
    plan = 'BROKERAGE'; // retired, read as Agency
    await expect(new CreditsService().assertTierAccess('org-b', 'hd')).resolves.toMatchObject({ trial: false });
  });

  it('TC-PAY-128-02 Ultra is refused for every plan while ULTRA_ENABLED is false', async () => {
    plan = 'AGENCY';
    await expect(new CreditsService().assertTierAccess('org-a', 'ultra')).rejects.toBeInstanceOf(TierNotInPlanError);
  });

  it('AC5 tierAccess lists only tiers on sale, with trials left and the starting plan', async () => {
    expect(await new CreditsService().tierAccess('org-f')).toEqual([
      { tier: 'standard', allowed: true, trialsLeft: 0, fromPlan: 'Free' },
      { tier: 'hd', allowed: false, trialsLeft: 1, fromPlan: 'Starter' },
    ]);
    plan = 'SOLO';
    expect((await new CreditsService().tierAccess('org-s')).map(t => t.allowed)).toEqual([true, true]);
  });

  it('AC5 GET /usage/quality reads the session user\'s organization', async () => {
    vi.spyOn(UsageLimitService.prototype, 'resolveOrganizationIdForUser').mockResolvedValue('org-f');
    const out = await new CreditsController(new CreditsService()).getQuality({ user: { id: 'u-1' }, query: { organizationId: 'x' } } as any);
    expect(out.tiers.map(t => t.tier)).toEqual(['standard', 'hd']);
  });
});

describe('US-PAY-128 generation path', () => {
  function generations(creditsSvc: any) {
    const prisma = { infographic: { create: vi.fn().mockResolvedValue({ id: 'inf-1' }), update: vi.fn() }, conversation: { findUnique: vi.fn() } };
    const extractor = { extractPropertyData: vi.fn().mockResolvedValue({ extractedData: { address: '12 Sea Road', price: '₹4.2 Cr' } }), getExtraction: vi.fn() };
    const orch = { generateInfographic: vi.fn().mockResolvedValue(undefined) };
    const service = new GenerationsService(extractor as any, {} as any, orch as any, { selectBestTemplate: vi.fn().mockResolvedValue('t') } as any,
      { checkAndAlert: vi.fn() } as any, { resolveOrganizationIdForUser: vi.fn().mockResolvedValue('org-f') } as any,
      { emitProgress: vi.fn() } as any, prisma as any, creditsSvc);
    return { service, extractor, orch, prisma };
  }

  it('AC3 a tier not in the plan with no trial left is refused before any provider call', async () => {
    const s = new CreditsService();
    await s.recordTrial('org-f', 'u-1', 'hd', 'old');
    const ctx = generations(s);
    await expect(ctx.service.generateFromChat({ prompt: 'x', quality: 'hd', photoReference: PHOTO } as any, 'u-1')).rejects.toBeInstanceOf(TierNotInPlanError);
    expect(ctx.extractor.extractPropertyData).not.toHaveBeenCalled();
    expect(ctx.orch.generateInfographic).not.toHaveBeenCalled();
  });

  it('TC-PAY-128-03 HD checks 20 credits and marks a Free trial on the design', async () => {
    const s = new CreditsService();
    const spend = vi.spyOn(s, 'assertCanSpend');
    const ctx = generations(s);
    await ctx.service.generateFromChat({ prompt: 'x', quality: 'hd', photoReference: PHOTO } as any, 'u-1');
    await flush();
    expect(spend).toHaveBeenCalledWith('org-f', 20);
    expect(ctx.orch.generateInfographic.mock.calls[0][1]).toMatchObject({ qualityTier: 'hd', creditTrial: true });
  });

  function orchestrator() {
    process.env.IDEOGRAM_API_KEY = 'test-key-pay-128';
    const prisma = {
      infographic: { findUnique: vi.fn().mockResolvedValue({ id: 'inf-1', organizationId: 'org-f', userId: 'u-1', composedDesigns: null }), update: vi.fn().mockResolvedValue({}) },
      organization: { findUnique: vi.fn().mockResolvedValue({ planTier: 'free' }) },
      usageRecord: { create: vi.fn().mockResolvedValue({}), update: vi.fn() },
    };
    const openAi = new OpenAiService() as any;
    openAi.analyzeProperty = vi.fn().mockResolvedValue('Headline');
    const ideogram = new IdeogramService() as any;
    for (const fn of ['generateImage', 'generateImageV4', 'composeWithSourceImage']) ideogram[fn] = vi.fn().mockResolvedValue(IMAGE);
    ideogram.convertTextPromptToV4Json = vi.fn().mockResolvedValue(null);
    return { orch: new AiOrchestrator(openAi, ideogram, prisma as any, new LayerExtractionService()), ideogram };
  }

  it('TC-PAY-128-03/AC4 a completed HD design on a trial is charged 20 and records the trial', async () => {
    const { orch } = orchestrator();
    await orch.generateInfographic('inf-1', { address: 'x', aiModel: 'ideogram-4-quality', qualityTier: 'hd', creditTrial: true }, { variations: 3 });
    expect(store.entries.filter(e => e.kind === 'charge')).toEqual([expect.objectContaining({ credits: -20, tier: 'hd' })]);
    expect(trials('hd')).toEqual([expect.objectContaining({ idempotencyKey: 'inf-1' })]);
    expect(db.usageLedger.createMany.mock.calls[0][0].data[0].credits).toBe(20);
  });

  it('AC4 a failed trial run keeps the trial', async () => {
    const { orch, ideogram } = orchestrator();
    ideogram.generateImage.mockRejectedValue(new Error('down'));
    ideogram.generateImageV4.mockRejectedValue(new Error('down'));
    await expect(orch.generateInfographic('inf-1', { address: 'x', aiModel: 'ideogram-4-quality', qualityTier: 'hd', creditTrial: true }, { variations: 3 })).rejects.toThrow();
    expect(trials('hd')).toHaveLength(0);
  });
});
