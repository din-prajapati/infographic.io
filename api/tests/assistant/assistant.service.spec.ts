import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  property: { findFirst: vi.fn() },
  infographic: { findFirst: vi.fn() },
  assistantRun: { create: vi.fn(async () => null), update: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import {
  ASSISTANT_ACTION_IDS, ASSISTANT_CREDITS, assistantEventSchema, assistantRunRequestSchema, type AssistantEvent,
  LISTING_CHANGE_ANSWERS, LISTING_KEPT_REPLY, listingChangeQuestion,
} from '@shared/assistant';
const { registryProbe } = vi.hoisted(() => ({ registryProbe: { calls: [] as string[] } }));
vi.mock('../../src/modules/assistant/actions/registry', async importOriginal => {
  const actual: any = await importOriginal();
  return { ...actual, getActionHandler: (id: any) => { registryProbe.calls.push(String(id)); return actual.getActionHandler(id); } };
});
import { AssistantService } from '../../src/modules/assistant/assistant.service';
import { getActionHandler } from '../../src/modules/assistant/actions/registry';

// Expected exports (see report):
//   AssistantService(llm: { route(text, context, signal): Promise<unknown>; streamText(prompt, signal): AsyncIterable<string> })
//   service.run({ user:{id,organizationId}, body, signal }): Promise<AsyncIterable<AssistantEvent>>   (404 thrown before stream)
//   llm.route returns: {type:'action',actionId,args} | {type:'question',text} | {type:'refusal',text}
//   getActionHandler(id)({ args, context, user, signal }) -> AsyncIterable<AssistantEvent>

const user = { id: 'user-1', organizationId: 'org-1' };
const PRICE = '12000000';
const propertyRow = { id: 'p1', record: { property: { name: 'Sea View Villa', address: '9 Secret Lane', amount: PRICE, currency: 'INR' }, contact: { phone: '+91 99999 11111' } } };

const msg = (text: string, extra: Record<string, unknown> = {}) =>
  ({ request: { kind: 'message', text }, selection: [], idempotencyKey: 'k1', surface: 'panel', ...extra }) as any;
async function collect(it: AsyncIterable<AssistantEvent>) { const out: AssistantEvent[] = []; for await (const e of it) out.push(e); return out; }
const types = (l: AssistantEvent[]) => l.map((e: any) => e.type);

let llm: { route: ReturnType<typeof vi.fn>; streamText: ReturnType<typeof vi.fn> };
let service: AssistantService;
beforeEach(() => {
  vi.resetAllMocks();
  registryProbe.calls.length = 0;
  llm = { route: vi.fn(), streamText: vi.fn() };
  db.property.findFirst.mockResolvedValue(propertyRow);
  db.infographic.findFirst.mockResolvedValue({ id: 'd1' });
  service = new AssistantService(llm as any);
});
const run = (body: any, signal = new AbortController().signal) => service.run({ user, body, signal });

describe('shared contract (AC1)', () => {
  // Contract: exact action ids and credit table
  // Contract change (owner decision 2026-12-29, US-EDIT-080): check-design ("Check before you send") is the sixth action.
  it('defines the six allowlisted action ids', () => {
    expect([...ASSISTANT_ACTION_IDS].sort()).toEqual(['check-design', 'design-ideas', 'generate-background', 'make-version', 'photo-adjust', 'rewrite-text']);
  });
  // US-EDIT-058: the background now reads the shared credit cost table (background image = 5); it was 1.
  it('charges 5 credits for generate-background and 0 for every other action', () => {
    expect(ASSISTANT_CREDITS['generate-background']).toBe(5);
    for (const id of ASSISTANT_ACTION_IDS.filter(i => i !== 'generate-background')) expect(ASSISTANT_CREDITS[id]).toBe(0);
  });
  it('request schema accepts both surfaces and rejects unknown surface', () => {
    expect(assistantRunRequestSchema.safeParse(msg('hi')).success).toBe(true);
    expect(assistantRunRequestSchema.safeParse(msg('hi', { surface: 'quick-edit' })).success).toBe(true);
    expect(assistantRunRequestSchema.safeParse(msg('hi', { surface: 'sidebar' })).success).toBe(false);
  });
  it('event schema accepts known event types and rejects unknown ones', () => {
    expect(assistantEventSchema.safeParse({ type: 'done' }).success).toBe(true);
    expect(assistantEventSchema.safeParse({ type: 'error', code: 'unavailable', message: 'x' }).success).toBe(true);
    expect(assistantEventSchema.safeParse({ type: 'explode' }).success).toBe(false);
  });
  // AC4 contract: question may carry string options; options are optional; non-strings rejected.
  it('event schema accepts question with string options, without options, and rejects non-string options', () => {
    expect(assistantEventSchema.safeParse({ type: 'question', text: 'When?', options: ['Sun 15 Nov · 4–6 pm', 'Sat 21 Nov · 11 am–1 pm'] }).success).toBe(true);
    expect(assistantEventSchema.safeParse({ type: 'question', text: 'When?' }).success).toBe(true);
    expect(assistantEventSchema.safeParse({ type: 'question', text: 'When?', options: [1, 2] }).success).toBe(false);
    expect(assistantEventSchema.safeParse({ type: 'question', text: 'When?', options: 'Sun' }).success).toBe(false);
  });
});

describe('AssistantService.run', () => {
  // TC-01 / AC2 Contract: events start with step, end with done, all parse against the union.
  it('emits step first and done last, every event schema-valid', async () => {
    llm.route.mockResolvedValue({ type: 'question', text: 'Which room should I focus on?' });
    const events = await collect(await run(msg('make it nicer')));
    expect(types(events)[0]).toBe('step');
    expect(types(events).at(-1)).toBe('done');
    expect(types(events)).toContain('question');
    for (const e of events) expect(assistantEventSchema.safeParse(e).success).toBe(true);
  });

  // TC-02 / AC3 Contract: another org's / unknown property -> NotFound 404, identical body, before any stream.
  it('scopes the property lookup to the caller organization', async () => {
    llm.route.mockResolvedValue({ type: 'question', text: 'q' });
    await collect(await run(msg('hi', { propertyId: 'p1' })));
    const where = db.property.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({ id: 'p1', organizationId: 'org-1' });
  });
  it('returns an identical 404 for another tenant property and an unknown id', async () => {
    db.property.findFirst.mockResolvedValue(null);
    const a = await run(msg('hi', { propertyId: 'other-tenant' })).catch(e => e);
    const b = await run(msg('hi', { propertyId: 'does-not-exist' })).catch(e => e);
    expect(a.getStatus()).toBe(404);
    expect(b.getStatus()).toBe(404);
    expect(a.getResponse()).toEqual(b.getResponse());
    expect(llm.route).not.toHaveBeenCalled();
  });
  it('returns 404 for a design the caller does not own and never calls the model', async () => {
    db.infographic.findFirst.mockResolvedValue(null);
    const err = await run(msg('hi', { designId: 'd-other' })).catch(e => e);
    expect(err.getStatus()).toBe(404);
    expect(JSON.stringify(db.infographic.findFirst.mock.calls[0][0].where)).toMatch(/org-1|user-1/);
    expect(llm.route).not.toHaveBeenCalled();
  });

  // TC-03 / AC3 Contract: model context carries the Prisma price, body-supplied price ignored.
  it('uses the stored price and ignores body-supplied facts', async () => {
    llm.route.mockResolvedValue({ type: 'question', text: 'q' });
    await collect(await run(msg('hi', { propertyId: 'p1', price: '1', facts: { price: '1' }, userId: 'evil' })));
    const ctx = JSON.stringify(llm.route.mock.calls[0][1]);
    expect(ctx).toContain(PRICE);
    expect(ctx).not.toMatch(/"price":"1"/);
    expect(ctx).not.toContain('evil');
  });

  // TC-04 / AC4 Contract: price-change request -> text refusal pointing to Listing; no action dispatched,
  // even if the model (worst case) proposes an action.
  it('refuses to change a listing fact and points to Listing', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: { text: 'Price 1.2 Cr' } });
    const events = await collect(await run(msg('change the price to 1.2 Cr', { propertyId: 'p1' })));
    const text = events.find((e: any) => e.type === 'text') as any;
    expect(text).toBeTruthy();
    expect(text.text).toMatch(/listing/i);
    expect(events.find((e: any) => e.type === 'error')).toBeUndefined();
    expect(types(events).at(-1)).toBe('done');
  });
  it('passes through a model refusal as a text event', async () => {
    llm.route.mockResolvedValue({ type: 'refusal', text: 'Edit that in Listing.' });
    const events = await collect(await run(msg('change the phone number')));
    expect((events.find((e: any) => e.type === 'text') as any).text).toBe('Edit that in Listing.');
  });

  // Quick-edit handover (AC4)
  it.each(['generate-background', 'make-version', 'design-ideas'])('hands over %s from quick-edit with the original text', async actionId => {
    llm.route.mockResolvedValue({ type: 'action', actionId, args: {} });
    const events = await collect(await run(msg('make the background night', { surface: 'quick-edit' })));
    const handover = events.find((e: any) => e.type === 'handover') as any;
    expect(handover).toBeTruthy();
    expect(handover.text).toBe('make the background night');
    expect(events.find((e: any) => e.type === 'error')).toBeUndefined();
    expect(types(events).at(-1)).toBe('done');
  });
  it('does not hand over the same whole-design request on the panel surface', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'design-ideas', args: {} });
    const events = await collect(await run(msg('three design ideas')));
    expect(types(events)).not.toContain('handover');
  });

  // TC-05 / AC4 Contract: unknown action or bad args -> error{unsupported}, nothing executed.
  it('maps an unknown model action to error unsupported', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'delete-everything', args: {} });
    const events = await collect(await run(msg('wipe it')));
    expect(events.find((e: any) => e.type === 'error')).toMatchObject({ code: 'unsupported' });
    expect(types(events).at(-1)).toBe('done');
  });
  it('maps args that fail the zod schema to error unsupported', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: 'not-an-object' });
    const events = await collect(await run(msg('shorten it')));
    expect(events.find((e: any) => e.type === 'error')).toMatchObject({ code: 'unsupported' });
    expect(events.find((e: any) => e.type === 'error' && (e as any).code === 'unavailable')).toBeUndefined();
  });
  it('maps non-object / malformed model output to error unsupported', async () => {
    llm.route.mockResolvedValue('garbage');
    const events = await collect(await run(msg('hmm')));
    expect(events.find((e: any) => e.type === 'error')).toMatchObject({ code: 'unsupported' });
  });

  // Direct action request dispatches through the registry (stub -> unavailable)
  it('dispatches a direct action request and surfaces unavailable then done', async () => {
    const body = { request: { kind: 'action', actionId: 'design-ideas', args: {} }, selection: [], idempotencyKey: 'k', surface: 'panel' };
    const events = await collect(await run(body));
    const tail = events.filter((e: any) => e.type !== 'step');
    // Dispatch evidence (stub-era `unavailable` check retired 2026-12-02, orchestrator).
    expect(registryProbe.calls).toContain('design-ideas');
    expect(tail.at(-1)?.type).toBe('done');
    expect(llm.route).not.toHaveBeenCalled();
  });

  // TC-08 / AC7 Contract: caller's AbortSignal reaches the model; abort is not logged as failure.
  // Retired 2026-12-01 (orchestrator): 'forwards the abort signal to the model router' asserted identity with
  // the caller's signal. The 30 s timeout must now cancel the provider call, so the service passes a child signal;
  // the replacement contract is 'aborts the signal passed to route when the caller signal aborts' (security hardening).
  it('does not log an error when the model call is aborted', async () => {
    const errSpy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const ac = new AbortController();
    llm.route.mockImplementation(async () => { ac.abort(); const e: any = new Error('aborted'); e.name = 'AbortError'; throw e; });
    await collect(await run(msg('hi'), ac.signal)).catch(() => undefined);
    expect(errSpy).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });

  // TC-11 / AC9 Contract: provider failure or timeout -> error{code:'model_unavailable'} then done;
  // no result event and no action dispatched. (Added 2026-12-01 by the orchestrator with AC9.)
  it('maps a model failure to error model_unavailable then done, with no result', async () => {
    llm.route.mockRejectedValue(new Error('provider 503'));
    const events = await collect(await run(msg('three design ideas')));
    expect(types(events)).not.toContain('result');
    const err: any = events.find((e: any) => e.type === 'error');
    expect(err?.code).toBe('model_unavailable');
    expect(types(events).at(-1)).toBe('done');
  });
  it('treats a route call slower than 30 s as model_unavailable', async () => {
    vi.useFakeTimers();
    try {
      llm.route.mockImplementation((_t: string, _c: unknown, signal: AbortSignal) => new Promise((_res, rej) => {
        signal?.addEventListener?.('abort', () => { const e: any = new Error('aborted'); e.name = 'AbortError'; rej(e); });
      }));
      const pending = (async () => collect(await run(msg('three design ideas'))))();
      await vi.advanceTimersByTimeAsync(30_001);
      const events = await pending;
      expect((events.find((e: any) => e.type === 'error') as any)?.code).toBe('model_unavailable');
      expect(types(events).at(-1)).toBe('done');
    } finally {
      vi.useRealTimers();
    }
  });

  // TC-10 / AC8 Contract: no prompt text or listing facts in any log call.
  it('never logs prompt text or listing facts', async () => {
    const spies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map(m => vi.spyOn(Logger.prototype, m).mockImplementation(() => undefined));
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const errConsole = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const secretPrompt = 'SECRET-PROMPT-ZEBRA please mention 9 Secret Lane';
    llm.route.mockResolvedValue({ type: 'action', actionId: 'design-ideas', args: {} });
    await collect(await run(msg(secretPrompt, { propertyId: 'p1' })));
    llm.route.mockRejectedValue(new Error('boom'));
    await collect(await run(msg(secretPrompt, { propertyId: 'p1' }))).catch(() => undefined);
    const logged = JSON.stringify([...spies.flatMap(s => s.mock.calls), ...logSpy.mock.calls, ...errConsole.mock.calls]);
    for (const secret of ['SECRET-PROMPT-ZEBRA', '9 Secret Lane', '+91 99999 11111', 'Sea View Villa', PRICE]) {
      expect(logged).not.toContain(secret);
    }
    [...spies, logSpy, errConsole].forEach(s => s.mockRestore());
  });
});

