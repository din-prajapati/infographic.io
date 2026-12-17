/**
 * US-PAY-127 — charge on success, refund on failure for every paid action.
 *
 *   AC1  a successful AI design / regenerate / make editable / paid Assistant action writes one charge, linked to its ledger row
 *   AC2  a failed or aborted action writes no charge; a charge written early is refunded once, back to the same balance
 *   AC3  make editable 2, each further editable version 6, a cached version never again
 *   AC4  regenerate makes 3 images on the original design's tier model
 *   AC5  the same action key three times charges once
 *   AC6  a failed charge write never fails the action; credit_charge_failed is logged with ids only
 */
import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn() } }));
vi.mock('fs', async () => ({ readFileSync: vi.fn() }));

type Entry = { organizationId: string; userId: string | null; kind: string; credits: number; actionId?: string | null; tier?: string | null; usageLedgerId?: string | null; cycleStart: Date; idempotencyKey: string };
const { db, store, impl } = vi.hoisted(() => {
  const store: { entries: Entry[] } = { entries: [] };
  const same = (e: Entry, where: any) => e.organizationId === where.organizationId && (!where.kind || e.kind === where.kind)
    && (!where.cycleStart || e.cycleStart.getTime() === where.cycleStart.getTime());
  const impl = {
      aggregate: (async ({ where }: any) => ({ _sum: { credits: store.entries.filter(e => same(e, where)).reduce((a, e) => a + e.credits, 0) || null } })),
      groupBy: (async ({ where }: any) => [...new Set(store.entries.filter(e => same(e, where)).map(e => e.kind))]
        .map(kind => ({ kind, _sum: { credits: store.entries.filter(e => same(e, where) && e.kind === kind).reduce((a, e) => a + e.credits, 0) } }))),
      findUnique: (async ({ where }: any) => {
        const k = where.organizationId_kind_idempotencyKey;
        return store.entries.find(e => e.organizationId === k.organizationId && e.kind === k.kind && e.idempotencyKey === k.idempotencyKey) ?? null;
      }),
      createMany: (async ({ data }: any) => {
        let count = 0;
        for (const d of data) {
          if (store.entries.some(e => e.organizationId === d.organizationId && e.kind === d.kind && e.idempotencyKey === d.idempotencyKey)) continue;
          store.entries.push(d); count++;
        }
        return { count };
      }),
  };
  const db = {
    subscription: { findFirst: vi.fn() },
    usageLedger: { createMany: vi.fn(), findUnique: vi.fn() },
    infographic: { findUnique: vi.fn(), update: vi.fn() },
    organization: { findUnique: vi.fn() },
    usageRecord: { upsert: vi.fn() },
    creditEntry: { aggregate: vi.fn(), groupBy: vi.fn(), findUnique: vi.fn(), createMany: vi.fn() },
  };
  return { db, store, impl };
});
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { CREDIT_COSTS } from '@shared/credits';
import { UsageLimitService } from '../../src/modules/infographics/services/usage-limit.service';
import { CreditsService } from '../../src/modules/usage/credits.service';
import { AiOrchestrator } from '../../src/modules/ai-generation/services/ai-orchestrator.service';
import { InfographicProcessor } from '../../src/modules/ai-generation/services/infographic.processor';
import { LayerExtractionService } from '../../src/modules/ai-generation/services/layer-extraction.service';
import { IdeogramService } from '../../src/modules/ai-generation/services/ideogram.service';
import { OpenAiService } from '../../src/modules/ai-generation/services/openai.service';
import { GenerationsService } from '../../src/modules/infographics/services/generations.service';
import { AssistantService } from '../../src/modules/assistant/assistant.service';
import { QUALITY_TIER_MODELS } from '../../src/config/quality-tiers.config';

// Contract change (US-EDIT-067 AC4): only an illustrative-property design can be regenerated without a photo.
const ILLUSTRATIVE = { imageKind: 'illustrative-property', illustrativeProperty: { propertyId: 'prop-1', answers: { view: 'exterior', homeType: 'villa', style: 'modern', features: [] } } };

const PROP = { headline: 'Luxury Penthouse', address: '1 Park Ave', price: 2500000, aiModel: 'ideogram-4', qualityTier: 'standard' };
const IMAGE = 'https://cdn.ideogram.ai/compositions/abc/output.jpg';
const charges = (orgId = 'org-1') => store.entries.filter(e => e.organizationId === orgId && e.kind === 'charge');
let logged: ReturnType<typeof vi.spyOn>;

