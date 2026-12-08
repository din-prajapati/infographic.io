/**
 * US-EDIT-045 AC2/AC3/AC6 at HTTP level. Hermetic: stubbed AssistantService, test-local passport
 * 'jwt' strategy, real ProxyAwareThrottlerGuard wired as APP_GUARD exactly like app.module.ts.
 * supertest is not installed in this repo, so the app is driven with fetch (as validated-body.runtime.spec.ts does).
 */
import 'reflect-metadata';
import { Injectable, Module, type INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { ThrottlerModule, ThrottlerStorage } from '@nestjs/throttler';
import { NestFactory } from '@nestjs/core';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AssistantController } from '../../src/modules/assistant/assistant.controller';
import { AssistantService } from '../../src/modules/assistant/assistant.service';
import { AssistantFeedbackService } from '../../src/modules/assistant/assistant-feedback.service';
import { AssistantConversationsService } from '../../src/modules/assistant/assistant-conversations.service';
import { ProxyAwareThrottlerGuard } from '../../src/common/guards/proxy-aware-throttler.guard';

const SECRET = 'test-secret';
let runs = 0;
const stubService = {
  async run() {
    runs++;
    async function* gen() {
      yield { type: 'step', label: 'Reading your request' };
      yield { type: 'done' };
    }
    return gen();
  },
};

const feedbackCalls: { user: unknown; body: unknown }[] = [];
const stubFeedback = { async submit(user: unknown, body: unknown) { feedbackCalls.push({ user, body }); return { rating: 'up' }; } };

const conversationCalls: { method: string; user: unknown; id?: string; body?: unknown }[] = [];
const stubConversations = {
  list: async () => [],
  appendMessage: async (user: unknown, id: string, body: unknown) => { conversationCalls.push({ method: 'append', user, id, body }); return { id: 'u1' }; },
  continueInPanel: async (user: unknown, id: string, body: unknown) => { conversationCalls.push({ method: 'continue', user, id, body }); return { id: 'panel_0123456789' }; },
  listRuns: async (user: unknown, designId: unknown) => { conversationCalls.push({ method: 'runs', user, id: String(designId) }); return []; },
};

@Injectable()
class TestJwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor() {
    super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: SECRET, ignoreExpiration: false });
  }
  validate(payload: any) {
    return { id: payload.sub, organizationId: 'org-1' };
  }
}

@Module({
  imports: [PassportModule, ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ttl: 60000, limit: 100 }] })],
  controllers: [AssistantController],
  providers: [
    { provide: AssistantService, useValue: stubService },
    { provide: AssistantFeedbackService, useValue: stubFeedback },
    { provide: AssistantConversationsService, useValue: stubConversations },
    TestJwtStrategy,
    {
      provide: APP_GUARD,
      useFactory: (o: any, s: any, r: any) => new ProxyAwareThrottlerGuard(o, s, r),
      inject: ['THROTTLER:MODULE_OPTIONS', ThrottlerStorage, Reflector],
    },
  ],
})
class TestModule {}

let app: INestApplication;
let base: string;
let token: string;
const body = JSON.stringify({ request: { kind: 'message', text: 'hello' }, selection: [], idempotencyKey: 'k1', surface: 'panel' });
const post = (headers: Record<string, string> = {}) =>
  fetch(`${base}/assistant/runs`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body });

beforeAll(async () => {
  const jwt = await import('jsonwebtoken');
  token = jwt.sign({ sub: 'user-1' }, SECRET, { expiresIn: '5m' });
  app = await NestFactory.create(TestModule, { logger: false });
  await app.listen(0);
  base = (await app.getUrl()).replace('[::1]', 'localhost');
});
afterAll(async () => {
  await app?.close();
});

