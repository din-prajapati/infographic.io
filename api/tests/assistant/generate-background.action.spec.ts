/**
 * US-EDIT-051 T1 — the generate-background action prepares a backdrop request; the generation start (US-EDIT-062/063)
 * owns the photo, the price and the charge.
 *
 *   TC-EDIT-051-01   the action returns a mood with no listing price/contact strings; never a photo URL
 */
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ASSISTANT_CREDITS, type AssistantEvent } from '@shared/assistant';
import { CREDIT_COSTS } from '@shared/credits';
import {
  BACKDROP_MOOD_MAX, backdropNames, generateBackgroundAction, moodFromWords,
} from '../../src/modules/assistant/actions/generate-background.action';

const SECRETS = {
  price: '12000000', priceFmt: '1,20,00,000', phone: '+91 99999 11111', email: 'agent.secret@example.com',
  address: '9 Secret Lane, Bandra', agent: 'Priya Sharma-Verma', name: 'Sea View Villa',
};
const context: any = {
  surface: 'panel', selection: [], design: { id: 'd1' },
  property: {
    id: 'p1', name: SECRETS.name, address: SECRETS.address, type: 'Villa', transaction: 'sale', currency: 'INR', amount: SECRETS.price,
    beds: '4', baths: '3', area: '2400', features: ['Sea view'], agent: { name: SECRETS.agent, phone: SECRETS.phone, email: SECRETS.email },
  },
};
const user = { id: 'u1', organizationId: 'org-1' };
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

async function collect(it: AsyncIterable<AssistantEvent>) { const out: AssistantEvent[] = []; for await (const e of it) out.push(e); return out; }
const run = (args: unknown, ctx = context) => collect(generateBackgroundAction({ args, context: ctx, user, signal: new AbortController().signal }));
const data = (events: AssistantEvent[]) => (events.find(e => e.type === 'result') as any)?.data;

describe('TC-EDIT-051-13 a feature the listing does not have: ask first', () => {
  const question = (events: AssistantEvent[]) => events.find(e => e.type === 'question') as any;

  it('asks before anything is prepared, and keeps the request for the answer', async () => {
    const events = await run({ instruction: 'Diwali evening with a swimming pool' });
    expect(question(events)).toMatchObject({
      text: expect.stringMatching(/^The pool isn't in your listing\. Do you still want it/),
      options: ['Yes, include it', 'No, leave it out'],
      actionId: 'generate-background', args: { prompt: 'Diwali evening with a swimming pool' },
    });
    expect(data(events)).toBeUndefined();
    expect(events.at(-1)).toEqual({ type: 'done' });
  });

  it('names several features in one question', async () => {
    expect(question(await run({ instruction: 'a pool and a gym' })).text).toMatch(/^The pool and gym aren't in your listing\. Do you still want them/);
  });

  it('yes → the request carries the accepted feature; no → it does not', async () => {
    const asked = question(await run({ instruction: 'Diwali evening with a pool' })).args;
    expect(data(await run({ ...asked, unlisted: 'include' }))).toMatchObject({ mood: 'Diwali evening with a pool', acceptedFeatures: ['pool'] });
    expect(data(await run({ ...asked, unlisted: 'leave-out' }))).not.toHaveProperty('acceptedFeatures');
  });

  it('never asks about a feature the listing has, or when none is named', async () => {
    expect(question(await run({ instruction: 'sunset sea view' }))).toBeUndefined();
    expect(question(await run({ instruction: 'Diwali evening' }))).toBeUndefined();
  });
});

describe('TC-EDIT-051-01 the backdrop request', () => {
  it('returns kind, the owned propertyId, a mood, a v4 requestId and three names', async () => {
    const events = await run({ instruction: 'a Diwali backdrop' });
    expect(data(events)).toEqual({
      kind: 'background', propertyId: 'p1', mood: 'a Diwali backdrop', requestId: expect.stringMatching(UUID_V4),
      names: ['Diya glow', 'Rangoli warmth', 'Lantern evening'],
    });
    expect(events.at(-1)).toEqual({ type: 'done' });
  });

  it.each([['Generate a background', ''], ['Generate a background: Diwali evening', 'Diwali evening'], ['create a new backdrop for Holi', 'Holi'], ['a Diwali backdrop', 'a Diwali backdrop']])('TC-EDIT-051-16 "%s" → mood "%s"', async (instruction, mood) => {
    expect(data(await run({ instruction })).mood).toBe(mood);
  });

  it('reads the routed prompt too', async () => {
    expect(data(await run({ prompt: 'monsoon greens' })).mood).toBe('monsoon greens');
  });

  it('removes listing facts, contacts, links, data: images and numbers from the mood', async () => {
    const words = `Diwali backdrop for ${SECRETS.name} at ${SECRETS.address}, ₹${SECRETS.priceFmt}, call ${SECRETS.phone} or ${SECRETS.email}, `
      + `agent ${SECRETS.agent}, see https://cdn.example.com/p.jpg data:image/png;base64,AAAA`;
    const { mood } = data(await run({ instruction: words }));
    expect(mood).toMatch(/Diwali backdrop/);
    for (const v of [...Object.values(SECRETS), 'Priya', 'Bandra', '99999', 'https', 'data:', 'cdn.example', '@', '₹']) {
      expect(mood, `mood must not contain ${v}`).not.toContain(v);
    }
    expect(mood).not.toMatch(/\d/);
  });

  it('never returns a photo URL, data: image or photoReference', async () => {
    const d = data(await run({ instruction: 'sunset', photoReference: 'https://cdn.example.com/p.jpg' } as any));
    const text = JSON.stringify(d ?? {});
    expect(text).not.toMatch(/https?:|data:|photoReference|photoUrl/);
  });

  it('cuts the mood to the server limit at a word boundary', () => {
    const mood = moodFromWords('warm golden light '.repeat(30), []);
    expect(mood.length).toBeLessThanOrEqual(BACKDROP_MOOD_MAX);
    expect(mood.endsWith(' ')).toBe(false);
  });

  it('each press gets its own requestId', async () => {
    const a = data(await run({ instruction: 'x' })).requestId;
    const b = data(await run({ instruction: 'x' })).requestId;
    expect(a).not.toBe(b);
  });

  it('with no saved Property: no propertyId (the client asks to save the listing first)', async () => {
    const d = data(await run({ instruction: 'sunset' }, { ...context, property: undefined }));
    expect(d).not.toHaveProperty('propertyId');
    expect(d.kind).toBe('background');
  });

  it('no words → an empty mood and the calm default names', async () => {
    const d = data(await run({}));
    expect(d.mood).toBe('');
    expect(d.names).toEqual(['Warm dusk', 'Soft dawn', 'Calm horizon']);
    expect(backdropNames('Christmas lights')).toEqual(['Winter glow', 'Pine serenity', 'Holiday sparkle']);
  });

  it('yields no cost event: the generation start charges, the Assistant run does not', async () => {
    const events = await run({ instruction: 'sunset' });
    expect(events.some(e => e.type === 'cost')).toBe(false);
    // The paid confirm still shows the backdrop price.
    expect(ASSISTANT_CREDITS['generate-background']).toBe(CREDIT_COSTS['background-image']);
  });

  it('bad args → unsupported, no result', async () => {
    const events = await run({ instruction: 'x'.repeat(600) });
    expect(events.map(e => e.type)).toEqual(['error', 'done']);
  });
});
