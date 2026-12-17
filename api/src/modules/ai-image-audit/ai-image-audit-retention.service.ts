import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { prisma } from '../../database/prisma.client';

/**
 * US-EDIT-065 AC5 — AI image audit rows older than AI_IMAGE_AUDIT_RETENTION_DAYS (default 1095 = 3 years, to be
 * confirmed by the BL-72 lawyer review) are deleted daily with their events (cascade). Ids and counts only in logs.
 */
export const DEFAULT_AI_IMAGE_AUDIT_RETENTION_DAYS = 1095;
const DAY_MS = 24 * 60 * 60 * 1000;

export function aiImageAuditRetentionDays(raw: string | undefined = process.env.AI_IMAGE_AUDIT_RETENTION_DAYS): number {
  const days = Number(raw);
  return Number.isInteger(days) && days > 0 ? days : DEFAULT_AI_IMAGE_AUDIT_RETENTION_DAYS;
}

@Injectable()
export class AiImageAuditRetentionService {
  private readonly logger = new Logger(AiImageAuditRetentionService.name);

  /** Deletes audit rows created before the retention cutoff. Returns the cutoff and the number deleted. */
  async purge(now: Date = new Date()): Promise<{ cutoff: string; deleted: number }> {
    const cutoff = new Date(now.getTime() - aiImageAuditRetentionDays() * DAY_MS);
    const { count } = await prisma.aiImageAudit.deleteMany({ where: { createdAt: { lt: cutoff } } });
    return { cutoff: cutoff.toISOString(), deleted: count };
  }

  @Cron('41 3 * * *')
  async purgeDaily(): Promise<void> {
    try {
      const report = await this.purge();
      this.logger.log(JSON.stringify({ msg: 'ai_image_audit_purged', deleted: report.deleted, cutoff: report.cutoff }));
    } catch (err) {
      // Retried by the next day's run; logged without any content.
      this.logger.warn(JSON.stringify({ msg: 'ai_image_audit_purge_failed', error: (err as Error)?.name ?? 'Error' }));
    }
  }
}
