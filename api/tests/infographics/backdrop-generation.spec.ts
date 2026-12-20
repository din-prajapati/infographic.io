/**
 * US-EDIT-062 — the backdrop generation path on the server: the listing's own photo staged server-side, the mood in the
 * text-free prompt, a user-scoped request id, and progress on the status endpoint.
 *
 *   TC-EDIT-062-01   backdrop with an owned property → generation starts with a staged UUID photoReference and
 *                    composition 'background'
 *   TC-EDIT-062-02   backdrop prompt contains the mood; none of price, address, phone, email, agent name, brokerage
 *   TC-EDIT-062-03   same user + same requestId twice → same id returned, provider and credit check called once
 *   TC-EDIT-062-04   property of another organization → 404, no row created, no credit check
 *   TC-EDIT-062-05   property with no durable photo → text-free run without a reference, composition 'background'
 *   TC-EDIT-062-06   status returns step/stepLabel/progress after an emit; absent on an old row
 *   TC-EDIT-062-07   DTO: bad requestId, long mood, backdrop + photoReference → 400
 *   TC-EDIT-062-08   request without backdrop → unchanged composition, prompt and response (regression)
 */
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';
import { BadRequestException, NotFoundException } from '@nestjs/common';

vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn() } }));
const { db } = vi.hoisted(() => ({ db: {
  usageLedger: { createMany: vi.fn() },
  creditEntry: { createMany: vi.fn(), findFirst: vi.fn(), aggregate: vi.fn(), findMany: vi.fn() },
  infographic: { findUnique: vi.fn(), update: vi.fn() },
  organization: { findUnique: vi.fn() },
  subscription: { findFirst: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { GenerateFromChatDto } from '../../src/modules/infographics/dto/generate-from-chat.dto';
import { GenerationsService, storedProgress } from '../../src/modules/infographics/services/generations.service';
import { AiOrchestrator } from '../../src/modules/ai-generation/services/ai-orchestrator.service';
import { OpenAiService } from '../../src/modules/ai-generation/services/openai.service';
import { IdeogramService } from '../../src/modules/ai-generation/services/ideogram.service';
import { LayerExtractionService } from '../../src/modules/ai-generation/services/layer-extraction.service';
import { BACKDROP_NEGATIVE_PROMPT, backdropNegativePrompt, buildBackdropImagePrompt } from '../../src/modules/ai-generation/services/infographic-prompt.builder';
import {
  PHOTO_UPLOADS_DIR, firstListingPhoto, ownStorageKey, stageListingPhoto,
} from '../../src/modules/infographics/services/backdrop-photo';

const R2 = 'https://media.buildographic.test';
const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const UUID_JPG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;

/** A Listing with every kind of fact a backdrop prompt must never carry. */
const LISTING_ROW = {
  id: 'prop-1', type: 'residential', photoRefs: [],
  record: {
    property: {
      name: 'Sea Breeze Residency', headline: 'Sunlit Sea Breeze Home', address: '12 Carter Road, Bandra West, Mumbai 400050',
      description: '', type: 'residential', country: 'IN', currency: 'INR', amount: '42000000', transaction: 'sale',
      rentalPeriod: 'month', beds: '3', baths: '2', area: '1450', areaUnit: 'sq ft', status: 'active',
      features: ['Garden', 'Modular kitchen'],
    },
    agent: { name: 'Anita Deshmukh', phone: '+91 98200 12345', email: 'anita@skyline.example', agency: 'Skyline Realty', license: 'RERA-1', photo: '' },
    brand: { name: 'Skyline Realty', logo: '', tagline: '', accent: '' },
    photos: [
      { id: 'p0', name: 'Legacy', src: 'data:image/png;base64,iVBORw0KGgo=' },
      { id: 'p1', name: 'Front', src: `${R2}/design-media/org-1/0f1e2d3c-4b5a-4968-8778-695a4b3c2d1e.webp` },
      { id: 'p2', name: 'Living', src: `${R2}/design-media/org-1/second.jpg` },
    ],
  },
};

async function testImage(): Promise<Buffer> {
  return sharp({ create: { width: 64, height: 48, channels: 3, background: { r: 200, g: 120, b: 40 } } }).webp().toBuffer();
}

function build(opts: { property?: unknown; store?: any } = {}) {
  const prisma = {
    infographic: {
      create: vi.fn().mockResolvedValue({ id: 'inf-1' }), update: vi.fn().mockResolvedValue({}),
      findUnique: vi.fn(), findFirst: vi.fn().mockResolvedValue(null),
    },
    property: { findFirst: vi.fn().mockResolvedValue(opts.property === undefined ? LISTING_ROW : opts.property) },
    organization: { findUnique: vi.fn().mockResolvedValue({ country: 'IN', region: null }) },
    conversation: { findUnique: vi.fn() },
  };
  const extractorService = { extractPropertyData: vi.fn(), getExtraction: vi.fn() };
  const aiOrchestrator = { generateInfographic: vi.fn().mockResolvedValue(undefined) };
  const usageLimitService = { resolveOrganizationIdForUser: vi.fn().mockResolvedValue('org-1') };
  const release = vi.fn();
  const credits = { assertTierAccess: vi.fn().mockResolvedValue({ trial: false, release: vi.fn() }), assertCanSpend: vi.fn().mockResolvedValue(release) };
  const gateway = { emitProgress: vi.fn() };
  const audits = { open: vi.fn().mockResolvedValue({ id: 'audit-bg-1' }), record: vi.fn().mockResolvedValue(true) };
  const store = opts.store === undefined
    ? { download: vi.fn(async () => testImage()), upload: vi.fn().mockResolvedValue('ok') }
    : opts.store;
  const service = new GenerationsService(
    extractorService as any, {} as any, aiOrchestrator as any, { selectBestTemplate: vi.fn().mockResolvedValue('tpl-1') } as any,
    { checkAndAlert: vi.fn().mockResolvedValue(undefined) } as any, usageLimitService as any, gateway as any,
    prisma as any, credits as any, audits as any, store,
  );
  return { service, prisma, extractorService, aiOrchestrator, credits, gateway, store, release, audits };
}

let logs: string[];

const REQUEST_ID = '9b2f6c1e-4d3a-4f2b-8e1c-7a6b5c4d3e2f';
// US-EDIT-067 AC9 (merged from M-EDIT-15): status and variations take the JWT caller and are scoped to their organization.
const CALLER = { id: 'user-1' };
const PHOTO = '3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f.jpg';

const body = (backdrop: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
  prompt: 'A Diwali backdrop',
  backdrop: { propertyId: 'prop-1', mood: 'Diwali evening, warm diya glow', requestId: REQUEST_ID, ...backdrop },
  ...extra,
}) as unknown as GenerateFromChatDto;

beforeEach(() => {
  vi.resetAllMocks();
  process.env.R2_PUBLIC_URL = R2;
  logs = [];
  const capture = (...args: unknown[]) => { logs.push(args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')); };
  vi.spyOn(console, 'log').mockImplementation(capture);
  vi.spyOn(console, 'warn').mockImplementation(capture);
  vi.spyOn(console, 'error').mockImplementation(capture);
});

describe('TC-EDIT-062-07 request contract', () => {
  const errors = (b: unknown) => validateSync(plainToInstance(GenerateFromChatDto, b), { whitelist: true, forbidNonWhitelisted: true })
    .map(e => e.property);

  it('accepts a valid backdrop, with and without a mood', () => {
    expect(errors(body())).toEqual([]);
    expect(errors(body({ mood: undefined }))).toEqual([]);
  });

  it('accepts a mood of exactly 200 characters and refuses 201', () => {
    expect(errors(body({ mood: 'a'.repeat(200) }))).toEqual([]);
    expect(errors(body({ mood: 'a'.repeat(201) }))).toEqual(['backdrop']);
  });

  it.each([
    ['not a uuid', 'press-1'],
    ['a v1 uuid', 'a3bb189e-8bf9-11e4-b4a9-0800200c9a66'],
    ['missing', undefined],
  ])('refuses a requestId that is %s', (_label, requestId) => {
    expect(errors(body({ requestId }))).toEqual(['backdrop']);
  });

  it('refuses a missing propertyId', () => {
    expect(errors(body({ propertyId: undefined }))).toEqual(['backdrop']);
  });

  it('refuses backdrop with photoReference (mutually exclusive)', () => {
    expect(errors(body({}, { photoReference: PHOTO }))).toContain('backdrop');
  });

  it('refuses backdrop with illustrativeProperty (mutually exclusive)', () => {
    const illustrativeProperty = {
      propertyId: 'prop-1', acknowledged: true,
      answers: { view: 'exterior', homeType: 'villa', style: 'modern', features: [] },
    };
    expect(errors(body({}, { illustrativeProperty }))).toContain('backdrop');
  });

  it('refuses a photo URL smuggled into the backdrop object', () => {
    expect(errors(body({ photoUrl: 'https://example.com/a.jpg' }))).toEqual(['backdrop']);
  });

  it('a request without backdrop validates as before (regression)', () => {
    expect(errors({ prompt: '3BR in Pune for ₹1.2 Cr', photoReference: PHOTO })).toEqual([]);
  });
});

const IDS = { propertyId: 'prop-1', organizationId: 'org-1', userId: 'user-1' };

describe('listing photo selection and staging', () => {
  it('takes the first durable (https) listing photo, skipping legacy inline data', () => {
    expect(firstListingPhoto(LISTING_ROW)).toBe(LISTING_ROW.record.photos[1].src);
  });

  it('falls back to legacy photoRefs, skipping generation ids', () => {
    expect(firstListingPhoto({ record: null, photoRefs: ['gen_123', `${R2}/design-media/b.jpg`] })).toBe(`${R2}/design-media/b.jpg`);
  });

  it('returns null when nothing is durable', () => {
    expect(firstListingPhoto({ record: { photos: [] }, photoRefs: [] })).toBeNull();
    expect(firstListingPhoto({ record: null, photoRefs: ['gen_123', 'http://insecure.example/a.jpg'] })).toBeNull();
  });

  it.each([
    [`${R2}/design-media/org-1/a.jpg`, 'design-media/org-1/a.jpg'],
    [`${R2}/design-media/org%201/a.jpg`, 'design-media/org 1/a.jpg'],
    ['https://evil.example/design-media/a.jpg', null],
    [`${R2}.evil.example/a.jpg`, null],
    [`${R2}/design-media/../../secrets`, null],
    [`${R2}/design-media/%2e%2e/secrets`, null],
    [`${R2}/design-media/a.jpg?x=1`, null],
    [`${R2}/source-photos/a.jpg`, null],
    [`${R2}/design-media/%2e%2e%2fsecrets`, null],
    ['http://media.buildographic.test/a.jpg', null],
  ])('ownStorageKey(%s) → %s', (src, key) => {
    expect(ownStorageKey(src)).toBe(key);
  });

  it('stages an own-bucket photo as a UUID .jpg in the upload directory, with a durable copy', async () => {
    const store = { download: vi.fn(async () => testImage()), upload: vi.fn().mockResolvedValue('ok') };
    const photoId = await stageListingPhoto(`${R2}/design-media/org-1/x.webp`, store, IDS);
    expect(photoId).toMatch(UUID_JPG);
    expect(store.download).toHaveBeenCalledWith('design-media/org-1/x.webp');
    const staged = fs.readFileSync(path.join(PHOTO_UPLOADS_DIR, photoId!));
    expect((await sharp(staged).metadata()).format).toBe('jpeg');
    expect(store.upload).toHaveBeenCalledWith(expect.any(Buffer), `source-photos/${photoId}`, 'image/jpeg');
    fs.unlinkSync(path.join(PHOTO_UPLOADS_DIR, photoId!));
  });

  it.each([
    [`${R2}/design-media/org-1/a.jpg`, true],
    [`${R2}/design-media/user-user-1/a.jpg`, true],
    [`${R2}/design-media/org-2/a.jpg`, false],
    [`${R2}/design-media/org-10/a.jpg`, false],
  ])('stages only the caller\'s own uploads: %s → %s', (src, own) => {
    expect(ownStorageKey(src, R2, ['org-1', 'user-user-1']) !== null).toBe(own);
  });

  it('never stages another organization\'s upload', async () => {
    const store = { download: vi.fn(), upload: vi.fn() };
    expect(await stageListingPhoto(`${R2}/design-media/org-2/a.jpg`, store, IDS)).toBeNull();
    expect(store.download).not.toHaveBeenCalled();
  });

  it('never fetches a photo from another host', async () => {
    const store = { download: vi.fn(), upload: vi.fn() };
    expect(await stageListingPhoto('https://evil.example/a.jpg', store, IDS)).toBeNull();
    expect(store.download).not.toHaveBeenCalled();
  });

  it('a photo that cannot be read → null, never throws', async () => {
    const store = { download: vi.fn().mockRejectedValue(new Error('NoSuchKey')), upload: vi.fn() };
    expect(await stageListingPhoto(`${R2}/design-media/org-1/a.jpg`, store, IDS)).toBeNull();
    expect(store.download).toHaveBeenCalled();
    const notAnImage = { download: vi.fn().mockResolvedValue(Buffer.from('not an image')), upload: vi.fn() };
    expect(await stageListingPhoto(`${R2}/design-media/org-1/a.jpg`, notAnImage, IDS)).toBeNull();
  });
});

describe('TC-EDIT-062-01 backdrop with an owned property', () => {
  it('stages the listing photo server-side and starts a background run with it', async () => {
    const { service, prisma, aiOrchestrator, extractorService, store } = build();
    // Contract change (owner decision 2026-12-20): the photo is used only when no mood is given (TC-EDIT-062-15).
    const res = await service.generateFromChat(body({ mood: undefined }), 'user-1', 'org-1');
    await flush();
    expect(res).toEqual({ id: 'inf-1', status: 'processing', conversationId: undefined });
    expect(prisma.property.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'prop-1', organizationId: 'org-1' } }));
    expect(store.download).toHaveBeenCalledWith('design-media/org-1/0f1e2d3c-4b5a-4968-8778-695a4b3c2d1e.webp');
    const created = prisma.infographic.create.mock.calls[0][0].data;
    expect(created.propertyId).toBe('prop-1');
    expect(created.propertyData).toMatchObject({
      composition: 'background', imageKind: 'backdrop',
      backdrop: { propertyId: 'prop-1', requestId: REQUEST_ID, hasPhoto: true },
    });
    const [, , options] = aiOrchestrator.generateInfographic.mock.calls[0];
    expect(options.photoReference).toMatch(UUID_JPG);
    // No extraction call: the facts are not needed and not sent anywhere.
    expect(extractorService.extractPropertyData).not.toHaveBeenCalled();
    fs.rmSync(path.join(PHOTO_UPLOADS_DIR, options.photoReference), { force: true });
  });

  it('stores no listing facts on the row', async () => {
    const { service, prisma } = build({ store: null });
    await service.generateFromChat(body(), 'user-1', 'org-1');
    const stored = JSON.stringify(prisma.infographic.create.mock.calls[0][0].data.propertyData);
    for (const fact of ['Carter', 'Bandra', '42000000', '98200', 'Anita', 'Skyline', 'Sea Breeze']) expect(stored).not.toContain(fact);
  });

  it('logs ids and sizes only — never the mood', async () => {
    const { service, aiOrchestrator } = build();
    await service.generateFromChat(body(), 'user-1', 'org-1');
    await flush();
    expect(logs.join('\n')).not.toMatch(/Diwali|diya/);
    const ref = aiOrchestrator.generateInfographic.mock.calls[0][2].photoReference;
    if (ref) fs.rmSync(path.join(PHOTO_UPLOADS_DIR, ref), { force: true });
  });

  it('refuses backdrop + photoReference with 400 before any lookup (service guard)', async () => {
    const { service, prisma, credits } = build();
    await expect(service.generateFromChat(body({}, { photoReference: PHOTO }), 'user-1', 'org-1')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.property.findFirst).not.toHaveBeenCalled();
    expect(credits.assertCanSpend).not.toHaveBeenCalled();
  });
});

describe('TC-EDIT-062-04 another organization\'s property', () => {
  it('404, no row, no credit check, no photo read', async () => {
    const { service, prisma, credits, store, aiOrchestrator } = build({ property: null });
    await expect(service.generateFromChat(body(), 'user-1', 'org-1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.infographic.create).not.toHaveBeenCalled();
    expect(credits.assertCanSpend).not.toHaveBeenCalled();
    expect(store.download).not.toHaveBeenCalled();
    expect(aiOrchestrator.generateInfographic).not.toHaveBeenCalled();
  });
});

describe('TC-EDIT-062-05 property with no durable photo', () => {
  it.each([
    ['no photos', { ...LISTING_ROW, record: { ...LISTING_ROW.record, photos: [] } }],
    ['a photo on another host', { ...LISTING_ROW, record: { ...LISTING_ROW.record, photos: [{ id: 'x', name: 'x', src: 'https://elsewhere.example/a.jpg' }] } }],
  ])('%s → text-free run without a reference, composition background', async (_label, property) => {
    const { service, prisma, aiOrchestrator } = build({ property });
    await service.generateFromChat(body(), 'user-1', 'org-1');
    await flush();
    expect(prisma.infographic.create.mock.calls[0][0].data.propertyData).toMatchObject({
      composition: 'background', imageKind: 'backdrop', backdrop: { hasPhoto: false },
    });
    expect(aiOrchestrator.generateInfographic.mock.calls[0][2].photoReference).toBeUndefined();
  });
});

/** Runs the orchestrator for real (providers mocked) on the propertyData the service built. */
async function runOrchestrator(propertyData: any, photoReference?: string) {
  process.env.IDEOGRAM_API_KEY = 'test-key-062';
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
  ideogram.composeWithSourceImage = vi.fn().mockResolvedValue('https://cdn.ideogram.ai/x/remix.jpg');
  const orch = new AiOrchestrator(openAi, ideogram, prisma as any, new LayerExtractionService());
  await orch.generateInfographic('inf-1', propertyData, { variations: 3, photoReference });
  return { ideogram, openAi, prisma };
}

/** The row's propertyData for a request, built by the real service. */
async function storedPropertyData(b: GenerateFromChatDto, property: unknown = LISTING_ROW) {
  const { service, prisma } = build({ property, store: null });
  await service.generateFromChat(b, 'user-1', 'org-1');
  return prisma.infographic.create.mock.calls[0][0].data.propertyData;
}

const FORBIDDEN = ['4.2', 'Cr', '₹', '42000000', '1450', 'Carter', 'Bandra', 'Mumbai', '400050', '98200', '12345', '@',
  'Anita', 'Deshmukh', 'Skyline', 'Realty', 'Sea Breeze', 'Residency', 'Sunlit'];

describe('TC-EDIT-062-02 the backdrop prompt', () => {
  // Contract change (owner decision 2026-12-17, ADR-007 §2a): the listing photo is a STYLE REFERENCE on the V3 generate
  // call (a new image modelled on the photo), not a V4 remix of it; it gets the same no-text treatment as the no-photo path.
  // Contract change (owner decision 2026-12-20): with a mood, a scene per option and no photo.
  it('with a mood: three scenes, no photo, no-text settings, carries the mood, no facts', async () => {
    const data = await storedPropertyData(body({ mood: 'Diwali evening for Sea Breeze Residency, call 98200 12345 or anita@skyline.example — ₹4.2 Cr' }));
    const { ideogram, openAi } = await runOrchestrator(data, undefined);
    expect(ideogram.generateImage).toHaveBeenCalledTimes(3);
    expect(ideogram.composeWithSourceImage).not.toHaveBeenCalled();
    expect(openAi.analyzeProperty).not.toHaveBeenCalled();
    for (const call of ideogram.generateImage.mock.calls) {
      expect(call[4]).toBeUndefined();
      expect(call[5]).toEqual({ styleType: 'GENERAL', negativePrompt: backdropNegativePrompt({ backdrop: { hasPhoto: true, mood: 'Diwali evening' } }) });
    }
    const prompts: string[] = ideogram.generateImage.mock.calls.map((call: any[]) => call[0]);
    expect(new Set(prompts).size).toBe(3);
    for (const prompt of prompts) {
      expect(prompt).toContain('Diwali evening');
      expect(prompt).not.toMatch(/reference photo/);
      expect(prompt).not.toMatch(/marketing|design|real estate|listing|poster|flyer|advert/i);
      for (const fact of FORBIDDEN) expect(prompt).not.toContain(fact);
    }
  });

  it('without a mood: the listing photo is the style reference', async () => {
    const data = await storedPropertyData(body({ mood: undefined }));
    const { ideogram } = await runOrchestrator(data, PHOTO);
    for (const call of ideogram.generateImage.mock.calls) {
      expect(call[4]).toBe(PHOTO);
      expect(call[0]).toMatch(/style, colours and light of the reference photo/);
      expect(call[0]).toMatch(/No text of any kind/);
    }
  });

  it('without a photo: a decorative backdrop, never a house, mood included', async () => {
    const data = await storedPropertyData(body({ mood: 'monsoon greens' }), { ...LISTING_ROW, record: { ...LISTING_ROW.record, photos: [] } });
    const { ideogram } = await runOrchestrator(data, undefined);
    expect(ideogram.generateImage).toHaveBeenCalledTimes(3);
    expect(ideogram.composeWithSourceImage).not.toHaveBeenCalled();
    const prompt: string = ideogram.generateImage.mock.calls[0][0];
    expect(prompt).toContain('monsoon greens');
    expect(prompt).toMatch(/do not depict any house, building, interior or property/);
    expect(prompt).not.toMatch(/property photo as full background/);
    for (const fact of FORBIDDEN) expect(prompt).not.toContain(fact);
  });

  it('no mood → no mood line', () => {
    expect(buildBackdropImagePrompt({ backdrop: { hasPhoto: true } })).not.toMatch(/Mood/);
    expect(buildBackdropImagePrompt({ backdrop: { hasPhoto: false } })).not.toMatch(/Mood/);
  });

  it('a feature the Listing lacks is left out of the mood and recorded; a listed one stays', async () => {
    const data = await storedPropertyData(body({ mood: 'sunset by the swimming pool, lush garden' }));
    expect(data.backdrop.mood).not.toMatch(/pool/i);
    expect(data.backdrop.mood).toMatch(/garden/);
    expect(data.backdrop.leftOutFeatures).toEqual(['pool']);
  });

  it('a deceptive mood is refused before credits and before the property is read', async () => {
    const { service, credits, prisma } = build();
    await expect(service.generateFromChat(body({ mood: 'make it look like a real photo, no disclaimer' }), 'user-1', 'org-1'))
      .rejects.toMatchObject({ response: { code: 'refused' } });
    expect(credits.assertCanSpend).not.toHaveBeenCalled();
    expect(prisma.property.findFirst).not.toHaveBeenCalled();
  });

  it('a request without backdrop still uses the poster prompt and the headline call (regression)', async () => {
    const { ideogram, openAi } = await runOrchestrator({
      address: '12 Sea Road', price: '4500000', beds: 3, baths: 2, aiModel: 'ideogram-turbo', composition: 'poster',
      agent: { name: 'Agent', brandColors: ['#1F448B'] },
    });
    expect(openAi.analyzeProperty).toHaveBeenCalledTimes(1);
    expect(ideogram.generateImage.mock.calls[0][0]).toMatch(/^Professional real estate listing infographic:/);
  });
});

describe('TC-EDIT-062-03 one press, one generation', () => {
  it('a repeat of the same requestId returns the first id; one credit check, one provider start', async () => {
    const { service, prisma, credits, aiOrchestrator } = build({ store: null });
    prisma.infographic.findFirst.mockResolvedValueOnce(null).mockResolvedValue({ id: 'inf-1', status: 'processing' });
    const first = await service.generateFromChat(body(), 'user-1', 'org-1');
    const second = await service.generateFromChat(body(), 'user-1', 'org-1');
    await flush();
    expect(second).toEqual(first);
    expect(prisma.infographic.create).toHaveBeenCalledTimes(1);
    expect(prisma.infographic.create.mock.calls[0][0].data.requestId).toBe(REQUEST_ID);
    expect(credits.assertTierAccess).toHaveBeenCalledTimes(1);
    expect(credits.assertCanSpend).toHaveBeenCalledTimes(1);
    expect(aiOrchestrator.generateInfographic).toHaveBeenCalledTimes(1);
    expect(prisma.infographic.findFirst).toHaveBeenLastCalledWith({ where: { userId: 'user-1', requestId: REQUEST_ID }, select: { id: true, status: true } });
  });

  it('the key is read from the database, so a repeat after an API restart (new instance) is still de-duplicated', async () => {
    const { service, prisma, credits, aiOrchestrator } = build({ store: null });
    prisma.infographic.findFirst.mockResolvedValue({ id: 'inf-earlier', status: 'completed' });
    const res = await service.generateFromChat(body(), 'user-1', 'org-1');
    expect(res).toEqual({ id: 'inf-earlier', status: 'completed', conversationId: undefined });
    expect(prisma.property.findFirst).not.toHaveBeenCalled();
    expect(credits.assertCanSpend).not.toHaveBeenCalled();
    expect(prisma.infographic.create).not.toHaveBeenCalled();
    expect(aiOrchestrator.generateInfographic).not.toHaveBeenCalled();
  });

  it('the key is scoped to the user: the lookup always carries the caller\'s id', async () => {
    const { service, prisma } = build({ store: null });
    await service.generateFromChat(body(), 'user-2', 'org-1');
    expect(prisma.infographic.findFirst.mock.calls[0][0].where).toEqual({ userId: 'user-2', requestId: REQUEST_ID });
  });

  it('two copies racing past the lookup: the unique index lets one in, the other returns its id and releases', async () => {
    const { service, prisma, aiOrchestrator, release } = build({ store: null });
    prisma.infographic.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'inf-winner', status: 'processing' });
    prisma.infographic.create.mockRejectedValue(Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }));
    const res = await service.generateFromChat(body(), 'user-1', 'org-1');
    await flush();
    expect(res.id).toBe('inf-winner');
    expect(aiOrchestrator.generateInfographic).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalled();
  });

  it('a request without backdrop never looks up or stores a request id (poster path unchanged)', async () => {
    const { service, prisma, extractorService } = build({ store: null });
    extractorService.extractPropertyData.mockResolvedValue({ extractedData: { address: '12 Sea Road', price: '₹4.2 Cr', beds: 3 } });
    await service.generateFromChat({ prompt: '3BR in Pune', photoReference: PHOTO } as any, 'user-1', 'org-1');
    expect(prisma.infographic.findFirst).not.toHaveBeenCalled();
    expect(prisma.infographic.create.mock.calls[0][0].data).not.toHaveProperty('requestId');
  });
});

describe('TC-EDIT-062-06 progress on the status endpoint', () => {
  it('every emit still reaches the socket, and the last step is saved on the row', async () => {
    const { service, prisma, gateway, aiOrchestrator } = build({ store: null });
    aiOrchestrator.generateInfographic.mockImplementation(async (id: string, _pd: unknown, _o: unknown, sink: any) => {
      sink.emitProgress(id, { status: 'processing', step: 1, stepLabel: 'Analyzing property details...' });
      sink.emitProgress(id, { status: 'processing', step: 3, stepLabel: 'Generating 3 images...' });
    });
    await service.generateFromChat(body(), 'user-1', 'org-1');
    await flush(); await flush();
    expect(gateway.emitProgress.mock.calls.map(c => c[1].step)).toEqual([0, 1, 3, 5]);
    const writes = prisma.infographic.update.mock.calls.map(c => c[0]).filter(w => w.data.progress);
    expect(writes.map(w => w.data.progress)).toEqual([
      { step: 0, stepLabel: 'Starting generation...', progress: 0 },
      { step: 1, stepLabel: 'Analyzing property details...', progress: 20 },
      { step: 3, stepLabel: 'Generating 3 images...', progress: 60 },
      { step: 5, stepLabel: 'Generation complete!', progress: 100 },
    ]);
    expect(writes.every(w => w.where.id === 'inf-1')).toBe(true);
  });

  it('a failed progress write never fails the run', async () => {
    const { service, prisma, aiOrchestrator } = build({ store: null });
    prisma.infographic.update.mockRejectedValue(new Error('db down'));
    await expect(service.generateFromChat(body(), 'user-1', 'org-1')).resolves.toMatchObject({ id: 'inf-1' });
    await flush(); await flush();
    expect(aiOrchestrator.generateInfographic).toHaveBeenCalled();
  });

  it('status returns the saved step, label and progress', async () => {
    const { service, prisma } = build();
    prisma.infographic.findFirst.mockResolvedValue({
      id: 'inf-1', status: 'processing', errorMessage: null, progress: { step: 3, stepLabel: 'Generating 3 images...', progress: 60 },
    });
    expect(await service.getStatus(CALLER, 'inf-1')).toEqual({
      id: 'inf-1', status: 'processing', errorMessage: undefined, step: 3, stepLabel: 'Generating 3 images...', progress: 60,
    });
  });

  it('an old row with no saved progress returns exactly what it did before', async () => {
    const { service, prisma } = build();
    prisma.infographic.findFirst.mockResolvedValue({ id: 'inf-old', status: 'completed', errorMessage: null, progress: null });
    const status = await service.getStatus(CALLER, 'inf-old');
    expect(status).toEqual({ id: 'inf-old', status: 'completed', errorMessage: undefined });
    expect(Object.keys(status)).not.toEqual(expect.arrayContaining(['step']));
  });

  it('progress is clamped to 0–100; a payload with no step is not saved', () => {
    expect(storedProgress({ step: 9, stepLabel: 'x' })).toEqual({ step: 9, stepLabel: 'x', progress: 100 });
    expect(storedProgress({ step: 2, stepLabel: 'x', progress: -5 })).toEqual({ step: 2, stepLabel: 'x', progress: 0 });
    expect(storedProgress({ status: 'failed', errorMessage: 'x' })).toBeNull();
  });

  it('the labels a real backdrop run saves name no provider or model (ADR-006 rule 9)', async () => {
    const data = await storedPropertyData(body());
    const labels: string[] = [];
    const sink = { emitProgress: (_id: string, p: any) => { if (p.stepLabel) labels.push(p.stepLabel); } };
    process.env.IDEOGRAM_API_KEY = 'test-key-062';
    db.infographic.findUnique.mockResolvedValue({ id: 'inf-1', organizationId: 'org-1', userId: 'user-1' });
    const ideogram = new IdeogramService() as any;
    // The photo-based backdrop uses the V3 generate call with a style reference (owner decision 2026-12-17).
    ideogram.generateImage = vi.fn().mockResolvedValue('https://cdn.ideogram.ai/x/output.jpg');
    ideogram.composeWithSourceImage = vi.fn().mockResolvedValue('https://cdn.ideogram.ai/x/remix.jpg');
    const orch = new AiOrchestrator(new OpenAiService(), ideogram, {
      infographic: { findUnique: vi.fn().mockResolvedValue({ id: 'inf-1', organizationId: 'org-1', userId: 'user-1' }), update: vi.fn().mockResolvedValue({}) },
      organization: { findUnique: vi.fn().mockResolvedValue({ planTier: 'solo' }) },
      usageRecord: { create: vi.fn().mockResolvedValue({}) },
    } as any, new LayerExtractionService());
    await orch.generateInfographic('inf-1', data, { variations: 3, photoReference: PHOTO }, sink);
    expect(labels.length).toBeGreaterThan(2);
    for (const label of labels) expect(label).not.toMatch(/ideogram|openai|gpt|gemini|nano|banana|flux|sdxl|model/i);
  });
});

describe('TC-EDIT-062-08 requests without backdrop are unchanged', () => {
  it.each([
    ['with a photo', { photoReference: PHOTO }, 'background'],
  ])('%s: same composition rule, same response shape, no backdrop fields, extraction as before', async (_label, extra, composition) => {
    const { service, prisma, extractorService, aiOrchestrator } = build({ store: null });
    extractorService.extractPropertyData.mockResolvedValue({ extractedData: { address: '12 Sea Road', price: '₹4.2 Cr', beds: 3 } });
    const res = await service.generateFromChat({ prompt: '3BR in Pune', ...extra } as any, 'user-1', 'org-1');
    await flush();
    expect(res).toEqual({ id: 'inf-1', status: 'processing', conversationId: undefined });
    expect(extractorService.extractPropertyData).toHaveBeenCalledTimes(1);
    expect(prisma.property.findFirst).not.toHaveBeenCalled();
    const data = prisma.infographic.create.mock.calls[0][0].data;
    expect(data.propertyData.composition).toBe(composition);
    expect(data.propertyData).not.toHaveProperty('backdrop');
    expect(data.propertyData).not.toHaveProperty('imageKind');
    expect(data).not.toHaveProperty('propertyId');
    expect(aiOrchestrator.generateInfographic.mock.calls[0][2].photoReference).toBe(PHOTO);
  });

  it('no photo, no choice and no backdrop → still 422 photo_or_choice_required (US-EDIT-067 AC4)', async () => {
    const { service, credits } = build({ store: null });
    await expect(service.generateFromChat({ prompt: '3BR in Pune' } as any, 'user-1', 'org-1'))
      .rejects.toMatchObject({ response: { code: 'photo_or_choice_required' } });
    expect(credits.assertCanSpend).not.toHaveBeenCalled();
  });

  it('a photo run still uses the US-AI-051 text-free prompt with the remix call', async () => {
    const { ideogram } = await runOrchestrator({
      address: '12 Sea Road', price: '4500000', beds: 3, aiModel: 'ideogram-turbo', composition: 'background',
      agent: { name: 'Agent', brandColors: [] }, headline: 'Bright home',
    }, PHOTO);
    const prompt: string = ideogram.composeWithSourceImage.mock.calls[0][0];
    // Contract change (owner decision 2026-12-20): the photo prompt keeps the home and changes the light.
    expect(prompt).toMatch(/^The same home as in the source photo, photographed at golden hour\./);
    expect(prompt).not.toMatch(/Mood and setting|reference photo: the same structure/);
  });
});

/**
 * TC-EDIT-051-07 finding (2026-12-16): a real no-photo backdrop rendered "Diwali REAL ESTATE". The prompt called it a
 * "real estate marketing design" and the V3 call used style_type DESIGN; both invite typography.
 */
describe('TC-EDIT-062-02b no lettering invited on the no-photo backdrop', () => {
  it('the no-photo prompt never frames the image as a marketing design or real estate', () => {
    const prompt = buildBackdropImagePrompt({ backdrop: { hasPhoto: false, mood: 'Diwali evening' } });
    expect(prompt).not.toMatch(/marketing|design|real estate|listing|poster|flyer|advert/i);
    expect(prompt).toMatch(/No text of any kind/);
    expect(prompt).toMatch(/Diwali evening/);
  });

  it('the negative prompt names text, letters, words, numbers, logos and watermarks', () => {
    for (const word of ['text', 'letters', 'words', 'typography', 'numbers', 'logo', 'watermark', 'signage']) {
      expect(BACKDROP_NEGATIVE_PROMPT).toContain(word);
    }
    // Owner decision 2026-12-17 (TC-EDIT-068-09 attempt 3): number plates came back with letter-like marks.
    for (const term of ['number plates', 'license plates', 'vehicle registration']) expect(BACKDROP_NEGATIVE_PROMPT).toContain(term);
  });

  it('the no-photo backdrop call asks for a general (not design) style and sends the negative prompt', async () => {
    const data = await storedPropertyData(body({ mood: 'Diwali evening' }), { ...LISTING_ROW, record: { ...LISTING_ROW.record, photos: [] } });
    const { ideogram } = await runOrchestrator(data, undefined);
    expect(ideogram.generateImage).toHaveBeenCalledTimes(3);
    for (const call of ideogram.generateImage.mock.calls) {
      expect(call[4]).toBeUndefined();
      expect(call[5]).toEqual({ styleType: 'GENERAL', negativePrompt: BACKDROP_NEGATIVE_PROMPT });
    }
  });

  it('other generateImage callers keep their arguments (no style options)', async () => {
    const { ideogram } = await runOrchestrator({
      address: '12 Sea Road', price: '4500000', beds: 3, aiModel: 'ideogram-turbo', composition: 'poster', agent: { name: 'Agent' },
    });
    expect(ideogram.generateImage.mock.calls[0]).toHaveLength(5);
  });
});

/**
 * Owner decision 2026-12-17 (ADR-007 §2a): a background made with the listing photo as a style reference is an
 * Illustrative image (tier 2) with an audit record per run; one made without a photo is decorative (tier 3, no label).
 * The server reports which it was.
 *
 *   TC-EDIT-062-09   photo-based run opens a `background` audit before any provider call; a failed audit write stops the run
 *   TC-EDIT-062-10   variations return backdropUsedPhoto (from the run) and, for a photo-based run, its auditId
 */
describe('TC-EDIT-062-09 audit record for a photo-based backdrop', () => {
  it('opens a background audit with structured answers only (no mood, no facts), before the provider call', async () => {
    const { service, audits, aiOrchestrator } = build();
    await service.generateFromChat(body({ mood: undefined }), 'user-1', 'org-1');
    await flush();
    expect(audits.open).toHaveBeenCalledTimes(1);
    const [run, answers, note] = audits.open.mock.calls[0];
    expect(run).toEqual({ userId: 'user-1', organizationId: 'org-1', runId: 'inf-1', kind: 'background', propertyId: 'prop-1' });
    expect(answers).toEqual({ usedListingPhoto: true, leftOutFeatures: [] });
    expect(note ?? null).toBeNull();
    expect(JSON.stringify(audits.open.mock.calls)).not.toMatch(/Diwali|diya/);
    expect(Math.min(...aiOrchestrator.generateInfographic.mock.invocationCallOrder)).toBeGreaterThan(audits.open.mock.invocationCallOrder[0]);
    const ref = aiOrchestrator.generateInfographic.mock.calls[0][2].photoReference;
    if (ref) fs.rmSync(path.join(PHOTO_UPLOADS_DIR, ref), { force: true });
  });

  it('no photo → no audit', async () => {
    const { service, audits } = build({ property: { ...LISTING_ROW, record: { ...LISTING_ROW.record, photos: [] } } });
    await service.generateFromChat(body(), 'user-1', 'org-1');
    expect(audits.open).not.toHaveBeenCalled();
  });

  it('a failed audit write stops the run: row failed, reservation released, no provider call, 400 generation_not_started', async () => {
    const { service, audits, aiOrchestrator, prisma, release } = build();
    audits.open.mockRejectedValue(new Error('db down'));
    await expect(service.generateFromChat(body(), 'user-1', 'org-1')).rejects.toMatchObject({ response: { code: 'generation_not_started' } });
    expect(aiOrchestrator.generateInfographic).not.toHaveBeenCalled();
    expect(prisma.infographic.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'inf-1' }, data: expect.objectContaining({ status: 'failed' }) }));
    expect(release).toHaveBeenCalled();
  });
});

