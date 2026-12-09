import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

// ---------------------------------------------------------------------------
// Mock the prisma singleton BEFORE importing the service.
// UsageLimitService calls `prisma.*` directly (module-level singleton),
// not via constructor injection, so vi.mock is required here.
// ---------------------------------------------------------------------------
const { mockPrisma } = vi.hoisted(() => {
  const mockPrisma = {
    organization: { findUnique: vi.fn(), create: vi.fn() },
    usageRecord: { findMany: vi.fn(), findFirst: vi.fn() },
    user: { findUnique: vi.fn(), update: vi.fn() },
    infographic: { findFirst: vi.fn(), findMany: vi.fn() },
    subscription: { findFirst: vi.fn() },
  };
  return { mockPrisma };
});

vi.mock('../../src/database/prisma.client', () => ({
  prisma: mockPrisma,
}));

import { UsageLimitService } from '../../src/modules/infographics/services/usage-limit.service';

describe('UsageLimitService', () => {
  let service: UsageLimitService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new UsageLimitService();
  });

  it('resolveMonthlyLimit uses organization.monthlyLimit when set', () => {
    expect(service.resolveMonthlyLimit({ planTier: 'free', monthlyLimit: 3 })).toBe(3);
    expect(service.resolveMonthlyLimit({ planTier: 'solo', monthlyLimit: 50 })).toBe(50);
    expect(
      service.resolveMonthlyLimit({ planTier: 'api_enterprise', monthlyLimit: -1 }),
    ).toBe(Infinity);
  });

  // Contract changed in US-PAY-125: the tier fallback is derived from PLAN_CONFIG (credits ÷ 10) — Pro 550 credits → 55,
  // Agency 2,000 → 200 — until US-PAY-126 replaces this quota with the credit balance.
  describe('resolveMonthlyLimit — PRO/AGENCY fallback (US-PAY-102 AC2, TC-PAY-102-02)', () => {
    it('falls through to the PRO tier fallback (55) when org.monthlyLimit is unset', () => {
      expect(service.resolveMonthlyLimit({ planTier: 'pro', monthlyLimit: 0 })).toBe(55);
    });

    it('falls through to the AGENCY tier fallback (200) when org.monthlyLimit is unset', () => {
      expect(service.resolveMonthlyLimit({ planTier: 'agency', monthlyLimit: 0 })).toBe(200);
    });

    it('a retired BROKERAGE organization gets AGENCY\'s fallback', () => {
      expect(service.resolveMonthlyLimit({ planTier: 'brokerage', monthlyLimit: 0 })).toBe(200);
    });
  });

  it('assertCanGenerate throws 403 when at limit', async () => {
    mockPrisma.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      planTier: 'free',
      monthlyLimit: 3,
    });
    mockPrisma.subscription.findFirst.mockResolvedValue(null);
    mockPrisma.usageRecord.findMany.mockResolvedValue([
      { creditsUsed: 1 },
      { creditsUsed: 1 },
      { creditsUsed: 1 },
    ]);

    await expect(service.assertCanGenerate('org-1', 1)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('assertCanGenerate allows when under limit', async () => {
    mockPrisma.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      planTier: 'free',
      monthlyLimit: 3,
    });
    mockPrisma.subscription.findFirst.mockResolvedValue(null);
    mockPrisma.usageRecord.findMany.mockResolvedValue([
      { creditsUsed: 1 },
      { creditsUsed: 1 },
    ]);

    await expect(service.assertCanGenerate('org-1', 1)).resolves.toBeUndefined();
  });

  it('assertCanGenerate allows unlimited enterprise plans', async () => {
    mockPrisma.organization.findUnique.mockResolvedValue({
      id: 'org-ent',
      planTier: 'api_enterprise',
      monthlyLimit: -1,
    });

    await expect(service.assertCanGenerate('org-ent', 1)).resolves.toBeUndefined();
    expect(mockPrisma.usageRecord.findMany).not.toHaveBeenCalled();
  });

  it('resolveOrganizationIdForUser heals from usage history when user org is missing', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ organizationId: null });
    mockPrisma.organization.findUnique.mockResolvedValue(null);
    mockPrisma.usageRecord.findFirst.mockResolvedValue({ organizationId: 'org-historic' });
    mockPrisma.user.update.mockResolvedValue({});

    const orgId = await service.resolveOrganizationIdForUser('user-1');

    expect(orgId).toBe('org-historic');
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { organizationId: 'org-historic' },
    });
  });

  it('resolveOrganizationIdForUser throws NotFoundException when user does not exist', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);

    await expect(service.resolveOrganizationIdForUser('ghost-user')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('getUsageQuotaForUser resolves org before returning quota', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ organizationId: 'org-1' });
    mockPrisma.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      planTier: 'free',
      monthlyLimit: 3,
    });
    mockPrisma.subscription.findFirst.mockResolvedValue(null);
    mockPrisma.usageRecord.findMany.mockResolvedValue([{ creditsUsed: 2 }]);

    const quota = await service.getUsageQuotaForUser('user-1');

    expect(quota.organizationId).toBe('org-1');
    expect(quota.current).toBe(2);
    expect(quota.limit).toBe(3);
  });

  // ===========================================================================
  // US-LAUNCH-015 — editable-design monetization
  // ===========================================================================

  describe('getEffectiveTier — AC1 (same resolver the generate path uses)', () => {
    // -------------------------------------------------------------------
    // The two tests below previously asserted the opposite contract: that a
    // paid org short-circuits without reading subscription status, and that a
    // PENDING subscription grants its paid limits to a FREE org. Both were
    // changed because the *requirement* changed, not to make a failing test
    // pass — the 2026-10-16 production smoke test showed they described a
    // defect. A PAST_DUE subscription kept its full allowance forever because
    // nothing read the status; and the "webhook lag" the PENDING grant covered
    // was measured at 32 hours, with nothing collected for the whole window.
    // -------------------------------------------------------------------

    it('keeps the org tier when the subscription backing it is ACTIVE', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        planTier: 'team',
        monthlyLimit: 200,
      });
      mockPrisma.subscription.findFirst.mockResolvedValue({
        id: 'sub-1',
        status: 'ACTIVE',
        planTier: 'TEAM',
      });

      const result = await service.getEffectiveTier('org-1');

      expect(result.planTier).toBe('team');
    });

    // Grace period. This test previously asserted the opposite — that PAST_DUE
    // dropped straight to FREE. That was changed on a product decision, not to
    // make a failure pass: a failed renewal is usually a card blip that succeeds
    // on retry, and locking a paying customer out between the two costs far more
    // than the few days of plan they get for free. The window ends when the
    // provider sends `subscription.halted`, covered by the next test.
    it('keeps the paid tier while a renewal is still being retried (PAST_DUE)', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        planTier: 'team',
        monthlyLimit: 200,
      });
      mockPrisma.subscription.findFirst.mockResolvedValue({
        id: 'sub-1',
        status: 'PAST_DUE',
        planTier: 'TEAM',
      });

      const result = await service.getEffectiveTier('org-1');

      expect(result.planTier).toBe('team');
      expect(result.monthlyLimit).toBe(200);
    });

    it('withdraws the paid tier once the provider gives up (HALTED ends the grace)', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        planTier: 'team',
        monthlyLimit: 200,
      });
      mockPrisma.subscription.findFirst.mockResolvedValue({
        id: 'sub-1',
        status: 'HALTED',
        planTier: 'TEAM',
      });

      const result = await service.getEffectiveTier('org-1');

      expect(result.planTier).toBe('FREE');
      expect(result.monthlyLimit).toBe(3);
    });

    it.each(['HALTED', 'PAUSED', 'CANCELLED', 'EXPIRED', 'PENDING'])(
      'falls back to FREE when the backing subscription is %s',
      async (status) => {
        mockPrisma.organization.findUnique.mockResolvedValue({
          id: 'org-1',
          planTier: 'solo',
          monthlyLimit: 50,
        });
        mockPrisma.subscription.findFirst.mockResolvedValue({
          id: 'sub-1',
          status,
          planTier: 'SOLO',
        });

        const result = await service.getEffectiveTier('org-1');

        expect(result.planTier).toBe('FREE');
        expect(result.monthlyLimit).toBe(3);
      },
    );

    it('leaves a paid org with no subscription row alone (manually provisioned)', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        planTier: 'brokerage',
        monthlyLimit: 1000,
      });
      mockPrisma.subscription.findFirst.mockResolvedValue(null);

      const result = await service.getEffectiveTier('org-1');

      expect(result.planTier).toBe('brokerage');
      expect(result.monthlyLimit).toBe(1000);
    });

    it('does not grant a PENDING subscription tier to a FREE org', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        planTier: 'free',
        monthlyLimit: 3,
      });
      mockPrisma.subscription.findFirst.mockResolvedValue({
        id: 'sub-1',
        status: 'PENDING',
        planTier: 'SOLO',
      });

      const result = await service.getEffectiveTier('org-1');

      expect(result.planTier).toBe('free');
      expect(result.monthlyLimit).toBe(3);
    });

    it('throws NotFoundException for a missing org', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue(null);

      await expect(service.getEffectiveTier('ghost-org')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('hasUsedEditableTrial — AC1/AC2 (FREE lifetime trial, org-wide)', () => {
    it('returns false when no infographic in the org has ever been composed', async () => {
      mockPrisma.infographic.findMany.mockResolvedValue([
        { composedDesigns: null },
        { composedDesigns: {} },
      ]);

      expect(await service.hasUsedEditableTrial('org-1')).toBe(false);
    });

    it('returns true when ANY infographic in the org has a non-empty composedDesigns cache', async () => {
      mockPrisma.infographic.findMany.mockResolvedValue([
        { composedDesigns: null },
        { composedDesigns: { 'https://cdn/img.jpg': { backgroundUrl: 'x', elements: [] } } },
      ]);

      expect(await service.hasUsedEditableTrial('org-1')).toBe(true);
    });

    it('returns false for an org with no infographics at all', async () => {
      mockPrisma.infographic.findMany.mockResolvedValue([]);

      expect(await service.hasUsedEditableTrial('org-1')).toBe(false);
    });

    it('queries by organizationId — trial state survives logout/re-register of any user in the org (AC2)', async () => {
      mockPrisma.infographic.findMany.mockResolvedValue([]);

      await service.hasUsedEditableTrial('org-42');

      expect(mockPrisma.infographic.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { organizationId: 'org-42' } }),
      );
    });
  });

  // ===========================================================================
  // US-PAY-103 — display-only editable-design remaining count
  // ===========================================================================

  describe('getEditableUsageQuota — display-only remaining count (US-PAY-103)', () => {
    // Contract changed in US-PAY-125: the deprecated editableLimit is derived from credits (Solo 25, Agency 200) until
    // US-PAY-127 charges editable in credits; the counting logic under test is unchanged.
    it('AC1 / TC-PAY-103-01: SOLO org with 3 credit-charged composes this cycle returns 22 remaining', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        planTier: 'solo',
        monthlyLimit: 50,
      });
      mockPrisma.subscription.findFirst.mockResolvedValue(null);
      // Each credit-charged extra compose adds 1 to an existing record's creditsUsed —
      // 3 records at creditsUsed:2 = 3 extra composes charged this cycle.
      mockPrisma.usageRecord.findMany.mockResolvedValue([
        { creditsUsed: 2 },
        { creditsUsed: 2 },
        { creditsUsed: 2 },
      ]);

      const quota = await service.getEditableUsageQuota('org-1');

      expect(quota.editableLimit).toBe(25); // SOLO's editableLimit (US-PAY-125)
      expect(quota.editableUsed).toBe(3);
      expect(quota.editableRemaining).toBe(22);
    });

    it('AC2 / TC-PAY-103-02: FREE org that already used its lifetime trial returns 0 remaining', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-2',
        planTier: 'free',
        monthlyLimit: 3,
      });
      mockPrisma.infographic.findMany.mockResolvedValue([
        { composedDesigns: { 'https://cdn/img.jpg': { backgroundUrl: 'x', elements: [] } } },
      ]);

      const quota = await service.getEditableUsageQuota('org-2');

      expect(quota.editableLimit).toBe(1);
      expect(quota.editableUsed).toBe(1);
      expect(quota.editableRemaining).toBe(0);
    });

    it('AC3 / TC-PAY-103-03: a first (free) compose on a paid tier does NOT decrement the remaining count', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        planTier: 'solo',
        monthlyLimit: 50,
      });
      mockPrisma.subscription.findFirst.mockResolvedValue(null);
      // creditsUsed:1 is the free first compose — the query filters creditsUsed > 1, so this
      // record contributes 0 to editableUsed.
      mockPrisma.usageRecord.findMany.mockResolvedValue([{ creditsUsed: 1 }]);

      const quota = await service.getEditableUsageQuota('org-1');

      expect(quota.editableUsed).toBe(0);
      expect(quota.editableRemaining).toBe(25);
    });

    it('AC4: uses getEffectiveTier() (no caching) — a mid-cycle plan change reflects immediately', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        planTier: 'agency',
        monthlyLimit: 400,
      });
      mockPrisma.subscription.findFirst.mockResolvedValue(null);
      mockPrisma.usageRecord.findMany.mockResolvedValue([]);

      const quota = await service.getEditableUsageQuota('org-1');

      expect(quota.editableLimit).toBe(200); // AGENCY's editableLimit, not a stale prior tier's
    });

    it('AC3 (security): computed from real UsageRecord data, never trusts client-supplied state', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        planTier: 'solo',
        monthlyLimit: 50,
      });
      mockPrisma.subscription.findFirst.mockResolvedValue(null);
      mockPrisma.usageRecord.findMany.mockResolvedValue([]);

      await service.getEditableUsageQuota('org-1');

      expect(mockPrisma.usageRecord.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-1' }) }),
      );
    });
  });

  describe('getEditableUsageQuotaForUser — US-PAY-103', () => {
    it('resolves org before returning the editable quota', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ organizationId: 'org-1' });
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        planTier: 'solo',
        monthlyLimit: 50,
      });
      mockPrisma.subscription.findFirst.mockResolvedValue(null);
      mockPrisma.usageRecord.findMany.mockResolvedValue([]);

      const quota = await service.getEditableUsageQuotaForUser('user-1');

      expect(quota.organizationId).toBe('org-1');
      expect(quota.editableLimit).toBe(25);
    });
  });
});
