// US-EDIT-059 AC10 (ADR-005 rule 5): deleting a design deletes the caller's Asks on it; messages go by cascade.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  infographic: { findFirst: vi.fn(), delete: vi.fn() },
  assistantConversation: { deleteMany: vi.fn() },
  $transaction: vi.fn(),
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { DesignsService } from '../../src/modules/designs/services/designs.service';

beforeEach(() => {
  vi.resetAllMocks();
  db.infographic.delete.mockReturnValue('delete-design');
  db.assistantConversation.deleteMany.mockReturnValue('delete-asks');
  db.$transaction.mockResolvedValue([{ count: 2 }, {}]);
});

describe('DesignsService.delete', () => {
  it('deletes the caller\'s Asks of that design together with the design', async () => {
    db.infographic.findFirst.mockResolvedValue({ id: 'd1' });
    await expect(new DesignsService().delete('d1', 'user-1')).resolves.toEqual({ success: true });
    expect(db.assistantConversation.deleteMany).toHaveBeenCalledWith({ where: { designId: 'd1', userId: 'user-1', surface: 'ask' } });
    expect(db.infographic.delete).toHaveBeenCalledWith({ where: { id: 'd1' } });
    expect(db.$transaction).toHaveBeenCalledWith(['delete-asks', 'delete-design']);
  });

  it('a design the caller does not own deletes nothing', async () => {
    db.infographic.findFirst.mockResolvedValue(null);
    await expect(new DesignsService().delete('d1', 'user-2')).rejects.toBeInstanceOf(NotFoundException);
    expect(db.assistantConversation.deleteMany).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