function orchestrator() {
  process.env.IDEOGRAM_API_KEY = 'test-key-pay-127';
  const prisma = {
    infographic: {
      findUnique: vi.fn().mockResolvedValue({ id: 'inf-1', organizationId: 'org-1', userId: 'user-1', composedDesigns: null }),
      update: vi.fn().mockResolvedValue({ id: 'inf-1' }),
    },
    organization: { findUnique: vi.fn().mockResolvedValue({ planTier: 'solo' }) },
    usageRecord: { upsert: vi.fn().mockResolvedValue({ id: 'usage-1' }), update: vi.fn().mockResolvedValue({}) },
  };
  const openAi = new OpenAiService() as any;
  openAi.analyzeProperty = vi.fn().mockResolvedValue(PROP.headline);
  const ideogram = new IdeogramService() as any;
  for (const fn of ['generateImage', 'generateImageV4', 'composeWithSourceImage']) ideogram[fn] = vi.fn().mockResolvedValue(IMAGE);
  ideogram.convertTextPromptToV4Json = vi.fn().mockResolvedValue(null);
  const layer = new LayerExtractionService();
  return { orch: new AiOrchestrator(openAi, ideogram, prisma as any, layer), prisma, ideogram, layer };
}

beforeEach(() => {
  vi.resetAllMocks();
  store.entries = [];
  // resetAllMocks clears implementations, so the in-memory credit table is re-attached each test.
  for (const [k, fn] of Object.entries(impl)) (db.creditEntry as any)[k].mockImplementation(fn);
  delete process.env.DEMO_MODE;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-09T10:00:00Z'));
  vi.spyOn(UsageLimitService.prototype, 'getEffectiveTier').mockResolvedValue({ planTier: 'SOLO' } as any);
  db.subscription.findFirst.mockResolvedValue({ currentPeriodStart: new Date('2026-11-20T06:00:00Z') });
  db.usageLedger.createMany.mockResolvedValue({ count: 1 });
  db.usageLedger.findUnique.mockResolvedValue({ id: 'ledger-1' });
  for (const m of ['log', 'warn', 'error'] as const) vi.spyOn(console, m).mockImplementation(() => undefined);
  logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('US-PAY-127 CreditsService.charge / refund', () => {
  const action = { organizationId: 'org-1', userId: 'user-1', credits: 10, actionId: 'ai-design', tier: 'standard', idempotencyKey: 'inf-9',
    ledger: { userId: 'user-1', source: 'generation', idempotencyKey: 'inf-9' } };

  it('AC1 writes one negative charge in the current cycle, linked to the ledger row', async () => {
    await expect(new CreditsService().charge(action)).resolves.toBe(true);
    expect(charges()).toEqual([expect.objectContaining({ credits: -10, actionId: 'ai-design', tier: 'standard', usageLedgerId: 'ledger-1', userId: 'user-1', idempotencyKey: 'inf-9' })]);
    expect(db.usageLedger.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { userId_source_idempotencyKey: action.ledger } }));
  });

  it('AC5 the same action key three times charges once', async () => {
    const s = new CreditsService();
    await s.charge(action); await s.charge(action); await s.charge(action);
    expect(charges()).toHaveLength(1);
    expect((await s.balance('org-1')).remaining).toBe(240);
  });

  it('AC2 a refund gives the charge back once, and the balance returns to what it was', async () => {
    const s = new CreditsService();
    const before = (await s.balance('org-1')).remaining;
    await s.charge(action);
    await s.refund('org-1', 'inf-9'); await s.refund('org-1', 'inf-9');
    expect(store.entries.filter(e => e.kind === 'refund')).toEqual([expect.objectContaining({ credits: 10, idempotencyKey: 'inf-9' })]);
    expect((await s.balance('org-1')).remaining).toBe(before);
  });

  it('AC2 refunding an action that was never charged writes nothing', async () => {
    await new CreditsService().refund('org-1', 'never');
    expect(store.entries.filter(e => e.kind === 'refund')).toHaveLength(0);
  });

  it('AC6 a failed charge write resolves false and logs credit_charge_failed with ids only', async () => {
    db.creditEntry.createMany.mockRejectedValueOnce(new Error('db down: Luxury Penthouse'));
    await expect(new CreditsService().charge(action)).resolves.toBe(false);
    const line = String(logged.mock.calls[0][0]);
    expect(JSON.parse(line)).toMatchObject({ msg: 'credit_charge_failed', organizationId: 'org-1', actionId: 'ai-design', idempotencyKey: 'inf-9', error: 'Error' });
    expect(line).not.toContain('Luxury Penthouse');
  });

  it('no organization or nothing due → no write', async () => {
    const s = new CreditsService();
    await s.charge({ ...action, organizationId: null });
    await s.charge({ ...action, credits: 0 });
    expect(store.entries).toHaveLength(0);
  });
});