describe('action registry stubs (AC5)', () => {
  // TC-06 Contract: each of the five ids resolves to a handler. The original "stub emits error{unavailable}"
  // expectation was retired 2026-12-02 (orchestrator) as action stories replace stubs with real handlers.
  it.each([...ASSISTANT_ACTION_IDS])('%s resolves to a handler', async id => {
    const handler = getActionHandler(id);
    expect(typeof handler).toBe('function');
  });
  it('returns no handler for an unknown id', () => {
    expect(getActionHandler('nope' as any)).toBeUndefined();
  });
});

// ---- PR #95 review gaps (contract pins) ----
describe('AssistantService context + routing contract (review gaps)', () => {
  // AC3 Contract: Expected: model context contains stored agent contact; Location: llm.route arg 2;
  // Condition: property.record.agent has name/phone/email. Spoofed body facts never appear.
  it('passes the stored agent contact details to the model context', async () => {
    db.property.findFirst.mockResolvedValue({
      id: 'p1', name: 'Col', address: 'Col', amount: null, currency: 'INR',
      record: { property: { name: 'Sea View Villa', amount: PRICE, currency: 'INR' }, agent: { name: 'Asha Rao', phone: '+91 98765 43210', email: 'asha@agency.example' } },
    });
    llm.route.mockResolvedValue({ type: 'question', text: 'q' });
    await collect(await run(msg('hi', { propertyId: 'p1', agent: { name: 'Mallory', phone: '000', email: 'evil@x.io' } })));
    const ctx = JSON.stringify(llm.route.mock.calls[0][1]);
    expect(ctx).toContain('Asha Rao');
    expect(ctx).toContain('+91 98765 43210');
    expect(ctx).toContain('asha@agency.example');
    expect(ctx).not.toContain('Mallory');
    expect(ctx).not.toContain('evil@x.io');
  });

  // AC3 Contract: legacy row (record null) falls back to scalar columns incl. beds/baths/sqft.
  it('falls back to scalar columns for a legacy property with record: null', async () => {
    db.property.findFirst.mockResolvedValue({
      id: 'p1', record: null, name: 'Legacy Loft', address: '7 Old Road', amount: 4500000, currency: 'INR',
      beds: 3, baths: 2, sqft: '1450', transaction: 'sale', type: 'residential',
    });
    llm.route.mockResolvedValue({ type: 'question', text: 'q' });
    await collect(await run(msg('hi', { propertyId: 'p1', facts: { beds: '99' } })));
    const ctx = llm.route.mock.calls[0][1];
    const s = JSON.stringify(ctx);
    expect(s).toContain('Legacy Loft');
    expect(s).toContain('7 Old Road');
    expect(s).toContain('4500000');
    expect(ctx.property.beds).toBe('3');
    expect(ctx.property.baths).toBe('2');
    expect(ctx.property.area).toBe('1450');
    expect(s).not.toContain('99');
  });

  // AC4 Contract: price-change request is refused with the Listing pointer even when the model
  // returns its own generic refusal text.
  it('replaces a generic model refusal with the Listing pointer for a fact-change request', async () => {
    llm.route.mockResolvedValue({ type: 'refusal', text: 'Cannot help with that' });
    const events = await collect(await run(msg('change the price to 1.2 Cr', { propertyId: 'p1' })));
    const text = events.find((e: any) => e.type === 'text') as any;
    expect(text.text).toMatch(/listing/i);
    expect(text.text).not.toContain('Cannot help with that');
  });

  // AC4 Contract: action with null / missing args -> error unsupported then done; handler never invoked.
  it.each([
    ['null args', { type: 'action', actionId: 'design-ideas', args: null }],
    ['missing args', { type: 'action', actionId: 'design-ideas' }],
  ])('rejects a model action with %s as unsupported without invoking the handler', async (_n, routed) => {
    llm.route.mockResolvedValue(routed);
    const handler = vi.fn(async function* () { yield { type: 'text', text: 'ran' }; });
    const registry = await import('../../src/modules/assistant/actions/registry');
    const spy = vi.spyOn(registry, 'getActionHandler').mockReturnValue(handler as any);
    try {
      const events = await collect(await run(msg('give me design ideas')));
      expect(types(events).slice(-2)).toEqual(['error', 'done']);
      expect((events.find((e: any) => e.type === 'error') as any).code).toBe('unsupported');
      expect(handler).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});

// ---- PR #95 Codex re-review gaps ----
describe('AssistantService re-review gaps', () => {
  // AC4 Contract: Expected: text event matching /listing/i, no handler lookup/invocation, no error/result;
  // Location: emitted events + registry probe; Condition: fact-change phrasing + model proposes rewrite-text.
  it.each([
    'rewrite the price as 1.2 Cr',
    'make the price 95 lakh',
    'price should say ₹1.45 Cr',
    'change phone to 98765 43210',
    'make it 4 BHK',
  ])('refuses fact change "%s" without dispatching an action', async text => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: {} });
    const events = await collect(await run(msg(text, { propertyId: 'p1' })));
    const t = events.find((e: any) => e.type === 'text') as any;
    expect(t?.text).toMatch(/listing/i);
    expect(types(events)).not.toContain('result');
    expect(types(events)).not.toContain('error');
    expect(registryProbe.calls).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
  });
  it('negative control: "make the headline shorter" does dispatch the action', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: {} });
    const events = await collect(await run(msg('make the headline shorter', { propertyId: 'p1' })));
    expect(registryProbe.calls).toContain('rewrite-text');
    expect(registryProbe.calls.length).toBeGreaterThan(0); // dispatched (stub-era `unavailable` check retired 2026-12-02)
  });

  // AC3 Contract: Expected: explicit null amount in record.property is preserved; Location: llm.route arg 2 property.amount;
  // Condition: record.property.amount === null while scalar column amount = 4500000.
  it('preserves an explicit null record amount instead of falling back to the scalar column', async () => {
    db.property.findFirst.mockResolvedValue({
      id: 'p1', name: 'Col', address: 'Col', amount: 4500000, currency: 'INR',
      record: { property: { name: 'Sea View Villa', amount: null, currency: 'INR' } },
    });
    llm.route.mockResolvedValue({ type: 'question', text: 'q' });
    await collect(await run(msg('hi', { propertyId: 'p1' })));
    expect(llm.route.mock.calls[0][1].property.amount).toBeNull();
  });
  it('still falls back to the scalar amount (as string) when record is null', async () => {
    db.property.findFirst.mockResolvedValue({ id: 'p1', record: null, name: 'L', address: 'A', amount: 4500000, currency: 'INR' });
    llm.route.mockResolvedValue({ type: 'question', text: 'q' });
    await collect(await run(msg('hi', { propertyId: 'p1' })));
    expect(llm.route.mock.calls[0][1].property.amount).toBe('4500000');
  });
});

