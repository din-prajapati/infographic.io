// US-PAY-120 — free AI actions run on one small model for every plan, and each run's real token cost reaches the ledger.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

const { gen, openaiCreate, db } = vi.hoisted(() => ({
  gen: { getGenerativeModel: vi.fn(), generateContent: vi.fn(), generateContentStream: vi.fn() },
  openaiCreate: vi.fn(),
  db: {
    property: { findFirst: vi.fn() },
    infographic: { findFirst: vi.fn() },
    assistantRun: { create: vi.fn(), update: vi.fn() },
    usageLedger: { createMany: vi.fn() },
  },
}));
vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: class { getGenerativeModel(opts: unknown) { return gen.getGenerativeModel(opts); } },
}));
vi.mock('openai', () => ({ default: class { chat = { completions: { create: openaiCreate } }; } }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import type { AssistantEvent } from '@shared/assistant';
import { AssistantLlmService, type LlmUsage } from '../../src/modules/assistant/assistant-llm.service';
import { AssistantService } from '../../src/modules/assistant/assistant.service';
import { LLM_MODELS, LLM_TOKEN_RATES, tokenCostUsd } from '../../src/config/ai-models.config';

const ctx = { surface: 'panel' as const, selection: [] };
const signal = () => new AbortController().signal;
async function collect(events: AsyncIterable<AssistantEvent>) { const out: AssistantEvent[] = []; for await (const e of events) out.push(e); return out; }
const ledgerRow = () => db.usageLedger.createMany.mock.calls[0][0].data[0];
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.resetAllMocks();
  process.env.GEMINI_API_KEY = 'g';
  process.env.OPENAI_API_KEY = 'o';
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  gen.getGenerativeModel.mockReturnValue({ generateContent: gen.generateContent, generateContentStream: gen.generateContentStream });
  gen.generateContent.mockResolvedValue({ response: { text: () => '{"type":"question","text":"Which one?"}', usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 200 } } });
  openaiCreate.mockResolvedValue({ choices: [{ message: { content: '{"type":"question","text":"Which one?"}' } }], usage: { prompt_tokens: 900, completion_tokens: 100 } });
  db.infographic.findFirst.mockResolvedValue({ id: 'd1', propertyData: null });
  db.assistantRun.create.mockResolvedValue({ id: 'run-1' });
  db.assistantRun.update.mockResolvedValue({});
  db.usageLedger.createMany.mockResolvedValue({ count: 1 });
});

