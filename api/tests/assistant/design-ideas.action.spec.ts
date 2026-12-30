import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { db, fetchSpy } = vi.hoisted(() => ({
  db: { infographic: { findMany: vi.fn(), findFirst: vi.fn() } },
  fetchSpy: vi.fn(),
}));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));
vi.mock('openai', () => { throw new Error('design-ideas must not touch OpenAI'); });
vi.mock('@google/generative-ai', () => { throw new Error('design-ideas must not touch Gemini'); });
vi.mock('../../src/modules/assistant/assistant-llm.service', () => ({ AssistantLlmService: class {} }));

import { assistantEventSchema, ASSISTANT_CREDITS, type AssistantEvent } from '@shared/assistant';
import { designIdeasAction } from '../../src/modules/assistant/actions/design-ideas.action';
import { AssistantService } from '../../src/modules/assistant/assistant.service';

// Contract assumptions (see report): current canvas size arrives as context.design.{canvasWidth,canvasHeight};
// templates are read via prisma.infographic.findMany (aiModel 'canvas-template'), with proven/name/canvasData
// in propertyData.canvasDesign. Result payload: { kind:'design-ideas', templates:[{id,name}], assumed:string }.

const user = { id: 'user-1', organizationId: 'org-1' };
const row = (id: string, name: string, o: { proven?: boolean; w?: number; h?: number } = {}) => ({
  id, createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-01'),
  aiModel: 'canvas-template',
  propertyData: { canvasDesign: { name, proven: o.proven ?? true, canvasData: { canvasWidth: o.w ?? 1080, canvasHeight: o.h ?? 1080, elements: [] } } },
});
const ctx = (size?: { w: number; h: number }) => ({
  surface: 'panel' as const, selection: [],
  design: size ? { id: 'd1', canvasWidth: size.w, canvasHeight: size.h } : { id: 'd1' },
});
async function run(rows: any[], context: any = ctx({ w: 1080, h: 1080 }), args: unknown = {}) {
  db.infographic.findMany.mockResolvedValue(rows);
  const events: AssistantEvent[] = [];
  for await (const e of designIdeasAction({ args, context, user, signal: new AbortController().signal } as any)) events.push(e);
  return events;
}
const result = (ev: AssistantEvent[]) => ev.find(e => e.type === 'result') as Extract<AssistantEvent, { type: 'result' }> | undefined;
const ids = (ev: AssistantEvent[]) => ((result(ev)?.data as any)?.templates ?? []).map((t: any) => t.id);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('fetch', fetchSpy);
});