describe('US-PAY-127 AI design and regenerate', () => {
  it('AC1 a completed design is charged 10, keyed on the generation id', async () => {
    const { orch } = orchestrator();
    await orch.generateInfographic('inf-1', { ...PROP }, { variations: 3 });
    expect(charges()).toEqual([expect.objectContaining({ credits: -CREDIT_COSTS['ai-design'], actionId: 'ai-design', idempotencyKey: 'inf-1', usageLedgerId: 'ledger-1' })]);
  });

  it('AC1 a regenerate is charged like a new design', async () => {
    const { orch } = orchestrator();
    await orch.generateInfographic('inf-1', { ...PROP }, { usageAction: 'regenerate-design', variations: 3 });
    expect(charges()).toEqual([expect.objectContaining({ credits: -CREDIT_COSTS['regenerate-design'], actionId: 'regenerate-design' })]);
  });

  it('AC2 a failed generation is never charged', async () => {
    const { orch, ideogram } = orchestrator();
    ideogram.generateImage.mockRejectedValue(new Error('provider down'));
    ideogram.generateImageV4.mockRejectedValue(new Error('provider down'));
    await expect(orch.generateInfographic('inf-1', { ...PROP }, { variations: 3 })).rejects.toThrow();
    expect(charges()).toHaveLength(0);
  });

  it('AC6 a failed charge write never fails the generation', async () => {
    const { orch } = orchestrator();
    db.creditEntry.createMany.mockRejectedValue(new Error('db down'));
    await expect(orch.generateInfographic('inf-1', { ...PROP }, { variations: 3 })).resolves.toBeUndefined();
    expect(String(logged.mock.calls[0][0])).toContain('credit_charge_failed');
  });

  it('AC1/AC5 the queue path charges once per generation id, even when the job runs twice', async () => {
    db.organization.findUnique.mockResolvedValue({ planTier: 'solo' });
    db.infographic.update.mockResolvedValue({});
    db.usageRecord.upsert.mockResolvedValue({ id: 'usage-q' });
    db.infographic.findUnique.mockImplementation(async () => ({ userId: 'user-2', organizationId: 'org-1' }));
    const processor = new InfographicProcessor(
      { analyzeProperty: vi.fn().mockResolvedValue('Headline') } as any,
      { generateImage: vi.fn().mockResolvedValue(IMAGE) } as any,
    );
    const job = { data: { infographicId: 'inf-q', propertyData: { ...PROP } } } as any;
    await processor.handleInfographicGeneration(job);
    await processor.handleInfographicGeneration(job);
    expect(charges()).toEqual([expect.objectContaining({ credits: -10, actionId: 'ai-design', idempotencyKey: 'inf-q', userId: 'user-2' })]);
  });

  it.each([['hd', QUALITY_TIER_MODELS.hd], ['standard', QUALITY_TIER_MODELS.standard], [undefined, QUALITY_TIER_MODELS.standard]] as const)(
    'AC4 regenerate makes %s options on the original design\'s tier model', async (tier, expected) => {
      const aiOrchestrator = { generateInfographic: vi.fn().mockResolvedValue(undefined) };
      const prisma = {
        infographic: {
          // Contract change (US-EDIT-067 AC8): regenerate takes the caller and finds the generation within the caller's organization.
          findFirst: vi.fn().mockResolvedValue({ id: 'inf-0', userId: 'u-1', organizationId: 'org-1', aiModel: 'ideogram-turbo', propertyData: { address: 'x', ...ILLUSTRATIVE, ...(tier ? { qualityTier: tier } : {}) } }),
          create: vi.fn().mockResolvedValue({ id: 'inf-2' }),
          update: vi.fn(),
        },
        // Contract change (US-EDIT-069): an illustrative regenerate checks the organization's market first.
        organization: { findUnique: vi.fn().mockResolvedValue({ country: 'IN', region: null }) },
      };
      const service = new GenerationsService({} as any, {} as any, aiOrchestrator as any, {} as any, {} as any,
        { resolveOrganizationIdForUser: vi.fn().mockResolvedValue('org-1') } as any,
        { emitProgress: vi.fn() } as any, prisma as any,
        // Contract change (US-PAY-128): regenerate checks the plan for the original tier first.
        { assertCanSpend: vi.fn().mockResolvedValue(() => undefined), assertTierAccess: vi.fn().mockResolvedValue({ trial: false, release: vi.fn() }) } as any,
        { open: vi.fn().mockResolvedValue({ id: 'audit-1' }), record: vi.fn().mockResolvedValue(true) } as any);
      // Contract change (US-EDIT-067 AC7): a regenerate of an illustrative design sends its own acknowledgement.
      await service.regenerate({ id: 'u-1' }, 'inf-0', [], undefined, true);
      await new Promise(r => setImmediate(r));
      const [, data, options] = aiOrchestrator.generateInfographic.mock.calls[0];
      expect(options).toMatchObject({ usageAction: 'regenerate-design', variations: 3 });
      expect(expected.variations).toBe(3);
      expect(data).toMatchObject({ aiModel: expected.model, qualityTier: tier ?? 'standard' });
      expect(prisma.infographic.create.mock.calls[0][0].data.aiModel).toBe(expected.model);
    });
});