describe('TC-EDIT-062-10 the variations say whether the photo was used', () => {
  const row = (hasPhoto: boolean) => ({
    id: 'inf-1', organizationId: 'org-1', status: 'completed', imageUrl: 'https://media.example/a.jpg',
    propertyData: {
      composition: 'background', imageKind: 'backdrop', backdrop: { propertyId: 'prop-1', requestId: REQUEST_ID, hasPhoto },
      variations: [{ id: 'inf-1_var_1', imageUrl: 'https://media.example/a.jpg', title: 'Variation 1', description: '' }],
    },
  });
  const withAudit = (b: ReturnType<typeof build>, audit: { id: string } | null) => {
    (b.prisma as any).aiImageAudit = { findUnique: vi.fn().mockResolvedValue(audit) };
    (b.prisma as any).creditEntry = { findUnique: vi.fn().mockResolvedValue({ credits: -5 }) };
  };

  it('photo-based → backdropUsedPhoto true and its auditId', async () => {
    const b = build(); withAudit(b, { id: 'audit-bg-1' });
    b.prisma.infographic.findFirst.mockResolvedValue(row(true));
    const [v] = await b.service.getVariations(CALLER, 'inf-1');
    expect(v).toMatchObject({ backdropUsedPhoto: true, auditId: 'audit-bg-1', creditsCharged: 5 });
    expect((b.prisma as any).aiImageAudit.findUnique).toHaveBeenCalledWith({ where: { runId_kind: { runId: 'inf-1', kind: 'background' } }, select: { id: true } });
  });

  it('no photo → backdropUsedPhoto false, no auditId, no audit lookup', async () => {
    const b = build(); withAudit(b, null);
    b.prisma.infographic.findFirst.mockResolvedValue(row(false));
    const [v] = await b.service.getVariations(CALLER, 'inf-1');
    expect(v.backdropUsedPhoto).toBe(false);
    expect(v).not.toHaveProperty('auditId');
    expect((b.prisma as any).aiImageAudit.findUnique).not.toHaveBeenCalled();
  });
});

