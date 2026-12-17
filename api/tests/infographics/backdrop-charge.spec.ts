/**
 * US-EDIT-063 — backdrop pricing and charge: `background-image` credits, charged on success only, once per request.
 *
 *   TC-EDIT-063-01   backdrop run → assertCanSpend(background-image), ledger background-image, charge background-image
 *   TC-EDIT-063-02   failed backdrop run → ledger row with failed outcome, no charge, reservation released
 *   TC-EDIT-063-03   same requestId twice → one ledger row, one charge
 *   TC-EDIT-063-07   variations for a completed backdrop run carry creditsCharged, no provider/model fields
 *   TC-EDIT-063-04   non-backdrop request still priced ai-design by tier (regression)
 *   TC-EDIT-063-05   too few credits → 402 out_of_credits, no provider call, no row
 *   TC-EDIT-063-06   quality hd/ultra with backdrop → 400
 */
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn() } }));
const { db } = vi.hoisted(() => ({ db: {
  usageLedger: { createMany: vi.fn(), findUnique: vi.fn() },
  creditEntry: { createMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), aggregate: vi.fn(), findMany: vi.fn() },
  infographic: { findUnique: vi.fn(), update: vi.fn() },
  organization: { findUnique: vi.fn() },
  subscription: { findFirst: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { CREDIT_COSTS, creditsFor } from '@shared/credits';
import { GenerateFromChatDto } from '../../src/modules/infographics/dto/generate-from-chat.dto';
import { GenerationsService } from '../../src/modules/infographics/services/generations.service';
import { OutOfCreditsError } from '../../src/modules/usage/credits.service';
import { AiOrchestrator } from '../../src/modules/ai-generation/services/ai-orchestrator.service';
import { OpenAiService } from '../../src/modules/ai-generation/services/openai.service';
import { IdeogramService } from '../../src/modules/ai-generation/services/ideogram.service';
import { LayerExtractionService } from '../../src/modules/ai-generation/services/layer-extraction.service';

const PRICE = CREDIT_COSTS['background-image'];
const REQUEST_ID = '9b2f6c1e-4d3a-4f2b-8e1c-7a6b5c4d3e2f';
// US-EDIT-067 AC9 (merged from M-EDIT-15): status and variations take the JWT caller and are scoped to their organization.
const CALLER = { id: 'user-1' };
const PHOTO = '3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f.jpg';
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

const LISTING_ROW = {
  id: 'prop-1', type: 'residential', photoRefs: [], name: '', address: '', headline: '', price: '', transaction: 'sale',
  rentalPeriod: null, beds: 0, baths: 0, sqft: '', features: [], record: null,
};
const body = (extra: Record<string, unknown> = {}) => ({
  prompt: 'A Diwali backdrop',
  backdrop: { propertyId: 'prop-1', mood: 'Diwali evening', requestId: REQUEST_ID },
  ...extra,
}) as unknown as GenerateFromChatDto;

/** A real orchestrator with the providers mocked and the ledger and charge spied (ids and amounts only). */
function realOrchestrator(opts: { fail?: boolean } = {}) {
  process.env.IDEOGRAM_API_KEY = 'test-key-063';
  delete process.env.DEMO_MODE;
  const prisma = {
    infographic: { findUnique: vi.fn().mockResolvedValue({ id: 'inf-1', organizationId: 'org-1', userId: 'user-1' }), update: vi.fn().mockResolvedValue({}) },
    organization: { findUnique: vi.fn().mockResolvedValue({ planTier: 'solo' }) },
    usageRecord: { create: vi.fn().mockResolvedValue({}) },
  };
  const ideogram = new IdeogramService() as any;
  ideogram.generateImage = opts.fail
    ? vi.fn().mockRejectedValue(new Error('provider down'))
    : vi.fn().mockResolvedValue('https://cdn.example/x/output.jpg');
  ideogram.composeWithSourceImage = ideogram.generateImage;
  const orch = new AiOrchestrator(new OpenAiService(), ideogram, prisma as any, new LayerExtractionService()) as any;
  const record = vi.fn().mockResolvedValue(true);
  const charge = vi.fn().mockResolvedValue(true);
  orch.ledger.record = record;
  orch.credits.charge = charge;
  orch.uploadAndFallback = vi.fn(async (url: string) => ({ url, uploadedKey: null }));
  return { orch, record, charge, ideogram };
}

function build(orchestrator?: unknown) {
  const prisma = {
    infographic: {
      create: vi.fn().mockResolvedValue({ id: 'inf-1' }), update: vi.fn().mockResolvedValue({}),
      findUnique: vi.fn(), findFirst: vi.fn().mockResolvedValue(null),
    },
    property: { findFirst: vi.fn().mockResolvedValue(LISTING_ROW) },
    organization: { findUnique: vi.fn().mockResolvedValue({ country: 'IN', region: null }) },
    creditEntry: { findUnique: vi.fn().mockResolvedValue(null) },
    conversation: { findUnique: vi.fn() },
  };
  const extractorService = {
    extractPropertyData: vi.fn().mockResolvedValue({ extractedData: { address: '12 Sea Road', price: '₹4.2 Cr', beds: 3 } }),
    getExtraction: vi.fn(),
  };
  const aiOrchestrator = (orchestrator ?? { generateInfographic: vi.fn().mockResolvedValue(undefined) }) as any;
  const usageLimitService = { resolveOrganizationIdForUser: vi.fn().mockResolvedValue('org-1') };
  const release = vi.fn();
  const tierRelease = vi.fn();
  const credits = {
    assertTierAccess: vi.fn().mockResolvedValue({ trial: false, release: tierRelease }),
    assertCanSpend: vi.fn().mockResolvedValue(release),
  };
  const service = new GenerationsService(
    extractorService as any, {} as any, aiOrchestrator as any, { selectBestTemplate: vi.fn().mockResolvedValue('tpl-1') } as any,
    { checkAndAlert: vi.fn().mockResolvedValue(undefined) } as any, usageLimitService as any, { emitProgress: vi.fn() } as any,
    prisma as any, credits as any, { open: vi.fn(), record: vi.fn() } as any, null,
  );
  return { service, prisma, aiOrchestrator, credits, release, tierRelease };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('TC-EDIT-063-01 a backdrop reserves the backdrop price', () => {
  it('assertCanSpend is called with CREDIT_COSTS[background-image]', async () => {
    const { service, credits } = build();
    await service.generateFromChat(body(), 'user-1', 'org-1');
    expect(credits.assertTierAccess).toHaveBeenCalledWith('org-1', 'standard');
    expect(credits.assertCanSpend).toHaveBeenCalledWith('org-1', PRICE);
  });

  it('the price is the shared one, not a copy', () => {
    expect(PRICE).toBe(5);
  });
});

describe('TC-EDIT-063-04 other requests keep their price (regression)', () => {
  it.each(['standard', undefined] as const)('photo request at %s → ai-design by tier', async (quality) => {
    const { service, credits } = build();
    await service.generateFromChat({ prompt: '3BR in Pune', photoReference: PHOTO, ...(quality ? { quality } : {}) } as any, 'user-1', 'org-1');
    expect(credits.assertCanSpend).toHaveBeenCalledWith('org-1', creditsFor('ai-design', 'standard'));
  });
});

describe('TC-EDIT-063-05 too few credits', () => {
  it('402 out_of_credits before any row, provider call or photo read', async () => {
    const { service, credits, prisma, aiOrchestrator, tierRelease } = build();
    credits.assertCanSpend.mockRejectedValue(new OutOfCreditsError({ remaining: PRICE - 1, needed: PRICE, resetsAt: null } as any));
    await expect(service.generateFromChat(body(), 'user-1', 'org-1')).rejects.toBeInstanceOf(OutOfCreditsError);
    expect(prisma.infographic.create).not.toHaveBeenCalled();
    expect(aiOrchestrator.generateInfographic).not.toHaveBeenCalled();
    expect(tierRelease).toHaveBeenCalled();
  });
});

describe('TC-EDIT-063-06 backdrops are Standard only', () => {
  const errors = (b: unknown) => validateSync(plainToInstance(GenerateFromChatDto, b), { whitelist: true, forbidNonWhitelisted: true })
    .map(e => e.property);

  it.each(['hd', 'ultra'])('DTO refuses quality %s with backdrop', (quality) => {
    expect(errors(body({ quality }))).toEqual(['backdrop']);
  });

  it('DTO accepts standard or no quality with backdrop, and hd without backdrop', () => {
    expect(errors(body({ quality: 'standard' }))).toEqual([]);
    expect(errors(body())).toEqual([]);
    expect(errors({ prompt: 'x', photoReference: PHOTO, quality: 'hd' })).toEqual([]);
  });

  it.each(['hd', 'ultra'])('service refuses quality %s with backdrop (400) before credits', async (quality) => {
    const { service, credits, prisma } = build();
    await expect(service.generateFromChat(body({ quality }), 'user-1', 'org-1')).rejects.toMatchObject({ status: 400 });
    expect(credits.assertCanSpend).not.toHaveBeenCalled();
    expect(prisma.property.findFirst).not.toHaveBeenCalled();
  });
});


describe('TC-EDIT-063-01 the ledger row and the charge', () => {
  it('a completed backdrop writes background-image to the ledger and charges the backdrop price once, keyed by the run', async () => {
    const { orch, record, charge } = realOrchestrator();
    const { service } = build(orch);
    await service.generateFromChat(body(), 'user-1', 'org-1');
    await vi.waitFor(() => expect(charge).toHaveBeenCalled());
    expect(record).toHaveBeenCalledTimes(1);
    expect(record.mock.calls[0][0]).toMatchObject({
      source: 'generation', actionId: 'background-image', credits: PRICE, outcome: 'ok', tier: 'standard', idempotencyKey: 'inf-1',
    });
    expect(charge).toHaveBeenCalledTimes(1);
    expect(charge.mock.calls[0][0]).toMatchObject({ organizationId: 'org-1', credits: PRICE, actionId: 'background-image', idempotencyKey: 'inf-1' });
  });

  it('an AI design run is still ai-design by tier in the ledger (regression)', async () => {
    const { orch, record, charge } = realOrchestrator();
    await orch.generateInfographic('inf-1', { address: 'x', price: '1', aiModel: 'ideogram-turbo', qualityTier: 'standard', headline: 'H', agent: {} }, { variations: 1 });
    expect(record.mock.calls[0][0]).toMatchObject({ actionId: 'ai-design', credits: creditsFor('ai-design', 'standard') });
    expect(charge.mock.calls[0][0]).toMatchObject({ actionId: 'ai-design', credits: creditsFor('ai-design', 'standard') });
  });
});

describe('TC-EDIT-063-02 a failed backdrop costs nothing', () => {
  it('failed outcome in the ledger, no charge, the reservation released', async () => {
    const { orch, record, charge } = realOrchestrator({ fail: true });
    const { service, release, tierRelease, prisma } = build(orch);
    await service.generateFromChat(body(), 'user-1', 'org-1');
    await vi.waitFor(() => expect(prisma.infographic.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'failed' }) })));
    expect(record).toHaveBeenCalledTimes(1);
    expect(record.mock.calls[0][0]).toMatchObject({ actionId: 'background-image', outcome: 'failed', providerCalled: false, credits: PRICE });
    expect(charge).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalled();
    expect(tierRelease).toHaveBeenCalled();
  });
});

describe('TC-EDIT-063-03 once per request', () => {
  it('two requests with the same requestId → one ledger row, one charge', async () => {
    const { orch, record, charge } = realOrchestrator();
    const { service, prisma, credits } = build(orch);
    prisma.infographic.findFirst.mockResolvedValueOnce(null).mockResolvedValue({ id: 'inf-1', status: 'processing' });
    const first = await service.generateFromChat(body(), 'user-1', 'org-1');
    const second = await service.generateFromChat(body(), 'user-1', 'org-1');
    await vi.waitFor(() => expect(charge).toHaveBeenCalled());
    await flush();
    expect(second.id).toBe(first.id);
    expect(credits.assertCanSpend).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledTimes(1);
    expect(charge).toHaveBeenCalledTimes(1);
  });
});

describe('TC-EDIT-063-07 the receipt on variations', () => {
  const completedRow = (imageKind?: string) => ({
    id: 'inf-1', organizationId: 'org-1', status: 'completed', imageUrl: 'https://media.example/infographics/inf-1/image-v0.jpg',
    aiModel: 'ideogram-3',
    propertyData: {
      composition: 'background', aiModel: 'ideogram-3', qualityTier: 'standard',
      ...(imageKind ? { imageKind, backdrop: { propertyId: 'prop-1', requestId: REQUEST_ID, hasPhoto: true } } : {}),
      variations: [0, 1, 2].map(i => ({ id: `inf-1_var_${i + 1}`, imageUrl: `https://media.example/infographics/inf-1/image-v${i}.jpg`, title: `Variation ${i + 1}`, description: 'Modern editorial style' })),
    },
  });

  it('a completed backdrop returns creditsCharged from its charge entry, on every variation', async () => {
    const { service, prisma } = build();
    prisma.infographic.findFirst.mockResolvedValue(completedRow('backdrop'));
    prisma.creditEntry.findUnique.mockResolvedValue({ credits: -PRICE });
    const variations = await service.getVariations(CALLER, 'inf-1');
    expect(variations).toHaveLength(3);
    for (const v of variations) expect(v).toMatchObject({ creditsCharged: PRICE, composition: 'background' });
    expect(prisma.creditEntry.findUnique).toHaveBeenCalledWith({
      where: { organizationId_kind_idempotencyKey: { organizationId: 'org-1', kind: 'charge', idempotencyKey: 'inf-1' } },
      select: { credits: true },
    });
  });

  it('no provider or model name anywhere in the response', async () => {
    const { service, prisma } = build();
    prisma.infographic.findFirst.mockResolvedValue(completedRow('backdrop'));
    prisma.creditEntry.findUnique.mockResolvedValue({ credits: -PRICE });
    const text = JSON.stringify(await service.getVariations(CALLER, 'inf-1'));
    expect(text).not.toMatch(/ideogram|openai|gpt|gemini|nano|banana|flux|aiModel|model/i);
  });

  it('a backdrop with no charge entry reports 0', async () => {
    const { service, prisma } = build();
    prisma.infographic.findFirst.mockResolvedValue(completedRow('backdrop'));
    prisma.creditEntry.findUnique.mockResolvedValue(null);
    expect((await service.getVariations(CALLER, 'inf-1'))[0]).toMatchObject({ creditsCharged: 0 });
  });

  it('other generations carry no creditsCharged and read no charge entry (regression)', async () => {
    const { service, prisma } = build();
    prisma.infographic.findFirst.mockResolvedValue(completedRow());
    const variations = await service.getVariations(CALLER, 'inf-1');
    expect(variations[0]).not.toHaveProperty('creditsCharged');
    expect(prisma.creditEntry.findUnique).not.toHaveBeenCalled();
  });
});
