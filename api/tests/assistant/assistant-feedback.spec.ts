// M-EDIT-10 — thumbs feedback: owner-only, org-scoped (BL-55), one row per user per run.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  assistantRun: { findFirst: vi.fn() },
  assistantFeedback: { upsert: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { AssistantFeedbackService } from '../../src/modules/assistant/assistant-feedback.service';

const user = { id: 'user-1', organizationId: 'org-1' };
let service: AssistantFeedbackService;
beforeEach(() => {
  vi.resetAllMocks();
  db.assistantRun.findFirst.mockResolvedValue({ id: 'run-1' });
  db.assistantFeedback.upsert.mockImplementation(async ({ create }: any) => ({ rating: create.rating, reason: create.reason }));
  service = new AssistantFeedbackService();
});

describe('AssistantFeedbackService', () => {
  it('TC-01 thumbs up upserts one row keyed by run and user', async () => {
    await expect(service.submit(user, { runId: 'run-1', rating: 'up' })).resolves.toEqual({ rating: 'up' });
    const call = db.assistantFeedback.upsert.mock.calls[0][0];
    expect(call.where).toEqual({ runId_userId: { runId: 'run-1', userId: 'user-1' } });
    expect(call.create).toEqual({ runId: 'run-1', userId: 'user-1', rating: 'up', reason: null });
  });

  it('TC-02 thumbs down keeps the fixed reason', async () => {
    await expect(service.submit(user, { runId: 'run-1', rating: 'down', reason: 'wrong-facts' })).resolves.toEqual({ rating: 'down', reason: 'wrong-facts' });
    expect(db.assistantFeedback.upsert.mock.calls[0][0].update).toEqual({ rating: 'down', reason: 'wrong-facts' });
  });

  it('TC-03 BL-55: the run lookup is scoped to the caller user and org', async () => {
    await service.submit(user, { runId: 'run-1', rating: 'up' });
    expect(db.assistantRun.findFirst.mock.calls[0][0].where).toEqual({ id: 'run-1', userId: 'user-1', organizationId: 'org-1' });
  });

  it('TC-04 another user or org run is 404 and writes nothing', async () => {
    db.assistantRun.findFirst.mockResolvedValue(null);
    await expect(service.submit({ id: 'user-2', organizationId: 'org-2' }, { runId: 'run-1', rating: 'up' })).rejects.toBeInstanceOf(NotFoundException);
    expect(db.assistantFeedback.upsert).not.toHaveBeenCalled();
  });

  it.each([
    [{ runId: 'run-1', rating: 'meh' }],
    [{ runId: 'run-1', rating: 'up', reason: 'looks-bad' }],
    [{ runId: 'run-1', rating: 'down', reason: 'free text about 9 Secret Lane' }],
    [{ runId: 'run-1', rating: 'down', comment: 'extra keys are rejected' }],
    [{ rating: 'up' }],
  ])('TC-05 rejects invalid input %j before any lookup', async body => {
    await expect(service.submit(user, body)).rejects.toBeInstanceOf(BadRequestException);
    expect(db.assistantRun.findFirst).not.toHaveBeenCalled();
  });
});
