/**
 * US-PAY-119 — quality tiers decide the model on the server (ADR-006 rule 8).
 * The browser's `model` and `variations` are ignored; HD and Ultra are refused while QUALITY_TIERS_ENABLED is false.
 */
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { GenerationsService } from '../../src/modules/infographics/services/generations.service';
import { GenerateFromChatDto } from '../../src/modules/infographics/dto/generate-from-chat.dto';
import { QUALITY_TIER_MODELS } from '../../src/config/quality-tiers.config';
import { ULTRA_ENABLED, availableQualityTiers, QUALITY_TIER_COPY } from '@shared/quality';

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

function build() {
  const prisma = {
    infographic: { create: vi.fn().mockResolvedValue({ id: 'inf-1' }), update: vi.fn().mockResolvedValue({}) },
    conversation: { findUnique: vi.fn() },
  };
  const extractorService = {
    extractPropertyData: vi.fn().mockResolvedValue({ extractedData: { address: '12 Sea Road, Bandra West', price: '₹4.2 Cr', beds: 3, baths: 2 } }),
    getExtraction: vi.fn(),
  };
  const aiOrchestrator = { generateInfographic: vi.fn().mockResolvedValue(undefined) };
  const templatesService = { selectBestTemplate: vi.fn().mockResolvedValue('tpl-1') };
  const usageAlertService = { checkAndAlert: vi.fn().mockResolvedValue(undefined) };
  // Contract change (US-PAY-126): credits replace the monthly design count, so generation resolves the org and asks
  // CreditsService instead of assertCanGenerateForUser. The old mock stays so the "never checked" assertions still bite.
  const usageLimitService = {
    assertCanGenerateForUser: vi.fn().mockResolvedValue('org-1'),
    resolveOrganizationIdForUser: vi.fn().mockResolvedValue('org-1'),
  };
  // Contract change (US-PAY-128): the plan is checked for the tier before credits.
  const credits = { assertCanSpend: vi.fn().mockResolvedValue(() => undefined), assertTierAccess: vi.fn().mockResolvedValue({ trial: false, release: vi.fn() }) };
  const progressGateway = { emitProgress: vi.fn() };
  const service = new GenerationsService(
    extractorService as any, {} as any, aiOrchestrator as any, templatesService as any,
    usageAlertService as any, usageLimitService as any, progressGateway as any, prisma as any, credits as any,
  );
  return { service, prisma, extractorService, aiOrchestrator, usageLimitService, credits };
}

// Contract change (US-EDIT-067 AC4): a request with no listing photo and no illustrative choice is refused with 422,
// so these tier checks send a listing photo.
const dto = (extra: Record<string, unknown> = {}) =>
  ({ prompt: 'Just listed: 3 BHK, 12 Sea Road, Bandra West, ₹4.2 Cr', photoReference: '3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f.jpg', ...extra }) as GenerateFromChatDto;

let ctx: ReturnType<typeof build>;
beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  ctx = build();
});

describe('US-PAY-119 quality tiers', () => {
  // Contract change (US-PAY-128 AC2): Standard and HD are on sale; Ultra stays off until spike US-PAY-124.
  it('ships with Standard and HD on, Ultra off', () => {
    expect(ULTRA_ENABLED).toBe(false);
    expect(availableQualityTiers()).toEqual(['standard', 'hd']);
    expect(availableQualityTiers({ standard: true, hd: true, ultra: true })).toEqual(['standard', 'hd', 'ultra']);
  });

  // Contract changed 2026-12-08: Standard is V4 DEFAULT (`ideogram-4`), not V4 Turbo, so launch text quality matches
  // production until Turbo / Nano Banana pass a real-poster test (EPIC-PAY-06 decisions).
  it('TC-PAY-119-01 Standard generates 3 options on ideogram-4 (V4 Default)', async () => {
    await ctx.service.generateFromChat(dto({ quality: 'standard' }), 'user-1', 'org-1');
    await flush();
    expect(ctx.prisma.infographic.create.mock.calls[0][0].data.aiModel).toBe('ideogram-4');
    const [, propertyData, options] = ctx.aiOrchestrator.generateInfographic.mock.calls[0];
    expect(propertyData).toMatchObject({ aiModel: 'ideogram-4', qualityTier: 'standard' });
    expect(options.variations).toBe(3);
  });

  it('no quality sent means Standard', async () => {
    await ctx.service.generateFromChat(dto(), 'user-1', 'org-1');
    await flush();
    expect(ctx.prisma.infographic.create.mock.calls[0][0].data.aiModel).toBe(QUALITY_TIER_MODELS.standard.model);
  });

  it('TC-PAY-119-02 a legacy model and option count from the browser are ignored', async () => {
    await ctx.service.generateFromChat(dto({ model: 'ideogram-v2', variations: 5 }), 'user-1', 'org-1');
    await flush();
    expect(ctx.prisma.infographic.create.mock.calls[0][0].data.aiModel).toBe('ideogram-4');
    expect(ctx.aiOrchestrator.generateInfographic.mock.calls[0][2].variations).toBe(3);
    // nano-banana-pro was a label for Ideogram; it is ignored the same way.
    await ctx.service.generateFromChat(dto({ model: 'nano-banana-pro' }), 'user-1', 'org-1');
    await flush();
    expect(ctx.prisma.infographic.create.mock.calls[1][0].data.aiModel).toBe('ideogram-4');
  });

  // Contract change (US-PAY-128 AC2): HD is on sale, so only Ultra is still refused as unavailable.
  it.each(['ultra'])('TC-PAY-119-03 %s is refused with quality_unavailable before any provider call', async tier => {
    const err = await ctx.service.generateFromChat(dto({ quality: tier }), 'user-1', 'org-1').catch(e => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getResponse()).toMatchObject({ code: 'quality_unavailable' });
    expect(ctx.usageLimitService.assertCanGenerateForUser).not.toHaveBeenCalled();
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    expect(ctx.extractorService.extractPropertyData).not.toHaveBeenCalled();
    expect(ctx.aiOrchestrator.generateInfographic).not.toHaveBeenCalled();
  });

  it('the request contract accepts only standard | hd | ultra as quality', () => {
    const errors = (body: Record<string, unknown>) => validateSync(plainToInstance(GenerateFromChatDto, { prompt: 'x', ...body })).map(e => e.property);
    expect(errors({ quality: 'standard' })).toEqual([]);
    expect(errors({ quality: 'ultra' })).toEqual([]);
    expect(errors({ quality: 'ideogram-4' })).toContain('quality');
  });

  it('every tier maps to an Ideogram V4 model with 3 options (HD and Ultra share V4 Quality until M-PAY-07), and customer copy names no provider', () => {
    expect(Object.values(QUALITY_TIER_MODELS).map(t => [t.model, t.variations])).toEqual([
      ['ideogram-4', 3], ['ideogram-4-quality', 3], ['ideogram-4-quality', 3],
    ]);
    expect(JSON.stringify(QUALITY_TIER_COPY)).not.toMatch(/ideogram|nano|banana|gemini|openai|gpt/i);
  });
});