// ---- AC4 structural listing-fact guard ----
describe('listing-fact guard — structural rule', () => {
  const priceEl = { id: 'p1', type: 'text', slot: 'property.price', text: '₹1.45 Cr' };
  const specsEl = { id: 's1', type: 'text', slot: 'property.specs', text: '3 BHK' };
  const freeEl = { id: 'f1', type: 'text', text: 'Open house Sunday' };
  const listingText = (events: AssistantEvent[]) => events.filter((e: any) => e.type === 'text' && /listing/i.test((e as any).text));
  const expectRefused = (events: AssistantEvent[]) => {
    expect(listingText(events).length).toBeGreaterThan(0);
    expect(types(events)).not.toContain('error');
    expect(types(events)).not.toContain('result');
    expect(registryProbe.calls).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
  };

  // AC4 Contract (still holds off the panel): Expected: /listing/i text, no handler; Location: events + registry probe;
  // Condition: direct rewrite-text from Quick edit whose targetId is a linked (slotted) element, any args shape.
  it.each([
    ['full args', { targetId: 'p1', instruction: 'make it 2 Cr' }],
    ['target only', { targetId: 'p1' }],
    ['style-only args', { targetId: 'p1', instruction: 'shorter' }],
  ])('(a) refuses a direct rewrite-text on a linked price element from Quick edit (%s)', async (_n, args) => {
    const body = { request: { kind: 'action', actionId: 'rewrite-text', args }, selection: [priceEl], idempotencyKey: 'k', surface: 'quick-edit' };
    const events = await collect(await run(body));
    expectRefused(events);
    expect(llm.route).not.toHaveBeenCalled();
  });

  // Owner decision 2026-12-29 — on the panel, linked text asks first instead of being refused.
  // Contract: Expected: one question with the two LISTING_CHANGE_ANSWERS, actionId rewrite-text, args.targetId = 'p1';
  // Location: the question event; Condition: direct rewrite-text on a linked element, no listingChange yet.
  it.each([
    ['full args', { targetId: 'p1', instruction: 'make it 2 Cr' }],
    ['target only', { targetId: 'p1' }],
    ['tone', { targetId: 'p1', tone: 'shorter' }],
  ])('(a2) asks before a panel rewrite-text on a linked price element (%s)', async (_n, args) => {
    const body = { request: { kind: 'action', actionId: 'rewrite-text', args }, selection: [priceEl], idempotencyKey: 'k', surface: 'panel' };
    const events = await collect(await run(body));
    const question = events.find((e: any) => e.type === 'question') as any;
    expect(question?.text).toBe(listingChangeQuestion('property.price'));
    expect(question?.options).toEqual([LISTING_CHANGE_ANSWERS.confirmed, LISTING_CHANGE_ANSWERS.declined]);
    expect(question?.actionId).toBe('rewrite-text');
    expect(question?.args).toEqual({ ...args, targetId: 'p1' });
    expect(registryProbe.calls).toEqual([]);
    expect(llm.route).not.toHaveBeenCalled();
    expect(types(events)).not.toContain('result');
    expect(types(events).at(-1)).toBe('done');
  });

  // Contract: listingChange 'confirmed' on the panel dispatches rewrite-text (handler probe), no Listing refusal.
  it('(a3) dispatches a confirmed panel rewrite-text on a linked price element', async () => {
    const body = { request: { kind: 'action', actionId: 'rewrite-text', args: { targetId: 'p1', instruction: 'make it 2 Cr', listingChange: 'confirmed' } }, selection: [priceEl], idempotencyKey: 'k', surface: 'panel' };
    const events = await collect(await run(body));
    expect(registryProbe.calls).toEqual(['rewrite-text']);
    expect(listingText(events)).toEqual([]);
    expect(types(events)).not.toContain('question');
  });

  // Contract: listingChange 'declined' -> exactly LISTING_KEPT_REPLY, no handler, no model call.
  it('(a4) ends a declined panel rewrite-text with the kept reply and no model call', async () => {
    const body = { request: { kind: 'action', actionId: 'rewrite-text', args: { targetId: 'p1', tone: 'shorter', listingChange: 'declined' } }, selection: [priceEl], idempotencyKey: 'k', surface: 'panel' };
    const events = await collect(await run(body));
    expect((events.find((e: any) => e.type === 'text') as any)?.text).toBe(LISTING_KEPT_REPLY);
    expect(registryProbe.calls).toEqual([]);
    expect(llm.route).not.toHaveBeenCalled();
    expect(llm.streamText).not.toHaveBeenCalled();
    expect(types(events).at(-1)).toBe('done');
  });

  // Contract: confirmed is ignored off the panel: a Quick edit request carrying it is still refused.
  it('(a5) still refuses a Quick edit rewrite-text that carries listingChange confirmed', async () => {
    const body = { request: { kind: 'action', actionId: 'rewrite-text', args: { targetId: 'p1', listingChange: 'confirmed' } }, selection: [priceEl], idempotencyKey: 'k', surface: 'quick-edit' };
    expectRefused(await collect(await run(body)));
  });

  // Contract: message "change the price to 1.2 Cr" + route rewrite-text: Quick edit refuses; the panel asks and carries
  // the typed words as the instruction (so "yes" rewrites what was asked).
  it('(b) refuses "change the price to 1.2 Cr" routed to rewrite-text from Quick edit', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: { targetId: 'p1' } });
    const events = await collect(await run(msg('change the price to 1.2 Cr', { surface: 'quick-edit', selection: [priceEl] })));
    expectRefused(events);
  });
  it('(b2) asks before "change the price to 1.2 Cr" on the panel, carrying the request', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: { targetId: 'p1' } });
    const events = await collect(await run(msg('change the price to 1.2 Cr', { selection: [priceEl] })));
    const question = events.find((e: any) => e.type === 'question') as any;
    expect(question?.args).toEqual({ targetId: 'p1', instruction: 'change the price to 1.2 Cr' });
    expect(registryProbe.calls).toEqual([]);
  });

  // Contract: "make it 4 BHK" + linked specs element + route rewrite-text: refused from Quick edit, asked on the panel.
  it('(c) refuses "make it 4 BHK" from Quick edit when the selection has a linked specs element', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: { targetId: 's1' } });
    const events = await collect(await run(msg('make it 4 BHK', { surface: 'quick-edit', selection: [specsEl] })));
    expectRefused(events);
  });
  it('(c2) asks before "make it 4 BHK" on the panel when the selection has a linked specs element', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: { targetId: 's1' } });
    const events = await collect(await run(msg('make it 4 BHK', { selection: [specsEl] })));
    expect((events.find((e: any) => e.type === 'question') as any)?.text).toBe(listingChangeQuestion('property.specs'));
    expect(registryProbe.calls).toEqual([]);
  });

  // Contract: whole-design request carrying a BHK number is not a fact edit: quick-edit -> handover with original text.
  it('(d) hands over "Give me design ideas for this 3 BHK" from quick-edit', async () => {
    const text = 'Give me design ideas for this 3 BHK';
    llm.route.mockResolvedValue({ type: 'action', actionId: 'design-ideas', args: {} });
    const events = await collect(await run(msg(text, { surface: 'quick-edit' })));
    const handover = events.find((e: any) => e.type === 'handover') as any;
    expect(handover?.text).toBe(text);
    expect(listingText(events)).toEqual([]);
    expect(events.find((e: any) => e.type === 'error')).toBeUndefined();
    expect(types(events).at(-1)).toBe('done');
  });

  // Contract: same message on panel dispatches design-ideas (stub -> unavailable), not a Listing refusal.
  it('(e) dispatches "Give me design ideas for this 3 BHK" on the panel', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'design-ideas', args: {} });
    const events = await collect(await run(msg('Give me design ideas for this 3 BHK')));
    expect(registryProbe.calls).toContain('design-ideas');
    expect(registryProbe.calls.length).toBeGreaterThan(0); // dispatched (stub-era `unavailable` check retired 2026-12-02)
    expect(listingText(events)).toEqual([]);
    expect(types(events)).not.toContain('handover');
  });

  // Contract: style-only message on a linked price element carries no new value -> no Listing refusal.
  it('(f) does not refuse "make the price bigger" on a linked price element (no new value)', async () => {
    llm.route.mockResolvedValue({ type: 'question', text: 'Which size?' });
    const events = await collect(await run(msg('make the price bigger', { surface: 'quick-edit', selection: [priceEl] })));
    expect(listingText(events)).toEqual([]);
    expect((events.find((e: any) => e.type === 'question') as any)?.text).toBe('Which size?');
    expect(types(events).at(-1)).toBe('done');
  });

  // Contract: direct rewrite-text on an unlinked free text element is dispatched (stub unavailable).
  it('(g) dispatches a direct rewrite-text on an unlinked free text element', async () => {
    const body = { request: { kind: 'action', actionId: 'rewrite-text', args: { targetId: 'f1', instruction: 'make it 2 Cr' } }, selection: [freeEl, priceEl], idempotencyKey: 'k', surface: 'panel' };
    const events = await collect(await run(body));
    expect(registryProbe.calls).toContain('rewrite-text');
    expect(registryProbe.calls.length).toBeGreaterThan(0); // dispatched (stub-era `unavailable` check retired 2026-12-02)
    expect(listingText(events)).toEqual([]);
  });
});