// TC-EDIT-062-12 — owner feedback on the first photo-path paid run (2026-12-19): "Diwali evening, warm lights" hardly
// showed, all three homes were our default navy, one image had pool-like water and one had people.
describe('TC-EDIT-062-12 the photo-based prompt and what is kept out', () => {
  const prompt = (mood?: string, extra: object = {}) => buildBackdropImagePrompt({ backdrop: { hasPhoto: true, ...(mood ? { mood } : {}) }, ...extra });

  it('without a mood the photo still sets the colours and light', () => {
    expect(prompt()).toMatch(/style, colours and light of the reference photo/);
  });

  it('never names what must not appear; people and pools are in the negative prompt', () => {
    expect(prompt('Diwali evening')).not.toMatch(/people|pool|floor|garden/i);
    const negative = backdropNegativePrompt({ backdrop: { hasPhoto: true, mood: 'Diwali evening', leftOutFeatures: ['pool', 'gym'] } });
    for (const word of ['people', 'swimming pool', 'pond', 'gymnasium']) expect(negative).toContain(word);
  });

  it('a pool the Listing has, named in the mood, is not excluded', () => {
    expect(backdropNegativePrompt({ backdrop: { hasPhoto: true, mood: 'Diwali evening by the pool', leftOutFeatures: [] } })).toBe(BACKDROP_NEGATIVE_PROMPT);
  });

  it('a backdrop run gets no default brand colours', async () => {
    const data = await storedPropertyData(body({ mood: 'Diwali evening' }));
    expect(data.agent.brandColors).toEqual([]);
    expect(buildBackdropImagePrompt(data)).not.toMatch(/accent|navy/i);
  });

  it('removing a feature takes its lead-in words too', async () => {
    const data = await storedPropertyData(body({ mood: 'Diwali evening, warm lights, with a swimming pool' }));
    expect(data.backdrop).toMatchObject({ mood: 'Diwali evening, warm lights', leftOutFeatures: ['pool'] });
  });
});