describe('US-PAY-127 make editable', () => {
  it('AC3 the first editable version costs 2, a further one 6, a cached one nothing', async () => {
    const { orch, layer, prisma } = orchestrator();
    vi.spyOn(layer, 'extractTextGeometry').mockResolvedValue({ backgroundUrl: IMAGE, blocks: [] } as any);
    vi.spyOn(orch as any, 'uploadAndFallback').mockResolvedValue({ url: IMAGE });
    await orch.composeDesignForEdit(IMAGE, PROP, 'inf-1');
    await orch.composeDesignForEdit(`${IMAGE.replace('abc', 'def')}`, PROP, 'inf-1', { chargeCredit: true });
    prisma.infographic.findUnique.mockResolvedValue({ id: 'inf-1', userId: 'user-1', organizationId: 'org-1', composedDesigns: { [IMAGE]: { backgroundUrl: IMAGE, elements: [] } } });
    await orch.composeDesignForEdit(IMAGE, PROP, 'inf-1');
    expect(charges().map(e => [e.actionId, e.credits])).toEqual([['make-editable', -2], ['extra-editable', -6]]);
    expect(charges()[0].idempotencyKey).toBe(`inf-1:${IMAGE}`);
  });

  it('AC2 a failed layerize call is not charged', async () => {
    const { orch, layer } = orchestrator();
    vi.spyOn(layer, 'extractTextGeometry').mockResolvedValue(null);
    await orch.composeDesignForEdit(IMAGE, PROP, 'inf-1');
    expect(charges()).toHaveLength(0);
  });
});

describe('US-PAY-127 paid Assistant actions', () => {
  const user = { id: 'user-1', organizationId: 'org-1', planTier: 'SOLO' };
  const body = { surface: 'panel', idempotencyKey: 'run-key-1', selection: [], request: { kind: 'action', actionId: 'generate-background', args: {} } };
  const record = (state: object) => (new AssistantService({ textModel: () => undefined } as any) as any).recordUsage(user, body, {}, state, 'run-1', 5);

  it('AC1/AC5 a paid action that finished is charged once on its run key', async () => {
    await record({ outcome: 'ok', actionId: 'generate-background', credits: 5, modelCalls: 1 });
    await record({ outcome: 'ok', actionId: 'generate-background', credits: 5, modelCalls: 1 });
    expect(charges()).toEqual([expect.objectContaining({ credits: -5, actionId: 'generate-background', idempotencyKey: 'run-key-1' })]);
  });

  it.each(['aborted', 'model_unavailable', 'refused'])('AC2 an %s run is not charged', async outcome => {
    await record({ outcome, actionId: 'generate-background', credits: 5, modelCalls: 1 });
    expect(charges()).toHaveLength(0);
  });

  it('a free action is never charged', async () => {
    await record({ outcome: 'ok', actionId: 'rewrite-text', credits: 0, modelCalls: 1 });
    expect(charges()).toHaveLength(0);
  });
});