describe('listing-fact guard — action-scoped', () => {
  const listingText = (events: AssistantEvent[]) => events.filter((e: any) => e.type === 'text' && /listing/i.test((e as any).text));

  // AC4 Contract: Expected: handover with original text, done, no Listing text; Location: events;
  // Condition: quick-edit, whole-design action routed, message carries a BHK number.
  it('hands over "make a version for this 3 BHK" from quick-edit with no Listing refusal', async () => {
    const text = 'make a version for this 3 BHK';
    llm.route.mockResolvedValue({ type: 'action', actionId: 'make-version', args: {} });
    const events = await collect(await run(msg(text, { surface: 'quick-edit' })));
    expect((events.find((e: any) => e.type === 'handover') as any)?.text).toBe(text);
    expect(listingText(events)).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
  });

  // Contract: panel dispatches whole-design actions (stub -> unavailable) despite a BHK number in the message.
  it.each([
    ['make-version', 'make a version for this 3 BHK'],
    ['design-ideas', 'make a version for this 3 BHK'],
    ['generate-background', 'a Diwali backdrop for this 4 BHK villa'],
  ])('dispatches %s on the panel for "%s" with no Listing refusal', async (actionId, text) => {
    llm.route.mockResolvedValue({ type: 'action', actionId, args: {} });
    const events = await collect(await run(msg(text)));
    expect(registryProbe.calls).toContain(actionId);
    expect(registryProbe.calls.length).toBeGreaterThan(0); // dispatched (stub-era `unavailable` check retired 2026-12-02)
    expect(listingText(events)).toEqual([]);
  });

  // Contract: fact-change wording refuses with Listing pointer and no handler when routed to a refusal or rewrite-text.
  it('replaces a generic model refusal with the Listing pointer for "change the price to 500000"', async () => {
    llm.route.mockResolvedValue({ type: 'refusal', text: 'Cannot help' });
    const events = await collect(await run(msg('change the price to 500000')));
    expect(listingText(events).length).toBeGreaterThan(0);
    expect(types(events)).not.toContain('error');
    expect(registryProbe.calls).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
  });
  it.each([
    'change the price to 500000',
    'set the area to 1450',
    'update phone 9876543210',
  ])('refuses "%s" routed to rewrite-text with the Listing pointer and no handler', async text => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: {} });
    const events = await collect(await run(msg(text)));
    expect(listingText(events).length).toBeGreaterThan(0);
    expect(types(events)).not.toContain('error');
    expect(types(events)).not.toContain('result');
    expect(registryProbe.calls).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
  });

  // Negative control: style-only wording on rewrite-text is dispatched.
  it('dispatches "make the headline shorter" routed to rewrite-text', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: {} });
    const events = await collect(await run(msg('make the headline shorter')));
    expect(registryProbe.calls).toContain('rewrite-text');
    expect(listingText(events)).toEqual([]);
  });
});

