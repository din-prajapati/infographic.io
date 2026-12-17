/**
 * US-EDIT-071 — the old POST /infographics/generate never invents a house (ADR-007 §3).
 *
 *   TC-EDIT-071-01  no photo → 422 photo_or_choice_required; no org lookup or create, usage check, template, row, orchestrator
 *   TC-EDIT-071-02  a user with no organization → 422 and no default organization is created
 *   TC-EDIT-071-03  `photos` never reaches the image (T1 finding) → a request with photos gets the same 422
 *   TC-EDIT-071-04  POST /infographics/generations is unchanged (regression: covered by its own specs; spot check here)
 */
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnprocessableEntityException } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  organization: { findUnique: vi.fn(), create: vi.fn() },
  user: { update: vi.fn() },
  infographic: { create: vi.fn(), update: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { InfographicsService } from '../../src/modules/infographics/services/infographics.service';
import { GenerationsService } from '../../src/modules/infographics/services/generations.service';

const dto = (extra: Record<string, unknown> = {}) => ({
  address: '12 Carter Road, Bandra West', price: 42000000, beds: 3, baths: 2, sqft: 1450, propertyType: 'residential',
  agent: { name: 'Anita', brokerage: 'Skyline', phone: '+91 98200 12345', email: 'anita@example.test' }, ...extra,
}) as any;

let orchestrator: { generateInfographic: ReturnType<typeof vi.fn> };
let templates: { selectBestTemplate: ReturnType<typeof vi.fn> };
let usage: { assertCanGenerate: ReturnType<typeof vi.fn> };
let service: InfographicsService;
let logs: string[];
beforeEach(() => {
  vi.resetAllMocks();
  logs = [];
  const capture = (...args: unknown[]) => { logs.push(args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')); };
  vi.spyOn(console, 'log').mockImplementation(capture);
  vi.spyOn(console, 'warn').mockImplementation(capture);
  vi.spyOn(console, 'error').mockImplementation(capture);
  orchestrator = { generateInfographic: vi.fn() };
  templates = { selectBestTemplate: vi.fn() };
  usage = { assertCanGenerate: vi.fn() };
  service = new InfographicsService(orchestrator as any, templates as any, usage as any);
});

function expectNothingTouched() {
  expect(db.organization.findUnique).not.toHaveBeenCalled();
  expect(db.organization.create).not.toHaveBeenCalled();
  expect(db.user.update).not.toHaveBeenCalled();
  expect(usage.assertCanGenerate).not.toHaveBeenCalled();
  expect(templates.selectBestTemplate).not.toHaveBeenCalled();
  expect(db.infographic.create).not.toHaveBeenCalled();
  expect(orchestrator.generateInfographic).not.toHaveBeenCalled();
}

describe('US-EDIT-071 InfographicsService.generate', () => {
  it('TC-EDIT-071-01 no photo → 422 photo_or_choice_required before anything else', async () => {
    const err = await service.generate(dto(), 'user-1', 'org-1').catch(e => e);
    expect(err).toBeInstanceOf(UnprocessableEntityException);
    expect(err.getStatus()).toBe(422);
    expect(err.getResponse()).toMatchObject({ code: 'photo_or_choice_required', message: 'Add a listing photo, or choose to generate an illustrative image' });
    expectNothingTouched();
  });

  it('TC-EDIT-071-02 a user with no organization → 422 and no default organization created', async () => {
    await expect(service.generate(dto(), 'user-2', null)).rejects.toBeInstanceOf(UnprocessableEntityException);
    expectNothingTouched();
  });

  it('TC-EDIT-071-03 photos never reach the image prompt (T1), so a request with photos is refused the same way', async () => {
    await expect(service.generate(dto({ photos: ['https://assets.example.test/front.jpg'] }), 'user-1', 'org-1')).rejects.toBeInstanceOf(UnprocessableEntityException);
    expectNothingTouched();
  });

  it('AC4 the refusal logs ids only, never the request body', async () => {
    await service.generate(dto(), 'user-1', 'org-1').catch(() => undefined);
    const out = logs.join('\n');
    expect(out).toContain('user-1');
    for (const secret of ['Carter Road', '42000000', 'Anita', '98200']) expect(out).not.toContain(secret);
  });
});

describe('TC-EDIT-071-04 POST /infographics/generations is unchanged', () => {
  it('a photo request still starts (the new route keeps its own 422 for no photo and no choice)', async () => {
    const prisma = { infographic: { create: vi.fn().mockResolvedValue({ id: 'inf-1' }), update: vi.fn() }, conversation: { findUnique: vi.fn() } };
    const generations = new GenerationsService(
      { extractPropertyData: vi.fn().mockResolvedValue({ extractedData: { address: '12 Sea Road', price: '₹4.2 Cr' } }) } as any, {} as any,
      { generateInfographic: vi.fn().mockResolvedValue(undefined) } as any, { selectBestTemplate: vi.fn().mockResolvedValue('t') } as any,
      { checkAndAlert: vi.fn() } as any, { resolveOrganizationIdForUser: vi.fn().mockResolvedValue('org-1') } as any, { emitProgress: vi.fn() } as any,
      prisma as any, { assertTierAccess: vi.fn().mockResolvedValue({ trial: false, release: vi.fn() }), assertCanSpend: vi.fn().mockResolvedValue(() => undefined) } as any);
    await expect(generations.generateFromChat({ prompt: '3 BHK', photoReference: '3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f.jpg' } as any, 'user-1', 'org-1')).resolves.toMatchObject({ id: 'inf-1' });
    await expect(generations.generateFromChat({ prompt: '3 BHK' } as any, 'user-1', 'org-1')).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});
