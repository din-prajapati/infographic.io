// US-EDIT-059 — the `ask` run surface: a ✦ Ask on one element records the element, forwards the live text and hands
// whole-design requests over without running them on the element.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  property: { findFirst: vi.fn() },
  infographic: { findFirst: vi.fn() },
  assistantRun: { create: vi.fn(), update: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { assistantRunRequestSchema, reachesBeyondElement, type AssistantEvent } from '@shared/assistant';
import { AssistantService } from '../../src/modules/assistant/assistant.service';

const user = { id: 'user-1', organizationId: 'org-1' };
const headline = { id: 'el-headline', type: 'text', text: 'Spacious 3 BHK home near the park' };
const ask = (request: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ request, selection: [headline], idempotencyKey: 'k-ask', surface: 'ask', designId: 'd1', ...extra }) as any;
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
  db.assistantRun.create.mockResolvedValue({ id: 'run-ask' });
  db.assistantRun.update.mockResolvedValue({});
  service = new AssistantService(llm as any);
});
const run = (body: any) => service.run({ user, body, signal: new AbortController().signal });

describe('ask surface', () => {
  it('the request schema accepts surface ask', () => {
    expect(assistantRunRequestSchema.safeParse(ask({ kind: 'message', text: 'hi' })).success).toBe(true);
  });

  it('records surface ask and the one element on the run, never the typed text', async () => {
    llm.route.mockResolvedValue({ type: 'question', text: 'Which tone?' });
    await collect(await run(ask({ kind: 'message', text: 'Make it feel more premium, under 6 words' })));
    const data = db.assistantRun.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ surface: 'ask', elementId: 'el-headline', designId: 'd1', requestKind: 'message' });
    expect(data).not.toHaveProperty('variant');
    expect(JSON.stringify(db.assistantRun.create.mock.calls)).not.toContain('premium');
  });

  it('forwards the live text to rewrite-text, as Quick edit does', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: { targetId: 'el-headline' } });
    llm.streamText.mockImplementation(() => (async function* () { yield JSON.stringify(['a', 'b', 'c']); })());
    const live = 'Refined 3 BHK by the park, previewed but not kept';
    await collect(await run(ask({ kind: 'message', text: 'warmer', sourceText: live })));
    expect(String(llm.streamText.mock.calls[0][0])).toContain(live);
  });

  it.each(['generate-background', 'make-version', 'design-ideas'])('hands over a routed %s instead of running it', async actionId => {
    llm.route.mockResolvedValue({ type: 'action', actionId, args: {} });
    const events = await collect(await run(ask({ kind: 'message', text: 'a new look' })));
    expect(events.find(e => e.type === 'handover')).toMatchObject({ type: 'handover', text: 'a new look', actionId });
    // Contract change (owner decision 2026-12-29, US-EDIT-082): the run's done event carries its model-call count.
    expect(events.at(-1)).toEqual({ type: 'done', modelCalls: 1 });
  });

  it('hands over beyond-element wording without a model call', async () => {
    const events = await collect(await run(ask({ kind: 'message', text: 'Also make the whole poster feel warmer.' })));
    expect(llm.route).not.toHaveBeenCalled();
    expect(events.find(e => e.type === 'handover')).toEqual({ type: 'handover', text: 'Also make the whole poster feel warmer.' });
    expect(db.assistantRun.update.mock.calls[0][0].data).toMatchObject({ outcome: 'handover', credits: 0 });
  });

  it('the panel and Quick edit do not take the beyond-element shortcut', async () => {
    llm.route.mockResolvedValue({ type: 'question', text: 'Which part?' });
    await collect(await run(ask({ kind: 'message', text: 'make the whole poster warmer' }, { surface: 'panel', selection: [] })));
    await collect(await run(ask({ kind: 'message', text: 'make the whole poster warmer' }, { surface: 'quick-edit' })));
    expect(llm.route).toHaveBeenCalledTimes(2);
  });

  it('a fact change still gets the Listing refusal, not a handover', async () => {
    llm.route.mockResolvedValue({ type: 'refusal', text: 'Change that in Listing.' });
    const events = await collect(await run(ask({ kind: 'message', text: 'change the price on the whole poster to ₹2 Cr' })));
    expect(events.some(e => e.type === 'handover')).toBe(false);
  });

  it('an action chip (Only the headline) runs rewrite-text on the element', async () => {
    llm.streamText.mockImplementation(() => (async function* () { yield JSON.stringify(['a', 'b', 'c']); })());
    const events = await collect(await run(ask({ kind: 'action', actionId: 'rewrite-text', args: { targetId: 'el-headline', instruction: 'make it warmer', sourceText: headline.text } })));
    expect(events.some(e => e.type === 'result')).toBe(true);
    expect(events.some(e => e.type === 'handover')).toBe(false);
  });
});

describe('reachesBeyondElement', () => {
  it.each([
    'Also make the whole poster feel warmer.', 'change the entire design to blue', 'make everything bolder',
    'all the text in Hindi', 'and the rest of the poster too', 'overall layout feels cramped',
  ])('true for "%s"', text => expect(reachesBeyondElement(text)).toBe(true));
  it.each([
    'Make it feel more premium, under 6 words', 'warmer', 'try Hindi', 'make the headline bolder', 'design it shorter',
  ])('false for "%s"', text => expect(reachesBeyondElement(text)).toBe(false));
});
