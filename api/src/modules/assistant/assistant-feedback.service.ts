import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { assistantFeedbackRequestSchema, type AssistantFeedbackRequest } from '@shared/assistant';
import { prisma } from '../../database/prisma.client';

export interface FeedbackUser { id: string; organizationId?: string | null }

/**
 * M-EDIT-10 — thumbs feedback on one Assistant run. Only the run's own user can rate it, so a
 * runId from another user or organization reads as not found. A second vote replaces the first.
 */
@Injectable()
export class AssistantFeedbackService {
  async submit(user: FeedbackUser, body: unknown): Promise<Pick<AssistantFeedbackRequest, 'rating' | 'reason'>> {
    const parsed = assistantFeedbackRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const { runId, rating, reason } = parsed.data;
    const run = await prisma.assistantRun.findFirst({
      // BL-55: scoped to the caller. organizationId must also match, so a user who changed org cannot rate old org runs.
      where: { id: runId, userId: user.id, organizationId: user.organizationId ?? null },
      select: { id: true },
    });
    if (!run) throw new NotFoundException('Not found');
    const saved = await prisma.assistantFeedback.upsert({
      where: { runId_userId: { runId, userId: user.id } },
      create: { runId, userId: user.id, rating, reason: reason ?? null },
      update: { rating, reason: reason ?? null },
      select: { rating: true, reason: true },
    });
    return { rating: saved.rating as 'up' | 'down', ...(saved.reason ? { reason: saved.reason as AssistantFeedbackRequest['reason'] } : {}) };
  }
}
