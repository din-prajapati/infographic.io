import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { gen, openaiCreate, fetchSpy } = vi.hoisted(() => ({
  gen: { getGenerativeModel: vi.fn(), generateContent: vi.fn() },
  openaiCreate: vi.fn(),
  fetchSpy: vi.fn(),
}));
vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: class { getGenerativeModel(opts: unknown) { return gen.getGenerativeModel(opts); } },
}));
vi.mock('openai', () => ({
  default: class { chat = { completions: { create: openaiCreate } }; },
}));
vi.mock('../../src/database/prisma.client', () => ({ prisma: {} }));

import { assistantEventSchema, ASSISTANT_CREDITS, type AssistantEvent } from '@shared/assistant';
import { photoAdjustAction } from '../../src/modules/assistant/actions/photo-adjust.action';
import { AssistantLlmService, PROMPT_BUDGET_CHARS } from '../../src/modules/assistant/assistant-llm.service';

// Contract assumptions (see report):
//   args = { elementId, subject: 'home' | 'face', imageUrl: string (https), adjustment?: string }
//   (the action story tightens the shared args schema with `subject` and `imageUrl`)
//   success -> one `result` event { actionId:'photo-adjust', data:{ kind:'photo-adjust', subject, focalPoint:{x,y} } }, x,y in [0,1]
//   failure -> NO result event; an error/text event containing "Couldn't find the subject"; stream ends with done
//   fabrication / data: URL -> NO model call (neither OpenAI nor Gemini) and no fetch
// The vision model is mocked at the provider boundary; both providers return the same payload so the test is provider-agnostic.

const user = { id: 'user-1', organizationId: 'org-1', planTier: 'free' };
const context = { surface: 'quick-edit' as const, selection: [{ id: 'el1', type: 'image' }] };
const URL_OK = 'https://cdn.example.com/photos/home.jpg';
const modelSays = (text: string) => {
  openaiCreate.mockResolvedValue({ choices: [{ message: { content: text } }] });
  gen.generateContent.mockResolvedValue({ response: { text: () => text } });
};
const modelCalls = () => openaiCreate.mock.calls.length + gen.generateContent.mock.calls.length;

async function run(args: unknown) {
  const events: AssistantEvent[] = [];
  for await (const e of photoAdjustAction({ args, context, user, signal: new AbortController().signal } as any)) events.push(e);
  return events;
}
const result = (ev: AssistantEvent[]) => ev.find(e => e.type === 'result') as Extract<AssistantEvent, { type: 'result' }> | undefined;
const words = (ev: AssistantEvent[]) => ev.filter(e => e.type === 'text' || e.type === 'error' || e.type === 'question')
  .map(e => (e as any).text ?? (e as any).message).join(' ');

beforeEach(() => {
  vi.resetAllMocks();
  process.env.OPENAI_API_KEY = 'o';
  process.env.GEMINI_API_KEY = 'g';
  gen.getGenerativeModel.mockReturnValue({ generateContent: gen.generateContent });
  fetchSpy.mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(8), headers: { get: () => 'image/jpeg' } });
  vi.stubGlobal('fetch', fetchSpy);
});

