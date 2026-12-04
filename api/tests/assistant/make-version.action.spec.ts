import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { db, llmProbe } = vi.hoisted(() => {
  const w = () => vi.fn();
  return {
    db: new Proxy({} as Record<string, any>, {
      get: (t, model: string) => (t[model] ??= { create: w(), update: w(), updateMany: w(), upsert: w(), delete: w(), deleteMany: w(), createMany: w(), findFirst: w(), findUnique: w(), findMany: w() }),
    }),
    llmProbe: { streamText: undefined as any },
  };
});
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));
// The action reaches the text model through assistant-llm.service (streamText); mocked at that boundary.
vi.mock('../../src/modules/assistant/assistant-llm.service', () => ({
  PROMPT_BUDGET_CHARS: 8000,
  AssistantLlmService: class { streamText(...a: any[]) { return llmProbe.streamText(...a); } route = vi.fn(); },
}));

import { ASSISTANT_CREDITS, assistantActionArgsSchemas, type AssistantEvent } from '@shared/assistant';
import { formatListingPrice } from '@shared/listingWorkflow';
import { AssistantService } from '../../src/modules/assistant/assistant.service';
import { makeVersionAction } from '../../src/modules/assistant/actions/make-version.action';

// Args field names (STORY.md + this spec; implementation must tighten shared make-version args to these):
//   { kind: 'open-house'|'sold'|'price-improved', time?: string, skip?: boolean, pendingPrice?: string }
// Result data: { kind:'make-version', status, ctaText?, assumed?: string, price?: string, note?: string }
const PRICE = '12000000';
const context: any = {
  surface: 'panel', selection: [], design: { id: 'd1' },
  property: { id: 'p1', name: 'Sea View Villa', address: '9 Secret Lane', type: 'Villa', transaction: 'sale', currency: 'INR', amount: PRICE, beds: '4', baths: '3', area: '2400', features: ['Pool'] },
};
const user = { id: 'u1', organizationId: 'org-1' };
const TIME = 'Sun 15 Nov · 4–6 pm';

