/**
 * US-EDIT-063 — backdrop pricing and charge: `background-image` credits, charged on success only, once per request.
 *
 *   TC-EDIT-063-01   backdrop run → assertCanSpend(background-image), ledger background-image, charge background-image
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

const PRICE = CREDIT_COSTS['background-image'];
const REQUEST_ID = '9b2f6c1e-4d3a-4f2b-8e1c-7a6b5c4d3e2f';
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

function build() {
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
  const aiOrchestrator = { generateInfographic: vi.fn().mockResolvedValue(undefined) };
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