describe('photo-adjust action - focal point', () => {
  // AC2 Contract: result.data.focalPoint = {x:0.7,y:0.4}; Location: result event; Condition: model returns that point for subject home.
  it('returns the focal point for the home', async () => {
    modelSays('{"x":0.7,"y":0.4}');
    const ev = await run({ elementId: 'el1', subject: 'home', imageUrl: URL_OK });
    const r = result(ev)!;
    expect(r.actionId).toBe('photo-adjust');
    expect((r.data as any).kind).toBe('photo-adjust');
    expect((r.data as any).focalPoint).toEqual({ x: 0.7, y: 0.4 });
    expect(modelCalls()).toBe(1);
    expect(ev[ev.length - 1]).toEqual({ type: 'done' });
    for (const e of ev) expect(assistantEventSchema.safeParse(e).success).toBe(true);
  });

  it('returns the focal point for the face (agent photo)', async () => {
    modelSays('{"x":0.5,"y":0.25}');
    const ev = await run({ elementId: 'el2', subject: 'face', imageUrl: URL_OK });
    expect((result(ev)!.data as any).focalPoint).toEqual({ x: 0.5, y: 0.25 });
    expect((result(ev)!.data as any).subject).toBe('face');
  });

  // Contract: boundary values 0 and 1 are valid.
  it('accepts focal coordinates exactly at 0 and 1', async () => {
    modelSays('{"x":0,"y":1}');
    expect((result(await run({ elementId: 'e', subject: 'home', imageUrl: URL_OK }))!.data as any).focalPoint).toEqual({ x: 0, y: 1 });
  });

  // Contract: the model is told about the subject (home vs face) - different prompts.
  it('sends a different request to the model for home and face', async () => {
    modelSays('{"x":0.5,"y":0.5}');
    await run({ elementId: 'e', subject: 'home', imageUrl: URL_OK });
    const first = JSON.stringify([openaiCreate.mock.calls, gen.generateContent.mock.calls]);
    vi.clearAllMocks();
    modelSays('{"x":0.5,"y":0.5}');
    gen.getGenerativeModel.mockReturnValue({ generateContent: gen.generateContent });
    await run({ elementId: 'e', subject: 'face', imageUrl: URL_OK });
    const second = JSON.stringify([openaiCreate.mock.calls, gen.generateContent.mock.calls]);
    expect(first).not.toEqual(second);
  });

  // AC5 Contract: out-of-range / malformed / failing model -> "Couldn't find the subject", no result.
  it.each([
    ['x above 1', '{"x":1.2,"y":0.4}'],
    ['y below 0', '{"x":0.4,"y":-0.1}'],
    ['non-numeric', '{"x":"left","y":0.4}'],
    ['missing y', '{"x":0.4}'],
    ['not JSON', 'the house is on the left'],
    ['percent not fraction', '{"x":70,"y":40}'],
  ])('refuses to preview when the model returns %s', async (_n, payload) => {
    modelSays(payload);
    const ev = await run({ elementId: 'e', subject: 'home', imageUrl: URL_OK });
    expect(result(ev)).toBeUndefined();
    expect(words(ev)).toContain("Couldn't find the subject");
    expect(ev[ev.length - 1]).toEqual({ type: 'done' });
  });

  it('reports "Couldn\'t find the subject" when every model call throws', async () => {
    openaiCreate.mockRejectedValue(new Error('boom'));
    gen.generateContent.mockRejectedValue(new Error('boom'));
    const ev = await run({ elementId: 'e', subject: 'home', imageUrl: URL_OK });
    expect(result(ev)).toBeUndefined();
    expect(words(ev)).toContain("Couldn't find the subject");
    expect(ev[ev.length - 1]).toEqual({ type: 'done' });
  });
});

describe('photo-adjust action - guards', () => {
  // AC3 Contract: fabrication requests get a refusal and make NO model call.
  it.each([
    'remove the car from the driveway',
    'add a swimming pool',
    'change the angle to a drone view',
    'stage the living room with furniture',
    'Please REMOVE the people',
  ])('refuses "%s" with no model call', async (adjustment) => {
    modelSays('{"x":0.5,"y":0.5}');
    const ev = await run({ elementId: 'e', subject: 'home', imageUrl: URL_OK, adjustment });
    expect(modelCalls()).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result(ev)).toBeUndefined();
    expect(words(ev).toLowerCase()).toMatch(/won't|can't|cannot|not able/);
    expect(ev[ev.length - 1]).toEqual({ type: 'done' });
  });

  // Control: a benign adjustment is not refused (guards against refusing everything).
  it('does not refuse a normal re-centre request', async () => {
    modelSays('{"x":0.6,"y":0.5}');
    const ev = await run({ elementId: 'e', subject: 'home', imageUrl: URL_OK, adjustment: 'centre the house' });
    expect(result(ev)).toBeDefined();
  });

  // AC4 Contract: data: URLs are never sent to a model or fetched.
  it('does not send a data: URL anywhere and explains the photo must be uploaded', async () => {
    modelSays('{"x":0.5,"y":0.5}');
    const ev = await run({ elementId: 'e', subject: 'home', imageUrl: 'data:image/png;base64,AAAA' });
    expect(modelCalls()).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result(ev)).toBeUndefined();
    expect(words(ev).toLowerCase()).toContain('upload');
  });

  it.each([[undefined], [''], ['javascript:alert(1)'], ['http://insecure.example.com/a.jpg']])(
    'makes no model call for unusable imageUrl %s', async (imageUrl) => {
      modelSays('{"x":0.5,"y":0.5}');
      const ev = await run({ elementId: 'e', subject: 'home', imageUrl });
      expect(modelCalls()).toBe(0);
      expect(result(ev)).toBeUndefined();
      expect(ev[ev.length - 1]).toEqual({ type: 'done' });
    });

  // Contract: unknown subject is rejected before any model call.
  it('rejects an unknown subject without a model call', async () => {
    modelSays('{"x":0.5,"y":0.5}');
    const ev = await run({ elementId: 'e', subject: 'pool', imageUrl: URL_OK });
    expect(modelCalls()).toBe(0);
    expect(result(ev)).toBeUndefined();
  });

  it('is free (0 credits)', () => {
    expect(ASSISTANT_CREDITS['photo-adjust']).toBe(0);
  });
});