// TC-EDIT-062-15 — owner decisions 2026-12-20: home type, country and visible features from the Listing; no photo.
describe('TC-EDIT-062-15 the scene prompt for a mood', () => {
  const listing = (property: object) => ({ ...LISTING_ROW, record: { ...LISTING_ROW.record, property: { ...LISTING_ROW.record.property, ...property } } });
  const promptsFor = async (property: object, mood = 'Diwali evening') => {
    const data = await storedPropertyData(body({ mood }), listing(property));
    return { data, prompts: [0, 1, 2].map(i => buildBackdropImagePrompt(data, i)) };
  };

  it('fills in the country, home type and visible features, and nothing else', async () => {
    const { data, prompts } = await promptsFor({ type: 'Villa', country: 'IN', features: ['Lush Garden by Skyline', 'Gym', 'Covered parking'] });
    expect(data.backdrop.scene).toEqual({ homeType: 'modern villa', country: 'IN', features: ['garden'] });
    for (const p of prompts) {
      expect(p).toMatch(/^Photorealistic photograph of an Indian home, a modern villa with a garden, with architecture and planting typical of India\. Setting: Diwali evening\./);
      expect(p).not.toMatch(/gym|parking|Skyline|\d/i);
    }
  });

  it.each([['US', 'an American home', 'typical of United States'], ['AE', 'an Emirati home', 'typical of United Arab Emirates']])('country %s', async (country, home, typical) => {
    const { prompts } = await promptsFor({ type: 'Apartment', country });
    expect(prompts[0]).toContain(`${home}, a modern apartment building`);
    expect(prompts[0]).toContain(typical);
  });

  it('no country on the listing → the organization\'s country', async () => {
    expect((await promptsFor({ type: 'Villa', country: '' })).data.backdrop.scene.country).toBe('IN');
  });

  it('each option matches its name: diyas, rangoli, lanterns', async () => {
    const { prompts } = await promptsFor({ type: 'Villa' });
    expect(prompts[0]).toMatch(/clay diya oil lamps line both sides/);
    expect(prompts[1]).toMatch(/circular rangoli/);
    expect(prompts[2]).toMatch(/paper lanterns/);
  });

  it('a mood with no known occasion → three views, no festive decoration', async () => {
    const { prompts } = await promptsFor({ type: 'Villa' }, 'calm misty morning');
    expect(new Set(prompts).size).toBe(3);
    for (const p of prompts) { expect(p).toContain('Setting: calm misty morning.'); expect(p).not.toMatch(/festive|diya/); }
  });

  it('never names what must not appear; a listed pool is shown, not excluded', async () => {
    const without = await promptsFor({ type: 'Villa', features: [] });
    for (const p of without.prompts) expect(p).not.toMatch(/people|pool|text|letters|logo/i);
    expect(backdropNegativePrompt(without.data)).toContain('swimming pool');
    const withPool = await promptsFor({ type: 'Villa', features: ['Swimming pool'] });
    expect(withPool.prompts[0]).toContain('with a pool');
    expect(backdropNegativePrompt(withPool.data)).toBe(BACKDROP_NEGATIVE_PROMPT);
  });

  it.each(['Plot', 'Commercial'])('%s → no home is drawn', async type => {
    expect((await promptsFor({ type })).data.backdrop).not.toHaveProperty('scene');
  });

  it('reads no photo, is audited as showing a home, and the variations say so', async () => {
    const b = build();
    await b.service.generateFromChat(body(), 'user-1', 'org-1');
    await flush();
    expect(b.store.download).not.toHaveBeenCalled();
    expect(b.aiOrchestrator.generateInfographic.mock.calls[0][2].photoReference).toBeUndefined();
    expect(b.audits.open.mock.calls[0][1]).toEqual({ usedListingPhoto: false, showsHome: true, leftOutFeatures: [] });
    const propertyData = { ...b.prisma.infographic.create.mock.calls[0][0].data.propertyData, variations: [{ id: 'v', imageUrl: 'https://media.example/a.jpg' }] };
    (b.prisma as any).aiImageAudit = { findUnique: vi.fn().mockResolvedValue({ id: 'audit-bg-1' }) };
    (b.prisma as any).creditEntry = { findUnique: vi.fn().mockResolvedValue({ credits: -5 }) };
    b.prisma.infographic.findFirst.mockResolvedValue({ id: 'inf-1', organizationId: 'org-1', status: 'completed', imageUrl: 'https://media.example/a.jpg', propertyData });
    expect((await b.service.getVariations(CALLER, 'inf-1'))[0]).toMatchObject({ backdropUsedPhoto: false, backdropShowsHome: true, auditId: 'audit-bg-1' });
  });
});