describe('listing-fact guard — explicit change regardless of action', () => {
  const listingText = (events: AssistantEvent[]) => events.filter((e: any) => e.type === 'text' && /listing/i.test((e as any).text));
  const changes = ['change the price to 500000', 'set the area to 1450 sq ft', 'update the phone to 9876543210', 'make it 4 BHK'];
  const routes = [
    ['make-version', { type: 'action', actionId: 'make-version', args: {} }],
    ['design-ideas', { type: 'action', actionId: 'design-ideas', args: {} }],
  ] as const;
  const cases = changes.flatMap(t => routes.flatMap(([n, r]) => (['panel', 'quick-edit'] as const).map(s => [t, n, s, r] as const)));

  // AC4 Contract: Expected: /listing/i text, no error/result/handover, no handler, done last;
  // Location: events + registry probe; Condition: explicit fact-change message, any routed action, either surface.
  it.each(cases)('refuses "%s" routed to %s on %s', async (text, _n, surface, route) => {
    llm.route.mockResolvedValue(route);
    const events = await collect(await run(msg(text, { surface })));
    expect(listingText(events).length).toBeGreaterThan(0);
    expect(types(events)).not.toContain('error');
    expect(types(events)).not.toContain('result');
    expect(types(events)).not.toContain('handover');
    expect(registryProbe.calls).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
  });

  // Contract: mentions of a fact (no change verb + value) stay allowed.
  it('still hands over "make a version for this 3 BHK" from quick-edit', async () => {
    const text = 'make a version for this 3 BHK';
    llm.route.mockResolvedValue({ type: 'action', actionId: 'make-version', args: {} });
    const events = await collect(await run(msg(text, { surface: 'quick-edit' })));
    expect((events.find((e: any) => e.type === 'handover') as any)?.text).toBe(text);
    expect(listingText(events)).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
  });
  it.each([
    ['generate-background', 'a Diwali backdrop for this 4 BHK villa'],
    ['design-ideas', 'design ideas for my 1.45 Cr listing'],
  ])('still dispatches %s on the panel for "%s"', async (actionId, text) => {
    llm.route.mockResolvedValue({ type: 'action', actionId, args: {} });
    const events = await collect(await run(msg(text)));
    expect(registryProbe.calls).toContain(actionId);
    expect(registryProbe.calls.length).toBeGreaterThan(0); // dispatched (stub-era `unavailable` check retired 2026-12-02)
    expect(listingText(events)).toEqual([]);
    expect(types(events)).not.toContain('handover');
  });

  // Contract: invalid args are reported (unsupported) before the structural refusal; no handler, no Listing text.
  it('reports unsupported for invalid rewrite-text args on a linked element before refusing', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: { instruction: 42 } });
    const events = await collect(await run(msg('shorten this', { selection: [{ id: 'p1', type: 'text', slot: 'property.price' }] })));
    expect((events.find((e: any) => e.type === 'error') as any)?.code).toBe('unsupported');
    expect(types(events).at(-1)).toBe('done');
    expect(registryProbe.calls).toEqual([]);
    expect(listingText(events)).toEqual([]);
  });
});

