// M-EDIT-10 — server-saved Assistant conversations: private per user, org-scoped (BL-55), size-capped.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException, PayloadTooLargeException } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  infographic: { findFirst: vi.fn() },
  assistantConversation: { findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { AssistantConversationsService } from '../../src/modules/assistant/assistant-conversations.service';

const user = { id: 'user-1', organizationId: 'org-1' };
const ID = 'conv_0123456789';
const thread = { headId: 'a1', messages: [
  { message: { id: 'u1', role: 'user', content: [{ type: 'text', text: 'Make it warmer' }] }, parentId: null },
  { message: { id: 'a1', role: 'assistant', content: [{ type: 'text', text: 'Done' }] }, parentId: 'u1' },
] };
// US-EDIT-054: rows carry the ADR-005 columns (surface, status, leaf, Ask anchor, handoff target).
const row = {
  id: ID, title: 'Make it warmer', designId: 'd1', updatedAt: new Date('2026-12-03T10:00:00Z'), messageCount: 2,
  surface: 'panel', status: 'open', currentLeafId: null, elementId: null, anchorX: null, anchorY: null, continuedInId: null,
};
const rowSummary = {
  id: ID, title: 'Make it warmer', designId: 'd1', updatedAt: '2026-12-03T10:00:00.000Z', messageCount: 2,
  surface: 'panel', status: 'open', currentLeafId: null, anchor: null, continuedInId: null,
};
let service: AssistantConversationsService;
beforeEach(() => {
  vi.resetAllMocks();
  db.infographic.findFirst.mockResolvedValue({ id: 'd1' });
  db.assistantConversation.findUnique.mockResolvedValue(null);
  db.assistantConversation.create.mockResolvedValue(row);
  db.assistantConversation.update.mockResolvedValue(row);
  service = new AssistantConversationsService();
});

describe('AssistantConversationsService', () => {
  it('TC-01 list is scoped to the caller user and org, newest first, optionally per design', async () => {
    db.assistantConversation.findMany.mockResolvedValue([row]);
    await expect(service.list(user, 'd1')).resolves.toEqual([rowSummary]);
    const call = db.assistantConversation.findMany.mock.calls[0][0];
    // US-EDIT-054 AC4: the list is per surface (panel by default), so Asks never appear in the panel history.
    expect(call.where).toEqual({ userId: 'user-1', organizationId: 'org-1', designId: 'd1', surface: 'panel' });
    expect(call.orderBy).toEqual({ updatedAt: 'desc' });
  });

  it('TC-02 save creates with session user and org and the message count', async () => {
    await service.save(user, ID, { designId: 'd1', title: 'Make it warmer', thread });
    expect(db.assistantConversation.create.mock.calls[0][0].data).toMatchObject({ id: ID, userId: 'user-1', organizationId: 'org-1', designId: 'd1', messageCount: 2 });
  });

  it('TC-03 save replaces the caller own conversation', async () => {
    db.assistantConversation.findUnique.mockResolvedValue({ userId: 'user-1', organizationId: 'org-1' });
    await service.save(user, ID, { designId: 'd1', title: 'Renamed', thread });
    expect(db.assistantConversation.update).toHaveBeenCalledTimes(1);
    expect(db.assistantConversation.create).not.toHaveBeenCalled();
  });

  it('TC-04 BL-55: an id owned by another user or org is 404 and nothing is written', async () => {
    for (const owner of [{ userId: 'user-2', organizationId: 'org-1' }, { userId: 'user-1', organizationId: 'org-2' }]) {
      db.assistantConversation.findUnique.mockResolvedValue(owner);
      await expect(service.save(user, ID, { title: 'x', thread })).rejects.toBeInstanceOf(NotFoundException);
    }
    expect(db.assistantConversation.update).not.toHaveBeenCalled();
    expect(db.assistantConversation.create).not.toHaveBeenCalled();
  });

  it('TC-05 a design the caller does not own is 404', async () => {
    db.infographic.findFirst.mockResolvedValue(null);
    await expect(service.save(user, ID, { designId: 'd-other', title: 'x', thread })).rejects.toBeInstanceOf(NotFoundException);
    expect(db.infographic.findFirst.mock.calls[0][0].where).toEqual({ id: 'd-other', userId: 'user-1', aiModel: 'canvas-editor' });
  });

  it('TC-06 rejects bad shapes, extra keys and bad ids', async () => {
    await expect(service.save(user, ID, { title: 'x', thread: { messages: [{ message: { role: 'user' }, parentId: null }] } })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.save(user, ID, { title: 'x', thread, userId: 'user-2' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.save(user, '../etc', { title: 'x', thread })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('TC-07 a thread over 1 MB is refused', async () => {
    const big = { messages: [{ message: { id: 'u1', role: 'user', content: [{ type: 'text', text: 'x'.repeat(1_100_000) }] }, parentId: null }] };
    await expect(service.save(user, ID, { title: 'x', thread: big })).rejects.toBeInstanceOf(PayloadTooLargeException);
  });

  it('TC-08 get, rename and delete are scoped; missing reads as 404', async () => {
    db.assistantConversation.findFirst.mockResolvedValue(null);
    await expect(service.get(user, ID)).rejects.toBeInstanceOf(NotFoundException);
    expect(db.assistantConversation.findFirst.mock.calls[0][0].where).toEqual({ id: ID, userId: 'user-1', organizationId: 'org-1' });
    db.assistantConversation.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.rename(user, ID, { title: 'New' })).rejects.toBeInstanceOf(NotFoundException);
    db.assistantConversation.deleteMany.mockResolvedValue({ count: 0 });
    await expect(service.remove(user, ID)).rejects.toBeInstanceOf(NotFoundException);
    expect(db.assistantConversation.deleteMany.mock.calls[0][0].where).toEqual({ id: ID, userId: 'user-1', organizationId: 'org-1' });
  });
});
