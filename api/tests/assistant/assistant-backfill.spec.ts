// US-EDIT-055 AC9 — legacy conversation backfill: dry run by default, idempotent, one transaction per conversation.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import { backfillAssistantMessages } from '../../src/modules/assistant/assistant-backfill';

const thread = { headId: 'a1', messages: [
  { message: { id: 'u1', role: 'user', content: [{ type: 'text', text: 'Make it warmer' }] }, parentId: null },
  { message: { id: 'a1', role: 'assistant', content: [{ type: 'text', text: 'Done' }] }, parentId: 'u1' },
] };
const db = {
  $transaction: vi.fn(),
  assistantConversation: { findMany: vi.fn(), update: vi.fn() },
  assistantMessage: { count: vi.fn(), createMany: vi.fn() },
};

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (fn: (tx: typeof db) => unknown) => fn(db));
  db.assistantConversation.findMany
    .mockResolvedValueOnce([{ id: 'conv_a', thread }, { id: 'conv_b', thread }, { id: 'conv_bad', thread: { messages: 'nope' } }])
    .mockResolvedValueOnce([]);
  db.assistantMessage.count.mockImplementation(async ({ where }: any) => (where.conversationId === 'conv_b' ? 2 : 0));
});

describe('backfillAssistantMessages', () => {
  it('TC-01 a dry run reports what it would do and writes nothing', async () => {
    const report = await backfillAssistantMessages(db as any, { apply: false });
    expect(report).toEqual({ scanned: 3, converted: 1, skipped: 1, invalid: ['conv_bad'] });
    expect(db.assistantMessage.createMany).not.toHaveBeenCalled();
    expect(db.assistantConversation.update).not.toHaveBeenCalled();
    expect(db.assistantConversation.findMany.mock.calls[0][0].where).toEqual({ thread: { not: Prisma.DbNull } });
  });

  it('TC-02 --apply converts legacy threads, clears them and skips conversations that already have rows', async () => {
    const report = await backfillAssistantMessages(db as any, { apply: true });
    expect(report).toEqual({ scanned: 3, converted: 1, skipped: 1, invalid: ['conv_bad'] });
    expect(db.assistantMessage.createMany).toHaveBeenCalledTimes(1);
    expect(db.assistantMessage.createMany.mock.calls[0][0].data.map((row: any) => row.id)).toEqual(['u1', 'a1']);
    expect(db.assistantConversation.update.mock.calls[0][0]).toEqual({ where: { id: 'conv_a' }, data: { thread: Prisma.DbNull, currentLeafId: 'a1', messageCount: 2 } });
  });

  it('TC-03 pages through conversations with a cursor', async () => {
    await backfillAssistantMessages(db as any, { apply: false });
    expect(db.assistantConversation.findMany.mock.calls[1][0]).toMatchObject({ skip: 1, cursor: { id: 'conv_bad' } });
  });
});
