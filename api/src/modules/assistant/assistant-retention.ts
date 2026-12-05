import type { Prisma } from '@prisma/client';

/**
 * ADR-005 retention (US-EDIT-061): an Ask that was discarded more than 30 days ago is deleted, with its messages
 * (cascade). Discarding stamps `updatedAt`, which is why it reads as "discarded at". Open, kept and continued Asks and
 * panel conversations are never matched. Shared by the daily job and `npm run assistant:purge-discarded-asks`.
 */
export const DISCARDED_ASK_RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

interface RetentionDb {
  assistantConversation: {
    count(args: { where: Prisma.AssistantConversationWhereInput }): Promise<number>;
    deleteMany(args: { where: Prisma.AssistantConversationWhereInput }): Promise<{ count: number }>;
  };
}
export interface PurgeReport { cutoff: string; matched: number; deleted: number }

export function discardedAskWhere(now: Date): Prisma.AssistantConversationWhereInput {
  return { surface: 'ask', status: 'discarded', updatedAt: { lt: new Date(now.getTime() - DISCARDED_ASK_RETENTION_DAYS * DAY_MS) } };
}

/** Counts (dry run) or deletes the Asks past retention. Ids and counts only; never content. */
export async function purgeDiscardedAsks(db: RetentionDb, { apply, now = new Date() }: { apply: boolean; now?: Date }): Promise<PurgeReport> {
  const where = discardedAskWhere(now);
  const cutoff = (where.updatedAt as { lt: Date }).lt.toISOString();
  if (!apply) return { cutoff, matched: await db.assistantConversation.count({ where }), deleted: 0 };
  const { count } = await db.assistantConversation.deleteMany({ where });
  return { cutoff, matched: count, deleted: count };
}
