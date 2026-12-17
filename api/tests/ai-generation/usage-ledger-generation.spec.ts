/**
 * US-PAY-118 — AI design generations, regenerates and make editable write usage-ledger rows (ADR-006).
 *
 *   TC-PAY-118-01  completed generation → one row: generation · ai-design · tier · model · cost = costUsd
 *   TC-PAY-118-02  make editable: result → cost $0.09; null → cost 0, outcome failed
 *   TC-PAY-118-03  the row is keyed on the infographic id (a retried write leaves one row)
 *   TC-PAY-118-04  a failing ledger write never fails the generation; UsageRecord is still written
 *   TC-PAY-118-05  regenerate → action regenerate-design
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn() } }));
vi.mock('fs', async () => ({ readFileSync: vi.fn() }));
// The ledger and the queue processor share the module-level prisma client; the orchestrator gets its own mock below.
const { ledgerDb } = vi.hoisted(() => ({ ledgerDb: {
  usageLedger: { createMany: vi.fn() },
  infographic: { findUnique: vi.fn(), update: vi.fn() },
  organization: { findUnique: vi.fn() },
  usageRecord: { upsert: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: ledgerDb }));

import { AiOrchestrator } from '../../src/modules/ai-generation/services/ai-orchestrator.service';
import { InfographicProcessor } from '../../src/modules/ai-generation/services/infographic.processor';
import { LayerExtractionService } from '../../src/modules/ai-generation/services/layer-extraction.service';
import { IdeogramService } from '../../src/modules/ai-generation/services/ideogram.service';
import { OpenAiService } from '../../src/modules/ai-generation/services/openai.service';
import { getTotalCost, LAYERIZE_COST_PER_IMAGE } from '../../src/config/ai-models.config';
import { CREDIT_COSTS } from '@shared/credits';

const PROP = { headline: 'Luxury Penthouse', address: '1 Park Ave', price: 2500000, aiModel: 'ideogram-4', qualityTier: 'standard' };
const IMAGE = 'https://cdn.ideogram.ai/compositions/abc/output.jpg';
const rows = () => ledgerDb.usageLedger.createMany.mock.calls.map((call: any[]) => call[0].data[0]);

function build() {
  process.env.IDEOGRAM_API_KEY = 'test-key-pay-118';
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
  ideogram.generateImage = vi.fn().mockResolvedValue(IMAGE);
  ideogram.generateImageV4 = vi.fn().mockResolvedValue(IMAGE);
  ideogram.composeWithSourceImage = vi.fn().mockResolvedValue(IMAGE);
  ideogram.convertTextPromptToV4Json = vi.fn().mockResolvedValue(null);
  const layer = new LayerExtractionService();
  const orch = new AiOrchestrator(openAi, ideogram, prisma as any, layer);
  return { orch, prisma, ideogram, layer };
}

beforeEach(() => {
  vi.resetAllMocks();
  delete process.env.DEMO_MODE;
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  ledgerDb.usageLedger.createMany.mockResolvedValue({ count: 1 });
});

describe('US-PAY-118 generations → usage ledger', () => {
  it('TC-PAY-118-01 a completed generation writes one row with tier, model and the computed cost', async () => {
    const { orch } = build();
    await orch.generateInfographic('inf-1', { ...PROP }, { variations: 3 });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({
      userId: 'user-1', organizationId: 'org-1', source: 'generation', actionId: 'ai-design', tier: 'standard',
      provider: 'ideogram', model: 'ideogram-4', outcome: 'ok', providerCalled: true,
      credits: CREDIT_COSTS['ai-design'], providerCostUsd: getTotalCost('ideogram-4', 3), infographicId: 'inf-1',
    });
  });

  it('TC-PAY-118-03 the row is keyed on the infographic id, so a retried write leaves one row', async () => {
    const { orch } = build();
    await orch.generateInfographic('inf-1', { ...PROP }, { variations: 3 });
    expect(rows()[0].idempotencyKey).toBe('inf-1');
    expect(ledgerDb.usageLedger.createMany.mock.calls[0][0].skipDuplicates).toBe(true);
  });

  it('TC-PAY-118-05 a regenerate is recorded as regenerate-design', async () => {
    const { orch } = build();
    await orch.generateInfographic('inf-1', { ...PROP }, { usageAction: 'regenerate-design' });
    expect(rows()[0]).toMatchObject({ actionId: 'regenerate-design', credits: CREDIT_COSTS['regenerate-design'] });
  });

  it('AC5 a failure before any image arrived records providerCalled false and no cost', async () => {
    const { orch, ideogram } = build();
    ideogram.generateImage.mockRejectedValue(new Error('provider down'));
    ideogram.generateImageV4.mockRejectedValue(new Error('provider down'));
    await expect(orch.generateInfographic('inf-1', { ...PROP }, { variations: 3 })).rejects.toThrow();
    expect(rows()[0]).toMatchObject({ outcome: 'failed', providerCalled: false, providerCostUsd: 0 });
  });

  it('AC5 a failure after images arrived records the cost already spent', async () => {
    const { orch, prisma } = build();
    prisma.infographic.update.mockRejectedValue(new Error('constraint violated'));
    await expect(orch.generateInfographic('inf-1', { ...PROP }, { variations: 3 })).rejects.toThrow();
    expect(rows()[0]).toMatchObject({ outcome: 'failed', providerCalled: true, providerCostUsd: getTotalCost('ideogram-4', 3) });
  });

  it('TC-PAY-118-04 a failing ledger write never fails the generation, and UsageRecord is still written', async () => {
    const { orch, prisma } = build();
    ledgerDb.usageLedger.createMany.mockRejectedValue(new Error('db down'));
    await expect(orch.generateInfographic('inf-1', { ...PROP }, { variations: 3 })).resolves.toBeUndefined();
    // US-EDIT-073: one idempotent provider-spend receipt and one delivery promotion replace a late create.
    expect(prisma.usageRecord.upsert).toHaveBeenCalledTimes(2);
    expect(prisma.usageRecord.upsert).toHaveBeenNthCalledWith(1, expect.objectContaining({
      where: { infographicId: 'inf-1' }, create: expect.objectContaining({ creditsUsed: 0, costUsd: getTotalCost('ideogram-4', 3) }),
    }));
    expect(prisma.usageRecord.upsert).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { infographicId: 'inf-1' }, update: { creditsUsed: 1 },
    }));
  });

  it('AC8 no ledger row contains the headline, address or price', async () => {
    const { orch } = build();
    await orch.generateInfographic('inf-1', { ...PROP }, { variations: 3 });
    const written = JSON.stringify(rows());
    for (const fact of ['Luxury Penthouse', '1 Park Ave', '2500000']) expect(written).not.toContain(fact);
  });
});

describe('US-PAY-118 make editable → usage ledger', () => {
  it('TC-PAY-118-02 a layerize result records $0.09; a null result records 0 and outcome failed', async () => {
    const { orch, layer } = build();
    vi.spyOn(layer, 'extractTextGeometry').mockResolvedValueOnce({ backgroundUrl: IMAGE, blocks: [] } as any).mockResolvedValueOnce(null);
    await orch.composeDesignForEdit(IMAGE, PROP, 'inf-1');
    await orch.composeDesignForEdit(`${IMAGE}?v=2`, PROP, 'inf-1');
    expect(rows()).toEqual([
      expect.objectContaining({ source: 'make-editable', actionId: 'make-editable', model: 'layerize-text', outcome: 'ok', providerCalled: true, providerCostUsd: LAYERIZE_COST_PER_IMAGE, credits: CREDIT_COSTS['make-editable'], designId: 'inf-1' }),
      expect.objectContaining({ source: 'make-editable', outcome: 'failed', providerCalled: true, providerCostUsd: 0 }),
    ]);
    expect(rows()[0].idempotencyKey).toBe(`inf-1:${IMAGE}`);
    expect(rows()[1].idempotencyKey).toMatch(/^inf-1:.+:failed:\d+$/);
  });

  it('a cache hit makes no provider call and writes no row', async () => {
    const { orch, prisma, layer } = build();
    prisma.infographic.findUnique.mockResolvedValue({ id: 'inf-1', userId: 'user-1', organizationId: 'org-1', composedDesigns: { [IMAGE]: { backgroundUrl: IMAGE, elements: [] } } });
    const spy = vi.spyOn(layer, 'extractTextGeometry');
    await orch.composeDesignForEdit(IMAGE, PROP, 'inf-1');
    expect(spy).not.toHaveBeenCalled();
    expect(ledgerDb.usageLedger.createMany).not.toHaveBeenCalled();
  });
});

describe('US-PAY-118 queue path → usage ledger', () => {
  it('AC2 a generation run by the queue processor writes the same one row', async () => {
    ledgerDb.infographic.findUnique
      .mockResolvedValueOnce({ organizationId: 'org-1' })
      .mockResolvedValue({ userId: 'user-2', organizationId: 'org-1' });
    ledgerDb.organization.findUnique.mockResolvedValue({ planTier: 'solo' });
    ledgerDb.infographic.update.mockResolvedValue({});
    ledgerDb.usageRecord.upsert.mockResolvedValue({ id: 'usage-q' });
    const processor = new InfographicProcessor(
      { analyzeProperty: vi.fn().mockResolvedValue('Headline') } as any,
      { generateImage: vi.fn().mockResolvedValue(IMAGE) } as any,
    );
    await processor.handleInfographicGeneration({ data: { infographicId: 'inf-q', propertyData: { ...PROP } } } as any);
    expect(rows()).toEqual([expect.objectContaining({
      userId: 'user-2', organizationId: 'org-1', source: 'generation', actionId: 'ai-design', tier: 'standard',
      model: 'ideogram-4', outcome: 'ok', providerCalled: true, providerCostUsd: getTotalCost('ideogram-4'), infographicId: 'inf-q', idempotencyKey: 'inf-q',
    })]);
    expect(ledgerDb.usageRecord.upsert).toHaveBeenCalledTimes(2);
    expect(ledgerDb.usageRecord.upsert).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { infographicId: 'inf-q' }, update: { creditsUsed: 1 },
    }));
  });
});
