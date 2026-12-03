// M-EDIT-10 — @ mentions: ids from the client, values from the owned Property, elements only from the selection.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger, NotFoundException } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: {
  property: { findFirst: vi.fn() },
  infographic: { findFirst: vi.fn() },
  assistantRun: { create: vi.fn(async () => null), update: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { assistantRunRequestSchema } from '@shared/assistant';
import { AssistantService } from '../../src/modules/assistant/assistant.service';
import { buildRouterPrompt } from '../../src/modules/assistant/assistant-llm.service';
import { resolveMentions } from '../../src/modules/assistant/assistant-mentions';

const facts = { id: 'p1', name: 'Sea View Villa', address: '9 Lake Road', type: '', transaction: 'sale', currency: 'INR', amount: '12000000', beds: '3', baths: '2', area: '1800 sq ft', features: ['Pool'], agent: { name: 'Asha', phone: '+91 99999 11111', email: 'a@x.test' } };
const photos = [{ id: 'ph1', name: 'Front', src: 'https://cdn.example.test/front.jpg' }];
const selection = [{ id: 'headline', type: 'text', text: 'Lake View' }];

describe('resolveMentions', () => {
  it('TC-01 keeps a selected element with its role, and drops one that is not selected', () => {
    const out = resolveMentions([
      { kind: 'element', id: 'headline', role: 'target', label: 'Headline' },
      { kind: 'element', id: 'not-selected', role: 'target', label: 'Other' },
    ], { selection, property: facts, photos });
    expect(out).toEqual([{ kind: 'element', id: 'headline', role: 'target', label: 'Headline', elementType: 'text' }]);
  });

  it('TC-02 resolves facts and photos from the Property, forced to reference', () => {
    const out = resolveMentions([
      { kind: 'fact', id: 'property.price', role: 'target', label: 'Price' },
      { kind: 'photo', id: 'ph1', role: 'target', label: 'x' },
    ], { selection, property: facts, photos });
    expect(out).toEqual([
      { kind: 'fact', id: 'property.price', role: 'reference', label: 'Price', value: 'INR 12000000' },
      { kind: 'photo', id: 'ph1', role: 'reference', label: 'Front', value: 'https://cdn.example.test/front.jpg' },
    ]);
  });

  it('TC-03 drops unknown facts, unknown photos, duplicates, and facts without a Property', () => {
    expect(resolveMentions([
      { kind: 'fact', id: 'property.secret', role: 'reference', label: 'x' },
      { kind: 'photo', id: 'nope', role: 'reference', label: 'x' },
    ], { selection, property: facts, photos })).toEqual([]);
    expect(resolveMentions([{ kind: 'fact', id: 'property.price', role: 'reference', label: 'Price' }], { selection, photos: [] })).toEqual([]);
    expect(resolveMentions([
      { kind: 'fact', id: 'agent.name', role: 'reference', label: 'Agent' },
      { kind: 'fact', id: 'agent.name', role: 'reference', label: 'Agent' },
    ], { selection, property: facts, photos })).toHaveLength(1);
  });

  it('TC-04 the request schema caps mentions at 8 and rejects bad kinds', () => {
    const base = { request: { kind: 'message', text: 'hi' }, idempotencyKey: 'k' };
    const mention = { kind: 'fact', id: 'property.price', role: 'reference', label: 'Price' };
    expect(assistantRunRequestSchema.safeParse({ ...base, context: Array(8).fill(mention) }).success).toBe(true);
    expect(assistantRunRequestSchema.safeParse({ ...base, context: Array(9).fill(mention) }).success).toBe(false);
    expect(assistantRunRequestSchema.safeParse({ ...base, context: [{ ...mention, kind: 'secret' }] }).success).toBe(false);
  });

  it('TC-05 the router prompt includes mentions but never a photo URL', () => {
    const prompt = buildRouterPrompt('use @Front', { surface: 'panel', selection: [], mentions: [{ kind: 'photo', id: 'ph1', role: 'reference', label: 'Front', value: 'https://cdn.example.test/front.jpg' }] });
    expect(prompt).toContain('"label":"Front"');
    expect(prompt).not.toContain('front.jpg');
  });
});

describe('service: mentions reach the handler context', () => {
  let llm: { route: ReturnType<typeof vi.fn>; streamText: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    llm = { route: vi.fn().mockResolvedValue({ type: 'question', text: 'Which one?' }), streamText: vi.fn() };
    db.infographic.findFirst.mockResolvedValue({ id: 'd1', propertyData: null });
  });
  const body = (extra: Record<string, unknown>) => ({ request: { kind: 'message', text: 'use @Price' }, selection, idempotencyKey: 'k', surface: 'panel', context: [{ kind: 'fact', id: 'property.price', role: 'reference', label: 'Price' }], ...extra });

  it('TC-06 BL-55: facts resolve only through the org-scoped Property lookup', async () => {
    db.property.findFirst.mockResolvedValue({ id: 'p1', record: { property: { name: 'Sea View', amount: '900000', currency: 'USD' }, photos } });
    const service = new AssistantService(llm as any);
    for await (const _ of await service.run({ user: { id: 'u1', organizationId: 'org-1' }, body: body({ propertyId: 'p1' }), signal: new AbortController().signal })) { /* drain */ }
    expect(db.property.findFirst.mock.calls[0][0].where).toEqual({ id: 'p1', organizationId: 'org-1' });
    expect(llm.route.mock.calls[0][1].mentions).toEqual([{ kind: 'fact', id: 'property.price', role: 'reference', label: 'Price', value: 'USD 900000' }]);
  });

  it('TC-07 another org Property is a 404 before anything runs', async () => {
    db.property.findFirst.mockResolvedValue(null);
    const service = new AssistantService(llm as any);
    await expect(service.run({ user: { id: 'u1', organizationId: 'org-2' }, body: body({ propertyId: 'p1' }), signal: new AbortController().signal })).rejects.toBeInstanceOf(NotFoundException);
    expect(llm.route).not.toHaveBeenCalled();
  });

  it('TC-08 without a Property, fact mentions are dropped and the context has no mentions', async () => {
    const service = new AssistantService(llm as any);
    for await (const _ of await service.run({ user: { id: 'u1', organizationId: 'org-1' }, body: body({}), signal: new AbortController().signal })) { /* drain */ }
    expect(llm.route.mock.calls[0][1].mentions).toBeUndefined();
  });
});
