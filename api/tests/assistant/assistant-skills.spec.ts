// M-EDIT-10 Skills Phase A — JSON skills validated at load; kind 'skill' runs one allowlisted action.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  property: { findFirst: vi.fn() },
  infographic: { findFirst: vi.fn() },
  assistantRun: { create: vi.fn(), update: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));
const { handled } = vi.hoisted(() => ({ handled: [] as { id: string; args: unknown }[] }));
vi.mock('../../src/modules/assistant/actions/registry', async importOriginal => {
  const actual: any = await importOriginal();
  return { ...actual, getActionHandler: (id: string) => async function* ({ args }: any) { handled.push({ id, args }); yield { type: 'text', text: `ran ${id}` }; } };
});

import { assistantRunRequestSchema, type AssistantEvent } from '@shared/assistant';
import { SKILLS, getSkill, skillArgs, skillSchema, summarizeSkill } from '@shared/skills';
import { AssistantService } from '../../src/modules/assistant/assistant.service';

async function collect(events: AsyncIterable<AssistantEvent>) { const out: AssistantEvent[] = []; for await (const e of events) out.push(e); return out; }
const skillBody = (skillId: string, inputs?: Record<string, string>) => ({ request: { kind: 'skill', skillId, ...(inputs ? { inputs } : {}) }, selection: [], idempotencyKey: 'k', surface: 'panel' });

let service: AssistantService;
beforeEach(() => {
  vi.resetAllMocks();
  handled.length = 0;
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  db.assistantRun.create.mockResolvedValue({ id: 'run-s' });
  db.assistantRun.update.mockResolvedValue({});
  service = new AssistantService({ route: vi.fn(), streamText: vi.fn() } as any);
});
const run = (body: unknown) => service.run({ user: { id: 'u1', organizationId: 'o1' }, body, signal: new AbortController().signal });

describe('skill registry', () => {
  it('TC-01 loads the four built-in skills with unique ids', () => {
    expect(SKILLS.map(skill => skill.id)).toEqual(['just-listed', 'open-house-flyer', 'sold-announcement', 'price-improved', 'fresh-layouts']);
  });

  it('TC-02 rejects a skill whose action or args the action schema would not accept', () => {
    const base = { id: 'bad-one', name: 'Bad', description: 'x', icon: 'tag', effect: 'changes-design', steps: ['a'], inputs: [] };
    expect(skillSchema.safeParse({ ...base, action: { actionId: 'delete-everything', args: {} } }).success).toBe(false);
    expect(skillSchema.safeParse({ ...base, action: { actionId: 'make-version', args: { kind: 'demolished' } } }).success).toBe(false);
    expect(skillSchema.safeParse({ ...base, action: { actionId: 'make-version', args: { kind: 'sold' } }, extra: 1 }).success).toBe(false);
  });

  it('TC-03 the summary never exposes action args; answers fill declared inputs only', () => {
    const summary = summarizeSkill(getSkill('open-house-flyer')!);
    expect(summary).not.toHaveProperty('action');
    expect(summary.actionId).toBe('make-version');
    expect(skillArgs(getSkill('open-house-flyer')!, { time: ' Sat 11am ', kind: 'sold' })).toEqual({ kind: 'open-house', time: 'Sat 11am' });
  });

  it('US-EDIT-058 every skill says what it does to the design, and the summary carries it', () => {
    const base = { id: 'ok-one', name: 'Ok', description: 'x', icon: 'tag', steps: ['a'], inputs: [], action: { actionId: 'make-version', args: { kind: 'sold' } } };
    expect(skillSchema.safeParse({ ...base, effect: 'creates-copy' }).success).toBe(true);
    expect(skillSchema.safeParse(base).success).toBe(false);
    expect(skillSchema.safeParse({ ...base, effect: 'deletes-design' }).success).toBe(false);
    // Built-in skills edit the open design today, so none may claim to make a copy.
    expect(SKILLS.map(skill => [skill.id, skill.effect])).toEqual(SKILLS.map(skill => [skill.id, 'changes-design']));
    expect(SKILLS.filter(skill => /copy/i.test(skill.description))).toEqual([]);
    expect(summarizeSkill(getSkill('sold-announcement')!).effect).toBe('changes-design');
  });

  it('TC-04 the request schema accepts kind skill with a well-formed id only', () => {
    expect(assistantRunRequestSchema.safeParse({ ...skillBody('sold-announcement') }).success).toBe(true);
    expect(assistantRunRequestSchema.safeParse({ ...skillBody('../etc') }).success).toBe(false);
  });
});

describe('kind: skill runs', () => {
  it('TC-05 runs the preset action with the skill args, after a Using step, and records the skill', async () => {
    const events = await collect(await run(skillBody('sold-announcement')));
    expect(events.map(e => e.type)).toEqual(['meta', 'step', 'step', 'text', 'done']);
    expect(events[2]).toEqual({ type: 'step', label: 'Using Sold announcement' });
    expect(handled).toEqual([{ id: 'make-version', args: { kind: 'sold' } }]);
    expect(db.assistantRun.create.mock.calls[0][0].data).toMatchObject({ requestKind: 'skill', skillId: 'sold-announcement', actionId: 'make-version' });
  });

  it('TC-06 passes the answer to a declared input', async () => {
    await collect(await run(skillBody('open-house-flyer', { time: 'Sun 2-5pm' })));
    expect(handled).toEqual([{ id: 'make-version', args: { kind: 'open-house', time: 'Sun 2-5pm' } }]);
  });

  it('TC-07 an unknown skill is unsupported and runs nothing', async () => {
    const events = await collect(await run(skillBody('not-a-skill')));
    expect(events.some(e => e.type === 'error' && e.code === 'unsupported')).toBe(true);
    expect(handled).toEqual([]);
  });

  it('TC-08 a skill answer that names a new listing fact value is refused like any action', async () => {
    const events = await collect(await run({ ...skillBody('open-house-flyer', { time: 'x' }), request: { kind: 'skill', skillId: 'open-house-flyer', inputs: { time: 'change the price to 500000' } } }));
    expect(handled).toEqual([]);
    expect(events.some(e => e.type === 'text' && /Listing/.test(e.text))).toBe(true);
  });
});
