// US-EDIT-061 AC4 (ADR-005 retention) — Asks discarded more than 30 days ago are deleted, with their messages by
// cascade. Only discarded Asks match; open, kept and continued Asks and panel conversations never do.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: { assistantConversation: { count: vi.fn(), deleteMany: vi.fn() } } }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { DISCARDED_ASK_RETENTION_DAYS, discardedAskWhere, purgeDiscardedAsks } from '../../src/modules/assistant/assistant-retention';
import { AssistantRetentionService } from '../../src/modules/assistant/assistant-retention.service';

const now = new Date('2026-12-05T03:17:00.000Z');
const cutoff = new Date('2026-11-05T03:17:00.000Z');
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});

describe('purgeDiscardedAsks', () => {
  it('matches only Asks discarded before the 30-day cutoff', () => {
    expect(DISCARDED_ASK_RETENTION_DAYS).toBe(30);
    expect(discardedAskWhere(now)).toEqual({ surface: 'ask', status: 'discarded', updatedAt: { lt: cutoff } });
  });

  it('a dry run counts and deletes nothing', async () => {
    db.assistantConversation.count.mockResolvedValue(4);
    await expect(purgeDiscardedAsks(db, { apply: false, now })).resolves.toEqual({ cutoff: cutoff.toISOString(), matched: 4, deleted: 0 });
    expect(db.assistantConversation.count).toHaveBeenCalledWith({ where: { surface: 'ask', status: 'discarded', updatedAt: { lt: cutoff } } });
    expect(db.assistantConversation.deleteMany).not.toHaveBeenCalled();
  });

  it('--apply deletes them (messages go by cascade)', async () => {
    db.assistantConversation.deleteMany.mockResolvedValue({ count: 3 });
    await expect(purgeDiscardedAsks(db, { apply: true, now })).resolves.toEqual({ cutoff: cutoff.toISOString(), matched: 3, deleted: 3 });
    expect(db.assistantConversation.deleteMany).toHaveBeenCalledWith({ where: { surface: 'ask', status: 'discarded', updatedAt: { lt: cutoff } } });
  });
});

describe('AssistantRetentionService', () => {
  it('runs daily and logs the count only', async () => {
    db.assistantConversation.deleteMany.mockResolvedValue({ count: 2 });
    const log = vi.spyOn(Logger.prototype, 'log');
    await new AssistantRetentionService().purgeDiscardedAsks();
    expect(db.assistantConversation.deleteMany).toHaveBeenCalledWith({ where: expect.objectContaining({ surface: 'ask', status: 'discarded' }) });
    expect(JSON.parse(String(log.mock.calls[0][0]))).toMatchObject({ msg: 'assistant_discarded_asks_purged', deleted: 2 });
  });

  it('a failure is logged, never thrown (the next day retries)', async () => {
    db.assistantConversation.deleteMany.mockRejectedValue(new Error('db down: secret details'));
    const warn = vi.spyOn(Logger.prototype, 'warn');
    await expect(new AssistantRetentionService().purgeDiscardedAsks()).resolves.toBeUndefined();
    expect(String(warn.mock.calls[0][0])).toContain('assistant_discarded_asks_purge_failed');
    expect(String(warn.mock.calls[0][0])).not.toContain('secret');
  });

  it('is scheduled with @Cron at 03:17 UTC daily', async () => {
    const { SCHEDULE_CRON_OPTIONS } = await import('@nestjs/schedule/dist/schedule.constants');
    expect(Reflect.getMetadata(SCHEDULE_CRON_OPTIONS, AssistantRetentionService.prototype.purgeDiscardedAsks)).toMatchObject({ cronTime: '17 3 * * *' });
  });
});
