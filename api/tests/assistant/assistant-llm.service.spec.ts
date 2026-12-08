import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { gen, openaiCreate } = vi.hoisted(() => ({
  gen: { getGenerativeModel: vi.fn(), generateContent: vi.fn() },
  openaiCreate: vi.fn(),
}));
vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: class { getGenerativeModel(opts: unknown) { return gen.getGenerativeModel(opts); } },
}));
vi.mock('openai', () => ({
  default: class { chat = { completions: { create: openaiCreate } }; },
}));

import { AssistantLlmService } from '../../src/modules/assistant/assistant-llm.service';

const ctx = (n: number, len: number) => ({
  surface: 'panel' as const,
  selection: Array.from({ length: n }, (_, i) => ({ id: `s${i}`, type: 'text', text: 'x'.repeat(len) })),
});

beforeEach(() => {
  vi.resetAllMocks();
  process.env.GEMINI_API_KEY = 'g';
  process.env.OPENAI_API_KEY = 'o';
  gen.getGenerativeModel.mockReturnValue({ generateContent: gen.generateContent });
  gen.generateContent.mockResolvedValue({ response: { text: () => '{"type":"question","text":"q"}' } });
  openaiCreate.mockResolvedValue({ choices: [{ message: { content: '{"type":"question","text":"q"}' } }] });
});

describe('AssistantLlmService security hardening', () => {
  // Contract: Gemini generationConfig.maxOutputTokens <= 300; Location: getGenerativeModel options; Condition: free tier routes to Gemini.
  it('caps Gemini maxOutputTokens at 300 or less', async () => {
    await new AssistantLlmService().route('hi', ctx(0, 0), new AbortController().signal, 'free');
    const opts: any = gen.getGenerativeModel.mock.calls[0][0];
    expect(opts.generationConfig.maxOutputTokens).toBeLessThanOrEqual(300);
    expect(opts.generationConfig.maxOutputTokens).toBeGreaterThan(0);
  });

  // Contract: prompt string handed to the provider <= 8000 chars with 20x500 selection + 2000 message.
  it('keeps the Gemini prompt within 8000 chars for worst-case input', async () => {
    await new AssistantLlmService().route('m'.repeat(2000), ctx(20, 500) as any, new AbortController().signal, 'free');
    const prompt: string = gen.generateContent.mock.calls[0][0];
    expect(prompt.length).toBeLessThanOrEqual(8000);
  });
  // Contract changed in US-PAY-120 (2026-12-08): Brokerage no longer routes to OpenAI; OpenAI is reached only as the
  // fallback when Gemini is not configured, so this case removes the Gemini key. The 8000-char budget is unchanged.
  it('keeps the OpenAI user prompt within 8000 chars for worst-case input', async () => {
    delete process.env.GEMINI_API_KEY;
    await new AssistantLlmService().route('m'.repeat(2000), ctx(20, 500) as any, new AbortController().signal, 'brokerage');
    const user = openaiCreate.mock.calls[0][0].messages.find((m: any) => m.role === 'user').content as string;
    expect(user.length).toBeLessThanOrEqual(8000);
  });
});
