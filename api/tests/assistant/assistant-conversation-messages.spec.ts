// US-EDIT-054 (ADR-005) — messages as rows, panel and Ask conversations, Ask → panel handoff, runs history.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

const { db } = vi.hoisted(() => ({ db: {
  $transaction: vi.fn(),
  infographic: { findFirst: vi.fn() },
  assistantConversation: { findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
  assistantMessage: { count: vi.fn(), createMany: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn() },
  assistantRun: { findFirst: vi.fn(), updateMany: vi.fn(), findMany: vi.fn(), create: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { AssistantConversationsService, threadToMessages } from '../../src/modules/assistant/assistant-conversations.service';

const user = { id: 'user-1', organizationId: 'org-1' };
const ID = 'conv_0123456789';
const ASK = 'ask_0123456789';
const PANEL = 'panel_0123456789';
const at = new Date('2026-12-04T10:00:00Z');
const conv = (extra: Record<string, unknown> = {}) => ({
  id: ID, title: 'New chat', designId: 'd1', updatedAt: at, messageCount: 0,
  surface: 'panel', status: 'open', currentLeafId: null, elementId: null, anchorX: null, anchorY: null, continuedInId: null,
  ...extra,
});
const msg = (id: string, parentId: string | null, extra: Record<string, unknown> = {}) => ({
  id, parentId, role: 'user', parts: [{ type: 'text', text: id }], request: null, runId: null, meta: null, createdAt: at, ...extra,
});
const anchor = { elementId: 'el-headline', x: 120, y: 48 };

let service: AssistantConversationsService;
beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (fn: (tx: typeof db) => unknown) => fn(db));
  db.infographic.findFirst.mockResolvedValue({ id: 'd1' });
  db.assistantConversation.findUnique.mockResolvedValue(null);
  db.assistantConversation.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => conv(data));
  db.assistantConversation.update.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => conv(data));
  db.assistantMessage.count.mockResolvedValue(0);
  db.assistantMessage.findUnique.mockResolvedValue(null);
  db.assistantMessage.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ request: null, meta: null, createdAt: at, ...data }));
  service = new AssistantConversationsService();
});

