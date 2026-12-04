import { Prisma, type PrismaClient } from '@prisma/client';
import { assistantThreadSchema } from '@shared/assistant';
import { threadToMessages } from './assistant-conversations.service';

export interface BackfillReport { scanned: number; converted: number; skipped: number; invalid: string[] }

const BATCH = 100;

/**
 * ADR-005 backfill (US-EDIT-055): converts legacy conversations (a `thread` blob and no message rows) into
 * AssistantMessage rows. Dry run unless `apply` is true. Idempotent: a conversation that already has rows is skipped,
 * and each conversion runs in its own transaction. Logs ids and counts only, never message content.
 */
export async function backfillAssistantMessages(db: PrismaClient, { apply }: { apply: boolean }): Promise<BackfillReport> {
  const report: BackfillReport = { scanned: 0, converted: 0, skipped: 0, invalid: [] };
  let cursor: string | undefined;
  for (;;) {
    const rows = await db.assistantConversation.findMany({
      where: { thread: { not: Prisma.DbNull } },
      orderBy: { id: 'asc' },
      take: BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: { id: true, thread: true },
    });
    if (rows.length === 0) break;
    cursor = rows[rows.length - 1].id;
    for (const row of rows) {
      report.scanned += 1;
      const thread = assistantThreadSchema.safeParse(row.thread);
      if (!thread.success) { report.invalid.push(row.id); continue; }
      if (!apply) {
        const existing = await db.assistantMessage.count({ where: { conversationId: row.id } });
        if (existing > 0) report.skipped += 1; else report.converted += 1;
        continue;
      }
      const done = await db.$transaction(async tx => {
        if (await tx.assistantMessage.count({ where: { conversationId: row.id } }) > 0) return false;
        const { rows: messages, leaf } = threadToMessages(thread.data, row.id, new Date());
        if (messages.length) await tx.assistantMessage.createMany({ data: messages });
        await tx.assistantConversation.update({
          where: { id: row.id },
          data: { thread: Prisma.DbNull, currentLeafId: leaf, messageCount: messages.length },
        });
        return true;
      });
      if (done) report.converted += 1; else report.skipped += 1;
    }
  }
  return report;
}
