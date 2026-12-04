// M-EDIT-10 — every Assistant run writes one AssistantRun row and streams {type:'meta', runId} first.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger, NotFoundException } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  property: { findFirst: vi.fn() },
  infographic: { findFirst: vi.fn() },
  assistantRun: { create: vi.fn(), update: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { assistantEventSchema, type AssistantEvent } from '@shared/assistant';
import { AssistantService } from '../../src/modules/assistant/assistant.service';

const user = { id: 'user-1', organizationId: 'org-1' };
const action = (extra: Record<string, unknown> = {}) =>
  ({ request: { kind: 'action', actionId: 'design-ideas', args: {} }, selection: [], idempotencyKey: 'k1', surface: 'panel', ...extra }) as any;
const message = (text: string) => ({ request: { kind: 'message', text }, selection: [], idempotencyKey: 'k2', surface: 'panel' }) as any;
async function collect(events: AsyncIterable<AssistantEvent>) { const out: AssistantEvent[] = []; for await (const e of events) out.push(e); return out; }

let llm: { route: ReturnType<typeof vi.fn>; streamText: ReturnType<typeof vi.fn> };
let service: AssistantService;
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  llm = { route: vi.fn(), streamText: vi.fn() };
  db.infographic.findFirst.mockResolvedValue({ id: 'd1', propertyData: null });
  db.assistantRun.create.mockResolvedValue({ id: 'run-1' });
  db.assistantRun.update.mockResolvedValue({});
  service = new AssistantService(llm as any);
});
const run = (body: any, who: any = user) => service.run({ user: who, body, signal: new AbortController().signal });

describe('AssistantRun record', () => {
  it('TC-01 writes one row with the caller user and org, and streams meta first', async () => {
    const events = await collect(await run(action({ designId: 'd1' })));
    expect(events[0]).toEqual({ type: 'meta', runId: 'run-1' });
    expect(assistantEventSchema.safeParse(events[0]).success).toBe(true);
    expect(db.assistantRun.create).toHaveBeenCalledTimes(1);
    expect(db.assistantRun.create.mock.calls[0][0].data).toEqual({
      userId: 'user-1', organizationId: 'org-1', designId: 'd1', surface: 'panel', requestKind: 'action', actionId: 'design-ideas', skillId: null, idempotencyKey: 'k1',
    });
  });

  it('TC-02 BL-55 org scoping: user and org come from the session, never from the body', async () => {
    await collect(await run(action({ userId: 'someone-else', organizationId: 'org-2' }), { id: 'user-9', organizationId: null }));
    const data = db.assistantRun.create.mock.calls[0][0].data;
    expect(data.userId).toBe('user-9');
    expect(data.organizationId).toBeNull();
  });

  it('TC-03 stores ids and outcome only, never the request text', async () => {
    llm.route.mockResolvedValue({ type: 'question', text: 'Which one?' });
    await collect(await run(message('make the headline about 9 Secret Lane')));
    const written = JSON.stringify([db.assistantRun.create.mock.calls, db.assistantRun.update.mock.calls]);
    expect(written).not.toContain('Secret Lane');
    expect(db.assistantRun.update.mock.calls[0][0]).toMatchObject({ where: { id: 'run-1' }, data: { outcome: 'question', credits: 0 } });
    expect(typeof db.assistantRun.update.mock.calls[0][0].data.latencyMs).toBe('number');
  });

  it('TC-04 a failed record write still answers, without meta', async () => {
    db.assistantRun.create.mockRejectedValue(new Error('db down'));
    llm.route.mockResolvedValue({ type: 'question', text: 'Which one?' });
    const events = await collect(await run(message('hello')));
    expect(events.map(e => e.type)).toEqual(['step', 'question', 'done']);
    expect(db.assistantRun.update).not.toHaveBeenCalled();
  });

  it('TC-05 a design the caller does not own is a 404 and records nothing', async () => {
    db.infographic.findFirst.mockResolvedValue(null);
    await expect(run(action({ designId: 'not-mine' }))).rejects.toBeInstanceOf(NotFoundException);
    expect(db.assistantRun.create).not.toHaveBeenCalled();
  });

  // US-EDIT-054 AC7 (ADR-005 rule 2): a quick edit on exactly one element records it for History.
  it('TC-06 a quick edit on one selected element records elementId; other runs do not', async () => {
    const headline = { id: 'el-headline', type: 'text' };
    const body = { id: 'el-body', type: 'text' };
    await collect(await run(action({ designId: 'd1', surface: 'quick-edit', selection: [headline] })));
    await collect(await run(action({ designId: 'd1', surface: 'quick-edit', selection: [headline, body] })));
    await collect(await run(action({ designId: 'd1', surface: 'panel', selection: [headline] })));
    const written = db.assistantRun.create.mock.calls.map(call => call[0].data);
    expect(written[0].elementId).toBe('el-headline');
    expect(written[1]).not.toHaveProperty('elementId');
    expect(written[2]).not.toHaveProperty('elementId');
  });

  // US-EDIT-055 AC7: a quick edit records its preset from the fixed list, never typed text.
  it('TC-07 a quick-edit preset records its variant; typed changes and panel runs record none', async () => {
    const headline = { id: 'el-headline', type: 'text' };
    const rewrite = (args: Record<string, unknown>) => ({ request: { kind: 'action', actionId: 'design-ideas', args }, selection: [headline], idempotencyKey: 'k3', surface: 'quick-edit', designId: 'd1' }) as any;
    const tone = { ...rewrite({}), request: { kind: 'action', actionId: 'rewrite-text', args: { tone: 'translate:हिन्दी' } } };
    const typed = { ...rewrite({}), request: { kind: 'message', text: 'Make it calmer' } };
    for (const body of [tone, typed, { ...tone, surface: 'panel' }]) {
      try { await collect(await run(body)); } catch { /* the run's own result does not matter here */ }
    }
    const written = db.assistantRun.create.mock.calls.map(call => call[0].data);
    expect(written[0].variant).toBe('translate:हिन्दी');
    expect(written[1]).not.toHaveProperty('variant');
    expect(written[2]).not.toHaveProperty('variant');
    expect(JSON.stringify(written)).not.toContain('calmer');
  });
});

