// US-PAY-126 AC4/AC6 — the generation paths check credits before any provider call and release the reservation when
// the background run ends, whether it succeeds or fails.
import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { GenerationsService } from '../../src/modules/infographics/services/generations.service';
import { OutOfCreditsError } from '../../src/modules/usage/credits.service';
import { AssistantService } from '../../src/modules/assistant/assistant.service';

// Contract change (US-EDIT-067 AC4): generation needs a listing photo or the illustrative choice, and only an
// illustrative-property design can be regenerated without a photo. Contract change (US-EDIT-067 AC7): a regenerate
// sends its own acknowledgement.
const PHOTO = '3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f.jpg';
const ILLUSTRATIVE = { imageKind: 'illustrative-property', illustrativeProperty: { propertyId: 'prop-1', answers: { view: 'exterior', homeType: 'villa', style: 'modern', features: [] } } };
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

function build(opts: { refuse?: boolean; providerFails?: boolean } = {}) {
  const prisma = {
    infographic: {
      create: vi.fn().mockResolvedValue({ id: 'inf-1' }),
      update: vi.fn().mockResolvedValue({}),
      findUnique: vi.fn().mockResolvedValue({ id: 'inf-0', userId: 'u-1', organizationId: 'org-1', propertyData: { ...ILLUSTRATIVE }, aiModel: 'ideogram-4' }),
      // Contract change (US-EDIT-067 AC8): regenerate takes the caller and finds the generation within the caller's organization.
      findFirst: vi.fn().mockResolvedValue({ id: 'inf-0', userId: 'u-1', organizationId: 'org-1', propertyData: { ...ILLUSTRATIVE }, aiModel: 'ideogram-4' }),
    },
    conversation: { findUnique: vi.fn() },
    // Contract change (US-EDIT-069): an illustrative regenerate checks the organization's market first.
    organization: { findUnique: vi.fn().mockResolvedValue({ country: 'IN', region: null }) },
  };
  const extractorService = { extractPropertyData: vi.fn().mockResolvedValue({ extractedData: { address: '12 Sea Road', price: '₹4.2 Cr' } }), getExtraction: vi.fn() };
  const aiOrchestrator = { generateInfographic: opts.providerFails ? vi.fn().mockRejectedValue(new Error('provider')) : vi.fn().mockResolvedValue(undefined) };
  const usageLimitService = { resolveOrganizationIdForUser: vi.fn().mockResolvedValue('org-1') };
  const release = vi.fn();
  // Contract change (US-PAY-128): generation checks the plan for the tier before credits.
  const credits = {
    assertTierAccess: vi.fn().mockResolvedValue({ trial: false, release: vi.fn() }),
    assertCanSpend: opts.refuse
      ? vi.fn().mockRejectedValue(new OutOfCreditsError({ remaining: 4, needed: 10, resetsAt: '2026-12-31T18:30:00.000Z' }))
      : vi.fn().mockResolvedValue(release),
  };
  const service = new GenerationsService(
    extractorService as any, {} as any, aiOrchestrator as any, { selectBestTemplate: vi.fn().mockResolvedValue('tpl-1') } as any,
    { checkAndAlert: vi.fn().mockResolvedValue(undefined) } as any, usageLimitService as any, { emitProgress: vi.fn() } as any,
    prisma as any, credits as any, { open: vi.fn().mockResolvedValue({ id: 'audit-1' }), record: vi.fn().mockResolvedValue(true) } as any,
  );
  return { service, prisma, extractorService, aiOrchestrator, usageLimitService, credits, release };
}