// TC-EDIT-062-16 — owner decision 2026-12-20: a 4:5 canvas gets a 4:5 image.
describe('TC-EDIT-062-16 a 4:5 canvas', () => {
  it('asks for exactly 4:5 for every option; other canvases as before', async () => {
    const four = await runOrchestrator(await storedPropertyData(body({ shape: '4x5' })));
    expect(four.ideogram.generateImage.mock.calls.map((c: any[]) => c[5].resolution)).toEqual(['896x1120', '896x1120', '896x1120']);
    const other = await runOrchestrator(await storedPropertyData(body()));
    expect(other.ideogram.generateImage.mock.calls[0][5]).not.toHaveProperty('resolution');
  });

  it('accepts no other shape', () => {
    const errors = (shape: unknown) => validateSync(plainToInstance(GenerateFromChatDto, { prompt: 'x', backdrop: { propertyId: 'prop-1', requestId: REQUEST_ID, shape } })).length;
    expect(errors('4x5')).toBe(0);
    expect(errors('896x1120')).toBeGreaterThan(0);
  });
});

// TC-EDIT-062-13 — owner decision 2026-12-19: the agent is asked about a feature the Listing lacks; a yes keeps it.
describe('TC-EDIT-062-13 a feature the agent chose to keep', () => {
  const withPool = (extra: object = {}) => {
    const b = body({ mood: 'Diwali evening with a swimming pool and a gym' }) as any;
    Object.assign(b.backdrop, extra);
    return b as GenerateFromChatDto;
  };

  it('only the accepted feature stays; the other is still left out', async () => {
    const data = await storedPropertyData(withPool({ acceptedFeatures: ['pool'] }));
    expect(data.backdrop).toMatchObject({ addedFeatures: ['pool'], leftOutFeatures: ['gym'] });
    expect(data.backdrop.mood).toContain('swimming pool');
    expect(data.backdrop.mood).not.toContain('gym');
    const negative = backdropNegativePrompt({ backdrop: { ...data.backdrop, hasPhoto: true } });
    expect(negative).not.toContain('pool');
    expect(negative).toContain('gymnasium');
  });

  it('the choice is in the audit, and a no-photo backdrop gets an audit too', async () => {
    const { service, audits } = build({ property: { ...LISTING_ROW, record: { ...LISTING_ROW.record, photos: [] } } });
    await service.generateFromChat(withPool({ acceptedFeatures: ['pool'] }), 'user-1', 'org-1');
    expect(audits.open.mock.calls[0][1]).toEqual({ usedListingPhoto: false, leftOutFeatures: ['gym'], addedFeatures: ['pool'] });
  });

  it('without a yes nothing is added', async () => {
    const data = await storedPropertyData(withPool());
    expect(data.backdrop).not.toHaveProperty('addedFeatures');
    expect(data.backdrop.leftOutFeatures).toEqual(['pool', 'gym']);
  });

  it('an unknown feature name is rejected', () => {
    const check = (acceptedFeatures: unknown) => validateSync(plainToInstance(GenerateFromChatDto, {
      prompt: 'x', backdrop: { propertyId: 'prop-1', requestId: REQUEST_ID, acceptedFeatures } })).length;
    expect(check(['pool'])).toBe(0);
    expect(check(['helipad'])).toBeGreaterThan(0);
  });
});