describe('security hardening', () => {
  const sel = (n: number) => ({ id: 's1', type: 'text', text: 'a'.repeat(n) });

  // Contract: Expected selection text <= 500 chars / message text <= 2000 chars; Location: assistantRunRequestSchema.safeParse; Condition: boundary lengths.
  it('rejects a selection item text over 500 chars and accepts exactly 500', () => {
    expect(assistantRunRequestSchema.safeParse(msg('hi', { selection: [sel(501)] })).success).toBe(false);
    expect(assistantRunRequestSchema.safeParse(msg('hi', { selection: [sel(500)] })).success).toBe(true);
  });
  it('rejects a message text over 2000 chars and accepts exactly 2000', () => {
    expect(assistantRunRequestSchema.safeParse(msg('a'.repeat(2001))).success).toBe(false);
    expect(assistantRunRequestSchema.safeParse(msg('a'.repeat(2000))).success).toBe(true);
  });

  // Contract: the signal given to llm.route aborts when the caller's signal aborts (not necessarily the same object).
  it('aborts the signal passed to route when the caller signal aborts', async () => {
    const ac = new AbortController();
    let routed: AbortSignal | undefined;
    llm.route.mockImplementation(async (_t: string, _c: unknown, s: AbortSignal) => { routed = s; return { type: 'question', text: 'q' }; });
    await collect(await run(msg('hi'), ac.signal));
    expect(routed).toBeDefined();
    expect(routed!.aborted).toBe(false);
    ac.abort();
    expect(routed!.aborted).toBe(true);
  });

  // Contract: after the 30 s timeout the signal given to llm.route is aborted, cancelling the provider call.
  it('aborts the signal passed to route when the 30 s timeout fires', async () => {
    vi.useFakeTimers();
    try {
      let routed: AbortSignal | undefined;
      llm.route.mockImplementation((_t: string, _c: unknown, s: AbortSignal) => { routed = s; return new Promise(() => undefined); });
      const pending = (async () => collect(await run(msg('three design ideas'))))();
      await vi.advanceTimersByTimeAsync(30_001);
      const events = await pending;
      expect(routed?.aborted).toBe(true);
      expect((events.find((e: any) => e.type === 'error') as any)?.code).toBe('model_unavailable');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('listing-fact guard — text-valued explicit changes', () => {
  const listingText = (events: AssistantEvent[]) => events.filter((e: any) => e.type === 'text' && /listing/i.test((e as any).text));
  const freeEl = { id: 'f1', type: 'text', text: 'Open house Sunday' };
  const changes = [
    'change the address to Park Road',
    'update the agent name to Priya Shah',
    'set my email to priya@example.com',
    'change the contact to Rahul',
    'rename the property to Lake View Villa',
  ];
  const routes = [
    ['question', { type: 'question', text: 'Which address?' }],
    ['design-ideas', { type: 'action', actionId: 'design-ideas', args: {} }],
  ] as const;
  const cases = changes.flatMap(t => routes.flatMap(([n, r]) => (['panel', 'quick-edit'] as const).map(s => [t, n, s, r] as const)));

  // AC4 Contract: Expected: /listing/i text, no error/result/handover/question, no handler, done last;
  // Location: events + registry probe; Condition: explicit change verb + TEXT value for a listing fact, any route, either surface.
  it.each(cases)('refuses "%s" routed to %s on %s', async (text, _n, surface, route) => {
    llm.route.mockResolvedValue(route);
    const events = await collect(await run(msg(text, { surface })));
    expect(listingText(events).length).toBeGreaterThan(0);
    expect(types(events)).not.toContain('error');
    expect(types(events)).not.toContain('result');
    expect(types(events)).not.toContain('handover');
    expect(types(events)).not.toContain('question');
    expect(registryProbe.calls).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
  });

  // Contract: non-fact edit on an unlinked selection is dispatched.
  it('dispatches "change the headline to Luxury living" routed to rewrite-text on an unlinked selection', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: {} });
    const events = await collect(await run(msg('change the headline to Luxury living', { selection: [freeEl] })));
    expect(registryProbe.calls).toContain('rewrite-text');
    expect(listingText(events)).toEqual([]);
    expect(registryProbe.calls.length).toBeGreaterThan(0); // dispatched (stub-era `unavailable` check retired 2026-12-02)
  });

  // Contract: a mention of an address (no change verb + value) is not refused.
  it('dispatches "design ideas for my Park Road listing" routed to design-ideas on the panel', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'design-ideas', args: {} });
    const events = await collect(await run(msg('design ideas for my Park Road listing')));
    expect(registryProbe.calls).toContain('design-ideas');
    expect(listingText(events)).toEqual([]);
    expect(registryProbe.calls.length).toBeGreaterThan(0); // dispatched (stub-era `unavailable` check retired 2026-12-02)
  });
  it('hands over "make a version for the Park Road home" from quick-edit', async () => {
    const text = 'make a version for the Park Road home';
    llm.route.mockResolvedValue({ type: 'action', actionId: 'make-version', args: {} });
    const events = await collect(await run(msg(text, { surface: 'quick-edit' })));
    expect((events.find((e: any) => e.type === 'handover') as any)?.text).toBe(text);
    expect(listingText(events)).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
  });
});