describe('US-PAY-120 one small model for every plan', () => {
  it.each(['free', 'pro', 'agency', 'brokerage'])('TC-PAY-120-01 %s uses gemini-2.5-flash, never gpt-4o', async tier => {
    const usage = vi.fn();
    await new AssistantLlmService().route('shorter', ctx, signal(), tier, usage);
    expect(gen.getGenerativeModel.mock.calls[0][0].model).toBe('gemini-2.5-flash');
    expect(openaiCreate).not.toHaveBeenCalled();
    expect(usage).toHaveBeenCalledWith({ provider: 'google', model: 'gemini-2.5-flash', inputTokens: 1000, outputTokens: 200 });
  });

  it('TC-PAY-120-03 with no Gemini key it uses gpt-4o-mini and reports its tokens', async () => {
    delete process.env.GEMINI_API_KEY;
    const usage = vi.fn();
    await new AssistantLlmService().route('shorter', ctx, signal(), 'pro', usage);
    expect(openaiCreate.mock.calls[0][0].model).toBe('gpt-4o-mini');
    expect(usage).toHaveBeenCalledWith({ provider: 'openai', model: 'gpt-4o-mini', inputTokens: 900, outputTokens: 100 });
  });

  it('a failed Gemini call falls back to gpt-4o-mini; a cancelled one does not', async () => {
    gen.generateContent.mockRejectedValueOnce(new Error('503 unavailable'));
    const usage = vi.fn();
    await new AssistantLlmService().route('shorter', ctx, signal(), 'free', usage);
    expect(openaiCreate.mock.calls[0][0].model).toBe('gpt-4o-mini');
    expect(warn.mock.calls.map(c => JSON.parse(String(c[0])).msg)).toContain('assistant_llm_fallback');

    openaiCreate.mockClear();
    const aborted = new AbortController();
    aborted.abort();
    gen.generateContent.mockRejectedValueOnce(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    await expect(new AssistantLlmService().route('shorter', ctx, aborted.signal, 'free')).rejects.toThrow();
    expect(openaiCreate).not.toHaveBeenCalled();
  });

  it('a streamed Gemini answer reports usage from the aggregated response after the stream', async () => {
    gen.generateContentStream.mockResolvedValue({
      stream: (async function* () { yield { text: () => 'Sea-facing ' }; yield { text: () => '3 BHK' }; })(),
      response: Promise.resolve({ usageMetadata: { promptTokenCount: 400, candidatesTokenCount: 20 } }),
    });
    const usage = vi.fn();
    const pieces: string[] = [];
    for await (const p of new AssistantLlmService().streamText('rewrite', signal(), 'pro', usage)) pieces.push(p);
    expect(pieces.join('')).toBe('Sea-facing 3 BHK');
    expect(usage).toHaveBeenCalledWith({ provider: 'google', model: 'gemini-2.5-flash', inputTokens: 400, outputTokens: 20 });
  });

  it('the OpenAI stream asks for usage and reports it', async () => {
    delete process.env.GEMINI_API_KEY;
    openaiCreate.mockResolvedValue((async function* () {
      yield { choices: [{ delta: { content: 'Hi' } }] };
      yield { choices: [], usage: { prompt_tokens: 50, completion_tokens: 5 } };
    })());
    const usage = vi.fn();
    for await (const _ of new AssistantLlmService().streamText('rewrite', signal(), 'pro', usage)) { /* drain */ }
    expect(openaiCreate.mock.calls[0][0].stream_options).toEqual({ include_usage: true });
    expect(usage).toHaveBeenCalledWith({ provider: 'openai', model: 'gpt-4o-mini', inputTokens: 50, outputTokens: 5 });
  });
});

describe('US-PAY-120 token cost in the usage ledger', () => {
  it('TC-PAY-120-02 a run records tokens and cost = tokens × rates', async () => {
    const service = new AssistantService(new AssistantLlmService());
    await collect(await service.run({ user: { id: 'u1', organizationId: 'o1', planTier: 'pro' } as any, body: { request: { kind: 'message', text: 'shorter' }, selection: [], idempotencyKey: 'k1', surface: 'quick-edit', designId: 'd1' } as any, signal: signal() }));
    const rate = LLM_TOKEN_RATES['gemini-2.5-flash'];
    expect(ledgerRow()).toMatchObject({ provider: 'google', model: 'gemini-2.5-flash', inputTokens: 1000, outputTokens: 200, providerCalled: true });
    expect(ledgerRow().providerCostUsd).toBeCloseTo((1000 * rate.inputPerMillion + 200 * rate.outputPerMillion) / 1e6, 10);
    // A typical free action stays well under the ₹0.15 alert (US-PAY-123) at $1 = ₹85.
    expect(ledgerRow().providerCostUsd * 85).toBeLessThan(0.15);
  });

  it('TC-PAY-120-04 a call with no usage numbers records the per-call estimate and logs llm_usage_missing', async () => {
    gen.generateContent.mockResolvedValue({ response: { text: () => '{"type":"question","text":"Which one?"}' } });
    const service = new AssistantService(new AssistantLlmService());
    await collect(await service.run({ user: { id: 'u1', organizationId: 'o1' } as any, body: { request: { kind: 'message', text: 'shorter' }, selection: [], idempotencyKey: 'k2', surface: 'panel' } as any, signal: signal() }));
    expect(ledgerRow()).toMatchObject({ model: 'gemini-2.5-flash', inputTokens: null, outputTokens: null, providerCostUsd: LLM_MODELS['gemini-2.5-flash'].costPerRequest });
    expect(warn.mock.calls.map(c => JSON.parse(String(c[0])))).toContainEqual({ msg: 'llm_usage_missing', model: 'gemini-2.5-flash' });
  });

  it('TC-PAY-120-06 no Assistant event carries a model or provider name', async () => {
    const service = new AssistantService(new AssistantLlmService());
    const events = await collect(await service.run({ user: { id: 'u1', organizationId: 'o1' } as any, body: { request: { kind: 'message', text: 'shorter' }, selection: [], idempotencyKey: 'k3', surface: 'panel' } as any, signal: signal() }));
    expect(JSON.stringify(events)).not.toMatch(/gemini|gpt|openai|google/i);
  });

  it('photo-adjust sees through the run\'s metered handle, so its vision call is counted', async () => {
    const llm = new AssistantLlmService();
    const seen: LlmUsage[] = [];
    const vision = vi.spyOn(llm, 'vision').mockImplementation(async (_url, _p, _s, _t, usage) => {
      usage?.({ provider: 'google', model: 'gemini-2.5-flash', inputTokens: 300, outputTokens: 10 });
      seen.push({ provider: 'google', model: 'gemini-2.5-flash' });
      return { x: 0.5, y: 0.4 };
    });
    const service = new AssistantService(llm);
    const photo = { id: 'p1', type: 'image', src: 'https://cdn.example.com/home.jpg' };
    await collect(await service.run({
      user: { id: 'u1', organizationId: 'o1' } as any,
      body: { request: { kind: 'action', actionId: 'photo-adjust', args: { elementId: 'p1', adjustment: 're-centre', subject: 'home', imageUrl: 'https://cdn.example.com/home.jpg' } }, selection: [photo], idempotencyKey: 'k4', surface: 'quick-edit', designId: 'd1' } as any,
      signal: signal(),
    }));
    expect(vision).toHaveBeenCalledTimes(1);
    expect(ledgerRow()).toMatchObject({ actionId: 'photo-adjust', providerCalled: true, inputTokens: 300, outputTokens: 10 });
    expect(ledgerRow().providerCostUsd).toBeCloseTo(tokenCostUsd('gemini-2.5-flash', 300, 10)!, 10);
  });
});
