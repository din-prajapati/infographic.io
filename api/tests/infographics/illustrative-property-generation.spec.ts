/**
 * US-EDIT-067 — no-photo generation on the server: a text-free illustrative image from the Listing and three answers
 * (ADR-007 §3, hard line 3).
 *
 *   TC-EDIT-067-01   valid illustrativeProperty → text-free prompt with the answers; imageKind stored and returned
 *   TC-EDIT-067-02   the prompt contains none of price, area, address, locality, phone, email, agent, brokerage, digits
 *   TC-EDIT-067-03   no photo and no choice → 422 photo_or_choice_required before credits and any provider call
 *   TC-EDIT-067-04   acknowledged missing or false → 400
 *   TC-EDIT-067-05   another organization's property → 404, no row
 *   TC-EDIT-067-06   note "with a swimming pool", Listing has no pool → pool left out; leftOutFeatures ['pool']; charged
 *   TC-EDIT-067-06b  a chosen feature the Listing lacks → 400 feature_not_in_listing before credits
 *   TC-EDIT-067-06c  a note feature the Listing has stays in the prompt; leftOutFeatures empty
 *   TC-EDIT-067-07   the audit opens with the answers, the note as typed and the acknowledgement
 *   TC-EDIT-067-08   requests with photoReference are unchanged (regression)
 */
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn() } }));
const { db } = vi.hoisted(() => ({ db: {
  usageLedger: { createMany: vi.fn() },
  creditEntry: { createMany: vi.fn(), findFirst: vi.fn(), aggregate: vi.fn(), findMany: vi.fn() },
  infographic: { findUnique: vi.fn(), update: vi.fn() },
  organization: { findUnique: vi.fn() },
  subscription: { findFirst: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { buildIllustrativePropertyPrompt, designOptionName, illustrativeStyleOptions } from '../../src/modules/ai-generation/services/infographic-prompt.builder';
import { GenerationsService } from '../../src/modules/infographics/services/generations.service';
import { GenerateFromChatDto, RegenerateDto } from '../../src/modules/infographics/dto/generate-from-chat.dto';
import { AiOrchestrator } from '../../src/modules/ai-generation/services/ai-orchestrator.service';
import { OpenAiService } from '../../src/modules/ai-generation/services/openai.service';
import { IdeogramService } from '../../src/modules/ai-generation/services/ideogram.service';
import { LayerExtractionService } from '../../src/modules/ai-generation/services/layer-extraction.service';
import { buildIllustrativePropertyPrompt, sanitizeIllustrativeText } from '../../src/modules/ai-generation/services/infographic-prompt.builder';
import { matchPropertyFeatures, removeUnlistedFeatures, listingHasFeature } from '@shared/property-features';

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const PHOTO = '3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f.jpg';

/** A Listing with every kind of fact the prompt must never carry. */
const LISTING_ROW = {
  id: 'prop-1', name: 'Sea Breeze Residency', address: '12 Carter Road, Bandra West, Mumbai 400050', type: 'residential',
  headline: 'Sunlit Sea Breeze Home', price: '₹4.2 Cr', transaction: 'sale', rentalPeriod: null, beds: 3, baths: 2,
  sqft: '1450', features: ['Garden', 'Modular kitchen', 'Covered parking'],
  record: {
    property: {
      name: 'Sea Breeze Residency', headline: 'Sunlit Sea Breeze Home', address: '12 Carter Road, Bandra West, Mumbai 400050',
      description: '', type: 'residential', country: 'IN', currency: 'INR', amount: '42000000', transaction: 'sale',
      rentalPeriod: 'month', beds: '3', baths: '2', area: '1450', areaUnit: 'sq ft', status: 'active',
      features: ['Garden', 'Modular kitchen', 'Covered parking'],
    },
    agent: { name: 'Anita Deshmukh', phone: '+91 98200 12345', email: 'anita@skyline.example', agency: 'Skyline Realty', license: 'RERA-1', photo: '' },
    brand: { name: 'Skyline Realty', logo: '', tagline: '', accent: '' },
    photos: [],
  },
};
const FORBIDDEN = ['4.2', 'Cr', '₹', '1450', 'sq', 'Carter', 'Bandra', 'Mumbai', '400050', '98200', '12345', '@', 'anita',
  'Anita', 'Deshmukh', 'Skyline', 'Realty', 'Sea Breeze', 'Residency', 'Sunlit'];

const ANSWERS = { view: 'exterior', homeType: 'villa', style: 'modern', storeys: 2, features: ['Garden'] } as const;
const body = (illustrative: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
  prompt: 'Design from my listing',
  illustrativeProperty: { propertyId: 'prop-1', acknowledged: true, answers: { ...ANSWERS }, ...illustrative },
  ...extra,
}) as unknown as GenerateFromChatDto;

function build(opts: { property?: unknown } = {}) {
  const prisma = {
    infographic: { create: vi.fn().mockResolvedValue({ id: 'inf-1' }), update: vi.fn().mockResolvedValue({}), findUnique: vi.fn(), findFirst: vi.fn() },
    property: { findFirst: vi.fn().mockResolvedValue(opts.property === undefined ? LISTING_ROW : opts.property) },
    // US-EDIT-069: the organization's market decides whether the feature is on.
    organization: { findUnique: vi.fn().mockResolvedValue({ country: 'IN', region: null }) },
    conversation: { findUnique: vi.fn() },
  };
  const extractorService = {
    extractPropertyData: vi.fn().mockResolvedValue({ extractedData: { address: '12 Sea Road', price: '₹4.2 Cr', beds: 3 } }),
    getExtraction: vi.fn(),
  };
  const aiOrchestrator = { generateInfographic: vi.fn().mockResolvedValue(undefined) };
  const usageLimitService = { resolveOrganizationIdForUser: vi.fn().mockResolvedValue('org-1') };
  const release = vi.fn();
  const credits = { assertTierAccess: vi.fn().mockResolvedValue({ trial: false, release: vi.fn() }), assertCanSpend: vi.fn().mockResolvedValue(release) };
  const audits = { open: vi.fn().mockResolvedValue({ id: 'audit-1' }), record: vi.fn().mockResolvedValue(true) };
  const service = new GenerationsService(
    extractorService as any, {} as any, aiOrchestrator as any, { selectBestTemplate: vi.fn().mockResolvedValue('tpl-1') } as any,
    { checkAndAlert: vi.fn().mockResolvedValue(undefined) } as any, usageLimitService as any, { emitProgress: vi.fn() } as any,
    prisma as any, credits as any, audits as any,
  );
  return { service, prisma, extractorService, aiOrchestrator, usageLimitService, credits, audits };
}

let logs: string[];
beforeEach(() => {
  vi.resetAllMocks();
  logs = [];
  const capture = (...args: unknown[]) => { logs.push(args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')); };
  vi.spyOn(console, 'log').mockImplementation(capture);
  vi.spyOn(console, 'warn').mockImplementation(capture);
  vi.spyOn(console, 'error').mockImplementation(capture);
});

/** Runs the orchestrator for real (providers mocked) on the propertyData the service built, returning the prompt. */
async function promptFor(propertyData: any): Promise<{ prompt: string; ideogram: any; openAi: any }> {
  process.env.IDEOGRAM_API_KEY = 'test-key-067';
  delete process.env.DEMO_MODE;
  db.infographic.findUnique.mockResolvedValue({ id: 'inf-1', organizationId: 'org-1', userId: 'user-1' });
  db.usageLedger.createMany.mockResolvedValue({ count: 1 });
  db.creditEntry.createMany.mockResolvedValue({ count: 1 });
  const prisma = {
    infographic: { findUnique: vi.fn().mockResolvedValue({ id: 'inf-1', organizationId: 'org-1', userId: 'user-1' }), update: vi.fn().mockResolvedValue({}) },
    organization: { findUnique: vi.fn().mockResolvedValue({ planTier: 'solo' }) },
    usageRecord: { create: vi.fn().mockResolvedValue({}) },
  };
  const openAi = new OpenAiService() as any;
  openAi.analyzeProperty = vi.fn().mockResolvedValue('LLM headline');
  const ideogram = new IdeogramService() as any;
  ideogram.generateImage = vi.fn().mockResolvedValue('https://cdn.ideogram.ai/x/output.jpg');
  ideogram.generateImageV4 = vi.fn();
  ideogram.convertTextPromptToV4Json = vi.fn();
  ideogram.composeWithSourceImage = vi.fn();
  const orch = new AiOrchestrator(openAi, ideogram, prisma as any, new LayerExtractionService());
  await orch.generateInfographic('inf-1', propertyData, { variations: 3 });
  return { prompt: ideogram.generateImage.mock.calls[0]?.[0] ?? '', ideogram, openAi };
}

describe('US-EDIT-067 request contract', () => {
  const errors = (b: unknown) => validateSync(plainToInstance(GenerateFromChatDto, b)).map(e => e.property);

  it('accepts a valid illustrativeProperty', () => {
    expect(errors(body({ note: 'morning light' }))).toEqual([]);
  });

  it.each([
    [{ acknowledged: false }],
    [{ acknowledged: undefined }],
    [{ acknowledged: 'true' }],
  ])('TC-EDIT-067-04 acknowledged %j is a 400', (patch) => {
    expect(errors(body(patch))).toContain('illustrativeProperty');
  });

  it.each([
    [{ answers: { ...ANSWERS, view: 'aerial' } }],
    [{ answers: { ...ANSWERS, homeType: 'castle' } }],
    [{ answers: { ...ANSWERS, style: 'baroque' } }],
    [{ answers: { ...ANSWERS, storeys: 61 } }],
    [{ answers: { ...ANSWERS, floor: 201 } }],
    [{ answers: { ...ANSWERS, floor: -1 } }],
    [{ answers: { ...ANSWERS, features: 'Garden' } }],
    [{ note: 'x'.repeat(301) }],
    [{ propertyId: undefined }],
    [{ answers: undefined }],
  ])('AC1 rejects out-of-contract answers %j', (patch) => {
    expect(errors(body(patch))).toContain('illustrativeProperty');
  });

  it('TC-EDIT-067-04 the service refuses acknowledged !== true even if validation was skipped', async () => {
    const ctx = build();
    const err = await ctx.service.generateFromChat(body({ acknowledged: false }), 'user-1', 'org-1').catch(e => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    expect(ctx.prisma.infographic.create).not.toHaveBeenCalled();
  });

  it('AC1 cannot be combined with photoReference (or backdrop)', async () => {
    for (const extra of [{ photoReference: PHOTO }, { backdrop: { kind: 'festival' } }]) {
      const ctx = build();
      const err = await ctx.service.generateFromChat(body({}, extra), 'user-1', 'org-1').catch(e => e);
      expect(err).toBeInstanceOf(BadRequestException);
      expect(err.getResponse()).toMatchObject({ code: 'options_mutually_exclusive' });
      expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    }
  });
});

describe('US-EDIT-067 start', () => {
  it('TC-EDIT-067-03 no photo and no choice → 422 photo_or_choice_required before credits and any provider call', async () => {
    const ctx = build();
    const err = await ctx.service.generateFromChat({ prompt: '3 BHK in Bandra, ₹4.2 Cr' } as GenerateFromChatDto, 'user-1', 'org-1').catch(e => e);
    expect(err).toBeInstanceOf(UnprocessableEntityException);
    expect(err.getStatus()).toBe(422);
    expect(err.getResponse()).toMatchObject({ code: 'photo_or_choice_required', message: 'Add a listing photo, or choose to generate an illustrative image' });
    expect(ctx.usageLimitService.resolveOrganizationIdForUser).not.toHaveBeenCalled();
    expect(ctx.credits.assertTierAccess).not.toHaveBeenCalled();
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    expect(ctx.extractorService.extractPropertyData).not.toHaveBeenCalled();
    expect(ctx.prisma.infographic.create).not.toHaveBeenCalled();
    expect(ctx.aiOrchestrator.generateInfographic).not.toHaveBeenCalled();
  });

  it('TC-EDIT-067-05 another organization’s property → 404, no row, no credits', async () => {
    const ctx = build({ property: null });
    await expect(ctx.service.generateFromChat(body(), 'user-2', 'org-2')).rejects.toBeInstanceOf(NotFoundException);
    expect(ctx.prisma.property.findFirst.mock.calls[0][0].where).toEqual({ id: 'prop-1', organizationId: 'org-1' });
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    expect(ctx.prisma.infographic.create).not.toHaveBeenCalled();
    expect(ctx.audits.open).not.toHaveBeenCalled();
  });

  it('TC-EDIT-067-06b a chosen feature the Listing lacks → 400 feature_not_in_listing before credits', async () => {
    const ctx = build();
    const err = await ctx.service.generateFromChat(body({ answers: { ...ANSWERS, features: ['Garden', 'Swimming pool'] } }), 'user-1', 'org-1').catch(e => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getResponse()).toMatchObject({ code: 'feature_not_in_listing' });
    expect(ctx.credits.assertTierAccess).not.toHaveBeenCalled();
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    expect(ctx.prisma.infographic.create).not.toHaveBeenCalled();
  });

  it('TC-EDIT-067-01 a valid request stores a background, imageKind and the answers; no extraction call', async () => {
    const ctx = build();
    await expect(ctx.service.generateFromChat(body(), 'user-1', 'org-1')).resolves.toMatchObject({ id: 'inf-1', status: 'processing' });
    await flush();
    expect(ctx.extractorService.extractPropertyData).not.toHaveBeenCalled();
    const created = ctx.prisma.infographic.create.mock.calls[0][0].data;
    expect(created.propertyId).toBe('prop-1');
    expect(created.propertyData).toMatchObject({
      composition: 'background', imageKind: 'illustrative-property',
      illustrativeProperty: { propertyId: 'prop-1', answers: { view: 'exterior', homeType: 'villa', style: 'modern', storeys: 2, features: ['Garden'] }, leftOutFeatures: [] },
    });
    // Price is unchanged: ai-design by tier, checked before the run and charged on success (ADR-006).
    expect(ctx.credits.assertCanSpend).toHaveBeenCalledWith('org-1', 10);
    expect(ctx.aiOrchestrator.generateInfographic).toHaveBeenCalledTimes(1);
  });

  it('TC-EDIT-067-06 a note feature the Listing lacks is left out, reported and still charged normally', async () => {
    const ctx = build();
    await ctx.service.generateFromChat(body({ note: 'Evening light, with a swimming pool and lawn' }), 'user-1', 'org-1');
    await flush();
    const propertyData = ctx.prisma.infographic.create.mock.calls[0][0].data.propertyData;
    expect(propertyData.illustrativeProperty.leftOutFeatures).toEqual(['pool']);
    expect(propertyData.illustrativeProperty.note).toBe('Evening light, and lawn');
    expect(ctx.credits.assertCanSpend).toHaveBeenCalledWith('org-1', 10);

    const { prompt } = await promptFor(propertyData);
    expect(prompt.toLowerCase()).not.toContain('pool');
    expect(prompt).toContain('lawn');

    // Returned on the variations.
    ctx.prisma.infographic.findUnique.mockResolvedValue({
      id: 'inf-1', status: 'completed', imageUrl: 'u',
      propertyData: { ...propertyData, variations: [{ id: 'v1', imageUrl: 'u' }] },
    });
    (ctx.prisma as any).aiImageAudit = { findUnique: vi.fn().mockResolvedValue({ id: 'audit-1' }) };
    // Contract change (US-EDIT-067 AC9): reads take the caller and find the row within the caller's organization.
    ctx.prisma.infographic.findFirst.mockResolvedValue(await ctx.prisma.infographic.findUnique());
    const [variation] = await ctx.service.getVariations({ id: 'user-1' }, 'inf-1');
    expect(variation).toMatchObject({ composition: 'background', imageKind: 'illustrative-property', leftOutFeatures: ['pool'], auditId: 'audit-1' });
    expect((ctx.prisma as any).aiImageAudit.findUnique.mock.calls[0][0].where).toEqual({ runId_kind: { runId: 'inf-1', kind: 'generated-property' } });
  });

  it('TC-EDIT-067-06c a note feature the Listing has stays in the prompt; leftOutFeatures empty', async () => {
    const ctx = build();
    await ctx.service.generateFromChat(body({ note: 'kids playing in the garden near the car park' }), 'user-1', 'org-1');
    await flush();
    const propertyData = ctx.prisma.infographic.create.mock.calls[0][0].data.propertyData;
    expect(propertyData.illustrativeProperty.leftOutFeatures).toEqual([]);
    const { prompt } = await promptFor(propertyData);
    expect(prompt).toContain('garden');
    expect(prompt).toContain('car park');
  });

  it('TC-EDIT-067-07 the audit opens with the answers, the note as typed and leftOutFeatures, and records the acknowledgement', async () => {
    const ctx = build();
    const note = 'Morning light and a swimming pool, ask Anita';
    await ctx.service.generateFromChat(body({ note }), 'user-1', 'org-1');
    expect(ctx.audits.open).toHaveBeenCalledWith(
      { userId: 'user-1', organizationId: 'org-1', runId: 'inf-1', kind: 'generated-property', propertyId: 'prop-1' },
      { view: 'exterior', homeType: 'villa', style: 'modern', storeys: 2, features: ['Garden'], leftOutFeatures: ['pool'] },
      note,
    );
    expect(ctx.audits.record).toHaveBeenCalledWith('audit-1', { type: 'acknowledged', labelOn: true, clientEventId: 'inf-1' });
    // Before the run starts.
    expect(ctx.audits.record.mock.invocationCallOrder[0]).toBeLessThan(ctx.aiOrchestrator.generateInfographic.mock.invocationCallOrder[0] ?? Infinity);
    // The note and listing facts are never logged.
    const out = logs.join('\n');
    for (const secret of ['Morning light', 'Anita', 'Carter Road', '4.2 Cr']) expect(out).not.toContain(secret);
  });

  it('TC-EDIT-067-07b a run whose audit cannot be written does not start', async () => {
    const ctx = build();
    ctx.audits.open.mockRejectedValue(new Error('db down'));
    await expect(ctx.service.generateFromChat(body(), 'user-1', 'org-1')).rejects.toBeInstanceOf(BadRequestException);
    await flush();
    expect(ctx.aiOrchestrator.generateInfographic).not.toHaveBeenCalled();
    expect(ctx.prisma.infographic.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'inf-1' }, data: expect.objectContaining({ status: 'failed' }) }));
  });

  it('TC-EDIT-067-08 a request with photoReference is unchanged: extraction, photo composition, no audit', async () => {
    const ctx = build();
    await ctx.service.generateFromChat({ prompt: '3 BHK, 12 Sea Road, ₹4.2 Cr', photoReference: PHOTO } as GenerateFromChatDto, 'user-1', 'org-1');
    await flush();
    expect(ctx.extractorService.extractPropertyData).toHaveBeenCalledTimes(1);
    expect(ctx.prisma.property.findFirst).not.toHaveBeenCalled();
    expect(ctx.audits.open).not.toHaveBeenCalled();
    const propertyData = ctx.prisma.infographic.create.mock.calls[0][0].data.propertyData;
    expect(propertyData.composition).toBe('background');
    expect(propertyData.imageKind).toBeUndefined();
    expect(ctx.aiOrchestrator.generateInfographic.mock.calls[0][2].photoReference).toBe(PHOTO);
  });
});

describe('US-EDIT-067 regenerate (AC4, AC7, AC8)', () => {
  // Contract change (US-EDIT-067 AC8): regenerate takes the caller and finds the generation within the caller's organization.
  const CALLER = { id: 'u-1' };
  const ILLUSTRATIVE_ROW = (extra: Record<string, unknown> = {}) => ({ id: 'inf-0', userId: 'u-1', organizationId: 'org-1', propertyId: 'prop-1', templateId: 't',
    propertyData: { composition: 'background', imageKind: 'illustrative-property', illustrativeProperty: { propertyId: 'prop-1', answers: { ...ANSWERS, features: ['Garden'] }, note: 'dusk', leftOutFeatures: [] } }, ...extra });

  it('TC-EDIT-067-11 another organization\'s generation → 404 before tier, market, credits, row or audit', async () => {
    const ctx = build();
    ctx.usageLimitService.resolveOrganizationIdForUser.mockResolvedValue('org-2');
    ctx.prisma.infographic.findFirst.mockResolvedValue(null);
    const err = await ctx.service.regenerate({ id: 'intruder' }, 'inf-0', [], undefined, true).catch(e => e);
    expect(err).toBeInstanceOf(NotFoundException);
    expect(ctx.prisma.infographic.findFirst.mock.calls[0][0].where).toEqual({ id: 'inf-0', organizationId: 'org-2' });
    expect(ctx.usageLimitService.resolveOrganizationIdForUser).toHaveBeenCalledWith('intruder');
    expect(ctx.prisma.infographic.findUnique).not.toHaveBeenCalled();
    expect(ctx.prisma.organization.findUnique).not.toHaveBeenCalled();
    expect(ctx.credits.assertTierAccess).not.toHaveBeenCalled();
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    expect(ctx.prisma.infographic.create).not.toHaveBeenCalled();
    expect(ctx.audits.open).not.toHaveBeenCalled();
  });

  it('TC-EDIT-067-12 a second member of the same organization → the new row and its audit carry the caller, credits from the organization', async () => {
    const ctx = build();
    ctx.prisma.infographic.findFirst.mockResolvedValue(ILLUSTRATIVE_ROW());
    ctx.prisma.infographic.create.mockResolvedValue({ id: 'inf-3' });
    await ctx.service.regenerate({ id: 'u-2' }, 'inf-0', [], undefined, true);
    await flush();
    expect(ctx.prisma.infographic.create.mock.calls[0][0].data).toMatchObject({ userId: 'u-2', organizationId: 'org-1' });
    expect(ctx.audits.open.mock.calls[0][0]).toMatchObject({ userId: 'u-2', organizationId: 'org-1', runId: 'inf-3' });
    expect(ctx.audits.record).toHaveBeenCalledWith('audit-1', { type: 'acknowledged', labelOn: true, clientEventId: 'inf-3' });
    expect(ctx.credits.assertCanSpend).toHaveBeenCalledWith('org-1', 10);
  });

  it('the regenerate request accepts only acknowledged: true', () => {
    const errors = (b: unknown) => validateSync(plainToInstance(RegenerateDto, b)).map(e => e.property);
    expect(errors({ acknowledged: true })).toEqual([]);
    expect(errors({})).toEqual([]);
    expect(errors({ acknowledged: false })).toContain('acknowledged');
    expect(errors({ acknowledged: 'true' })).toContain('acknowledged');
  });

  it('a pre-existing poster row → 422 before credits and before any row is created', async () => {
    const ctx = build();
    ctx.prisma.infographic.findFirst.mockResolvedValue({ id: 'inf-0', userId: 'u-1', organizationId: 'org-1', propertyData: { composition: 'poster', address: 'x' } });
    const err = await ctx.service.regenerate(CALLER, 'inf-0', []).catch(e => e);
    expect(err).toBeInstanceOf(UnprocessableEntityException);
    expect(err.getResponse()).toMatchObject({ code: 'photo_or_choice_required' });
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    expect(ctx.prisma.infographic.create).not.toHaveBeenCalled();
  });

  // Contract change (US-EDIT-067 AC7, owner decision 2026-12-15): a regenerate needs its own acknowledgement.
  it('TC-EDIT-067-10 an illustrative row without acknowledged: true → 400 before credits; with it → its own audit and acknowledged event', async () => {
    const ctx = build();
    const illustrativeProperty = { propertyId: 'prop-1', answers: { ...ANSWERS, features: ['Garden'] }, note: 'dusk', leftOutFeatures: [] };
    ctx.prisma.infographic.findFirst.mockResolvedValue({ id: 'inf-0', userId: 'u-1', organizationId: 'org-1', propertyId: 'prop-1', templateId: 't', propertyData: { composition: 'background', imageKind: 'illustrative-property', illustrativeProperty } });
    ctx.prisma.infographic.create.mockResolvedValue({ id: 'inf-2' });

    const refused = await ctx.service.regenerate(CALLER, 'inf-0', []).catch(e => e);
    expect(refused).toBeInstanceOf(BadRequestException);
    expect(refused.getResponse()).toMatchObject({ code: 'acknowledgement_required' });
    expect(ctx.credits.assertTierAccess).not.toHaveBeenCalled();
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    expect(ctx.prisma.infographic.create).not.toHaveBeenCalled();

    await ctx.service.regenerate(CALLER, 'inf-0', [], undefined, true);
    await flush();
    expect(ctx.audits.open).toHaveBeenCalledWith(
      expect.objectContaining({ runId: 'inf-2', kind: 'generated-property', propertyId: 'prop-1' }),
      expect.objectContaining({ regeneratedFrom: 'inf-0', view: 'exterior' }),
      'dusk',
    );
    expect(ctx.audits.record).toHaveBeenCalledWith('audit-1', { type: 'acknowledged', labelOn: true, clientEventId: 'inf-2' });
    expect(ctx.aiOrchestrator.generateInfographic.mock.calls[0][1]).toMatchObject({ imageKind: 'illustrative-property', illustrativeProperty });
  });
});

describe('US-EDIT-067 prompt (AC3)', () => {
  async function servicePropertyData(illustrative: Record<string, unknown> = {}) {
    const ctx = build();
    await ctx.service.generateFromChat(body(illustrative), 'user-1', 'org-1');
    return ctx.prisma.infographic.create.mock.calls[0][0].data.propertyData;
  }

  it('TC-EDIT-067-01 the orchestrator uses the text-free illustrative prompt with the answers, on the V3 text endpoint', async () => {
    const propertyData = await servicePropertyData();
    const { prompt, ideogram, openAi } = await promptFor(propertyData);
    // Contract change (owner decision 2026-12-20): the scene prompt the owner tested.
    expect(prompt).toMatch(/^Photorealistic photograph of an Indian home, a modern three-bedroom two-storey villa with a garden, with architecture and planting typical of India\. Setting: evening light/);
    // Contract change (owner decision 2026-12-24, US-EDIT-076): the home is seen close up and fills the width.
    expect(prompt).toContain('The front of the villa seen close up, filling most of the width of the frame.');
    expect(prompt).toContain('three-bedroom two-storey villa');
    expect(prompt).toContain('modern');
    // What must not appear is only in the negative prompt (TC-EDIT-067-15): naming it here draws it.
    expect(prompt).not.toMatch(/letters|signage|logos/i);
    expect(prompt).not.toMatch(/property photo as full background/);
    expect(ideogram.generateImage).toHaveBeenCalledTimes(3);
    expect(ideogram.generateImage.mock.calls[0][1]).toBe('ideogram-3'); // V4 standard → V3 text path, magic prompt off
    expect(ideogram.convertTextPromptToV4Json).not.toHaveBeenCalled();
    expect(ideogram.generateImageV4).not.toHaveBeenCalled();
    // No headline call: the image has no text, and listing facts are not sent to the text model for it.
    expect(openAi.analyzeProperty).not.toHaveBeenCalled();
  });

  // US-EDIT-067 AC10 (owner decision 2026-12-17, ADR-007 §3): text-free requests use a non-design style, a negative
  // prompt against lettering, and no "real estate", "marketing" or "design" framing (TC-EDIT-051-07 printed text).
  it('TC-EDIT-067-15 an illustrative run asks for a realistic style and a negative prompt against text, with no design framing', async () => {
    const propertyData = await servicePropertyData();
    const { prompt, ideogram } = await promptFor(propertyData);
    expect(prompt).not.toMatch(/real\s*estate|marketing|design/i);
    expect(ideogram.generateImage).toHaveBeenCalledTimes(3);
    for (const call of ideogram.generateImage.mock.calls) {
      expect(call[4]).toBeUndefined(); // no photo reference
      expect(call[5]).toMatchObject({ styleType: 'REALISTIC' });
      for (const word of ['text', 'letters', 'numbers', 'signage', 'watermark']) expect(call[5].negativePrompt).toContain(word);
    }
  });

  // US-EDIT-067 AC10 (owner decision 2026-12-17, TC-EDIT-068-09 attempt 3 finding): parking is shown empty, with no
  // vehicles, and number plates are in the negative prompt.
  // Contract change (owner decision 2026-12-24, US-EDIT-076): an empty parking area as the subject made a bare tarmac
  // foreground, so parking is now a brief "clean stone-paved driveway". The no-vehicles guarantee moves wholly to the
  // negative prompt (cars, number plates, license plates, vehicle registration), which this test still checks.
  it('TC-EDIT-067-17 a parking feature is a brief driveway, and the negative prompt keeps vehicles and plates out', async () => {
    for (const feature of ['Covered parking', 'Parking', 'Garage', 'car park']) {
      const d = { beds: 3, illustrativeProperty: { propertyId: 'p', answers: { view: 'exterior', homeType: 'villa', style: 'modern', features: ['Garden', feature] } } };
      const prompt = buildIllustrativePropertyPrompt(d);
      expect(prompt, feature).toContain('a clean stone-paved driveway');
      expect(prompt, feature).not.toMatch(/parking area|vehicle|no cars/i);
      expect(prompt, feature).toContain('with a garden');
      // Never in the list of features.
      expect(prompt.split('\n')[0]).not.toMatch(new RegExp(`\\b${feature}\\b`, 'i'));
      const { negativePrompt } = illustrativeStyleOptions(d);
      for (const term of ['cars', 'number plates', 'license plates', 'vehicle registration']) expect(negativePrompt, feature).toContain(term);
    }
    const covered = buildIllustrativePropertyPrompt({ illustrativeProperty: { propertyId: 'p', answers: { view: 'exterior', homeType: 'villa', style: 'modern', features: ['Covered parking'] } } });
    expect(covered).toContain('a clean stone-paved driveway leads past a covered carport to a wooden front door');
    const none = { illustrativeProperty: { propertyId: 'p', answers: { view: 'exterior', homeType: 'villa', style: 'modern', features: ['Garden'] } } };
    expect([0, 1, 2].map(i => buildIllustrativePropertyPrompt(none, i)).join()).not.toMatch(/parking|vehicle|driveway|carport/i);
    expect(illustrativeStyleOptions(none).negativePrompt).toContain('cars');
  });

  it('TC-EDIT-067-18 the illustrative negative prompt names number plates, license plates and vehicle registration', async () => {
    const propertyData = await servicePropertyData();
    const { ideogram } = await promptFor(propertyData);
    for (const call of ideogram.generateImage.mock.calls) {
      for (const term of ['number plates', 'license plates', 'vehicle registration']) expect(call[5].negativePrompt).toContain(term);
    }
  });

  it('TC-EDIT-067-16 every other caller of generateImage is unchanged (no style options)', async () => {
    // The no-photo poster path on a V3 model (the only other generateImage caller in the orchestrator).
    const { ideogram } = await promptFor({ headline: 'Lake View', address: '1 Lake Road', price: '₹1 Cr', aiModel: 'ideogram-3', qualityTier: 'standard', composition: 'poster' });
    expect(ideogram.generateImage).toHaveBeenCalled();
    for (const call of ideogram.generateImage.mock.calls) expect(call[5]).toBeUndefined();
  });

  it('TC-EDIT-067-02 the prompt contains no price, area, address, locality, phone, email, agent, brokerage or digit', async () => {
    const note = 'Golden hour at 12 Carter Road in Bandra, call Anita on +91 98200 12345 or anita@skyline.example, Skyline Realty, ₹4.2 Cr, 1450 sq ft';
    const propertyData = await servicePropertyData({ note, answers: { ...ANSWERS, homeType: 'apartment', floor: 14, features: ['Garden', 'Covered parking'] } });
    const { prompt } = await promptFor(propertyData);
    for (const fact of FORBIDDEN) expect(prompt, fact).not.toContain(fact);
    expect(prompt).not.toMatch(/\d/);
    expect(prompt).toContain('Golden hour');
    expect(prompt).toContain('on a high floor');
  });

  it('features from the Listing that carry digits or identifying words are dropped', () => {
    const propertyData = {
      address: '12 Carter Road, Bandra West', agent: { name: 'Anita Deshmukh', brokerage: 'Skyline Realty' }, beds: 2,
      illustrativeProperty: { propertyId: 'p', answers: { view: 'living-room', homeType: 'apartment', style: 'minimal', features: ['24x7 security', 'Near Bandra station', 'Modular kitchen'] } },
    };
    const prompt = buildIllustrativePropertyPrompt(propertyData);
    expect(prompt).toContain('a modular kitchen');
    expect(prompt).not.toMatch(/\d|Bandra/);
  });

  it('studio and counts above ten use words, never digits', () => {
    const prompt = buildIllustrativePropertyPrompt({ beds: 12, illustrativeProperty: { propertyId: 'p', answers: { view: 'bedroom', homeType: 'villa', style: 'classic', storeys: 40, features: [] } } });
    expect(prompt).toContain('a classic large multi-storey villa');
    expect(prompt).not.toMatch(/\d/);
    expect(sanitizeIllustrativeText('Call 98200 12345', {})).toBe('Call');
  });
});

describe('shared/property-features (AC2a)', () => {
  it('matches whole words and synonyms, case-insensitively', () => {
    expect(matchPropertyFeatures('A Swimming Pool and an OCEAN VIEW')).toEqual(['pool', 'sea view']);
    expect(matchPropertyFeatures('liverpool gymnastics')).toEqual([]);
    expect(matchPropertyFeatures('sea-facing rooftop deck')).toEqual(['sea view', 'rooftop']);
  });

  it('a Listing feature written its own way still counts as listed', () => {
    expect(listingHasFeature(['Infinity Pool'], 'pool')).toBe(true);
    expect(listingHasFeature(['Garden'], 'pool')).toBe(false);
  });

  it('removes only unlisted features from the note', () => {
    expect(removeUnlistedFeatures('lawn, jacuzzi and a hot tub by the sea view', ['Garden', 'Sea view'])).toEqual({
      note: 'lawn, by the sea view', leftOut: ['jacuzzi'],
    });
    expect(removeUnlistedFeatures('', [])).toEqual({ note: '', leftOut: [] });
  });
});

// TC-EDIT-067-19 — owner decisions 2026-12-20: country, three different options, no lost features, 4:5.
// Contract change (owner decision 2026-12-24, US-EDIT-076): the pinned exterior prompt no longer asks for a plain upper
// third of sky or plain, unmarked walls; the home fills the width, with greenery and a calm strip of sky.
describe('TC-EDIT-067-19 the scene prompt without a photo', () => {
  const data = (answers: object = {}, extra: object = {}, request: object = {}) => ({ beds: 4, headline: '', name: '', ...extra,
    imageKind: 'illustrative-property', illustrativeProperty: { propertyId: 'p', country: 'IN', answers: { view: 'exterior', homeType: 'villa', style: 'modern', storeys: 2, features: ['Garden', 'Swimming pool'], ...answers }, ...request } });
  const prompts = (d: object) => [0, 1, 2].map(i => buildIllustrativePropertyPrompt(d, i));

  it('is the prompt the owner tested, one picture per option, each with a name', () => {
    const d = data({}, {}, { note: 'evening light' });
    const [front, pool, entrance] = prompts(d);
    expect(front).toBe(`Photorealistic photograph of an Indian home, a modern four-bedroom two-storey villa with a garden and a swimming pool, with architecture and planting typical of India. Setting: evening light, with a soft dusk sky and warm light glowing from the windows.

The front of the villa seen close up, filling most of the width of the frame. A neat lawn, lush green plants, small palms and flowering shrubs grow along the front, with the swimming pool to one side, and a stone-paved path leads to a wooden front door.

The villa is large in the frame and is the clear subject, with a calm strip of evening sky above it. Textured stone and warm wood details on the walls. Eye-level view, natural colours, realistic materials, fine detail, high-end architectural photography.`);
    expect(pool).toContain('The villa seen across the swimming pool, filling most of the width of the frame, its lit windows reflected in the still water.');
    expect(entrance).toContain('a wide wooden front door, stone steps and garden planting');
    expect(entrance).not.toContain('pool');
    expect([0, 1, 2].map(i => designOptionName(d, i, false))).toEqual(['Front view', 'Poolside', 'Entrance']);
  });

  it('a listed feature is kept when its word is also in the headline, the name or the address', () => {
    const d = data({ features: ['Garden', 'Sea view'] }, { headline: 'Sunlit Garden Villa', name: 'Sea View Towers', address: '1 Garden Road, Bandra' }, { note: 'calm garden in Bandra' });
    expect(prompts(d)[0]).toContain('with a garden and a sea view');
    expect(prompts(d)[0]).toContain('Setting: calm garden in.');
    expect(prompts(d).join()).not.toMatch(/Bandra|Towers|Sunlit/);
  });

  it('never shows a pool or garden the Listing lacks', () => {
    const d = data({ features: [] }, {}, { leftOutFeatures: ['gym'] });
    expect(prompts(d).join()).not.toMatch(/pool|garden|gym/i);
    const { negativePrompt } = illustrativeStyleOptions(d);
    for (const word of ['swimming pool', 'gymnasium', 'people', 'cars']) expect(negativePrompt).toContain(word);
    expect(illustrativeStyleOptions(data()).negativePrompt).not.toContain('pool');
    expect(illustrativeStyleOptions(data({}, {}, { note: 'a family on the lawn' })).negativePrompt).not.toContain('people');
  });

  it.each(['living-room', 'bedroom', 'balcony-view', 'amenities', 'exterior'])('%s gives three pictures with three names, and no digits', view => {
    const d = data({ view, homeType: 'apartment', floor: 12, features: ['Sea view'] });
    expect(new Set(prompts(d)).size).toBe(3);
    expect(new Set([0, 1, 2].map(i => designOptionName(d, i, false))).size).toBe(3);
    for (const p of prompts(d)) { expect(p).not.toMatch(/\d|undefined|null/); expect(p).toContain('an Indian home, a modern four-bedroom apartment on a high floor with a sea view'); }
  });

  it('an older run without a country still works', () => {
    expect(prompts(data({}, {}, { country: undefined }))[0]).toMatch(/^Photorealistic photograph of a home, a modern/);
  });

  it('a 4:5 canvas asks for a 4:5 image', async () => {
    const { ideogram } = await promptFor({ ...data(), aiModel: 'ideogram-4', shape: '4x5' });
    expect(ideogram.generateImage.mock.calls.map((c: any[]) => c[5].resolution)).toEqual(ideogram.generateImage.mock.calls.map(() => '896x1120'));
    expect(ideogram.generateImage.mock.calls[0][5].styleType).toBe('REALISTIC');
  });
});

// US-EDIT-076 — owner decision 2026-12-24: the home fills the frame, with greenery and a calm strip of sky. The prompt
// below was written for the owner to try on Ideogram's site; the owner has not yet confirmed it there.
describe('US-EDIT-076 the no-photo exterior prompt', () => {
  const sample = (answers: object = {}, request: object = {}) => ({ beds: 3, imageKind: 'illustrative-property',
    illustrativeProperty: { propertyId: 'p', country: 'IN', note: 'evening light', ...request,
      answers: { view: 'exterior', homeType: 'villa', style: 'modern', storeys: 2, features: ['Balcony', 'Parking'], ...answers } } });
  const prompts = (d: object) => [0, 1, 2].map(i => buildIllustrativePropertyPrompt(d, i));

  it('TC-EDIT-076-01 the sample listing renders the proposed exterior prompt', () => {
    expect(prompts(sample())[0]).toBe(`Photorealistic photograph of an Indian home, a modern three-bedroom two-storey villa with a balcony, with architecture and planting typical of India. Setting: evening light, with a soft dusk sky and warm light glowing from the windows.

The front of the villa seen close up, filling most of the width of the frame. Lush green plants, small palms and flowering shrubs grow along the front, and a clean stone-paved driveway leads to a wooden front door.

The villa is large in the frame and is the clear subject, with a calm strip of evening sky above it. Textured stone and warm wood details on the walls. Eye-level view, natural colours, realistic materials, fine detail, high-end architectural photography.`);
    expect([0, 1, 2].map(i => designOptionName(sample(), i, false))).toEqual(['Front view', 'Side view', 'Entrance']);
  });

  const variants: Array<[string, string[]]> = [['no pool, no garden', ['Balcony', 'Parking']], ['garden', ['Garden']], ['pool', ['Swimming pool']], ['garden and pool', ['Garden', 'Swimming pool', 'Covered parking']]];
  it.each(variants)('TC-EDIT-076-02 every exterior option fills the width, without plain sky, plain walls or boundary walls (%s)', (_, features) => {
    const d = sample({ features });
    const all = prompts(d);
    expect(new Set(all).size).toBe(3);
    expect(new Set([0, 1, 2].map(i => designOptionName(d, i, false))).size).toBe(3);
    all.forEach((p, i) => {
      expect(p).toMatch(/filling most of the (?:width of the )?frame/);
      expect(p).not.toMatch(/upper third|plain, open sky|unmarked|plain wall|boundary|sits in the middle/i);
      expect(p.replace('details on the walls', '')).not.toMatch(/\bwalls?\b/i);
      expect(p).toContain('Textured stone and warm wood details on the walls.');
      if (designOptionName(d, i, false) !== 'Entrance') expect(p).toContain('with a calm strip of evening sky above it.');
      expect(p).not.toMatch(/\d|undefined|null/);
    });
  });

  it('TC-EDIT-076-02 the options keep their names', () => {
    const names = (features: string[]) => [0, 1, 2].map(i => designOptionName(sample({ features }), i, false));
    expect(names(['Garden', 'Swimming pool'])).toEqual(['Front view', 'Poolside', 'Entrance']);
    expect(names(['Garden'])).toEqual(['Front view', 'Garden view', 'Entrance']);
    expect(names([])).toEqual(['Front view', 'Side view', 'Entrance']);
  });

  it('TC-EDIT-076-03 parking is a brief driveway, never an empty parking area; no parking, no driveway', () => {
    const [front, side, entrance] = prompts(sample());
    expect(front).toContain('a clean stone-paved driveway leads to a wooden front door');
    expect(side).toContain('beside a clean stone-paved driveway');
    expect(entrance).not.toMatch(/driveway/);
    expect(prompts(sample({ features: ['Covered parking'] }))[1]).toContain('beside a clean stone-paved driveway and a covered carport');
    for (const p of prompts(sample())) expect(p).not.toMatch(/parking|vehicle|cars?\b|empty/i);
    expect(prompts(sample({ features: ['Balcony'] })).join()).not.toMatch(/parking|driveway|carport|vehicle/i);
    expect(prompts(sample({ features: ['Balcony'] }))[0]).toContain('a stone-paved path leads to a wooden front door');
    const { negativePrompt } = illustrativeStyleOptions(sample());
    for (const term of ['cars', 'number plates', 'license plates', 'vehicle registration']) expect(negativePrompt).toContain(term);
  });

  it('TC-EDIT-076-04 the negative prompt keeps every current term and adds boundary wall, empty road and run-down buildings', () => {
    const { negativePrompt, styleType } = illustrativeStyleOptions(sample({}, { leftOutFeatures: ['gym'] }));
    expect(styleType).toBe('REALISTIC');
    for (const term of ['text', 'letters', 'words', 'numbers', 'digits', 'typography', 'signage', 'signs', 'billboards', 'logos',
      'watermarks', 'captions', 'labels', 'price tags', 'number plates', 'license plates', 'vehicle registration', 'people', 'crowd',
      'cars', 'blurry', 'distorted architecture', 'swimming pool', 'gymnasium', 'boundary wall', 'empty road', 'run-down buildings']) {
      expect(negativePrompt, term).toContain(term);
    }
    // What must not appear is named only in the negative prompt (ADR-007 hard line 3).
    for (const p of prompts(sample())) expect(p).not.toMatch(/boundary|road|run-down|people|letters|signage/i);
  });

  it('TC-EDIT-076-05 palms only for warm-climate countries; tropical plants only there', () => {
    for (const country of ['IN', 'AE']) {
      expect(prompts(sample({}, { country }))[0]).toContain('Lush green plants, small palms and flowering shrubs');
      expect(prompts(sample({ features: ['Garden'] }, { country }))[1]).toContain('framed by a neat lawn and tropical plants');
    }
    for (const country of ['GB', 'US', undefined]) {
      const all = prompts(sample({ features: ['Garden'] }, { country })).join();
      expect(all).not.toMatch(/palm|tropical/i);
      expect(prompts(sample({}, { country }))[0]).toContain('Lush green plants and flowering shrubs grow along the front');
    }
  });

  it('TC-EDIT-076-05 never adds a feature or listing fact the Listing lacks', () => {
    const d = { ...sample({ features: ['Balcony'] }), address: '12 Carter Road, Bandra', price: '₹4.2 Cr', sqft: '1450', agent: { name: 'Anita Deshmukh' } };
    const all = prompts(d).join();
    expect(all).not.toMatch(/pool|garden|lawn|terrace|gym|Carter|Bandra|Anita|\d/i);
  });

  it('TC-EDIT-076-06 balcony and amenities scenes fill the frame without plain walls or a plain upper third; interiors unchanged', () => {
    for (const view of ['balcony-view', 'amenities']) {
      const d = sample({ view, homeType: 'apartment', floor: 12, features: ['Sea view'] });
      for (const p of prompts(d)) {
        expect(p, view).toContain('The scene fills most of the frame and is the clear subject, with a calm strip of sky above it.');
        expect(p, view).not.toMatch(/upper third|unmarked|plain wall/i);
      }
    }
    for (const view of ['living-room', 'bedroom']) {
      for (const p of prompts(sample({ view, features: [] }))) expect(p, view).toContain('The room sits in the middle of the frame and is the clear subject. The upper third is plain wall and ceiling. The room is quiet and still.');
    }
  });
});