// TC-EDIT-062-11 — owner decision 3 (2026-12-17): a feature the Listing lacks is removed from the mood AND returned, so
// the agent can be told.
describe('TC-EDIT-062-11 the variations carry the features left out of the mood', () => {
  const variationsOf = async (backdropFields: object) => {
    const b = build();
    (b.prisma as any).aiImageAudit = { findUnique: vi.fn().mockResolvedValue({ id: 'audit-bg-1' }) };
    (b.prisma as any).creditEntry = { findUnique: vi.fn().mockResolvedValue({ credits: -5 }) };
    b.prisma.infographic.findFirst.mockResolvedValue({
      id: 'inf-1', organizationId: 'org-1', status: 'completed', imageUrl: 'https://media.example/a.jpg',
      propertyData: {
        composition: 'background', imageKind: 'backdrop',
        backdrop: { propertyId: 'prop-1', requestId: REQUEST_ID, hasPhoto: true, ...backdropFields },
        variations: [1, 2, 3].map(n => ({ id: `inf-1_var_${n}`, imageUrl: `https://media.example/${n}.jpg`, title: '', description: '' })),
      },
    });
    return b.service.getVariations(CALLER, 'inf-1');
  };

  it('a left-out feature is on every variation', async () => {
    expect((await variationsOf({ leftOutFeatures: ['pool'] })).map(v => v.leftOutFeatures)).toEqual([['pool'], ['pool'], ['pool']]);
  });

  it.each([['nothing left out', { leftOutFeatures: [] }], ['a run stored without the field', {}]])('%s → an empty list', async (_name, fields) => {
    for (const v of await variationsOf(fields)) expect(v.leftOutFeatures).toEqual([]);
  });
});

// US-EDIT-067 AC9 (merged from M-EDIT-15 17fa0ad): a backdrop run inherits the organization scope on status and variations.
describe('backdrop runs are scoped to the caller\'s organization', () => {
  it.each(['getStatus', 'getVariations'] as const)('%s of another organization\'s backdrop → 404, scoped lookup', async (method) => {
    const { service, prisma } = build();
    prisma.infographic.findFirst.mockResolvedValue(null);
    await expect(service[method](CALLER, 'inf-other')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.infographic.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'inf-other', organizationId: 'org-1' } }));
  });
});