describe('design-ideas action', () => {
  // AC1 Contract: result event {kind:'design-ideas', templates:[{id,name}], assumed:string}; Location: yielded events; Condition: proven templates exist.
  it('emits a result with kind design-ideas, ids+names and a non-empty assumed line, then done', async () => {
    const ev = await run([row('t1', 'Just Listed A'), row('t2', 'Open House B')]);
    const r = result(ev)!;
    expect(r.actionId).toBe('design-ideas');
    const d: any = r.data;
    expect(d.kind).toBe('design-ideas');
    expect(d.templates).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 't1', name: 'Just Listed A' }),
      expect.objectContaining({ id: 't2', name: 'Open House B' }),
    ]));
    expect(typeof d.assumed).toBe('string');
    expect(d.assumed.length).toBeGreaterThan(0);
    expect(ev[ev.length - 1]).toEqual({ type: 'done' });
    for (const e of ev) expect(assistantEventSchema.safeParse(e).success).toBe(true);
  });

  // Contract: at most 3 templates even when 6 proven exist.
  it('returns at most 3 templates', async () => {
    const ev = await run(Array.from({ length: 6 }, (_, i) => row(`t${i}`, `T${i}`)));
    expect(ids(ev)).toHaveLength(3);
  });

  // Contract: non-proven templates never appear.
  it('never returns a non-proven template', async () => {
    const ev = await run([row('bad1', 'Draft', { proven: false }), row('ok', 'Good'), row('bad2', 'Draft2', { proven: false })]);
    expect(ids(ev)).toEqual(['ok']);
  });

  // Contract: size match preferred over non-matching proven templates.
  it('prefers templates matching the current canvas size', async () => {
    const ev = await run([
      row('sq1', 'Sq1', { w: 1080, h: 1080 }), row('sq2', 'Sq2', { w: 1080, h: 1080 }),
      row('st1', 'Story1', { w: 1080, h: 1920 }), row('st2', 'Story2', { w: 1080, h: 1920 }),
    ], ctx({ w: 1080, h: 1920 }));
    expect(ids(ev).slice(0, 2).sort()).toEqual(['st1', 'st2']);
  });

  // Contract: fallback fills with any proven when fewer than 3 match; matching come first.
  it('falls back to other proven templates when fewer than 3 match the size', async () => {
    const ev = await run([
      row('sq1', 'Sq1'), row('sq2', 'Sq2'), row('st1', 'Story1', { w: 1080, h: 1920 }),
    ], ctx({ w: 1080, h: 1920 }));
    expect(ids(ev)[0]).toBe('st1');
    expect([...ids(ev)].sort()).toEqual(['sq1', 'sq2', 'st1']);
  });

  // Contract: no size in context -> still returns proven templates.
  it('works when the context carries no canvas size', async () => {
    const ev = await run([row('a', 'A'), row('b', 'B')], ctx());
    expect([...ids(ev)].sort()).toEqual(['a', 'b']);
  });

  // Contract: free action, no model/image call.
  it('is free: no network call, no LLM module, no paid cost event', async () => {
    const ev = await run([row('a', 'A')]);
    expect(ASSISTANT_CREDITS['design-ideas']).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
    const cost = ev.find(e => e.type === 'cost') as any;
    if (cost) expect(cost.credits).toBe(0);
    expect(result(ev)).toBeDefined();
  });

  // AC5 server: zero proven templates -> message saying none available, no templates, no crash.
  it('says none are available when there are no proven templates', async () => {
    const ev = await run([row('d', 'Draft', { proven: false })]);
    expect(ids(ev)).toHaveLength(0);
    const textual = ev.filter(e => e.type === 'text' || e.type === 'error' || e.type === 'result')
      .map(e => JSON.stringify(e)).join(' ').toLowerCase();
    expect(textual).toMatch(/no .*(template|design)|none|no proven/);
    expect(ev[ev.length - 1]).toEqual({ type: 'done' });
  });

  it('says none are available when the template table is empty', async () => {
    const ev = await run([]);
    expect(ids(ev)).toHaveLength(0);
    expect(ev.some(e => e.type === 'text' || e.type === 'result')).toBe(true);
    expect(ev.some(e => e.type === 'error')).toBe(false);
    expect(ev[ev.length - 1]).toEqual({ type: 'done' });
  });

  // Negative: DB failure -> error event + done, never throws out of the generator.
  it('yields an error then done when the database throws', async () => {
    db.infographic.findMany.mockRejectedValue(new Error('db down'));
    const events: AssistantEvent[] = [];
    for await (const e of designIdeasAction({ args: {}, context: ctx(), user, signal: new AbortController().signal } as any)) events.push(e);
    expect(events.some(e => e.type === 'error')).toBe(true);
    expect(events[events.length - 1]).toEqual({ type: 'done' });
    expect(result(events)).toBeUndefined();
  });

  // Mutation guard: query must be scoped to curated templates.
  it('queries only canvas-template rows', async () => {
    await run([row('a', 'A')]);
    expect(db.infographic.findMany).toHaveBeenCalled();
    expect(JSON.stringify(db.infographic.findMany.mock.calls[0][0])).toContain('canvas-template');
  });

  it('requires boolean true for proven and drops malformed metadata and names', async () => {
    const truthy = row('truthy', 'Not proven');
    const missing = row('missing', 'No flag');
    Object.assign(truthy.propertyData.canvasDesign, { proven: 'true' });
    Reflect.deleteProperty(missing.propertyData.canvasDesign, 'proven');
    const ev = await run([
      { id: 'null', propertyData: null },
      { id: 'array', propertyData: [] },
      truthy, missing, row('blank', '  '), row('ok', 'Good'),
    ]);
    expect(ids(ev)).toEqual(['ok']);
  });

  it('does not query or emit events for an already aborted request', async () => {
    const controller = new AbortController();
    controller.abort();
    const events: AssistantEvent[] = [];
    for await (const event of designIdeasAction({ args: {}, context: ctx(), user, signal: controller.signal })) events.push(event);
    expect(events).toEqual([]);
    expect(db.infographic.findMany).not.toHaveBeenCalled();
  });

  it('does not emit a result when aborted while the template query is pending', async () => {
    const controller = new AbortController();
    db.infographic.findMany.mockImplementation(async () => {
      controller.abort();
      return [row('a', 'A')];
    });
    const events: AssistantEvent[] = [];
    for await (const event of designIdeasAction({ args: {}, context: ctx(), user, signal: controller.signal })) events.push(event);
    expect(events).toEqual([]);
  });
});