describe('listing-fact guard — direct action instructions', () => {
  const listingText = (events: AssistantEvent[]) => events.filter((e: any) => e.type === 'text' && /listing/i.test((e as any).text));
  const freeEl = { id: 'f1', type: 'text', text: 'Open house Sunday' };
  const direct = (instruction: string, selection: unknown[]) =>
    ({ request: { kind: 'action', actionId: 'rewrite-text', args: { instruction } }, selection, idempotencyKey: 'k', surface: 'panel' }) as any;

  // AC4 Contract: Expected: /listing/i text, no error/result, no handler lookup, done last; Location: events + registry probe;
  // Condition: direct rewrite-text whose args.instruction is an explicit fact change (change verb + value), empty selection.
  it.each([
    'change the price to 1.2 Cr',
    'set the area to 1450 sq ft',
    'change the address to Park Road',
    'rename the property to Lake View Villa',
  ])('refuses direct rewrite-text instruction "%s" without dispatching', async instruction => {
    const events = await collect(await run(direct(instruction, [])));
    expect(listingText(events).length).toBeGreaterThan(0);
    expect(types(events)).not.toContain('error');
    expect(types(events)).not.toContain('result');
    expect(registryProbe.calls).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
    expect(llm.route).not.toHaveBeenCalled();
  });

  // Contract: style-only instruction on an unlinked selection is dispatched (stub -> unavailable).
  it('dispatches direct rewrite-text "make it shorter" on an unlinked selection', async () => {
    const events = await collect(await run(direct('make it shorter', [freeEl])));
    expect(registryProbe.calls).toContain('rewrite-text');
    expect(registryProbe.calls.length).toBeGreaterThan(0); // dispatched (stub-era `unavailable` check retired 2026-12-02)
    expect(listingText(events)).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
  });

  // Contract: "make the price bigger" carries no new value -> not refused by wording; dispatched on an unlinked selection.
  it('dispatches direct rewrite-text "make the price bigger" on an unlinked selection', async () => {
    const events = await collect(await run(direct('make the price bigger', [freeEl])));
    expect(registryProbe.calls).toContain('rewrite-text');
    expect(registryProbe.calls.length).toBeGreaterThan(0); // dispatched (stub-era `unavailable` check retired 2026-12-02)
    expect(listingText(events)).toEqual([]);
    expect(types(events).at(-1)).toBe('done');
  });
});

