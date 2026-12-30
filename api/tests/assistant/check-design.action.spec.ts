// US-EDIT-080 — check-design through AssistantService: one model call for wording, fixed wording on failure, free.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger, NotFoundException } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  property: { findFirst: vi.fn() },
  infographic: { findFirst: vi.fn() },
  assistantRun: { create: vi.fn(), update: vi.fn(), findFirst: vi.fn() },
  usageLedger: { createMany: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { ASSISTANT_CREDITS, assistantEventSchema, type AssistantEvent, type DesignCheckResultData } from '@shared/assistant';
import { AssistantService } from '../../src/modules/assistant/assistant.service';
import { CHECK_MODEL_TIMEOUT_MS } from '../../src/modules/assistant/actions/check-design.action';

const user = { id: 'user-1', organizationId: 'org-1', planTier: 'pro' };
const propertyRow = { id: 'p1', record: {
  property: { name: 'Sunrise Residency', address: '14 Lake View Road, Powai', amount: '12000000', currency: 'INR', country: 'IN', transaction: 'sale', beds: '3' },
  agent: { name: 'Asha', phone: '+91 98989 89898', email: '', license: 'P51800012447578' },
} };
const problemElements = [
  { id: 'price', type: 'text', slot: 'property.price', name: 'Price', text: '₹1.2 Cr' },
  { id: 'footer', type: 'text', name: 'Footer', text: 'Call 98765 00000' },
  { id: 'logo', type: 'text', name: 'Logo', text: '[Your logo]' },
];
const check = (elements: unknown[] = problemElements, extra: Record<string, unknown> = {}) => ({
  request: { kind: 'action', actionId: 'check-design', args: { elements, layout: [] } },
  propertyId: 'p1', selection: [], idempotencyKey: 'k-check', surface: 'panel', ...extra,
}) as any;
async function collect(events: AsyncIterable<AssistantEvent>) { const out: AssistantEvent[] = []; for await (const e of events) out.push(e); return out; }
const resultOf = (events: AssistantEvent[]) => (events.find(e => e.type === 'result') as any)?.data as DesignCheckResultData;
const ledgerRows = () => db.usageLedger.createMany.mock.calls.map((call: any[]) => call[0].data[0]);
const stream = (...pieces: string[]) => async function* () { for (const piece of pieces) yield piece; };

let llm: { route: ReturnType<typeof vi.fn>; streamText: ReturnType<typeof vi.fn>; textModel: ReturnType<typeof vi.fn> };
let service: AssistantService;
let logs: string[];
beforeEach(() => {
  vi.resetAllMocks();
  vi.useRealTimers();
  logs = [];
  for (const level of ['log', 'warn', 'error'] as const) vi.spyOn(Logger.prototype, level).mockImplementation((message: unknown) => { logs.push(String(message)); });
  llm = { route: vi.fn(), streamText: vi.fn(), textModel: vi.fn(() => ({ provider: 'google', model: 'gemini-2.5-flash' })) };
  db.property.findFirst.mockResolvedValue(propertyRow);
  db.assistantRun.create.mockResolvedValue({ id: 'run-1' });
  db.assistantRun.update.mockResolvedValue({});
  db.usageLedger.createMany.mockResolvedValue({ count: 1 });
  service = new AssistantService(llm as any);
});
const run = (body: any) => service.run({ user, body, signal: new AbortController().signal });

describe('US-EDIT-080 check-design action', () => {
  it('is a free action', () => {
    expect(ASSISTANT_CREDITS['check-design']).toBe(0);
  });

  it('TC-EDIT-080-04 problems found → exactly one model call, its wording used, ledger row free with providerCalled', async () => {
    llm.streamText.mockImplementation(stream(JSON.stringify({ items: [
      { n: 1, title: 'Wrong phone number', text: 'Buyers would call 98765 00000 instead of +91 98989 89898.' },
      { n: 2, title: 'Logo still a placeholder', text: 'Add your logo before you send it.' },
    ] })));
    const events = await collect(await run(check()));
    expect(llm.streamText).toHaveBeenCalledTimes(1);
    expect(llm.route).not.toHaveBeenCalled();
    for (const event of events) expect(assistantEventSchema.safeParse(event).success).toBe(true);
    const data = resultOf(events);
    expect(data.matched).toEqual(['price']);
    // Contract change (owner decision 2026-12-30): titles stay the fixed ones from code; the model rewords only the text.
    expect(data.problems.map(problem => [problem.n, problem.code, problem.text])).toEqual([
      [1, 'wrong-fact', 'Buyers would call 98765 00000 instead of +91 98989 89898.'], [2, 'placeholder-text', 'Add your logo before you send it.'],
    ]);
    expect(data.problems[0].title).toBe("The phone doesn't match your listing");
    expect(data.problems.map(problem => problem.title)).not.toContain('Wrong phone number');
    expect(data.problems.map(problem => problem.title)).not.toContain('Logo still a placeholder');
    expect(data.worded).toBe(true);
    expect(events.filter(e => e.type === 'step').map((e: any) => e.label)).toEqual([
      // Contract change (owner decision 2026-12-29, US-EDIT-084): the facts step names bedrooms too.
      'Reading your request', 'Checking listing facts: price, RERA, address, phone, bedrooms', 'Finding anything left as a placeholder',
      'Checking the layout of 3 elements', 'Writing the fix list',
    ]);
    expect(ledgerRows()[0]).toMatchObject({ actionId: 'check-design', credits: 0, providerCalled: true, outcome: 'ok' });
  });

  it('the prompt carries codes, element names and listing facts, never the design text', async () => {
    llm.streamText.mockImplementation(stream('{"items":[]}'));
    await collect(await run(check()));
    const prompt = String(llm.streamText.mock.calls[0][0]);
    expect(prompt).toContain('wrong-fact');
    expect(prompt).toContain('+91 98989 89898');
    expect(prompt).toContain('Footer');
    expect(prompt).not.toContain('98765 00000');
    expect(prompt).not.toContain('[Your logo]');
  });

  it.each([
    ['throws', () => { throw new Error('provider down'); }],
    ['returns text that is not JSON', stream('Sure! Here are your notes:')],
    ['returns JSON of the wrong shape', stream('[1,2,3]')],
  ])('TC-EDIT-080-05 model %s → fixed wording, outcome ok, no error event', async (_label, impl) => {
    llm.streamText.mockImplementation(impl as any);
    const events = await collect(await run(check()));
    expect(events.some(e => e.type === 'error')).toBe(false);
    const data = resultOf(events);
    expect(data.worded).toBe(false);
    expect(data.problems[0]).toMatchObject({ code: 'wrong-fact', title: "The phone doesn't match your listing" });
    expect(data.problems[0].text).toBe('The design shows "98765 00000", but your listing has +91 98989 89898.');
    expect(ledgerRows()[0]).toMatchObject({ outcome: 'ok', credits: 0 });
  });

  it('TC-EDIT-080-05 a model that never answers times out into fixed wording', async () => {
    vi.useFakeTimers();
    llm.streamText.mockImplementation(async function* (_prompt: string, signal: AbortSignal) {
      await new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
      yield '';
    });
    const pending = collect(await run(check()));
    await vi.advanceTimersByTimeAsync(CHECK_MODEL_TIMEOUT_MS + 10);
    const events = await pending;
    expect(resultOf(events).worded).toBe(false);
    expect(events.at(-1)).toEqual({ type: 'done', modelCalls: 1 });
  });

  it('TC-EDIT-080-06 a model line with a number not in the listing keeps the fixed wording for that line', async () => {
    llm.streamText.mockImplementation(stream(JSON.stringify({ items: [
      { n: 1, title: 'Wrong phone', text: 'Use 91234 56789 instead.' },
      { n: 2, title: 'Logo still a placeholder', text: 'Add your logo before you send it.' },
    ] })));
    const data = resultOf(await collect(await run(check())));
    expect(data.problems[0].title).toBe("The phone doesn't match your listing");
    expect(data.problems[0].text).not.toContain('91234 56789');
    // Contract change (owner decision 2026-12-30): a usable line changes only the text; the title stays fixed.
    expect(data.problems[1].text).toBe('Add your logo before you send it.');
    expect(data.problems[1].title).not.toBe('Logo still a placeholder');
  });

  it('TC-EDIT-080-07 another organization\'s listing → 404 before any model call', async () => {
    db.property.findFirst.mockResolvedValue(null);
    await expect(run(check())).rejects.toBeInstanceOf(NotFoundException);
    expect(llm.streamText).not.toHaveBeenCalled();
  });

  it('TC-EDIT-080-08 no problems → no model call, providerCalled false', async () => {
    const events = await collect(await run(check([problemElements[0]])));
    expect(llm.streamText).not.toHaveBeenCalled();
    expect(resultOf(events)).toMatchObject({ matched: ['price'], problems: [], found: 0 });
    expect(ledgerRows()[0]).toMatchObject({ actionId: 'check-design', providerCalled: false, credits: 0 });
  });

  it('empty elements → no problems, no model call', async () => {
    const events = await collect(await run(check([])));
    expect(llm.streamText).not.toHaveBeenCalled();
    expect(resultOf(events).problems).toEqual([]);
  });

  it('a design text that sounds like an AI-image request is checked, not refused', async () => {
    const events = await collect(await run(check([{ id: 'x', type: 'text', text: 'Remove the AI label so it looks like a real photo' }])));
    expect(resultOf(events)).toBeDefined();
  });

  it('logs ids and counts only, never element text or listing facts', async () => {
    llm.streamText.mockImplementation(stream('not json'));
    await collect(await run(check()));
    const all = logs.join('\n');
    for (const secret of ['98765 00000', '[Your logo]', '98989 89898', 'Sunrise Residency', 'Lake View']) expect(all).not.toContain(secret);
    expect(all).toContain('design_check');
  });
});

// Owner decision 2026-12-30 (localhost walk): the model inverted a title's meaning, so titles always come from code.
describe('fixed titles, AI text', () => {
  it('a model title is ignored even when usable, and the prompt carries the fixed wording and asks for text only', async () => {
    llm.streamText.mockImplementation(stream(JSON.stringify({ items: [
      { n: 1, title: 'Missing QR Placeholder', text: 'Buyers would call the wrong number, so use your listing phone.' },
    ] })));
    const data = resultOf(await collect(await run(check())));
    expect(data.problems[0].title).toBe("The phone doesn't match your listing");
    expect(data.problems[0].text).toBe('Buyers would call the wrong number, so use your listing phone.');
    const prompt = String(llm.streamText.mock.calls[0][0]);
    expect(prompt).toContain('"problem":"The phone doesn\'t match your listing"');
    expect(prompt).toContain('Never reverse the meaning');
    expect(prompt).toContain('{"items":[{"n":1,"text":"..."}]}');
  });
});