describe('design-ideas through AssistantService', () => {
  const body = {
    designId: 'd1', surface: 'panel', selection: [], idempotencyKey: 'design-ideas-test',
    request: { kind: 'action', actionId: 'design-ideas', args: {} },
  };

  it('loads the caller-owned design size and returns matching template ids first without routing', async () => {
    const llm = { route: vi.fn(), streamText: vi.fn() };
    db.infographic.findFirst.mockResolvedValue({
      id: 'd1', propertyData: { canvasDesign: { canvasData: { canvasWidth: 1080, canvasHeight: 1920 } } },
    });
    db.infographic.findMany.mockResolvedValue([
      row('sq1', 'Square'), row('st1', 'Story', { h: 1920 }), row('sq2', 'Square 2'),
    ]);
    const stream = await new AssistantService(llm).run({ user, body, signal: new AbortController().signal });
    const events: AssistantEvent[] = [];
    for await (const event of stream) events.push(event);
    expect(ids(events)).toEqual(['st1', 'sq1', 'sq2']);
    expect(db.infographic.findFirst).toHaveBeenCalledWith({
      where: { id: 'd1', userId: 'user-1', aiModel: 'canvas-editor' },
      select: { id: true, propertyData: true },
    });
    expect(llm.route).not.toHaveBeenCalled();
    expect(llm.streamText).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    // Contract change (owner decision 2026-12-29, US-EDIT-082): the run's done event carries its model-call count.
    expect(events.at(-1)).toEqual({ type: 'done', modelCalls: 0 });
  });

  it.each([
    undefined, null, {}, [],
    { canvasDesign: { canvasData: { canvasWidth: '1080', canvasHeight: 1920 } } },
    { canvasDesign: { canvasData: { canvasWidth: -1, canvasHeight: 1920 } } },
    { canvasDesign: { canvasData: { canvasWidth: Infinity, canvasHeight: NaN } } },
  ])('omits invalid canvas dimensions from the service context: %j', async propertyData => {
    const llm = { route: vi.fn().mockResolvedValue({ type: 'question', text: 'Which direction?' }), streamText: vi.fn() };
    db.infographic.findFirst.mockResolvedValue({ id: 'd1', propertyData });
    const stream = await new AssistantService(llm).run({
      user, body: { ...body, request: { kind: 'message', text: 'design ideas' } }, signal: new AbortController().signal,
    });
    for await (const _event of stream) { /* consume the routing result */ }
    expect(llm.route.mock.calls[0][1].design).toEqual({ id: 'd1' });
  });
});

