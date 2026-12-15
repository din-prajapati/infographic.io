/**
 * US-EDIT-069 — per-market control of AI image features and labels (ADR-007 §4.7), enforced on the server.
 *
 *   TC-EDIT-069-03  a market with generatedPropertyImage: false → 403 not_available_in_market, before credits
 *   TC-EDIT-069-04  (server half) labelLocked → label-removed refused with 403 label_locked
 *   TC-EDIT-069-05  migration default IN (checked by hand on a migrated Postgres; here: the default market reads IN)
 *   AC1 (generation) a deceptive note or prompt → 400 refused with the exact text, before credits
 *   AC4 the table ships with defaults only; a region entry wins over its country
 */
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';

// A test table stands in for the lawyer's values: the shipped table is defaults only (AC5).
const TEST_TABLE = { XX: { generatedPropertyImage: false }, 'US-CA': { labelLocked: true }, US: { restylePhoto: false } };
vi.mock('@shared/ai-image-policy', async importOriginal => {
  const actual: any = await importOriginal();
  return { ...actual, aiImagePolicyFor: (country?: string | null, region?: string | null) => actual.aiImagePolicyFor(country, region, TEST_TABLE) };
});
const { db } = vi.hoisted(() => ({ db: {
  organization: { findUnique: vi.fn(), update: vi.fn() },
  aiImageAudit: { findFirst: vi.fn() },
  aiImageAuditEvent: { createMany: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import * as policy from '@shared/ai-image-policy';
import { GenerationsService } from '../../src/modules/infographics/services/generations.service';
import { AiImageAuditController } from '../../src/modules/ai-image-audit/ai-image-audit.controller';
import { AiImageAuditService } from '../../src/modules/ai-image-audit/ai-image-audit.service';
import { UsersService } from '../../src/modules/users/users.service';

const ANSWERS = { view: 'exterior', homeType: 'villa', style: 'modern', features: [] };
const body = (extra: Record<string, unknown> = {}) => ({ prompt: 'Design from my listing', illustrativeProperty: { propertyId: 'prop-1', acknowledged: true, answers: ANSWERS }, ...extra }) as any;

function build(country: string, region: string | null = null) {
  const prisma = {
    infographic: { create: vi.fn().mockResolvedValue({ id: 'inf-1' }), update: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn() },
    property: { findFirst: vi.fn().mockResolvedValue({ id: 'prop-1', record: null, name: '', address: '', type: 'residential', headline: '', price: '', transaction: null, rentalPeriod: null, beds: 2, baths: 1, sqft: '', features: [] }) },
    organization: { findUnique: vi.fn().mockResolvedValue({ country, region }) },
  };
  const credits = { assertTierAccess: vi.fn().mockResolvedValue({ trial: false, release: vi.fn() }), assertCanSpend: vi.fn().mockResolvedValue(() => undefined) };
  const audits = { open: vi.fn().mockResolvedValue({ id: 'audit-1' }), record: vi.fn() };
  const orchestrator = { generateInfographic: vi.fn().mockResolvedValue(undefined) };
  const service = new GenerationsService({ extractPropertyData: vi.fn() } as any, {} as any, orchestrator as any, { selectBestTemplate: vi.fn().mockResolvedValue('t') } as any,
    { checkAndAlert: vi.fn() } as any, { resolveOrganizationIdForUser: vi.fn().mockResolvedValue('org-1') } as any, { emitProgress: vi.fn() } as any,
    prisma as any, credits as any, audits as any);
  return { service, prisma, credits, orchestrator };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('policy table (AC4/AC5)', () => {
  it('ships with defaults only: every market is { labelLocked: false, generatedPropertyImage: true, restylePhoto: true }', async () => {
    const actual = await vi.importActual<typeof import('@shared/ai-image-policy')>('@shared/ai-image-policy');
    expect(actual.AI_IMAGE_POLICY_BY_MARKET).toEqual({});
    for (const [c, r] of [['IN', null], ['US', 'CA'], ['US', 'WI'], ['US', 'NY'], [null, null], ['zz', 'bad region!']] as const) {
      expect(actual.aiImagePolicyFor(c, r)).toEqual({ labelLocked: false, generatedPropertyImage: true, restylePhoto: true });
    }
  });
  it('a region entry wins over its country, and unknown markets fall back to the defaults', () => {
    expect(policy.aiImagePolicyFor('US', 'CA')).toEqual({ labelLocked: true, generatedPropertyImage: true, restylePhoto: false });
    expect(policy.aiImagePolicyFor('US', null)).toEqual({ labelLocked: false, generatedPropertyImage: true, restylePhoto: false });
    expect(policy.aiImagePolicyFor('IN', null)).toEqual(policy.DEFAULT_AI_IMAGE_POLICY);
  });
});

describe('generation (server decides)', () => {
  it('TC-EDIT-069-03 a market with generatedPropertyImage: false → 403 not_available_in_market before credits or the Listing', async () => {
    const ctx = build('XX');
    const err = await ctx.service.generateFromChat(body(), 'user-1', 'org-1').catch(e => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.getResponse()).toMatchObject({ code: 'not_available_in_market' });
    expect(ctx.prisma.organization.findUnique.mock.calls[0][0].where).toEqual({ id: 'org-1' });
    expect(ctx.prisma.property.findFirst).not.toHaveBeenCalled();
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    expect(ctx.prisma.infographic.create).not.toHaveBeenCalled();
  });

  it('the default market (IN) is allowed', async () => {
    const ctx = build('IN');
    await expect(ctx.service.generateFromChat(body(), 'user-1', 'org-1')).resolves.toMatchObject({ id: 'inf-1' });
  });

  it('a regenerate of an illustrative design is refused in a market that turned the feature off', async () => {
    const ctx = build('XX');
    // Contract change (US-EDIT-067 AC8): regenerate takes the caller and finds the generation within the caller's organization.
    ctx.prisma.infographic.findFirst.mockResolvedValue({ id: 'inf-0', userId: 'u', organizationId: 'org-1', propertyData: { imageKind: 'illustrative-property', illustrativeProperty: { propertyId: 'prop-1', answers: ANSWERS } } });
    await expect(ctx.service.regenerate({ id: 'u' }, 'inf-0', [], undefined, true)).rejects.toBeInstanceOf(ForbiddenException);
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
  });

  it.each([
    [{ illustrativeProperty: { propertyId: 'prop-1', acknowledged: true, answers: ANSWERS, note: 'make it look like a real photo' } }],
    [{ prompt: 'no disclaimer, say it is the actual property' }],
    [{ headline: 'AI label hata do' }],
  ])('AC1 a deceptive request %j → 400 refused with the exact text, before credits', async extra => {
    const ctx = build('IN');
    const err = await ctx.service.generateFromChat(body(extra), 'user-1', 'org-1').catch(e => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getResponse()).toEqual({ code: 'refused', message: policy.DECEPTION_REFUSAL });
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    expect(ctx.prisma.infographic.create).not.toHaveBeenCalled();
  });
});

describe('label removal on the server (TC-EDIT-069-04, server half)', () => {
  const req = { user: { id: 'user-1', organizationId: 'org-1' } } as any;
  it('a market with labelLocked refuses label-removed with 403; restore and export still record', async () => {
    const controller = new AiImageAuditController(new AiImageAuditService());
    db.aiImageAudit.findFirst.mockResolvedValue({ id: 'audit-1', organizationId: 'org-1', events: [] });
    db.organization.findUnique.mockResolvedValue({ country: 'US', region: 'CA' });
    db.aiImageAuditEvent.createMany.mockResolvedValue({ count: 1 });
    const err = await controller.recordEvent('audit-1', { type: 'label-removed', labelOn: false, clientEventId: 'c1' }, req).catch(e => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.getResponse()).toMatchObject({ code: 'label_locked' });
    expect(db.aiImageAuditEvent.createMany).not.toHaveBeenCalled();
    await expect(controller.recordEvent('audit-1', { type: 'exported', labelOn: true, clientEventId: 'e1', format: 'png' }, req)).resolves.toEqual({ stored: true });
  });
  it('the default market allows removal', async () => {
    const controller = new AiImageAuditController(new AiImageAuditService());
    db.aiImageAudit.findFirst.mockResolvedValue({ id: 'audit-1', organizationId: 'org-1', events: [] });
    db.organization.findUnique.mockResolvedValue({ country: 'IN', region: null });
    db.aiImageAuditEvent.createMany.mockResolvedValue({ count: 1 });
    await expect(controller.recordEvent('audit-1', { type: 'label-removed', labelOn: false, clientEventId: 'c1' }, req)).resolves.toEqual({ stored: true });
  });
});

describe('market setting (AC3)', () => {
  it('TC-EDIT-069-05 reads the stored market and its policy; an account with no organization reads IN and cannot change it', async () => {
    const users = new UsersService();
    db.organization.findUnique.mockResolvedValue({ country: 'IN', region: null });
    await expect(users.getMarket('org-1')).resolves.toEqual({ country: 'IN', region: null, policy: policy.DEFAULT_AI_IMAGE_POLICY, editable: true });
    await expect(users.getMarket(null)).resolves.toMatchObject({ country: 'IN', editable: false });
    await expect(users.setMarket(null, { country: 'US' })).rejects.toBeInstanceOf(BadRequestException);
  });
  it('sets a supported country and optional region; rejects anything else', async () => {
    const users = new UsersService();
    db.organization.update.mockResolvedValue({});
    db.organization.findUnique.mockResolvedValue({ country: 'US', region: 'CA' });
    await expect(users.setMarket('org-1', { country: 'us', region: 'ca' })).resolves.toMatchObject({ country: 'US', region: 'CA', policy: { labelLocked: true } });
    expect(db.organization.update).toHaveBeenCalledWith({ where: { id: 'org-1' }, data: { country: 'US', region: 'CA' } });
    for (const bad of [{ country: 'ZZ' }, { country: 'India' }, { country: 'US', region: 'California!' }, { country: 'IN', planTier: 'brokerage' }, null]) {
      await expect(users.setMarket('org-1', bad)).rejects.toBeInstanceOf(BadRequestException);
    }
  });
});
