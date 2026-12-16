import { beforeEach, describe, expect, it, vi } from 'vitest';

const { db } = vi.hoisted(() => ({ db: {
  usageRecord: { findMany: vi.fn(), count: vi.fn() },
  organization: { findUnique: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { UsageLimitService } from '../../src/modules/infographics/services/usage-limit.service';
import { UsageAnalyticsService } from '../../src/modules/payments/services/usage-analytics.service';
import { UsageAlertService } from '../../src/modules/infographics/services/usage-alert.service';

describe('US-EDIT-073 provider-spend receipts do not consume generation quota', () => {
  beforeEach(() => { vi.resetAllMocks(); });

  // Contract: a provider-spend receipt with creditsUsed0 counts zero in both
  // quota readers and billing display while the image has not been delivered.
  it.each(['organization', 'user', 'billing'] as const)('%s counts a cost-only receipt as zero', async reader => {
    db.usageRecord.findMany.mockResolvedValue([{ creditsUsed: 0, costUsd: 0.18 }]);
    const limits = new UsageLimitService();
    const result = reader === 'organization'
      ? await limits.getCurrentMonthUsageCount('org-1')
      : reader === 'user'
        ? await limits.getCurrentMonthUsageForUser('user-1', 'org-1')
        : (await new UsageAnalyticsService(db as any).getCurrentMonthUsage('user-1', 'org-1')).count;
    expect(result).toBe(0);
    expect(db.usageRecord.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ organizationId: 'org-1' }),
    }));
  });

  // Contract: completed generations still contribute their exact generation
  // count; cost-only rows never add an extra generation to a mixed month.
  it('preserves completed-design counts alongside zero-credit receipts', async () => {
    db.usageRecord.findMany.mockResolvedValue([{ creditsUsed: 0 }, { creditsUsed: 1 }, { creditsUsed: 2 }]);
    const limits = new UsageLimitService();
    expect(await limits.getCurrentMonthUsageCount('org-1')).toBe(3);
    expect(await limits.getCurrentMonthUsageForUser('user-1', 'org-1')).toBe(3);
    expect(await new UsageAnalyticsService(db as any).getCurrentMonthUsage('user-1', 'org-1')).toEqual({ count: 3 });
  });

  // Contract: usage alerts only count delivered generations; receipts for
  // provider spend on pending/failed designs are excluded by the DB query.
  it('excludes cost-only receipts from usage percentage and alert thresholds', async () => {
    db.organization.findUnique.mockResolvedValue({ planTier: 'free' });
    db.usageRecord.count.mockResolvedValue(0);
    const alerts = new UsageAlertService();
    expect(await alerts.getUsagePercentage('org-1')).toBe(0);
    await alerts.checkAndAlert('org-1');
    expect(db.usageRecord.count).toHaveBeenCalledTimes(2);
    for (const [query] of db.usageRecord.count.mock.calls) {
      expect(query.where).toMatchObject({ organizationId: 'org-1', creditsUsed: { gt: 0 } });
    }
  });
});