describe('POST /assistant/runs over HTTP', () => {
  // AC2 Contract: valid authed request -> exactly 200 (not Nest's default 201), SSE content type, data: frames.
  it('answers 200 with text/event-stream and data: frames', async () => {
    const res = await post({ authorization: `Bearer ${token}`, 'x-forwarded-for': '10.0.0.1' });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/^text\/event-stream/);
    const text = await res.text();
    expect(text).toContain('data: {"type":"step"');
    expect(text).toContain('data: {"type":"done"}');
  });

  // AC6 Contract: missing / invalid JWT -> 401, no stream, service never run.
  it.each([
    ['no token', {}],
    ['invalid token', { authorization: 'Bearer nope' }],
  ])('rejects %s with 401 and no stream', async (_n, h) => {
    const before = runs;
    const res = await post({ ...h, 'x-forwarded-for': '10.0.0.2' });
    expect(res.status).toBe(401);
    expect(res.headers.get('content-type') ?? '').not.toMatch(/event-stream/);
    expect(runs).toBe(before);
  });

  // Contract changed in US-PAY-121 (2026-12-08): the 20-a-minute limit is now per USER (FairUseService, 429
  // `burst_limit`, unit-tested in tests/usage/fair-use.service.spec.ts; this file stubs AssistantService). The per-IP
  // throttle is an abuse backstop at 60, so this pins 61st request from one IP -> 429 (first 60 succeed).
  it('returns 429 on the 61st request from one IP within a minute', async () => {
    const h = { authorization: `Bearer ${token}`, 'x-forwarded-for': '10.0.0.3' };
    const statuses: number[] = [];
    for (let i = 0; i < 61; i++) {
      const r = await post(h);
      statuses.push(r.status);
      await r.text();
    }
    expect(statuses.slice(0, 60).every((s) => s === 200)).toBe(true);
    expect(statuses[60]).toBe(429);
  });
});

describe('POST /assistant/feedback over HTTP (M-EDIT-10)', () => {
  const rate = (headers: Record<string, string> = {}) => fetch(`${base}/assistant/feedback`, {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ runId: 'run-1', rating: 'up' }),
  });
  it('TC-01 without a token is 401 and never reaches the service', async () => {
    const before = feedbackCalls.length;
    expect((await rate()).status).toBe(401);
    expect(feedbackCalls.length).toBe(before);
  });
  it('TC-02 with a token is 200 and passes the session user and org, not body ids', async () => {
    const res = await rate({ authorization: `Bearer ${token}` });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ rating: 'up' });
    expect(feedbackCalls.at(-1)?.user).toEqual({ id: 'user-1', organizationId: 'org-1' });
  });
});

describe('GET /assistant/conversations over HTTP (M-EDIT-10)', () => {
  it('TC-01 needs a token', async () => {
    expect((await fetch(`${base}/assistant/conversations`)).status).toBe(401);
    const ok = await fetch(`${base}/assistant/conversations`, { headers: { authorization: `Bearer ${token}` } });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual([]);
  });
});

describe('M-EDIT-12 conversation routes over HTTP (US-EDIT-054)', () => {
  const auth = () => ({ authorization: `Bearer ${token}`, 'content-type': 'application/json' });
  it('TC-01 append, continue and runs need a token and never reach the service without one', async () => {
    const before = conversationCalls.length;
    const message = JSON.stringify({ id: 'u1', parentId: null, role: 'user', parts: [] });
    expect((await fetch(`${base}/assistant/conversations/conv_0123456789/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: message })).status).toBe(401);
    expect((await fetch(`${base}/assistant/conversations/ask_0123456789/continue`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status).toBe(401);
    expect((await fetch(`${base}/assistant/runs?designId=d1`)).status).toBe(401);
    expect(conversationCalls.length).toBe(before);
  });

  it('TC-02 with a token they pass the session user and org, not body ids', async () => {
    const append = await fetch(`${base}/assistant/conversations/conv_0123456789/messages`, { method: 'POST', headers: auth(), body: JSON.stringify({ id: 'u1', parentId: null, role: 'user', parts: [], userId: 'user-2' }) });
    expect(append.status).toBe(200);
    const handoff = await fetch(`${base}/assistant/conversations/ask_0123456789/continue`, { method: 'POST', headers: auth(), body: JSON.stringify({ targetId: 'panel_0123456789' }) });
    expect(handoff.status).toBe(200);
    const runs = await fetch(`${base}/assistant/runs?designId=d1&surface=quick-edit`, { headers: auth() });
    expect(runs.status).toBe(200);
    expect(conversationCalls.slice(-3).map(call => [call.method, call.user, call.id])).toEqual([
      ['append', { id: 'user-1', organizationId: 'org-1' }, 'conv_0123456789'],
      ['continue', { id: 'user-1', organizationId: 'org-1' }, 'ask_0123456789'],
      ['runs', { id: 'user-1', organizationId: 'org-1' }, 'd1'],
    ]);
  });
});