describe('photo vision provider contract', () => {
  it('sends the HTTPS URL to Gemini with capped JSON output and the caller cancellation signal', async () => {
    modelSays('{"x":0.7,"y":0.4}');
    const signal = new AbortController().signal;
    expect(await new AssistantLlmService().vision(URL_OK, 'p'.repeat(9000), signal, 'free'))
      .toEqual({ x: 0.7, y: 0.4 });
    const [parts, options] = gen.generateContent.mock.calls[0];
    expect(parts[0].text.length).toBe(PROMPT_BUDGET_CHARS);
    expect(parts[1].fileData.fileUri).toBe(URL_OK);
    expect(options.signal.aborted).toBe(false);
    expect(gen.getGenerativeModel.mock.calls[0][0].generationConfig)
      .toEqual({ responseMimeType: 'application/json', maxOutputTokens: 300 });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  // Contract changed in US-PAY-120 (2026-12-08): no plan uses GPT-4o any more. Every plan sees with Gemini 2.5 Flash;
  // OpenAI (now GPT-4o mini) is only the fallback when Gemini is missing. The provider-call safety checks are unchanged.
  it('uses GPT-4o mini as the fallback with the URL, capped output and no download', async () => {
    delete process.env.GEMINI_API_KEY;
    modelSays('{"x":0.5,"y":0.5}');
    await new AssistantLlmService().vision(URL_OK, 'find the face', new AbortController().signal, 'brokerage');
    const [request, options] = openaiCreate.mock.calls[0];
    expect(request.model).toBe('gpt-4o-mini');
    expect(request.messages[0].content[1]).toEqual({ type: 'image_url', image_url: { url: URL_OK } });
    expect(request.max_completion_tokens).toBe(300);
    expect(options.signal.aborted).toBe(false);
    expect(gen.generateContent).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('falls back to OpenAI when Gemini is not configured', async () => {
    delete process.env.GEMINI_API_KEY;
    modelSays('{"x":0.5,"y":0.5}');
    await new AssistantLlmService().vision(URL_OK, 'find the home', new AbortController().signal, 'free');
    expect(openaiCreate).toHaveBeenCalledTimes(1);
    expect(gen.generateContent).not.toHaveBeenCalled();
  });

  it('aborts a stalled provider after 30 seconds', async () => {
    vi.useFakeTimers();
    try {
      gen.generateContent.mockReturnValue(new Promise(() => {}));
      const pending = new AssistantLlmService().vision(URL_OK, 'find the home', new AbortController().signal, 'free');
      const rejected = expect(pending).rejects.toThrow('Vision model timed out');
      await vi.advanceTimersByTimeAsync(30_000);
      await rejected;
      expect(gen.generateContent.mock.calls[0][1].signal.aborted).toBe(true);
    } finally { vi.useRealTimers(); }
  });

  it('propagates caller cancellation to the provider and stops waiting', async () => {
    gen.generateContent.mockReturnValue(new Promise(() => {}));
    const controller = new AbortController();
    const pending = new AssistantLlmService().vision(URL_OK, 'find the home', controller.signal, 'free');
    const rejected = expect(pending).rejects.toThrow('cancelled');
    controller.abort(new Error('cancelled'));
    await rejected;
    expect(gen.generateContent.mock.calls[0][1].signal.aborted).toBe(true);
  });
});
