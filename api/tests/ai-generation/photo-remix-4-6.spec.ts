/**
 * US-EDIT-075 — Ideogram 4.6 Remix for "Design from my listing" with a photo, behind
 * IDEOGRAM_PHOTO_REMIX_MODEL (default off). All provider calls are mocked: never call Ideogram,
 * not even with dry_run (2026-12-21: a dry_run request to this endpoint was billed 8 images).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn() } }));
vi.mock('fs', async () => ({ readFileSync: vi.fn() }));
// Real logger output is checked for leaks, so it is captured rather than printed.
vi.mock('../../src/common/utils/ai-gen-logger', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/common/utils/ai-gen-logger')>()),
  logGen: vi.fn(),
}));
// The usage ledger uses the module-level prisma client; the orchestrator gets its own mock below.
const { ledgerDb } = vi.hoisted(() => ({ ledgerDb: {
  usageLedger: { createMany: vi.fn() },
  infographic: { findUnique: vi.fn(), update: vi.fn() },
  organization: { findUnique: vi.fn() },
  usageRecord: { upsert: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: ledgerDb }));

import axios from 'axios';
import * as fs from 'fs';
import sharp from 'sharp';
import { HttpException } from '@nestjs/common';
import { logGen } from '../../src/common/utils/ai-gen-logger';
import { IdeogramService } from '../../src/modules/ai-generation/services/ideogram.service';
import { AiOrchestrator } from '../../src/modules/ai-generation/services/ai-orchestrator.service';
import { LayerExtractionService } from '../../src/modules/ai-generation/services/layer-extraction.service';
import { OpenAiService } from '../../src/modules/ai-generation/services/openai.service';
import { getModelCost, getTotalCost } from '../../src/config/ai-models.config';
import {
  PHOTO_REMIX_4_6_IMAGE_WEIGHT,
  PHOTO_REMIX_4_6_MODEL_KEY,
  PHOTO_REMIX_4_6_QUALITY,
  PHOTO_REMIX_4_6_SIZE,
  resolvePhotoRemixModel,
} from '../../src/config/image-generation.config';

const SWITCH = 'IDEOGRAM_PHOTO_REMIX_MODEL';

afterEach(() => {
  delete process.env[SWITCH];
});

describe('US-EDIT-075 T2 — photo remix model switch (AC1)', () => {
  it('TC-EDIT-075-01 defaults to Ideogram 4.0 when the switch is unset', () => {
    delete process.env[SWITCH];
    expect(resolvePhotoRemixModel()).toBe('ideogram-4');
  });

  it('TC-EDIT-075-01 ideogram-4 keeps 4.0', () => {
    expect(resolvePhotoRemixModel({ [SWITCH]: 'ideogram-4' })).toBe('ideogram-4');
  });

  it('TC-EDIT-075-01 ideogram-4-6 turns 4.6 on (from process.env by default)', () => {
    process.env[SWITCH] = 'ideogram-4-6';
    expect(resolvePhotoRemixModel()).toBe('ideogram-4-6');
  });

  it.each(['', 'ideogram-4.6', 'IDEOGRAM-4-6', 'true', ' ideogram-4-6 '])(
    'TC-EDIT-075-01 anything but exactly ideogram-4-6 stays off (%j)',
    (value) => {
      expect(resolvePhotoRemixModel({ [SWITCH]: value })).toBe('ideogram-4');
    },
  );

  it('the 4.6 request constants: no image_weight by default, medium quality, source size', () => {
    expect(PHOTO_REMIX_4_6_IMAGE_WEIGHT).toBeUndefined();
    expect(PHOTO_REMIX_4_6_QUALITY).toBe('medium');
    expect(PHOTO_REMIX_4_6_SIZE).toBe('source');
    expect(PHOTO_REMIX_4_6_MODEL_KEY).toBe('ideogram-4-6-remix');
  });
});

describe('US-EDIT-075 T2 — 4.6 remix price (AC5)', () => {
  it('TC-EDIT-075-09 ideogram-4-6-remix is priced at $0.06 per image (UNVERIFIED)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(getModelCost('ideogram-4-6-remix')).toBe(0.06);
    // A real entry, not the unknown-model fallback.
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

// ─── T3 — the request IdeogramService sends ─────────────────────────────────────────────────────

const PHOTO = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890.jpg';
const PROMPT = 'Same home, new light: warm golden-hour sun on the facade. Keep walls, roof and windows exactly as photographed.';
const URL_46 = 'https://api.ideogram.ai/v2/image/remix/ideogram-4-6';
const URL_40 = 'https://api.ideogram.ai/v1/ideogram-v4/remix';
const OK_46 = {
  data: {
    generation_id: 'gen46-abc', seed: 7,
    data: [{ url: 'https://ideogram.ai/api/images/ephemeral/46.png', resolution: '2048x1152', is_image_safe: true, seed: 7, prompt: PROMPT }],
  },
};

const post = () => axios.post as unknown as ReturnType<typeof vi.fn>;
const sentForm = (call = 0) => post().mock.calls[call][1] as FormData;
const fields = (form: FormData) => [...form.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : '<file>']);
const logged = () => JSON.stringify((logGen as unknown as ReturnType<typeof vi.fn>).mock.calls);

async function landscapeJpeg(): Promise<Buffer> {
  return sharp({ create: { width: 1600, height: 900, channels: 3, background: { r: 110, g: 120, b: 60 } } }).jpeg().toBuffer();
}

describe('US-EDIT-075 T3 — composeWithSourceImage on Ideogram 4.6 (AC2, AC4)', () => {
  let service: IdeogramService;

  beforeEach(async () => {
    vi.clearAllMocks();
    process.env.IDEOGRAM_API_KEY = 'test-key-075';
    (fs.readFileSync as unknown as ReturnType<typeof vi.fn>).mockReturnValue(await landscapeJpeg());
    post().mockResolvedValue(OK_46);
    service = new IdeogramService();
  });

  it('TC-EDIT-075-02 sends one multipart POST to the v2 4.6 endpoint with exactly prompt, image, num_images, size, quality', async () => {
    const url = await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4', 'landscape', 'gen-1', 'ideogram-4-6');

    expect(url).toBe('https://ideogram.ai/api/images/ephemeral/46.png');
    expect(post()).toHaveBeenCalledTimes(1);
    const [calledUrl, form, config] = post().mock.calls[0];
    expect(calledUrl).toBe(URL_46);
    expect(config).toEqual({ headers: { 'Api-Key': 'test-key-075' } }); // axios sets the multipart boundary
    expect(form).toBeInstanceOf(FormData);
    expect(fields(form)).toEqual([
      ['image', '<file>'],
      ['prompt', PROMPT],
      ['num_images', '1'],
      ['size', 'source'],
      ['quality', 'medium'],
    ]);
  });

  it('TC-EDIT-075-02 never sends image_weight, text_prompt, rendering_speed, resolution or magic_prompt', async () => {
    await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4-quality', 'portrait', 'gen-2', 'ideogram-4-6');
    const keys = [...sentForm().keys()];
    for (const absent of ['image_weight', 'text_prompt', 'rendering_speed', 'resolution', 'magic_prompt', 'async', 'dry_run']) {
      expect(keys, absent).not.toContain(absent);
    }
    expect(String(post().mock.calls[0][0])).not.toContain('dry_run');
  });

  it.each([
    ['4x5', 720, 900],
    ['portrait', 506, 900],
    ['square', 900, 900],
  ])('TC-EDIT-075-02 sends the photo cropped to %s', async (orientation, w, h) => {
    await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4', orientation, 'gen-3', 'ideogram-4-6');
    const image = sentForm().get('image') as File;
    const meta = await sharp(Buffer.from(await image.arrayBuffer())).metadata();
    expect([meta.width, meta.height]).toEqual([w, h]);
    expect(image.type).toBe('image/jpeg');
    expect(image.name).toBe(PHOTO);
  });

  it.each([
    ['an empty url', { url: '', is_image_safe: false }],
    ['a null url', { url: null, is_image_safe: false }],
    ['is_image_safe false with a url', { url: 'https://ideogram.ai/x.png', is_image_safe: false }],
  ])('TC-EDIT-075-04 a safety-blocked image (%s) is a failed call, HttpException 422', async (_label, item) => {
    post().mockResolvedValue({ data: { generation_id: 'gen46-unsafe', seed: 3, data: [{ resolution: '2048x1152', seed: 3, prompt: PROMPT, ...item }] } });
    const err = await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4', 'landscape', 'gen-4', 'ideogram-4-6').catch((e) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(422);
    expect(String((err as HttpException).getResponse())).toMatch(/safety check/i);
    expect(logged()).toContain('image:remix:unsafe');
    expect(logged()).toContain('gen46-unsafe');
  });

  it('TC-EDIT-075-04 an empty data[] is a failed call', async () => {
    post().mockResolvedValue({ data: { generation_id: 'gen46-empty', seed: 1, data: [] } });
    await expect(
      service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4', 'landscape', 'gen-5', 'ideogram-4-6'),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it.each([400, 402, 500, 503])('TC-EDIT-075-05 provider %i keeps the existing HttpException (status + provider message)', async (status) => {
    post().mockRejectedValue({ response: { status, data: { message: `upstream ${status}` } }, message: 'Request failed' });
    const err = await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4', 'landscape', 'gen-6', 'ideogram-4-6').catch((e) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(status);
    expect((err as HttpException).getResponse()).toBe(`upstream ${status}`);
  });

  it('TC-EDIT-075-05 a network error without a response is a 500 with the generic message', async () => {
    post().mockRejectedValue(new Error('socket hang up'));
    const err = await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4', 'landscape', 'gen-7', 'ideogram-4-6').catch((e) => e);
    expect((err as HttpException).getStatus()).toBe(500);
    expect((err as HttpException).getResponse()).toBe('Failed to compose image with source photo');
  });

  it('TC-EDIT-075-04 logs carry ids, model and durations — never the prompt', async () => {
    await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4', 'landscape', 'gen-8', 'ideogram-4-6');
    post().mockResolvedValue({ data: { generation_id: 'g', seed: 1, data: [{ url: '', is_image_safe: false, prompt: PROMPT }] } });
    await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4', 'landscape', 'gen-9', 'ideogram-4-6').catch(() => undefined);
    post().mockRejectedValue({ response: { status: 400, data: { message: 'bad' } } });
    await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4', 'landscape', 'gen-10', 'ideogram-4-6').catch(() => undefined);

    const text = logged();
    expect(text).toContain('ideogram-4-6-remix');
    expect(text).toContain('gen46-abc');
    for (const fragment of ['golden-hour', 'Same home', 'facade']) expect(text).not.toContain(fragment);
    const ok = (logGen as unknown as ReturnType<typeof vi.fn>).mock.calls.find(([e]) => e.event === 'image:remix:ok')![0];
    expect(ok).toMatchObject({ generationId: 'gen-8', imageModel: 'ideogram-4-6-remix', providerGenerationId: 'gen46-abc' });
    expect(typeof ok.durationMs).toBe('number');
  });

  it('TC-EDIT-075-02 with no explicit model, the switch decides (env on → 4.6)', async () => {
    process.env.IDEOGRAM_PHOTO_REMIX_MODEL = 'ideogram-4-6';
    await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4', 'landscape', 'gen-11');
    expect(post().mock.calls[0][0]).toBe(URL_46);
  });
});

describe('US-EDIT-075 T3 — composeWithSourceImage stays on Ideogram 4.0 when off (AC3)', () => {
  let service: IdeogramService;

  beforeEach(async () => {
    vi.clearAllMocks();
    process.env.IDEOGRAM_API_KEY = 'test-key-075';
    (fs.readFileSync as unknown as ReturnType<typeof vi.fn>).mockReturnValue(await landscapeJpeg());
    post().mockResolvedValue({ data: { data: [{ url: 'https://cdn.example.com/40.jpg' }] } });
    service = new IdeogramService();
  });

  it.each([
    ['switch unset, no model argument', undefined],
    ['explicit ideogram-4', 'ideogram-4' as const],
  ])('TC-EDIT-075-03 %s: the exact 4.0 request (URL, ordered fields, header)', async (_label, remixModel) => {
    const url = await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4', 'landscape', 'gen-40', remixModel);
    expect(url).toBe('https://cdn.example.com/40.jpg');
    const [calledUrl, form, config] = post().mock.calls[0];
    expect(calledUrl).toBe(URL_40);
    expect(config).toEqual({ headers: { 'Api-Key': 'test-key-075' } });
    expect(fields(form)).toEqual([
      ['image', '<file>'],
      ['text_prompt', PROMPT],
      ['image_weight', '75'],
      ['rendering_speed', 'DEFAULT'],
    ]);
  });

  it('TC-EDIT-075-03 the env value ideogram-4 is 4.0 too', async () => {
    process.env.IDEOGRAM_PHOTO_REMIX_MODEL = 'ideogram-4';
    await service.composeWithSourceImage(PROMPT, PHOTO, 'ideogram-4-turbo', 'landscape', 'gen-41');
    expect(post().mock.calls[0][0]).toBe(URL_40);
    expect(fields(sentForm())).toContainEqual(['rendering_speed', 'TURBO']);
  });
});

// ─── T4 — the orchestrator's photo path passes and bills the model actually used ────────────────

const LISTING = { headline: 'Olive Villa', address: '12 Lake Road', price: 9100000, aiModel: 'ideogram-4', qualityTier: 'standard' };
const PROVIDER_IMG = 'https://ideogram.ai/api/images/ephemeral/out.png';
const ledgerRows = () => ledgerDb.usageLedger.createMany.mock.calls.map((call: any[]) => call[0].data[0]);

function buildOrchestrator() {
  process.env.IDEOGRAM_API_KEY = 'test-key-075';
  const prisma = {
    infographic: {
      findUnique: vi.fn().mockResolvedValue({ id: 'inf-75', organizationId: 'org-1', userId: 'user-1', composedDesigns: null }),
      update: vi.fn().mockResolvedValue({ id: 'inf-75' }),
    },
    organization: { findUnique: vi.fn().mockResolvedValue({ planTier: 'solo' }) },
    usageRecord: { upsert: vi.fn().mockResolvedValue({ id: 'usage-1' }), update: vi.fn().mockResolvedValue({}) },
  };
  const openAi = new OpenAiService() as any;
  openAi.analyzeProperty = vi.fn().mockResolvedValue(LISTING.headline);
  const ideogram = new IdeogramService() as any;
  ideogram.composeWithSourceImage = vi.fn().mockResolvedValue(PROVIDER_IMG);
  ideogram.generateImage = vi.fn().mockResolvedValue(PROVIDER_IMG);
  ideogram.generateImageV4 = vi.fn().mockResolvedValue(PROVIDER_IMG);
  ideogram.convertTextPromptToV4Json = vi.fn().mockResolvedValue(null);
  const orch = new AiOrchestrator(openAi, ideogram, prisma as any, new LayerExtractionService());
  return { orch, prisma, ideogram };
}

describe('US-EDIT-075 T4 — orchestrator photo path (AC2, AC4, AC5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.DEMO_MODE;
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    ledgerDb.infographic.findUnique.mockResolvedValue({ id: 'inf-75', organizationId: 'org-1', userId: 'user-1' });
    ledgerDb.usageLedger.createMany.mockResolvedValue({ count: 1 });
  });

  it('TC-EDIT-075-06 switch on: three calls, three different prompts, each told to use 4.6; spend and ledger record ideogram-4-6-remix', async () => {
    process.env.IDEOGRAM_PHOTO_REMIX_MODEL = 'ideogram-4-6';
    const { orch, prisma, ideogram } = buildOrchestrator();

    await orch.generateInfographic('inf-75', { ...LISTING }, { variations: 3, photoReference: PHOTO });

    const calls = ideogram.composeWithSourceImage.mock.calls;
    expect(calls).toHaveLength(3);
    expect(new Set(calls.map((c: any[]) => c[0])).size).toBe(3);
    expect(calls.map((c: any[]) => c[5])).toEqual(['ideogram-4-6', 'ideogram-4-6', 'ideogram-4-6']);

    const cost = getTotalCost('ideogram-4-6-remix', 3);
    const upserts = prisma.usageRecord.upsert.mock.calls.map((c: any[]) => c[0]);
    expect(upserts[0]).toMatchObject({ create: { aiModel: 'ideogram-4-6-remix', costUsd: cost, creditsUsed: 0 } });
    expect(upserts.at(-1)).toMatchObject({ update: { creditsUsed: 1 } });
    expect(ledgerRows()).toHaveLength(1);
    expect(ledgerRows()[0]).toMatchObject({ model: 'ideogram-4-6-remix', providerCostUsd: cost, outcome: 'ok', providerCalled: true });
  });

  it('TC-EDIT-075-07 switch off: the service is told 4.0 and every record is today\'s model and cost', async () => {
    const { orch, prisma, ideogram } = buildOrchestrator();

    await orch.generateInfographic('inf-75', { ...LISTING }, { variations: 3, photoReference: PHOTO });

    expect(ideogram.composeWithSourceImage.mock.calls.map((c: any[]) => c[5])).toEqual(['ideogram-4', 'ideogram-4', 'ideogram-4']);
    const cost = getTotalCost('ideogram-4', 3);
    expect(prisma.usageRecord.upsert.mock.calls[0][0]).toMatchObject({ create: { aiModel: 'ideogram-4', costUsd: cost } });
    expect(ledgerRows()[0]).toMatchObject({ model: 'ideogram-4', providerCostUsd: cost, outcome: 'ok' });
  });

  it('TC-EDIT-075-08 switch on, one of three images blocked by safety: the run fails with that message; the two received are billed at the 4.6 price', async () => {
    process.env.IDEOGRAM_PHOTO_REMIX_MODEL = 'ideogram-4-6';
    const { orch, prisma, ideogram } = buildOrchestrator();
    ideogram.composeWithSourceImage
      .mockResolvedValueOnce(PROVIDER_IMG)
      .mockRejectedValueOnce(new HttpException('One of the new pictures did not pass the image safety check, so it was not used. Please try again.', 422))
      .mockResolvedValueOnce(PROVIDER_IMG);
    const progress = { emitProgress: vi.fn() };

    await expect(
      orch.generateInfographic('inf-75', { ...LISTING }, { variations: 3, photoReference: PHOTO }, progress),
    ).rejects.toBeInstanceOf(HttpException);

    expect(progress.emitProgress).toHaveBeenCalledWith('inf-75', expect.objectContaining({ status: 'failed', errorMessage: expect.stringMatching(/safety check/) }));
    const cost = getTotalCost('ideogram-4-6-remix', 2);
    expect(prisma.usageRecord.upsert.mock.calls[0][0]).toMatchObject({ create: { aiModel: 'ideogram-4-6-remix', costUsd: cost, creditsUsed: 0 } });
    expect(prisma.usageRecord.upsert.mock.calls.some((c: any[]) => c[0].update?.creditsUsed === 1)).toBe(false);
    expect(ledgerRows()[0]).toMatchObject({ model: 'ideogram-4-6-remix', outcome: 'failed', providerCalled: true, providerCostUsd: cost });
  });

  it('TC-EDIT-075-04 the ledger row holds no listing facts or prompt text', async () => {
    process.env.IDEOGRAM_PHOTO_REMIX_MODEL = 'ideogram-4-6';
    const { orch } = buildOrchestrator();
    await orch.generateInfographic('inf-75', { ...LISTING }, { variations: 3, photoReference: PHOTO });
    const written = JSON.stringify(ledgerRows());
    for (const fact of ['Olive Villa', '12 Lake Road', '9100000']) expect(written).not.toContain(fact);
  });
});
