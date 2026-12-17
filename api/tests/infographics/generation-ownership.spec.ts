/**
 * US-EDIT-067 AC9 (owner decision 2026-12-17) — status, variations and compose are scoped to the caller's organization,
 * the same as AC8 regenerate. Another organization's generation reads as missing (404) before any work.
 *
 *   TC-EDIT-067-13  other organization → 404 on GET /:id/status, GET /:id/variations, POST /:id/compose; nothing else runs
 *   TC-EDIT-067-14  same organization → unchanged results
 */
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { GenerationsService } from '../../src/modules/infographics/services/generations.service';
import { GenerationsController } from '../../src/modules/infographics/controllers/generations.controller';

const ROW = {
  id: 'inf-1', organizationId: 'org-1', userId: 'u-1', status: 'completed', imageUrl: 'https://cdn.test/a.png', errorMessage: null, composedDesigns: null,
  propertyData: { composition: 'background', variations: [{ id: 'inf-1_var_1', imageUrl: 'https://cdn.test/a.png', title: 'Variation 1' }] },
};

function build(callerOrg: string, row: unknown = ROW) {
  const prisma = {
    infographic: {
      findFirst: vi.fn(async ({ where }: any) => (row && where.id === 'inf-1' && where.organizationId === (row as any).organizationId ? row : null)),
      findUnique: vi.fn(async () => row),
    },
    aiImageAudit: { findUnique: vi.fn().mockResolvedValue(null) },
  };
  const usageLimitService = {
    resolveOrganizationIdForUser: vi.fn().mockResolvedValue(callerOrg),
    getEffectiveTier: vi.fn().mockResolvedValue({ planTier: 'solo', monthlyLimit: 50 }),
    hasUsedEditableTrial: vi.fn().mockResolvedValue(false),
  };
  const aiOrchestrator = { composeDesignForEdit: vi.fn().mockResolvedValue({ backgroundUrl: 'x', elements: [], extraction: { attempted: true, blocksDetected: 0, matched: 0 } }) };
  const credits = { assertCanSpend: vi.fn().mockResolvedValue(() => undefined) };
  const service = new GenerationsService({} as any, {} as any, aiOrchestrator as any, {} as any, {} as any, usageLimitService as any,
    { emitProgress: vi.fn() } as any, prisma as any, credits as any, { open: vi.fn(), record: vi.fn() } as any);
  return { service, prisma, usageLimitService, aiOrchestrator, credits };
}

beforeEach(() => { vi.spyOn(console, 'log').mockImplementation(() => undefined); vi.spyOn(console, 'error').mockImplementation(() => undefined); });

describe('US-EDIT-067 AC9 generation reads are organization-scoped', () => {
  it('TC-EDIT-067-13 another organization → 404 on status, variations and compose, before any other work', async () => {
    const ctx = build('org-2');
    const intruder = { id: 'intruder' };
    await expect(ctx.service.getStatus(intruder, 'inf-1')).rejects.toBeInstanceOf(NotFoundException);
    await expect(ctx.service.getVariations(intruder, 'inf-1')).rejects.toBeInstanceOf(NotFoundException);
    await expect(ctx.service.getComposedDesign(intruder, 'inf-1', 'https://cdn.test/a.png')).rejects.toBeInstanceOf(NotFoundException);
    for (const call of ctx.prisma.infographic.findFirst.mock.calls) expect(call[0].where).toEqual({ id: 'inf-1', organizationId: 'org-2' });
    expect(ctx.usageLimitService.resolveOrganizationIdForUser).toHaveBeenCalledWith('intruder');
    expect(ctx.prisma.infographic.findUnique).not.toHaveBeenCalled();
    expect(ctx.usageLimitService.getEffectiveTier).not.toHaveBeenCalled();
    expect(ctx.credits.assertCanSpend).not.toHaveBeenCalled();
    expect(ctx.aiOrchestrator.composeDesignForEdit).not.toHaveBeenCalled();
    expect(ctx.prisma.aiImageAudit.findUnique).not.toHaveBeenCalled();
  });

  it('a missing id reads the same 404', async () => {
    const ctx = build('org-1', null);
    await expect(ctx.service.getStatus({ id: 'u-1' }, 'inf-404')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('TC-EDIT-067-14 the same organization → unchanged results', async () => {
    const ctx = build('org-1');
    const member = { id: 'u-2' };
    await expect(ctx.service.getStatus(member, 'inf-1')).resolves.toEqual({ id: 'inf-1', status: 'completed', errorMessage: undefined });
    await expect(ctx.service.getVariations(member, 'inf-1')).resolves.toEqual([expect.objectContaining({ id: 'inf-1_var_1', imageUrl: 'https://cdn.test/a.png', composition: 'background' })]);
    await expect(ctx.service.getComposedDesign(member, 'inf-1', 'https://cdn.test/a.png')).resolves.toMatchObject({ backgroundUrl: 'x' });
    expect(ctx.aiOrchestrator.composeDesignForEdit).toHaveBeenCalledTimes(1);
  });

  it('the controller passes the JWT caller to all three', async () => {
    const service = { getStatus: vi.fn(), getVariations: vi.fn(), getComposedDesign: vi.fn() };
    const controller = new GenerationsController(service as any, {} as any, {} as any);
    const req = { user: { id: 'u-9', organizationId: 'org-9' } };
    await controller.getStatus('inf-1', req);
    await controller.getVariations('inf-1', req);
    await controller.composeDesign('inf-1', { imageUrl: 'https://cdn.test/a.png' }, req);
    expect(service.getStatus).toHaveBeenCalledWith({ id: 'u-9' }, 'inf-1');
    expect(service.getVariations).toHaveBeenCalledWith({ id: 'u-9' }, 'inf-1');
    expect(service.getComposedDesign).toHaveBeenCalledWith({ id: 'u-9' }, 'inf-1', 'https://cdn.test/a.png');
  });
});