// US-EDIT-083 — ideas ranked by listing fit, the current template left out, and a plain sentence built in code.
describe('US-EDIT-083 design ideas fit the listing', () => {
  const MARKETS = ['IN', 'US', 'GB', 'CA', 'AE', 'EU'];
  const tpl = (id: string, name: string, w: number, h: number, markets = MARKETS) => {
    const r = row(id, name, { w, h });
    Object.assign(r.propertyData.canvasDesign, { markets });
    return r;
  };
  const LIBRARY = [
    tpl('luxury', 'Luxury Home Showcase', 1080, 1920),
    tpl('story', 'Premium Listing — Story', 1080, 1920),
    tpl('status', 'WhatsApp Listing Status', 1080, 1920),
    tpl('tower', 'India Tower Story', 1080, 1920, ['IN']),
    tpl('post', 'WhatsApp Listing Post', 1080, 1080),
  ];
  const apartment = { id: 'p1', name: 'Sunrise Residency', address: 'Baner, Pune', type: 'Apartment', transaction: 'sale', currency: 'INR', amount: '12000000', beds: '3', baths: '2', area: '1450', features: [], country: 'IN' };
  const withListing = (property: object | undefined, design: object = { id: 'd1', canvasWidth: 1080, canvasHeight: 1920 }) =>
    ({ surface: 'panel' as const, selection: [], design, ...(property ? { property } : {}) });

  it('TC-EDIT-083-01 an apartment for sale in India at 1080 × 1920 ranks apartment templates above the villa one', async () => {
    const ev = await run(LIBRARY, withListing(apartment));
    expect(ids(ev)).toEqual(['story', 'status', 'tower']);
    expect(ids(ev)).not.toContain('luxury');
  });

  it('a villa for rent prefers templates that fit villas and rentals; unknown names score neutral', async () => {
    const villa = { ...apartment, type: 'Villa', transaction: 'rent', beds: '4' };
    const ev = await run([tpl('mystery', 'Mystery Layout', 1080, 1920), tpl('tower', 'India Tower Story', 1080, 1920, ['IN']), tpl('post', 'WhatsApp Listing Post', 1080, 1920)], withListing(villa));
    expect(ids(ev)).toEqual(['post', 'mystery', 'tower']);
  });

  it('TC-EDIT-083-02 the template the design was made from is never an idea (design record or panel argument)', async () => {
    const fromDesign = await run(LIBRARY, withListing(apartment, { id: 'd1', canvasWidth: 1080, canvasHeight: 1920, sourceTemplateId: 'story' }));
    expect(ids(fromDesign)).not.toContain('story');
    expect(ids(fromDesign)).toEqual(['status', 'tower', 'luxury']);
    const fromArgs = await run(LIBRARY, withListing(apartment), { currentTemplateId: 'status' });
    expect(ids(fromArgs)).not.toContain('status');
  });

  // US-EDIT-086 AC1 (found in the browser walk 2026-12-30): the result names the template the design came from.
  it('names the source template when the design records one, and leaves it out otherwise', async () => {
    const fromDesign = await run(LIBRARY, withListing(apartment, { id: 'd1', canvasWidth: 1080, canvasHeight: 1920, sourceTemplateId: 'story' }));
    expect((result(fromDesign)!.data as { currentTemplate?: string }).currentTemplate).toBe('Premium Listing — Story');
    const none = await run(LIBRARY, withListing(apartment));
    expect(result(none)!.data).not.toHaveProperty('currentTemplate');
  });

  it('TC-EDIT-083-03 the sentence names the home, deal, market and size; no model is touched', async () => {
    const ev = await run(LIBRARY, withListing(apartment));
    expect((result(ev)!.data as any).assumed).toBe('Picked for a 3 BHK apartment for sale in India, at your 1080 × 1920 size.');
    const us = await run(LIBRARY, withListing({ ...apartment, type: 'House', country: 'US', transaction: 'rent' }));
    expect((result(us)!.data as any).assumed).toBe('Picked for a 3-bedroom house for rent in the US, at your 1080 × 1920 size.');
  });

  it('TC-EDIT-083-04 no listing ranks by size only and says so; no size says size was not used', async () => {
    const ev = await run(LIBRARY, withListing(undefined, { id: 'd1', canvasWidth: 1080, canvasHeight: 1080 }));
    expect(ids(ev)[0]).toBe('post');
    expect((result(ev)!.data as any).assumed).toBe('No listing applied, so these fit your canvas size only.');
    const noSize = await run(LIBRARY, withListing(apartment, { id: 'd1' }));
    expect((result(noSize)!.data as any).assumed).toBe('Picked for a 3 BHK apartment for sale in India. Your canvas size is unknown, so size was not used.');
  });

  it('TC-EDIT-083-05 two templates left after leaving out the current one: both are returned', async () => {
    const ev = await run(LIBRARY.slice(0, 3), withListing(apartment, { id: 'd1', canvasWidth: 1080, canvasHeight: 1920, sourceTemplateId: 'luxury' }));
    expect(ids(ev)).toEqual(['story', 'status']);
  });

  it('TC-EDIT-083-06 a template query that throws answers unavailable and logs ids only', async () => {
    db.infographic.findMany.mockRejectedValue(new Error('db down for Sunrise Residency'));
    const errorLog = vi.spyOn((await import('@nestjs/common')).Logger.prototype, 'error').mockImplementation(() => {});
    const events: AssistantEvent[] = [];
    for await (const e of designIdeasAction({ args: {}, context: withListing(apartment), user, signal: new AbortController().signal } as any)) events.push(e);
    expect(events.find(e => e.type === 'error')).toEqual({ type: 'error', code: 'unavailable', message: 'Design ideas could not load templates. Please try again.' });
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain('Sunrise');
    errorLog.mockRestore();
  });

  it('reads the source template from the owned design through the service, with no model call', async () => {
    const llm = { route: vi.fn(), streamText: vi.fn() };
    db.infographic.findFirst.mockResolvedValue({ id: 'd1', propertyData: { canvasDesign: { sourceTemplateId: 'story', canvasData: { canvasWidth: 1080, canvasHeight: 1920 } } } });
    db.infographic.findMany.mockResolvedValue(LIBRARY);
    const stream = await new AssistantService(llm).run({ user, body: { designId: 'd1', surface: 'panel', selection: [], idempotencyKey: 'ideas-083', request: { kind: 'action', actionId: 'design-ideas', args: {} } } as any, signal: new AbortController().signal });
    const events: AssistantEvent[] = [];
    for await (const event of stream) events.push(event);
    expect(ids(events)).not.toContain('story');
    expect(llm.streamText).not.toHaveBeenCalled();
    expect(events.at(-1)).toEqual({ type: 'done', modelCalls: 0 });
  });
});

