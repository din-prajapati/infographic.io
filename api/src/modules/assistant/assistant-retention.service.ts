import { errorLogFields } from '../../common/utils/log-privacy';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { prisma } from '../../database/prisma.client';
import { purgeDiscardedAsks } from './assistant-retention';

/** US-EDIT-061 (ADR-005 retention): deletes Asks discarded more than 30 days ago. Daily at 03:17 UTC. */
@Injectable()
export class AssistantRetentionService {
  private readonly logger = new Logger(AssistantRetentionService.name);

  @Cron('17 3 * * *')
  async purgeDiscardedAsks(): Promise<void> {
    try {
      const report = await purgeDiscardedAsks(prisma, { apply: true });
      this.logger.log(JSON.stringify({ msg: 'assistant_discarded_asks_purged', deleted: report.deleted, cutoff: report.cutoff }));
    } catch (err) {
      // Retried by the next day's run; the failure is logged without any content.
      this.logger.warn(JSON.stringify({ msg: 'assistant_discarded_asks_purge_failed', ...errorLogFields(err) }));
    }
  }
}