const chunks = (...parts: string[]) => async function* () { for (const p of parts) yield p; };
async function collect(it: AsyncIterable<AssistantEvent>) { const out: AssistantEvent[] = []; for await (const e of it) out.push(e); return out; }
const run = (args: unknown, signal = new AbortController().signal) => collect(makeVersionAction({ args, context, user, signal }));
const result = (l: AssistantEvent[]) => (l.find(e => e.type === 'result') as any)?.data;
const types = (l: AssistantEvent[]) => l.map(e => e.type);
const noWrites = () => {
  for (const model of Object.keys(db)) for (const fn of ['create', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany', 'createMany']) expect(db[model][fn]).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  llmProbe.streamText = vi.fn(() => chunks('Join us ', 'this Sunday')());
});

describe('make-version: Open house (AC1)', () => {
  // AC1 Contract: Expected: exactly [question "When is the open house?", done]; Location: event stream; Condition: kind open-house, no time, no skip
  it('asks exactly one question when no time is given, then finishes without a result', async () => {
    const events = await run({ kind: 'open-house' });
    expect(types(events)).toEqual(['question', 'done']);
    expect((events[0] as any).text).toBe('When is the open house?');
    expect(llmProbe.streamText).not.toHaveBeenCalled();
  });

  // AC1 Contract: Expected: result.status === 'OPEN HOUSE · <time>' and reworded ctaText; Condition: args.time given
  it('uses the answered time in the status and rewords the CTA', async () => {
    const events = await run({ kind: 'open-house', time: TIME });
    expect(events.some(e => e.type === 'question')).toBe(false);
    expect(events.some(e => e.type === 'error')).toBe(false);
    expect(result(events)).toMatchObject({ kind: 'make-version', status: `OPEN HOUSE · ${TIME}`, ctaText: 'Join us this Sunday' });
    expect(result(events).assumed).toBeUndefined();
    expect(types(events).at(-1)).toBe('done');
  });

  // M-EDIT-11: the Just listed skill asks no question and marks the copy JUST LISTED.
  it('Just listed needs no question and returns a JUST LISTED version with a CTA', async () => {
    for (const args of [{ kind: 'just-listed' }, { instruction: 'Just listed' }]) {
      const events = await run(args);
      expect(types(events)).not.toContain('question');
      expect(result(events)).toMatchObject({ kind: 'make-version', status: 'JUST LISTED' });
    }
  });

  // AC1 Contract: Expected: status 'OPEN HOUSE' + assumed line mentioning the time; Condition: skip:true
  it('Skip leaves the time off and says so in an assumed line', async () => {
    const events = await run({ kind: 'open-house', skip: true });
    expect(types(events)).not.toContain('question');
    const data = result(events);
    expect(data.status).toBe('OPEN HOUSE');
    expect(data.assumed).toEqual(expect.stringMatching(/time/i));
  });

  it('asks the model for an invitation wording (prompt is about an open house)', async () => {
    await run({ kind: 'open-house', time: TIME });
    expect(llmProbe.streamText).toHaveBeenCalledTimes(1);
    expect(String(llmProbe.streamText.mock.calls[0][0])).toMatch(/open house/i);
  });

  // MLS sheet has no second status line: <= 35 chars with a typical time
  it('keeps the status within the 35-character MLS limit for a typical time', async () => {
    const data = result(await run({ kind: 'open-house', time: TIME }));
    expect(data.status.length).toBeLessThanOrEqual(35);
  });

  it('never writes listing facts', async () => {
    await run({ kind: 'open-house', time: TIME });
    await run({ kind: 'open-house', skip: true });
    noWrites();
  });
});

describe('make-version: Sold (AC2)', () => {
  // AC2 Contract: Expected: status 'SOLD', no question, ctaText from the model, prompt asks to invite sellers
  it('sets SOLD without asking and rewords the CTA to invite sellers', async () => {
    llmProbe.streamText = vi.fn(() => chunks('Thinking of selling?')());
    const events = await run({ kind: 'sold' });
    expect(types(events)).not.toContain('question');
    expect(result(events)).toMatchObject({ kind: 'make-version', status: 'SOLD', ctaText: 'Thinking of selling?' });
    expect(String(llmProbe.streamText.mock.calls[0][0])).toMatch(/sell/i);
    noWrites();
  });
});

describe('make-version: Price improved (AC3)', () => {
  // AC3 Contract: Expected: status 'PRICE IMPROVED' and the new price in result.price; Condition: args.pendingPrice present
  it('applies the pending price and sets PRICE IMPROVED', async () => {
    const events = await run({ kind: 'price-improved', pendingPrice: '11500000' });
    expect(result(events)).toMatchObject({ kind: 'make-version', status: 'PRICE IMPROVED', price: '11500000' });
    noWrites();
  });

  // AC3 Contract (updated 2026-12-02, orchestrator, per Codex review of #103): without pendingPrice the action returns a
  // structured notice the client renders with Open Listing (not plain text); the message shows the FORMATTED price.
  it('without a pending price returns the price-first notice with the formatted current price', async () => {
    const events = await run({ kind: 'price-improved' });
    const data: any = (events.find(e => e.type === 'result') as any)?.data;
    expect(data).toMatchObject({ kind: 'make-version-notice', action: 'open-listing' });
    expect(data.message).toContain('Update the price in Listing first');
    expect(data.message).toContain(formatListingPrice({ ...context.property } as any));
    expect(types(events).at(-1)).toBe('done');
    noWrites();
  });
});

describe('make-version: failure paths (AC7) and cost (AC6)', () => {
  it('charges zero credits for make-version', () => {
    expect(ASSISTANT_CREDITS['make-version']).toBe(0);
  });

  // AC7 Contract: Expected: result still has status; ctaText omitted; note "Button wording left as it was"; no error event
  it('still returns the status when the CTA model fails, with ctaText omitted and a note', async () => {
    llmProbe.streamText = vi.fn(() => (async function* () { throw new Error('provider down'); yield ''; })());
    const events = await run({ kind: 'sold' });
    const data = result(events);
    expect(data.status).toBe('SOLD');
    expect(data.ctaText).toBeUndefined();
    expect(data.note).toEqual(expect.stringContaining('Button wording left as it was'));
    expect(types(events)).not.toContain('error');
    expect(types(events).at(-1)).toBe('done');
    noWrites();
  });

  it('treats an empty model reply as CTA failure rather than emitting an empty ctaText', async () => {
    llmProbe.streamText = vi.fn(() => chunks('  ')());
    const data = result(await run({ kind: 'sold' }));
    expect(data.status).toBe('SOLD');
    expect(data.ctaText || undefined).toBeUndefined();
  });

  // Contract: model call gets a child AbortSignal that aborts when the caller's signal aborts
  it('passes an AbortSignal to the CTA model call that follows the caller signal', async () => {
    const parent = new AbortController();
    await run({ kind: 'sold' }, parent.signal);
    const passed = llmProbe.streamText.mock.calls[0][1];
    expect(passed).toBeInstanceOf(AbortSignal);
    expect(passed.aborted).toBe(false);
    parent.abort();
    expect(passed.aborted).toBe(true);
  });

  it('does not call the model for price-improved without a pending price', async () => {
    await run({ kind: 'price-improved' });
    expect(llmProbe.streamText).not.toHaveBeenCalled();
  });

  it('rejects an unknown kind with an error event (no result, no model call)', async () => {
    const events = await run({ kind: 'relisted' });
    expect(events.some(e => e.type === 'result')).toBe(false);
    expect(types(events)).toContain('error');
    expect(llmProbe.streamText).not.toHaveBeenCalled();
  });
});

describe('make-version: validation and cancellation', () => {
  it('preserves version arguments at the shared dispatch boundary and rejects invalid values', () => {
    const schema = assistantActionArgsSchemas['make-version'];
    expect(schema.parse({ kind: 'open-house', time: TIME, skip: false })).toEqual({ kind: 'open-house', time: TIME, skip: false });
    expect(schema.parse({ kind: 'price-improved', pendingPrice: '11500000' })).toEqual({ kind: 'price-improved', pendingPrice: '11500000' });
    for (const args of [{ kind: 'relisted' }, { kind: 'sold', skip: 'yes' }, { kind: 'open-house', time: 42 }, { kind: 'price-improved', pendingPrice: ' ' }]) {
      expect(schema.safeParse(args).success).toBe(false);
    }
  });

  it('treats a blank time as unanswered and lets Skip override a stale time', async () => {
    expect(await run({ kind: 'open-house', time: '  ' })).toEqual([
      { type: 'question', text: 'When is the open house?' }, { type: 'done' },
    ]);
    expect(result(await run({ kind: 'open-house', time: TIME, skip: true }))).toMatchObject({
      status: 'OPEN HOUSE', assumed: 'The open house time was left off.',
    });
  });

  // Retired 2026-12-02 (orchestrator): 'does not offer a price change when the pending amount equals the current price'.
  // Per the Codex review of #103 the CLIENT decides eligibility (pending vs applied); the server no longer compares
  // pendingPrice with the saved Property. See the 'pendingPrice equal to context amount' test.

  it('returns a price proposal without calling the CTA model or mutating the context', async () => {
    const before = structuredClone(context);
    expect(await run({ kind: 'price-improved', pendingPrice: '11500000' })).toEqual([
      { type: 'result', actionId: 'make-version', data: { kind: 'make-version', status: 'PRICE IMPROVED', price: '11500000' } },
      { type: 'done' },
    ]);
    expect(context).toEqual(before);
    expect(llmProbe.streamText).not.toHaveBeenCalled();
    noWrites();
  });

  it('does not call the model or emit events for an already aborted request', async () => {
    const parent = new AbortController();
    parent.abort();
    expect(await run({ kind: 'sold' }, parent.signal)).toEqual([]);
    expect(llmProbe.streamText).not.toHaveBeenCalled();
  });

  it('discards partial CTA text and emits nothing after the caller aborts', async () => {
    const parent = new AbortController();
    llmProbe.streamText = vi.fn(() => (async function* () {
      yield 'Partial';
      parent.abort();
      yield ' text';
    })());
    expect(await run({ kind: 'sold' }, parent.signal)).toEqual([]);
    expect(llmProbe.streamText.mock.calls[0][1].aborted).toBe(true);
    noWrites();
  });

  it('times out a stalled CTA call, aborts its child signal, and keeps the status proposal', async () => {
    vi.useFakeTimers();
    try {
      let started!: () => void;
      const modelStarted = new Promise<void>(resolve => { started = resolve; });
      llmProbe.streamText = vi.fn((_prompt: string, child: AbortSignal) => (async function* () {
        started();
        await new Promise<void>((_resolve, reject) => child.addEventListener('abort', () => reject(child.reason), { once: true }));
        yield 'unreachable';
      })());
      const parent = new AbortController();
      const pending = run({ kind: 'sold' }, parent.signal);
      await modelStarted;
      await vi.advanceTimersByTimeAsync(30_000);
      expect(await pending).toEqual([
        { type: 'result', actionId: 'make-version', data: { kind: 'make-version', status: 'SOLD', note: 'Button wording left as it was' } },
        { type: 'done' },
      ]);
      expect(llmProbe.streamText.mock.calls[0][1]).not.toBe(parent.signal);
      expect(llmProbe.streamText.mock.calls[0][1].aborted).toBe(true);
      expect(parent.signal.aborted).toBe(false);
      noWrites();
    } finally {
      vi.useRealTimers();
    }
  });
});

// PR #103 Opus review: client labels / limits / formatting must connect to the handler.
describe('make-version: instruction labels (review a)', () => {
  // Contract: Expected: instruction label maps to the same behaviour as kind; Location: event stream; Condition: args.instruction only
  it('"Open house" instruction asks the open-house question', async () => {
    expect(await run({ instruction: 'Open house' })).toEqual([{ type: 'question', text: 'When is the open house?' }, { type: 'done' }]);
  });
  it('"Sold" instruction yields a SOLD result', async () => {
    expect(result(await run({ instruction: 'Sold' }))).toMatchObject({ kind: 'make-version', status: 'SOLD' });
  });
  it('"Price improved" instruction with pendingPrice yields PRICE IMPROVED with the price', async () => {
    expect(result(await run({ instruction: 'Price improved', pendingPrice: '950000' }))).toMatchObject({ status: 'PRICE IMPROVED', price: '950000' });
  });
  it('negative: unknown instruction emits an error and no result', async () => {
    const events = await run({ instruction: 'Relisted' });
    expect(types(events)).toContain('error');
    expect(events.some(e => e.type === 'result')).toBe(false);
  });
});

describe('make-version: time cap (review b)', () => {
  // Contract: Expected: status <= 35 chars, time trimmed to <= 22 chars, assumed note says time was shortened; Condition: 30-char time
  it('shortens an over-long time to keep the status within 35 characters and says so', async () => {
    const data = result(await run({ kind: 'open-house', time: 'T'.repeat(30) }));
    expect(data.status.length).toBeLessThanOrEqual(35);
    expect(data.status.startsWith('OPEN HOUSE · ')).toBe(true);
    expect(data.status.slice('OPEN HOUSE · '.length).length).toBeLessThanOrEqual(22);
    expect(data.assumed).toEqual(expect.stringMatching(/time.*(shorten|trim)|(shorten|trim).*time/i));
  });
});

describe('make-version: formatted price message (review c)', () => {
  // Contract: Expected: message contains formatListingPrice(property), not the raw amount; Condition: no pendingPrice
  it('shows the formatted current price', async () => {
    // Updated 2026-12-02 (orchestrator): the price-first message now arrives as the make-version-notice result (round 2).
    const text = String(((await run({ kind: 'price-improved' })).find(e => e.type === 'result') as any)?.data?.message ?? '');
    const formatted = formatListingPrice({ ...context.property } as any);
    expect(formatted).not.toBe('');
    expect(text).toContain(formatted);
    expect(text).not.toContain(PRICE);
  });
});

describe('make-version: CTA text clean-up (review d)', () => {
  // Contract: Expected: ctaText without surrounding quotes, <= 40 chars; Condition: model returns an 80-char quoted reply
  it('strips wrapping quotes and caps ctaText at 40 characters', async () => {
    llmProbe.streamText = vi.fn(() => chunks(`"${'Word '.repeat(16).trim().slice(0, 78)}"`)());
    const cta = result(await run({ kind: 'sold' })).ctaText as string;
    expect(cta).toBeTruthy();
    expect(cta).not.toMatch(/^["'“‘]|["'”’]$/);
    expect(cta.length).toBeLessThanOrEqual(40);
  });
});

describe('make-version: router to handler through AssistantService (review e)', () => {
  // Contract: Expected: result event with status SOLD; Location: service.run stream; Condition: llm.route returns action make-version {instruction:'Sold'}
  it('dispatches a routed make-version action to the handler', async () => {
    db.property.findFirst.mockResolvedValue({ id: 'p1', record: { property: { name: 'Sea View Villa', address: '9 Secret Lane', amount: PRICE, currency: 'INR' }, contact: {} } });
    db.infographic.findFirst.mockResolvedValue({ id: 'd1' });
    const llm = { route: vi.fn().mockResolvedValue({ type: 'action', actionId: 'make-version', args: { instruction: 'Sold' } }), streamText: vi.fn(() => chunks('Thinking of selling?')()) };
    const service = new AssistantService(llm as any);
    const body = { request: { kind: 'message', text: 'make a sold version' }, selection: [], idempotencyKey: 'k1', surface: 'panel', designId: 'd1', propertyId: 'p1' } as any;
    const events = await collect(await service.run({ user, body, signal: new AbortController().signal }));
    expect(result(events)).toMatchObject({ kind: 'make-version', status: 'SOLD' });
    expect(types(events)).not.toContain('error');
  });
});

// ---- PR #103 Codex review blockers (added 2026-12-02) ----
// Shape chosen: price-improved without pendingPrice => { type:'result', actionId:'make-version',
//   data:{ kind:'make-version-notice', message:'Update the price in Listing first. ...', action:'open-listing' } } then done (no 'text' event).
describe('make-version: client decides price eligibility (Codex review)', () => {
  // Contract: Expected: a pendingPrice equal to context.property.amount is still a price proposal; Location: result; Condition: pendingPrice present
  it('does not compare pendingPrice against context.property.amount', async () => {
    expect(result(await run({ kind: 'price-improved', pendingPrice: PRICE }))).toEqual({ kind: 'make-version', status: 'PRICE IMPROVED', price: PRICE });
  });
  it('still works when the context property has a different (stale) amount', async () => {
    expect(result(await run({ kind: 'price-improved', pendingPrice: '11500000' }))).toMatchObject({ status: 'PRICE IMPROVED', price: '11500000' });
  });
  // Contract: Expected: structured notice result with Open Listing action, no model call; Condition: no pendingPrice
  it('without pendingPrice returns a structured make-version-notice with the open-listing action', async () => {
    const events = await run({ kind: 'price-improved' });
    expect(events).toEqual([
      { type: 'result', actionId: 'make-version', data: { kind: 'make-version-notice', message: expect.stringContaining('Update the price in Listing first'), action: 'open-listing' } },
      { type: 'done' },
    ]);
    expect(llmProbe.streamText).not.toHaveBeenCalled();
    noWrites();
  });
});
