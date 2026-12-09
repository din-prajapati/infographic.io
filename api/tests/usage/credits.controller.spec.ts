// US-PAY-126 AC5/AC7 — GET /usage/credits reads the signed-in user's organization (never a request field), and the old
// quota endpoint returns the same balance in its old designs shape.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { UsageLimitService } from '../../src/modules/infographics/services/usage-limit.service';
import { CreditsController } from '../../src/modules/usage/credits.controller';
import { GenerationsController } from '../../src/modules/infographics/controllers/generations.controller';

const balance = { organizationId: 'org-1', planTier: 'SOLO', granted: 250, used: 37, remaining: 213, cycleStart: 'a', cycleEnd: 'b' };
let credits: { balance: ReturnType<typeof vi.fn> };
let resolve: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.restoreAllMocks();
  credits = { balance: vi.fn().mockResolvedValue(balance) };
  resolve = vi.spyOn(UsageLimitService.prototype, 'resolveOrganizationIdForUser').mockResolvedValue('org-1');
});

describe('US-PAY-126 GET /usage/credits', () => {
  it('AC5 is behind the JWT guard (401 signed out)', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, CreditsController)).toHaveLength(1);
  });

  it('AC7 uses the session user only, ignoring any organization in the request', async () => {
    const c = new CreditsController(credits as any);
    const out = await c.getCredits({ user: { id: 'u-1' }, body: { organizationId: 'org-other' }, query: { organizationId: 'org-other' } } as any);
    expect(resolve).toHaveBeenCalledWith('u-1');
    expect(credits.balance).toHaveBeenCalledWith('org-1');
    expect(out).toEqual(balance);
  });

  it('404 when the user has no organization', async () => {
    resolve.mockRejectedValueOnce(new Error('no org'));
    await expect(new CreditsController(credits as any).getCredits({ user: { id: 'u-1' } } as any)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('US-PAY-126 old quota endpoint', () => {
  // Contract change (US-PAY-126 AC5): the quota is now the credit balance in designs (credits ÷ 10).
  it('AC5 maps the balance to { current, limit, remaining } in designs', async () => {
    const usageLimitService = { resolveOrganizationIdForUser: vi.fn().mockResolvedValue('org-1') };
    const c = new (GenerationsController as any)({}, usageLimitService, credits);
    expect(await c.getUsageQuota({ user: { id: 'u-1' } })).toEqual({ organizationId: 'org-1', planTier: 'SOLO', current: 3, limit: 25, remaining: 21 });
  });

  it('unlimited stays -1', async () => {
    credits.balance.mockResolvedValue({ ...balance, granted: -1, remaining: -1, used: 400 });
    const usageLimitService = { resolveOrganizationIdForUser: vi.fn().mockResolvedValue('org-1') };
    const c = new (GenerationsController as any)({}, usageLimitService, credits);
    expect(await c.getUsageQuota({ user: { id: 'u-1' } })).toMatchObject({ limit: -1, remaining: -1, current: 40 });
  });
});