// US-EDIT-086 AC3 — the template's own sale/rent metadata (US-TPL-011) wins over the fit table.
describe('US-EDIT-086 template sale or rent', () => {
  const withDeals = (id: string, name: string, transactions?: unknown) => {
    const r = row(id, name, { w: 1080, h: 1920 });
    Object.assign(r.propertyData.canvasDesign, { markets: ['IN'], ...(transactions !== undefined ? { transactions } : {}) });
    return r;
  };
  const sale = { surface: 'panel' as const, selection: [], design: { id: 'd1', canvasWidth: 1080, canvasHeight: 1920 },
    property: { id: 'p1', name: 'Sunrise', address: 'Powai, Mumbai', type: 'Apartment', transaction: 'sale', currency: 'INR', amount: '1', beds: '3', baths: '2', area: '', features: [], country: 'IN' } };
  it('TC-EDIT-086-03 a rent-only template ranks below a sale one for a sale listing, whatever the table says', async () => {
    // The table says Premium Listing — Story suits sale; its own metadata says rent only.
    const ev = await run([withDeals('story', 'Premium Listing — Story', ['rent']), withDeals('status', 'WhatsApp Listing Status')], sale);
    expect(ids(ev)).toEqual(['status', 'story']);
    const malformed = await run([withDeals('story', 'Premium Listing — Story', ['lease']), withDeals('status', 'WhatsApp Listing Status')], sale);
    expect(ids(malformed)).toEqual(['story', 'status']);
  });
});