// Codex r3 Contract: message.sourceText (optional, <=5000) reaches the rewrite-text handler as args.sourceText on quick-edit only.
describe('message sourceText', () => {
  const SRC = 'Unsaved current wording of the headline. '.repeat(20);
  const sel = [{ id: 't1', type: 'text', text: 'stale' }];
  const body = (surface: string, sourceText?: string) =>
    msg('make it punchier', { surface, selection: sel, request: { kind: 'message', text: 'make it punchier', ...(sourceText === undefined ? {} : { sourceText }) } });
  beforeEach(() => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: { targetId: 't1' } });
    llm.streamText.mockImplementation(() => (async function* () { yield JSON.stringify(['a', 'b', 'c']); })());
    db.infographic.findFirst.mockResolvedValue({ id: 'd1', canvasData: { elements: [{ id: 't1', type: 'text', content: 'stored' }] } });
  });
  it('schema accepts sourceText up to 5000 and rejects more', () => {
    expect(assistantRunRequestSchema.safeParse(body('quick-edit', 'x'.repeat(5000))).success).toBe(true);
    expect(assistantRunRequestSchema.safeParse(body('quick-edit', 'x'.repeat(5001))).success).toBe(false);
  });
  it('quick-edit: handler rewrites the supplied sourceText', async () => {
    const events = await collect(await run({ ...body('quick-edit', SRC), designId: 'd1' }));
    expect(registryProbe.calls).toContain('rewrite-text');
    expect(llm.streamText.mock.calls[0][0]).toContain(SRC.trim());
    expect(events.find((e: any) => e.type === 'error')).toBeUndefined();
  });
  it('panel surface ignores sourceText', async () => {
    await collect(await run({ ...body('panel', SRC), designId: 'd1' }));
    const prompts = llm.streamText.mock.calls.map(c => String(c[0]));
    expect(prompts.every(p => !p.includes(SRC.trim()))).toBe(true);
  });
  it('sourceText over 5000 is unsupported / 400 and nothing is dispatched', async () => {
    let events: AssistantEvent[] = []; let thrown: any;
    try { events = await collect(await run({ ...body('quick-edit', 'x'.repeat(5001)), designId: 'd1' })); } catch (e) { thrown = e; }
    const rejected = thrown?.getStatus?.() === 400 || events.some((e: any) => e.type === 'error' && e.code === 'unsupported');
    expect(rejected).toBe(true);
    expect(registryProbe.calls).not.toContain('rewrite-text');
  });
  // Contract: the router invents a tone outside REWRITE_TEXT_TONES ("friendly and inviting"). The typed words
  // become the instruction (they reach the rewrite prompt) and the run never ends in error unsupported.
  it('quick-edit: a router-invented tone is dropped and the typed words carry the rewrite', async () => {
    const typed = 'Make it sound friendly and inviting';
    llm.route.mockResolvedValue({ type: 'action', actionId: 'rewrite-text', args: { targetId: 't1', tone: 'friendly and inviting' } });
    const events = await collect(await run({ ...msg(typed, { surface: 'quick-edit', selection: sel, request: { kind: 'message', text: typed, sourceText: SRC } }), designId: 'd1' }));
    expect(registryProbe.calls).toContain('rewrite-text');
    expect(llm.streamText.mock.calls[0][0]).toContain(typed);
    expect(events.find((e: any) => e.type === 'error')).toBeUndefined();
  });
  // Contract: GPT-4o's observed reply {"type":"rewrite-text","args":{...}} (action id in "type") routes to rewrite-text.
  it('quick-edit: a reply with the action id in "type" still rewrites', async () => {
    const typed = 'Make it sound friendly and inviting';
    llm.route.mockResolvedValue({ type: 'rewrite-text', args: { targetId: 't1', instruction: typed } });
    const events = await collect(await run({ ...msg(typed, { surface: 'quick-edit', selection: sel, request: { kind: 'message', text: typed, sourceText: SRC } }), designId: 'd1' }));
    expect(registryProbe.calls).toContain('rewrite-text');
    expect(llm.streamText.mock.calls[0][0]).toContain(typed);
    expect(events.find((e: any) => e.type === 'error')).toBeUndefined();
  });
  // Contract: the same shape on a listing-fact change is still refused before any dispatch.
  it('a reply with the action id in "type" still meets the listing refusal', async () => {
    llm.route.mockResolvedValue({ type: 'rewrite-text', args: { targetId: 't1' } });
    const events = await collect(await run({ ...msg('change the price to 1.2 Cr', { surface: 'quick-edit', selection: sel }), designId: 'd1' }));
    expect(registryProbe.calls).not.toContain('rewrite-text');
    expect(events.some((e: any) => e.type === 'text' && /listing/i.test(e.text))).toBe(true);
  });
});

describe('US-EDIT-082 progress and dead ends (server)', () => {
  it('TC-EDIT-082-03 a typed message shows "Reading your request" once and done counts the model call', async () => {
    llm.route.mockResolvedValue({ type: 'question', text: 'Which room?' });
    const events = await collect(await run(msg('make it nicer')));
    expect(events.filter((e: any) => e.type === 'step' && e.label === 'Reading your request')).toHaveLength(1);
    expect(events.at(-1)).toEqual({ type: 'done', modelCalls: 1 });
  });
  it('TC-EDIT-082-04 an unsupported request answers "I can\'t do that yet."', async () => {
    llm.route.mockResolvedValue({ type: 'action', actionId: 'post-to-instagram', args: {} });
    const events = await collect(await run(msg('Post this to Instagram')));
    expect(events.find(e => e.type === 'error')).toEqual({ type: 'error', code: 'unsupported', message: "I can't do that yet." });
  });
});
