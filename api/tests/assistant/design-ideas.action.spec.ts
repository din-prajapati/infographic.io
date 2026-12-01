import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { db, fetchSpy } = vi.hoisted(() => ({
  db: { infographic: { findMany: vi.fn(), findFirst: vi.fn() } },
  fetchSpy: vi.fn(),
}));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));
vi.mock('openai', () => { throw new Error('design-ideas must not touch OpenAI'); });
vi.mock('@google/generative-ai', () => { throw new Error('design-ideas must not touch Gemini'); });

import { assistantEventSchema, ASSISTANT_CREDITS, type AssistantEvent } from '@shared/assistant';
import { designIdeasAction } from '../../src/modules/assistant/actions/design-ideas.action';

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
});
