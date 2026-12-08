// US-PAY-123 — Controller access control: TC-PAY-123-02.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { UsageCostsController } from '../../src/modules/usage/usage-costs.controller';
import type { UsageCostsService } from '../../src/modules/usage/usage-costs.service';

function makeController(adminIds: string): UsageCostsController {
  vi.stubEnv('OPS_ADMIN_USER_IDS', adminIds);
  const mockService = { aggregate: vi.fn().mockResolvedValue([]) } as unknown as UsageCostsService;
  return new UsageCostsController(mockService);
}

function req(userId: string) {
  return { user: { id: userId } } as any;
}

// ─── TC-PAY-123-02 ────────────────────────────────────────────────────────────
describe('TC-PAY-123-02 access control', () => {
  beforeEach(() => vi.resetAllMocks());

  it('a non-admin signed-in user gets NotFoundException (404)', async () => {
    const ctrl = makeController('admin-user-1');
    await expect(ctrl.getCosts(req('other-user'), '2026-12-01', '2026-12-07', 'tier'))
      .rejects.toThrow(NotFoundException);
  });

  it('an admin user gets the aggregated data (200 path)', async () => {
    const ctrl = makeController('admin-user-1');
    const result = await ctrl.getCosts(req('admin-user-1'), '2026-12-01', '2026-12-07', 'tier');
    expect(Array.isArray(result)).toBe(true);
  });

  it('no admin ids configured → every user gets 404', async () => {
    const ctrl = makeController('');
    await expect(ctrl.getCosts(req('admin-user-1'), '2026-12-01', '2026-12-07', 'day'))
      .rejects.toThrow(NotFoundException);
  });

  it('multiple admin ids — matching one passes, non-matching gets 404', async () => {
    const ctrl = makeController('id-a,id-b, id-c ');
    await expect(ctrl.getCosts(req('id-b'), '2026-12-01', '2026-12-07', 'plan'))
      .resolves.toBeDefined();
    await expect(ctrl.getCosts(req('id-x'), '2026-12-01', '2026-12-07', 'plan'))
      .rejects.toThrow(NotFoundException);
  });

  it('a missing, malformed or reversed range is a 400 for an admin; a non-admin still gets 404 first', async () => {
    const ctrl = makeController('admin-user-1');
    for (const [from, to] of [['', ''], ['2026-12-1', '2026-12-07'], ['2026-12-08', '2026-12-01'], ['2026-13-40', '2026-12-07']]) {
      await expect(ctrl.getCosts(req('admin-user-1'), from, to, 'day')).rejects.toThrow(BadRequestException);
    }
    await expect(ctrl.getCosts(req('other-user'), '', '', 'day')).rejects.toThrow(NotFoundException);
    await expect(ctrl.getCosts(req('admin-user-1'), '2026-12-07', '2026-12-07', 'day')).resolves.toBeDefined();
  });
});