describe('US-PAY-126 generate from chat', () => {
  it('AC4 refuses with 402 out_of_credits before any provider call', async () => {
    const ctx = build({ refuse: true });
    const err = await ctx.service.generateFromChat({ prompt: 'Just listed', photoReference: PHOTO } as any, 'u-1').catch(e => e);
    expect(err).toBeInstanceOf(OutOfCreditsError);
    expect(err.getStatus()).toBe(402);
    expect(ctx.extractorService.extractPropertyData).not.toHaveBeenCalled();
    expect(ctx.aiOrchestrator.generateInfographic).not.toHaveBeenCalled();
    expect(ctx.prisma.infographic.create).not.toHaveBeenCalled();
  });

  it('AC4/AC7 checks 10 credits on the session user\'s organization', async () => {
    const ctx = build();
    await ctx.service.generateFromChat({ prompt: 'Just listed', photoReference: PHOTO } as any, 'u-1');
    expect(ctx.usageLimitService.resolveOrganizationIdForUser).toHaveBeenCalledWith('u-1');
    expect(ctx.credits.assertCanSpend).toHaveBeenCalledWith('org-1', 10);
  });

  it.each([false, true])('AC6 releases the reservation once the run ends (provider fails: %s)', async providerFails => {
    const ctx = build({ providerFails });
    await ctx.service.generateFromChat({ prompt: 'Just listed', photoReference: PHOTO } as any, 'u-1');
    await flush(); await flush();
    expect(ctx.release).toHaveBeenCalled();
  });
});

describe('US-PAY-126 regenerate', () => {
  it('AC4 refuses before creating the new generation', async () => {
    const ctx = build({ refuse: true });
    await expect(ctx.service.regenerate({ id: 'u-1' }, 'inf-0', undefined as any, undefined, true)).rejects.toBeInstanceOf(OutOfCreditsError);
    expect(ctx.prisma.infographic.create).not.toHaveBeenCalled();
    expect(ctx.aiOrchestrator.generateInfographic).not.toHaveBeenCalled();
  });

  it.each([false, true])('AC6 checks 10 credits on the design\'s organization and releases after the run (provider fails: %s)', async providerFails => {
    const ctx = build({ providerFails });
    await ctx.service.regenerate({ id: 'u-1' }, 'inf-0', undefined as any, undefined, true);
    expect(ctx.credits.assertCanSpend).toHaveBeenCalledWith('org-1', 10);
    await flush(); await flush();
    expect(ctx.release).toHaveBeenCalled();
  });
});

// US-PAY-129 AC3 — a paid Assistant action the balance can't cover is refused with 402 before any model call, so the
// editor can show "Out of credits · refills on <date>"; free runs never ask for credits.
describe('US-PAY-129 paid Assistant runs', () => {
  const user = { id: 'u-1', organizationId: 'org-1', planTier: 'FREE' };
  const body = (actionId: string) => ({ request: { kind: 'action', actionId, args: {} }, selection: [], idempotencyKey: 'k1', surface: 'panel' }) as any;
  const build = (refuse: boolean) => {
    const releaseFairUse = vi.fn();
    const fairUse = { admit: vi.fn().mockResolvedValue(releaseFairUse) };
    const credits = { assertCanSpend: refuse
      ? vi.fn().mockRejectedValue(new OutOfCreditsError({ remaining: 0, needed: 5, resetsAt: '2026-12-20T06:00:00.000Z' }))
      : vi.fn().mockResolvedValue(vi.fn()) };
    const llm = { route: vi.fn(), textModel: () => undefined };
    const service = new AssistantService(llm as any, { record: vi.fn() } as any, fairUse as any, credits as any);
    return { service, credits, releaseFairUse, llm };
  };

  it('402 out_of_credits before any model call, and the fair-use hold is released', async () => {
    const ctx = build(true);
    const err = await ctx.service.run({ user: user as any, body: body('generate-background'), signal: new AbortController().signal }).catch(e => e);
    expect(err).toBeInstanceOf(OutOfCreditsError);
    expect(err.getResponse()).toMatchObject({ code: 'out_of_credits', resetsAt: '2026-12-20T06:00:00.000Z' });
    expect(ctx.credits.assertCanSpend).toHaveBeenCalledWith('org-1', 5);
    expect(ctx.releaseFairUse).toHaveBeenCalled();
    expect(ctx.llm.route).not.toHaveBeenCalled();
  });

  it('a free action never asks for credits', async () => {
    const ctx = build(true);
    await ctx.service.run({ user: user as any, body: body('rewrite-text'), signal: new AbortController().signal }).catch(() => undefined);
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
  });
});
