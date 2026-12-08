// US-PAY-117 — every finished Assistant run and every local preset writes one usage-ledger row (ADR-006).
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  property: { findFirst: vi.fn() },
  infographic: { findFirst: vi.fn() },
  assistantRun: { create: vi.fn(), update: vi.fn(), findFirst: vi.fn() },
  usageLedger: { createMany: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import type { AssistantEvent } from '@shared/assistant';
import { AssistantService } from '../../src/modules/assistant/assistant.service';
import { AssistantConversationsService } from '../../src/modules/assistant/assistant-conversations.service';
import { LLM_MODELS } from '../../src/config/ai-models.config';

const user = { id: 'user-1', organizationId: 'org-1', planTier: 'pro' };
const message = (text: string, extra: Record<string, unknown> = {}) =>
  ({ request: { kind: 'message', text }, selection: [], idempotencyKey: 'k-msg', surface: 'quick-edit', ...extra }) as any;
const action = (extra: Record<string, unknown> = {}) =>
  ({ request: { kind: 'action', actionId: 'design-ideas', args: {} }, selection: [], idempotencyKey: 'k-act', surface: 'panel', ...extra }) as any;
async function collect(events: AsyncIterable<AssistantEvent>) { const out: AssistantEvent[] = []; for await (const e of events) out.push(e); return out; }
const ledgerRows = () => db.usageLedger.createMany.mock.calls.map((call: any[]) => call[0].data[0]);

let llm: { route: ReturnType<typeof vi.fn>; streamText: ReturnType<typeof vi.fn>; textModel: ReturnType<typeof vi.fn> };
let service: AssistantService;
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  llm = { route: vi.fn(), streamText: vi.fn(), textModel: vi.fn(() => ({ provider: 'openai', model: 'gpt-4o' })) };
  db.infographic.findFirst.mockResolvedValue({ id: 'd1', propertyData: null });
  db.assistantRun.create.mockResolvedValue({ id: 'run-1' });
  db.assistantRun.update.mockResolvedValue({});
  db.usageLedger.createMany.mockResolvedValue({ count: 1 });
  service = new AssistantService(llm as any);
});
const run = (body: any) => service.run({ user, body, signal: new AbortController().signal });

describe('Assistant runs → usage ledger', () => {
  it('TC-PAY-117-01 a quick edit that called the model writes one row with provider, model and cost', async () => {
    llm.route.mockResolvedValue({ type: 'question', text: 'Which part?' });
    await collect(await run(message('shorter please', { designId: 'd1' })));
    expect(db.usageLedger.createMany).toHaveBeenCalledTimes(1);
    expect(ledgerRows()[0]).toMatchObject({
      userId: 'user-1', organizationId: 'org-1', designId: 'd1', source: 'assistant', surface: 'quick-edit',
      outcome: 'question', providerCalled: true, provider: 'openai', model: 'gpt-4o', credits: 0,
      providerCostUsd: LLM_MODELS['gpt-4o'].costPerRequest, runId: 'run-1', idempotencyKey: 'k-msg',
    });
    expect(ledgerRows()[0].providerCostUsd).toBeGreaterThan(0);
    expect(typeof ledgerRows()[0].latencyMs).toBe('number');
  });

  it('TC-PAY-117-06 a run that never reached a model records providerCalled false and no cost', async () => {
    await collect(await run(action({ designId: 'd1' })));
    expect(llm.route).not.toHaveBeenCalled();
    expect(ledgerRows()[0]).toMatchObject({ source: 'assistant', surface: 'panel', actionId: 'design-ideas', providerCalled: false, provider: null, model: null, providerCostUsd: 0 });
  });

  it('TC-PAY-117-04 no ledger field contains the typed request text', async () => {
    llm.route.mockResolvedValue({ type: 'refusal', text: 'I can only change wording here.' });
    await collect(await run(message('SECRET-PROMPT about 9 Hidden Lane')));
    const written = JSON.stringify(ledgerRows());
    expect(written).not.toContain('SECRET-PROMPT');
    expect(written).not.toContain('Hidden Lane');
  });

  it('TC-PAY-117-05 a failed ledger write still answers the run and logs usage_ledger_write_failed', async () => {
    db.usageLedger.createMany.mockRejectedValue(new Error('db down'));
    llm.route.mockResolvedValue({ type: 'question', text: 'Which one?' });
    const events = await collect(await run(message('hello')));
    expect(events.map(e => e.type)).toEqual(['meta', 'step', 'question', 'done']);
    expect(warn.mock.calls.map(call => JSON.parse(String(call[0])).msg)).toContain('usage_ledger_write_failed');
  });

  it('a run with no AssistantRun id is still metered, keyed on the client idempotency key', async () => {
    db.assistantRun.create.mockRejectedValue(new Error('db down'));
    llm.route.mockResolvedValue({ type: 'question', text: 'Which one?' });
    await collect(await run(message('hello')));
    expect(ledgerRows()[0]).toMatchObject({ runId: null, idempotencyKey: 'k-msg', providerCalled: true });
  });

  it('organization and user come from the session, never from the body', async () => {
    await collect(await run(action({ userId: 'someone-else', organizationId: 'org-2' })));
    expect(ledgerRows()[0]).toMatchObject({ userId: 'user-1', organizationId: 'org-1' });
  });
});

describe('local presets → usage ledger', () => {
  it('TC-PAY-117-02 a recorded preset writes a free, zero-cost row with no provider call', async () => {
    const conversations = new AssistantConversationsService();
    db.assistantRun.findFirst.mockResolvedValue(null);
    db.assistantRun.create.mockImplementation(async ({ data }: any) => ({ id: 'run-9', skillId: null, ...data, createdAt: new Date() }));
    await conversations.recordLocalRun(user, { designId: 'd1', elementId: 'el-h', variant: 'bolder', decision: 'kept', idempotencyKey: 'local-1' });
    expect(ledgerRows()).toEqual([expect.objectContaining({
      userId: 'user-1', organizationId: 'org-1', designId: 'd1', source: 'local', surface: 'quick-edit',
      outcome: 'ok', providerCalled: false, credits: 0, providerCostUsd: 0, runId: 'run-9', idempotencyKey: 'local-1',
    })]);
  });

  it('a repeated preset key returns the first record and writes no second row', async () => {
    const conversations = new AssistantConversationsService();
    db.assistantRun.findFirst.mockResolvedValue({ id: 'run-9', surface: 'quick-edit', requestKind: 'local', actionId: null, skillId: null, elementId: 'el-h', variant: 'fit', decision: 'kept', outcome: 'ok', credits: 0, createdAt: new Date() });
    await conversations.recordLocalRun(user, { designId: 'd1', elementId: 'el-h', variant: 'fit', decision: 'kept', idempotencyKey: 'local-1' });
    expect(db.usageLedger.createMany).not.toHaveBeenCalled();
  });
});