describe('POST /assistant/conversations — create (AC1, AC8, AC9)', () => {
  it('TC-01 creates a panel conversation with the session user and org and a default title', async () => {
    const result = await service.create(user, { id: ID, designId: 'd1' });
    expect(db.assistantConversation.create.mock.calls[0][0].data).toEqual({ id: ID, userId: 'user-1', organizationId: 'org-1', designId: 'd1', surface: 'panel', title: 'New chat' });
    expect(result).toMatchObject({ id: ID, surface: 'panel', status: 'open', anchor: null });
  });

  it('TC-02 creates an Ask with its anchor', async () => {
    const result = await service.create(user, { id: ASK, designId: 'd1', surface: 'ask', title: 'Headline', anchor });
    expect(db.assistantConversation.create.mock.calls[0][0].data).toMatchObject({ surface: 'ask', elementId: 'el-headline', anchorX: 120, anchorY: 48 });
    expect(result.anchor).toEqual(anchor);
  });

  it('TC-03 an Ask without an anchor or design, or a panel conversation with an anchor, is 400', async () => {
    await expect(service.create(user, { id: ASK, designId: 'd1', surface: 'ask' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.create(user, { id: ASK, surface: 'ask', anchor })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.create(user, { id: ID, designId: 'd1', anchor })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.create(user, { id: ID, userId: 'user-2' })).rejects.toBeInstanceOf(BadRequestException);
    expect(db.assistantConversation.create).not.toHaveBeenCalled();
  });

  // US-EDIT-089: a Studio chat belongs to the person, not to a design.
  it('TC-EDIT-089-01 creates a studio chat without a design, and never with an anchor', async () => {
    const result = await service.create(user, { id: ID, surface: 'studio' });
    expect(db.assistantConversation.create.mock.calls[0][0].data).toMatchObject({ userId: 'user-1', surface: 'studio', title: 'New chat' });
    expect(db.infographic.findFirst).not.toHaveBeenCalled();
    expect(result).toMatchObject({ surface: 'studio', anchor: null });
    await expect(service.create(user, { id: ASK, designId: 'd1', surface: 'studio', anchor })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('TC-EDIT-089-02 lists only the caller’s studio chats', async () => {
    db.assistantConversation.findMany.mockResolvedValue([]);
    await service.list(user, undefined, 'studio');
    expect(db.assistantConversation.findMany.mock.calls[0][0].where).toMatchObject({ userId: 'user-1', surface: 'studio' });
  });

  it('TC-04 repeating an id the caller owns returns it unchanged; another owner is 404', async () => {
    db.assistantConversation.findUnique.mockResolvedValue({ ...conv({ title: 'Kept title' }), userId: 'user-1', organizationId: 'org-1' });
    await expect(service.create(user, { id: ID, designId: 'd1' })).resolves.toMatchObject({ title: 'Kept title' });
    db.assistantConversation.findUnique.mockResolvedValue({ ...conv(), userId: 'user-2', organizationId: 'org-1' });
    await expect(service.create(user, { id: ID, designId: 'd1' })).rejects.toBeInstanceOf(NotFoundException);
    expect(db.assistantConversation.create).not.toHaveBeenCalled();
  });

  it('TC-05 a design the caller does not own is 404', async () => {
    db.infographic.findFirst.mockResolvedValue(null);
    await expect(service.create(user, { id: ASK, designId: 'd-other', surface: 'ask', anchor })).rejects.toBeInstanceOf(NotFoundException);
    expect(db.assistantConversation.create).not.toHaveBeenCalled();
  });
});

describe('POST /assistant/conversations/:id/messages — append (AC2, AC8, AC9, AC10)', () => {
  beforeEach(() => db.assistantConversation.findFirst.mockResolvedValue({ id: ID, thread: null, currentLeafId: 'u1' }));

  it('TC-06 appends, moves the leaf and counts the message; the conversation lookup is scoped', async () => {
    db.assistantMessage.findUnique.mockImplementation(async ({ where }: any) => where.conversationId_id.id === 'u1' ? { id: 'u1' } : null);
    db.assistantMessage.count.mockResolvedValue(1);
    const saved = await service.appendMessage(user, ID, { id: 'a1', parentId: 'u1', role: 'assistant', parts: [{ type: 'text', text: 'Done' }] });
    expect(db.assistantConversation.findFirst.mock.calls[0][0].where).toEqual({ id: ID, userId: 'user-1', organizationId: 'org-1' });
    expect(db.assistantMessage.create.mock.calls[0][0].data).toMatchObject({ conversationId: ID, id: 'a1', parentId: 'u1', role: 'assistant' });
    expect(db.assistantConversation.update.mock.calls[0][0]).toEqual({ where: { id: ID }, data: { messageCount: 2, currentLeafId: 'a1' } });
    expect(saved).toMatchObject({ id: 'a1', parentId: 'u1', role: 'assistant', parts: [{ type: 'text', text: 'Done' }], createdAt: at.toISOString() });
  });

  it('TC-07 the same message id again returns the stored message and writes nothing', async () => {
    db.assistantMessage.findUnique.mockResolvedValue(msg('u2', null));
    await expect(service.appendMessage(user, ID, { id: 'u2', parentId: null, role: 'user', parts: [] })).resolves.toMatchObject({ id: 'u2' });
    expect(db.assistantMessage.create).not.toHaveBeenCalled();
    expect(db.assistantConversation.update).not.toHaveBeenCalled();
  });

  it('TC-08 a race on the same id returns what the winner stored', async () => {
    db.$transaction.mockRejectedValueOnce(Object.assign(new Error('unique'), { code: 'P2002' }));
    db.assistantMessage.findUnique.mockResolvedValue(msg('u2', null));
    await expect(service.appendMessage(user, ID, { id: 'u2', parentId: null, role: 'user', parts: [] })).resolves.toMatchObject({ id: 'u2' });
  });

  it('TC-09 a parent that is not in the conversation is 400', async () => {
    await expect(service.appendMessage(user, ID, { id: 'a1', parentId: 'ghost', role: 'assistant', parts: [] })).rejects.toBeInstanceOf(BadRequestException);
    expect(db.assistantMessage.create).not.toHaveBeenCalled();
  });

  it('TC-10 links a run the caller owns, only when the run has no conversation yet', async () => {
    db.assistantRun.findFirst.mockResolvedValue({ id: 'run-1' });
    await service.appendMessage(user, ID, { id: 'a1', parentId: null, role: 'assistant', parts: [], runId: 'run-1' });
    expect(db.assistantRun.findFirst.mock.calls[0][0].where).toEqual({ id: 'run-1', userId: 'user-1' });
    expect(db.assistantRun.updateMany.mock.calls[0][0]).toEqual({ where: { id: 'run-1', userId: 'user-1', conversationId: null }, data: { conversationId: ID } });
  });

  it('TC-11 a run the caller does not own is 404 and nothing is written', async () => {
    db.assistantRun.findFirst.mockResolvedValue(null);
    await expect(service.appendMessage(user, ID, { id: 'a1', parentId: null, role: 'assistant', parts: [], runId: 'run-x' })).rejects.toBeInstanceOf(NotFoundException);
    expect(db.assistantMessage.create).not.toHaveBeenCalled();
  });

  it('TC-12 BL-55: another user or org conversation is 404', async () => {
    db.assistantConversation.findFirst.mockResolvedValue(null);
    await expect(service.appendMessage(user, ID, { id: 'u1', parentId: null, role: 'user', parts: [] })).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.appendMessage(user, '../x', { id: 'u1', parentId: null, role: 'user', parts: [] })).rejects.toBeInstanceOf(NotFoundException);
    expect(db.assistantMessage.create).not.toHaveBeenCalled();
  });

  it('TC-13 bad shapes are 400, an oversized message 413, a full conversation 409', async () => {
    await expect(service.appendMessage(user, ID, { id: 'u1', parentId: null, role: 'robot', parts: [] })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.appendMessage(user, ID, { id: 'bad id', parentId: null, role: 'user', parts: [] })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.appendMessage(user, ID, { id: 'u1', parentId: null, role: 'user', parts: [], extra: 1 })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.appendMessage(user, ID, { id: 'u1', parentId: null, role: 'user', parts: [{ type: 'text', text: 'x'.repeat(300_000) }] })).rejects.toBeInstanceOf(PayloadTooLargeException);
    db.assistantMessage.count.mockResolvedValue(400);
    await expect(service.appendMessage(user, ID, { id: 'u1', parentId: null, role: 'user', parts: [] })).rejects.toBeInstanceOf(ConflictException);
    expect(db.assistantMessage.create).not.toHaveBeenCalled();
  });

  it('TC-14 the first append to a legacy conversation converts its thread into rows and clears it', async () => {
    const thread = { headId: 'a1', messages: [
      { message: { id: 'u1', role: 'user', content: [{ type: 'text', text: 'Make it warmer' }], createdAt: '2026-12-03T10:00:00Z' }, parentId: null },
      { message: { id: 'a1', role: 'assistant', content: [{ type: 'text', text: 'Done' }] }, parentId: 'u1' },
    ] };
    db.assistantConversation.findFirst.mockResolvedValue({ id: ID, thread, currentLeafId: null });
    db.assistantMessage.findUnique.mockImplementation(async ({ where }: any) => where.conversationId_id.id === 'a1' ? { id: 'a1' } : null);
    await service.appendMessage(user, ID, { id: 'u2', parentId: 'a1', role: 'user', parts: [{ type: 'text', text: 'Shorter' }] });
    const rows = db.assistantMessage.createMany.mock.calls[0][0].data;
    expect(rows.map((r: any) => [r.id, r.parentId, r.role])).toEqual([['u1', null, 'user'], ['a1', 'u1', 'assistant']]);
    expect(rows[0].parts).toEqual([{ type: 'text', text: 'Make it warmer' }]);
    expect(rows[0].meta).toEqual({ legacy: { createdAt: '2026-12-03T10:00:00Z' } });
    expect(rows[1].createdAt.getTime()).toBeGreaterThan(rows[0].createdAt.getTime());
    expect(db.assistantConversation.update.mock.calls[0][0].data).toEqual({ messageCount: 3, currentLeafId: 'u2', thread: Prisma.DbNull });
  });
});

describe('GET /assistant/conversations/:id — detail (AC3)', () => {
  it('TC-15 returns messages in order and no thread when messages exist', async () => {
    db.assistantConversation.findFirst.mockResolvedValue({ ...conv({ currentLeafId: 'a1' }), thread: null, messages: [msg('u1', null), msg('a1', 'u1', { role: 'assistant' })] });
    const detail = await service.get(user, ID);
    expect(detail.messages.map(m => m.id)).toEqual(['u1', 'a1']);
    expect(detail.currentLeafId).toBe('a1');
    expect(detail).not.toHaveProperty('thread');
    expect(db.assistantConversation.findFirst.mock.calls[0][0].select.messages).toMatchObject({ orderBy: { createdAt: 'asc' } });
  });

  it('TC-16 a legacy conversation with no messages also returns its thread', async () => {
    const thread = { headId: null, messages: [] };
    db.assistantConversation.findFirst.mockResolvedValue({ ...conv(), thread, messages: [] });
    await expect(service.get(user, ID)).resolves.toMatchObject({ messages: [], thread });
  });
});

describe('GET /assistant/conversations — list (AC4)', () => {
  it('TC-17 filters by the requested surface; an unknown surface is 400', async () => {
    db.assistantConversation.findMany.mockResolvedValue([conv({ id: ASK, surface: 'ask', elementId: 'el-headline', anchorX: 120, anchorY: 48 })]);
    const asks = await service.list(user, 'd1', 'ask');
    expect(db.assistantConversation.findMany.mock.calls[0][0].where).toEqual({ userId: 'user-1', organizationId: 'org-1', designId: 'd1', surface: 'ask' });
    expect(asks[0].anchor).toEqual(anchor);
    await expect(service.list(user, 'd1', 'email')).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('PATCH /assistant/conversations/:id (AC5, AC9)', () => {
  it('TC-18 a title-only patch still renames a panel conversation', async () => {
    db.assistantConversation.findFirst.mockResolvedValue({ surface: 'panel', status: 'open' });
    await expect(service.patch(user, ID, { title: 'Sold version' })).resolves.toMatchObject({ title: 'Sold version' });
    expect(db.assistantConversation.update.mock.calls[0][0]).toMatchObject({ where: { id: ID }, data: { title: 'Sold version' } });
  });

  it('TC-19 an Ask can be kept, moved and pointed at another branch', async () => {
    db.assistantConversation.findFirst.mockResolvedValue({ surface: 'ask', status: 'open' });
    db.assistantMessage.findUnique.mockResolvedValue({ id: 'a2' });
    await service.patch(user, ASK, { status: 'kept', currentLeafId: 'a2', anchor: { elementId: 'el-price', x: 10, y: 20 } });
    expect(db.assistantConversation.update.mock.calls[0][0].data).toEqual({ status: 'kept', currentLeafId: 'a2', elementId: 'el-price', anchorX: 10, anchorY: 20 });
  });

  it('TC-20 refuses continued status, panel status, unknown leaves, a continued Ask and empty bodies', async () => {
    db.assistantConversation.findFirst.mockResolvedValue({ surface: 'ask', status: 'open' });
    await expect(service.patch(user, ASK, { status: 'continued' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.patch(user, ASK, {})).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.patch(user, ASK, { currentLeafId: 'ghost' })).rejects.toBeInstanceOf(BadRequestException);
    db.assistantConversation.findFirst.mockResolvedValue({ surface: 'panel', status: 'open' });
    await expect(service.patch(user, ID, { status: 'kept' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.patch(user, ID, { anchor })).rejects.toBeInstanceOf(BadRequestException);
    db.assistantConversation.findFirst.mockResolvedValue({ surface: 'ask', status: 'continued' });
    await expect(service.patch(user, ASK, { status: 'kept' })).rejects.toBeInstanceOf(ConflictException);
    expect(db.assistantConversation.update).not.toHaveBeenCalled();
  });
});

describe('POST /assistant/conversations/:id/continue — Ask → panel handoff (AC6, AC8, AC9)', () => {
  const ask = conv({ id: ASK, title: 'Headline', surface: 'ask', currentLeafId: 'a2', elementId: 'el-headline', anchorX: 120, anchorY: 48 });
  // u1 → a1 → u2 → a2 is the current branch; a1b is an abandoned sibling and must not be copied.
  const askMessages = [msg('u1', null), msg('a1', 'u1', { role: 'assistant', runId: 'run-1' }), msg('a1b', 'u1', { role: 'assistant' }), msg('u2', 'a1'), msg('a2', 'u2', { role: 'assistant', runId: 'run-2' })];

  beforeEach(() => {
    db.assistantConversation.findFirst.mockResolvedValue(ask);
    db.assistantMessage.findMany.mockResolvedValue(askMessages);
  });

  it('TC-21 creates the panel conversation, copies the current branch with new ids, marks the Ask continued', async () => {
    const result = await service.continueInPanel(user, ASK, { targetId: PANEL });
    expect(db.assistantConversation.create.mock.calls[0][0].data).toEqual({ id: PANEL, userId: 'user-1', organizationId: 'org-1', designId: 'd1', surface: 'panel', title: 'Headline' });
    const rows = db.assistantMessage.createMany.mock.calls[0][0].data;
    expect(rows.map((r: any) => r.meta.from)).toEqual(['u1', 'a1', 'u2', 'a2']);
    expect(rows.every((r: any) => r.conversationId === PANEL && r.id.startsWith('ho_') && r.meta.fromConversationId === ASK)).toBe(true);
    expect(rows[0].parentId).toBeNull();
    for (let i = 1; i < rows.length; i += 1) expect(rows[i].parentId).toBe(rows[i - 1].id);
    expect(rows.map((r: any) => r.runId)).toEqual([null, 'run-1', null, 'run-2']);
    expect(db.assistantConversation.update.mock.calls[0][0]).toMatchObject({ where: { id: PANEL }, data: { messageCount: 4, currentLeafId: rows[3].id } });
    expect(db.assistantConversation.update.mock.calls[1][0]).toEqual({ where: { id: ASK }, data: { status: 'continued', continuedInId: PANEL } });
    expect(db.assistantRun.create).not.toHaveBeenCalled();
    expect(result).toMatchObject({ surface: 'panel', messageCount: 4 });
  });

  it('TC-22 reusing a panel conversation appends after its current leaf', async () => {
    db.assistantConversation.findUnique.mockResolvedValue({ ...conv({ id: PANEL, currentLeafId: 'p9', messageCount: 9 }), userId: 'user-1', organizationId: 'org-1', thread: null });
    db.assistantMessage.count.mockResolvedValue(9);
    await service.continueInPanel(user, ASK, { targetId: PANEL });
    expect(db.assistantConversation.create).not.toHaveBeenCalled();
    const rows = db.assistantMessage.createMany.mock.calls[0][0].data;
    expect(rows[0].parentId).toBe('p9');
    expect(db.assistantConversation.update.mock.calls[0][0].data.messageCount).toBe(13);
  });

  it('TC-23 calling again with the same target returns it without copying twice', async () => {
    db.assistantConversation.findFirst
      .mockResolvedValueOnce({ ...ask, status: 'continued', continuedInId: PANEL })
      .mockResolvedValueOnce(conv({ id: PANEL, messageCount: 4 }));
    await expect(service.continueInPanel(user, ASK, { targetId: PANEL })).resolves.toMatchObject({ id: PANEL, messageCount: 4 });
    expect(db.assistantMessage.createMany).not.toHaveBeenCalled();
    expect(db.assistantConversation.update).not.toHaveBeenCalled();
  });

  it('TC-24 refuses a different target after continuing, a panel source, a foreign target and another design', async () => {
    db.assistantConversation.findFirst.mockResolvedValueOnce({ ...ask, status: 'continued', continuedInId: 'panel_other0000' });
    await expect(service.continueInPanel(user, ASK, { targetId: PANEL })).rejects.toBeInstanceOf(ConflictException);
    db.assistantConversation.findFirst.mockResolvedValueOnce(conv());
    await expect(service.continueInPanel(user, ID, { targetId: PANEL })).rejects.toBeInstanceOf(ConflictException);
    db.assistantConversation.findUnique.mockResolvedValueOnce({ ...conv({ id: PANEL }), userId: 'user-2', organizationId: 'org-1', thread: null });
    await expect(service.continueInPanel(user, ASK, { targetId: PANEL })).rejects.toBeInstanceOf(NotFoundException);
    db.assistantConversation.findUnique.mockResolvedValueOnce({ ...conv({ id: PANEL, designId: 'd2' }), userId: 'user-1', organizationId: 'org-1', thread: null });
    await expect(service.continueInPanel(user, ASK, { targetId: PANEL })).rejects.toBeInstanceOf(ConflictException);
    await expect(service.continueInPanel(user, ASK, { targetId: ASK })).rejects.toBeInstanceOf(ConflictException);
    expect(db.assistantMessage.createMany).not.toHaveBeenCalled();
  });

  it('TC-25 BL-55: another user or org Ask is 404', async () => {
    db.assistantConversation.findFirst.mockResolvedValue(null);
    await expect(service.continueInPanel(user, ASK, { targetId: PANEL })).rejects.toBeInstanceOf(NotFoundException);
    expect(db.assistantConversation.findFirst.mock.calls[0][0].where).toEqual({ id: ASK, userId: 'user-1', organizationId: 'org-1' });
  });
});

describe('PUT /assistant/conversations/:id — legacy save guard (AC10)', () => {
  const thread = { headId: null, messages: [] };
  it('TC-26 is refused once the conversation has messages, and for an Ask', async () => {
    db.assistantConversation.findUnique.mockResolvedValue({ userId: 'user-1', organizationId: 'org-1', surface: 'panel', _count: { messages: 3 } });
    await expect(service.save(user, ID, { title: 'x', thread })).rejects.toBeInstanceOf(ConflictException);
    db.assistantConversation.findUnique.mockResolvedValue({ userId: 'user-1', organizationId: 'org-1', surface: 'ask', _count: { messages: 0 } });
    await expect(service.save(user, ID, { title: 'x', thread })).rejects.toBeInstanceOf(ConflictException);
    expect(db.assistantConversation.update).not.toHaveBeenCalled();
  });

  it('TC-27 still replaces a legacy panel conversation without messages', async () => {
    db.assistantConversation.findUnique.mockResolvedValue({ userId: 'user-1', organizationId: 'org-1', surface: 'panel', _count: { messages: 0 } });
    await service.save(user, ID, { title: 'x', thread });
    expect(db.assistantConversation.update).toHaveBeenCalledTimes(1);
  });
});

describe('GET /assistant/runs — runs history (AC7)', () => {
  it('TC-28 lists the caller runs for one design, newest first, capped, scoped', async () => {
    db.assistantRun.findMany.mockResolvedValue([{ id: 'run-1', surface: 'quick-edit', requestKind: 'action', actionId: 'rewrite-text', skillId: null, elementId: 'el-headline', variant: null, decision: null, outcome: 'ok', credits: 0, createdAt: at }]);
    const runs = await service.listRuns(user, 'd1', 'quick-edit');
    const call = db.assistantRun.findMany.mock.calls[0][0];
    expect(call.where).toEqual({ userId: 'user-1', organizationId: 'org-1', designId: 'd1', surface: 'quick-edit' });
    expect(call.orderBy).toEqual({ createdAt: 'desc' });
    expect(call.take).toBe(100);
    expect(Object.keys(call.select)).not.toContain('idempotencyKey');
    expect(runs).toEqual([{ id: 'run-1', surface: 'quick-edit', requestKind: 'action', actionId: 'rewrite-text', skillId: null, elementId: 'el-headline', variant: null, decision: null, outcome: 'ok', credits: 0, createdAt: at.toISOString() }]);
  });

  it('TC-29 needs a design and a known surface', async () => {
    await expect(service.listRuns(user, undefined)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.listRuns(user, 'd1', 'studio')).rejects.toBeInstanceOf(BadRequestException);
    expect(db.assistantRun.findMany).not.toHaveBeenCalled();
  });
});

describe('threadToMessages (shared with the backfill script)', () => {
  it('TC-30 keeps the head as leaf, or falls back to the last message when the head is unknown', () => {
    const thread = { headId: 'ghost', messages: [{ message: { id: 'u1', role: 'user' as const }, parentId: null }] };
    const { rows, leaf } = threadToMessages(thread, ID, at);
    expect(leaf).toBe('u1');
    expect(rows[0]).toMatchObject({ conversationId: ID, id: 'u1', parts: [], meta: undefined });
  });
});

describe('US-EDIT-055 — quick-edit decisions and local presets', () => {
  it('TC-31 records kept or discarded on the caller own quick-edit run only', async () => {
    db.assistantRun.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.decideRun(user, 'run-1', { decision: 'kept' })).resolves.toEqual({ decision: 'kept' });
    expect(db.assistantRun.updateMany.mock.calls[0][0]).toEqual({ where: { id: 'run-1', userId: 'user-1', organizationId: 'org-1', surface: 'quick-edit' }, data: { decision: 'kept' } });
    db.assistantRun.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.decideRun(user, 'run-x', { decision: 'discarded' })).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.decideRun(user, 'run-1', { decision: 'maybe' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('TC-32 records a browser preset as a free, finished quick-edit run with its decision', async () => {
    db.assistantRun.findFirst.mockResolvedValue(null);
    db.assistantRun.create.mockImplementation(async ({ data }: any) => ({ id: 'run-9', skillId: null, ...data, createdAt: at }));
    const item = await service.recordLocalRun(user, { designId: 'd1', elementId: 'el-photo', variant: 'brighten', decision: 'kept', idempotencyKey: 'local-1' });
    expect(db.assistantRun.create.mock.calls[0][0].data).toMatchObject({
      userId: 'user-1', organizationId: 'org-1', designId: 'd1', surface: 'quick-edit', requestKind: 'local', actionId: 'photo-adjust',
      elementId: 'el-photo', variant: 'brighten', decision: 'kept', outcome: 'ok', credits: 0, idempotencyKey: 'local-1',
    });
    expect(item).toMatchObject({ id: 'run-9', variant: 'brighten', decision: 'kept', createdAt: at.toISOString() });
  });

  it('US-EDIT-058 records Bolder and Lighter as text presets with no photo action', async () => {
    db.assistantRun.findFirst.mockResolvedValue(null);
    db.assistantRun.create.mockImplementation(async ({ data }: any) => ({ id: 'run-10', skillId: null, ...data, createdAt: at }));
    for (const variant of ['bolder', 'lighter']) {
      await service.recordLocalRun(user, { designId: 'd1', elementId: 'el-price', variant, decision: 'discarded', idempotencyKey: `local-${variant}` });
    }
    expect(db.assistantRun.create.mock.calls.map((call: any) => [call[0].data.variant, call[0].data.actionId, call[0].data.credits]))
      .toEqual([['bolder', null, 0], ['lighter', null, 0]]);
  });

  it('TC-33 a repeated key returns the first record; typed text, unknown presets and foreign designs are refused', async () => {
    db.assistantRun.findFirst.mockResolvedValue({ id: 'run-9', surface: 'quick-edit', requestKind: 'local', actionId: null, skillId: null, elementId: 'el-h', variant: 'fit', decision: 'kept', outcome: 'ok', credits: 0, createdAt: at });
    await expect(service.recordLocalRun(user, { designId: 'd1', elementId: 'el-h', variant: 'fit', decision: 'kept', idempotencyKey: 'local-1' })).resolves.toMatchObject({ id: 'run-9' });
    expect(db.assistantRun.create).not.toHaveBeenCalled();
    await expect(service.recordLocalRun(user, { designId: 'd1', elementId: 'el-h', variant: 'make it calmer', decision: 'kept', idempotencyKey: 'k' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.recordLocalRun(user, { designId: 'd1', elementId: 'el-h', variant: 'fit', decision: 'kept', idempotencyKey: 'k', text: 'x' })).rejects.toBeInstanceOf(BadRequestException);
    db.infographic.findFirst.mockResolvedValue(null);
    await expect(service.recordLocalRun(user, { designId: 'd-other', elementId: 'el-h', variant: 'fit', decision: 'kept', idempotencyKey: 'k2' })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('TC-34 an appended message keeps its client meta', async () => {
    db.assistantConversation.findFirst.mockResolvedValue({ id: ID, thread: null, currentLeafId: null });
    await service.appendMessage(user, ID, { id: 'u1', parentId: null, role: 'user', parts: [], meta: { message: { createdAt: '2026-12-04T10:00:00Z' } } });
    expect(db.assistantMessage.create.mock.calls[0][0].data.meta).toEqual({ message: { createdAt: '2026-12-04T10:00:00Z' } });
  });
});
