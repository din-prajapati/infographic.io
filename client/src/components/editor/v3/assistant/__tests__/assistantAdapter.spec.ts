// US-EDIT-023 contract tests (written before implementation; assistant-ui is NOT imported).
// Required API (components/editor/v3/assistant/assistantAdapter.ts):
//   type AssistantPart =
//     | {type:'steps', steps:string[]} | {type:'text', text:string} | {type:'question', text:string}
//     | {type:'handover', text:string, actionId?:string}
//     | {type:'error', code:string, message:string}
//     | {type:'tool-call', toolCallId:string, toolName:<actionId>, args:object, argsText:string, result:unknown}
//   streamAssistantRun(body: AssistantRunRequestInput, opts:{signal?:AbortSignal, fetch?:typeof fetch}): AsyncGenerator<AssistantPart[]>
//     -> every yield is the FULL cumulative parts array (never a delta). Never throws for HTTP/parse/network failures
//        (they become an 'error' part); an AbortError ends the generator quietly.
//   createAssistantAdapter({getContext:()=>({designId?,propertyId?,selection?}), fetch?}) -> {run({messages, abortSignal}): AsyncGenerator<{content: AssistantPart[]}>}
//     messages = [{role:'user', content:[{type:'text', text}]}]; request = {kind:'message', text of last user message}.
import { describe, expect, it, vi } from 'vitest';
import { assistantRunRequestSchema } from '@shared/assistant';
import { createAssistantAdapter, streamAssistantRun, toChatModelAdapter } from '../assistantAdapter';

const enc = new TextEncoder();
const frame = (e: unknown) => `data: ${JSON.stringify(e)}\n\n`;
function sseResponse(chunks: string[], init: { ok?: boolean; status?: number } = {}) {
  let i = 0;
  return {
    ok: init.ok ?? true, status: init.status ?? 200,
    body: { getReader: () => ({ read: async () => i < chunks.length ? { done: false, value: enc.encode(chunks[i++]) } : { done: true, value: undefined }, cancel: async () => {}, releaseLock: () => {} }) },
  } as unknown as Response;
}
const body = { designId: 'd1', propertyId: 'p1', surface: 'panel' as const, request: { kind: 'message' as const, text: 'make it warmer' }, selection: [], idempotencyKey: 'k1' };
async function collect(gen: AsyncGenerator<any>) { const out: any[] = []; for await (const v of gen) out.push(v); return out; }
const last = (all: any[][]) => all[all.length - 1];
const part = (parts: any[], type: string) => parts.find(p => p.type === type);

describe('US-EDIT-023 assistant adapter', () => {
  // TC-01 Contract: Expected cumulative parts: steps, text, tool-call(result) | Location: streamAssistantRun yields | Condition: SSE with step,step,text,result,done
  it('TC-01 turns SSE frames into CUMULATIVE parts: steps, text, result as kind-keyed tool-call', async () => {
    const data = { variants: [{ name: 'Warm' }] };
    const fetchMock = vi.fn().mockResolvedValue(sseResponse([
      frame({ type: 'step', label: 'Reading listing' }), frame({ type: 'step', label: 'Picking palette' }),
      frame({ type: 'text', text: 'Here you go' }), frame({ type: 'result', actionId: 'design-ideas', data }), frame({ type: 'done' }),
    ]));
    const all = await collect(streamAssistantRun(body, { fetch: fetchMock as any }));
    const stepLens = all.map(p => part(p, 'steps')?.steps.length ?? 0);
    expect(stepLens).toEqual([...stepLens].sort((a, b) => a - b));
    expect(stepLens).toContain(1);
    const final = last(all);
    expect(part(final, 'steps').steps).toEqual(['Reading listing', 'Picking palette']);
    expect(part(final, 'text').text).toBe('Here you go');
    const tool = part(final, 'tool-call');
    expect(tool).toMatchObject({ type: 'tool-call', toolName: 'design-ideas', result: data });
    expect(typeof tool.toolCallId).toBe('string');
    expect(tool.toolCallId.length).toBeGreaterThan(0);
    expect(typeof tool.argsText).toBe('string');
    expect(all.length).toBeGreaterThanOrEqual(4);
  });

  it('renders question and handover events', async () => {
    const f = vi.fn().mockResolvedValue(sseResponse([frame({ type: 'question', text: 'Which room?' }), frame({ type: 'handover', text: 'Use the panel', actionId: 'make-version' }), frame({ type: 'done' })]));
    const final = last(await collect(streamAssistantRun(body, { fetch: f as any })));
    expect(part(final, 'question').text).toBe('Which room?');
    expect(part(final, 'handover')).toMatchObject({ text: 'Use the panel', actionId: 'make-version' });
  });

  it('parses frames split across arbitrary chunk boundaries', async () => {
    const whole = frame({ type: 'text', text: 'Hello world' }) + frame({ type: 'done' });
    const cuts = [7, 15, 16, whole.length - 3];
    const chunks: string[] = []; let prev = 0;
    for (const c of cuts) { chunks.push(whole.slice(prev, c)); prev = c; }
    chunks.push(whole.slice(prev));
    const final = last(await collect(streamAssistantRun(body, { fetch: vi.fn().mockResolvedValue(sseResponse(chunks)) as any })));
    expect(part(final, 'text').text).toBe('Hello world');
    expect(part(final, 'error')).toBeUndefined();
  });

  // AC5 Contract: unparseable / schema-invalid frame -> visible error part, never silently dropped
  it('AC5 unparseable or schema-invalid frame becomes a visible error part', async () => {
    for (const bad of ['data: {not json\n\n', frame({ type: 'nope' }), frame({ type: 'result', actionId: 'bogus', data: 1 })]) {
      const final = last(await collect(streamAssistantRun(body, { fetch: vi.fn().mockResolvedValue(sseResponse([frame({ type: 'text', text: 'ok' }), bad])) as any })));
      const err = part(final, 'error');
      expect(err, bad).toBeDefined();
      expect(err.message.length).toBeGreaterThan(0);
      expect(part(final, 'text').text).toBe('ok');
    }
  });

  // AC5 Contract: POST /api/v1/assistant/runs, Authorization Bearer from localStorage auth_token, JSON body
  it('AC5 POSTs to /assistant/runs with bearer token from localStorage and the signal', async () => {
    localStorage.setItem('auth_token', 'tok-123');
    const f = vi.fn().mockResolvedValue(sseResponse([frame({ type: 'done' })]));
    const ctrl = new AbortController();
    await collect(streamAssistantRun(body, { fetch: f as any, signal: ctrl.signal }));
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/v1\/assistant\/runs$/);
    expect(init.method).toBe('POST');
    const headers = new Headers(init.headers);
    expect(headers.get('authorization')).toBe('Bearer tok-123');
    expect(headers.get('content-type')).toMatch(/application\/json/);
    expect(JSON.parse(init.body)).toEqual(body);
    expect(init.signal).toBeDefined();
    localStorage.removeItem('auth_token');
  });

  it('omits Authorization when there is no token', async () => {
    localStorage.removeItem('auth_token');
    const f = vi.fn().mockResolvedValue(sseResponse([frame({ type: 'done' })]));
    await collect(streamAssistantRun(body, { fetch: f as any }));
    expect(new Headers(f.mock.calls[0][1].headers).get('authorization')).toBeNull();
  });

  // TC-02 Contract: body = ids + selection only | Location: createAssistantAdapter request body | Condition: context carries listing facts
  it('TC-02 request body carries ids + selection only; no price/specs/contact keys', async () => {
    const f = vi.fn().mockResolvedValue(sseResponse([frame({ type: 'done' })]));
    const adapter = createAssistantAdapter({
      fetch: f as any,
      getContext: () => ({ designId: 'd1', propertyId: 'p1', selection: [{ id: 'e1', type: 'text', text: 'Hi' }],
        price: '$1,000,000', specs: { beds: 3 }, contact: { phone: '555' }, agentEmail: 'a@b.c', listing: { price: 1 } } as any),
    });
    await collect(adapter.run({ messages: [{ role: 'user', content: [{ type: 'text', text: 'warmer please' }] }], abortSignal: new AbortController().signal } as any));
    const sent = JSON.parse(f.mock.calls[0][1].body);
    expect(Object.keys(sent).sort()).toEqual(['designId', 'idempotencyKey', 'propertyId', 'request', 'selection', 'surface']);
    expect(sent.request).toEqual({ kind: 'message', text: 'warmer please' });
    expect(sent.selection).toEqual([{ id: 'e1', type: 'text', text: 'Hi' }]);
    const json = JSON.stringify(sent);
    for (const k of ['price', 'specs', 'contact', 'agentEmail', '1,000,000', '555']) expect(json).not.toContain(k);
    expect(assistantRunRequestSchema.safeParse(sent).success).toBe(true);
  });

  it('adapter.run yields {content: cumulativeParts} and uses a fresh idempotencyKey per run', async () => {
    const f = vi.fn().mockImplementation(async () => sseResponse([frame({ type: 'text', text: 'hi' }), frame({ type: 'done' })]));
    const adapter = createAssistantAdapter({ fetch: f as any, getContext: () => ({}) });
    const msgs = [{ role: 'user', content: [{ type: 'text', text: 'x' }] }];
    const out = await collect(adapter.run({ messages: msgs, abortSignal: new AbortController().signal } as any));
    expect(part((last(out) as any).content, 'text').text).toBe('hi'); // type-only cast (orchestrator, 2026-12-01)
    await collect(adapter.run({ messages: msgs, abortSignal: new AbortController().signal } as any));
    expect(JSON.parse(f.mock.calls[0][1].body).idempotencyKey).not.toBe(JSON.parse(f.mock.calls[1][1].body).idempotencyKey);
  });

  // AC6 Contract: exact user-facing messages
  it("AC6 error{unavailable} shows \"This isn't available yet\"", async () => {
    const f = vi.fn().mockResolvedValue(sseResponse([frame({ type: 'error', code: 'unavailable', message: 'raw server text' }), frame({ type: 'done' })]));
    const err = part(last(await collect(streamAssistantRun(body, { fetch: f as any }))), 'error');
    expect(err.code).toBe('unavailable');
    expect(err.message).toBe("This isn't available yet");
  });

  it('AC6 HTTP 401 -> sign-in message, no replay', async () => {
    const f = vi.fn().mockResolvedValue(sseResponse([], { ok: false, status: 401 }));
    const err = part(last(await collect(streamAssistantRun(body, { fetch: f as any }))), 'error');
    expect(err.message).toMatch(/sign in/i);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('AC6 HTTP 429 -> "Too many requests — try again in a minute"', async () => {
    const f = vi.fn().mockResolvedValue(sseResponse([], { ok: false, status: 429 }));
    const err = part(last(await collect(streamAssistantRun(body, { fetch: f as any }))), 'error');
    expect(err.message).toBe('Too many requests — try again in a minute');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('AC6 network failure becomes a visible error part (does not throw)', async () => {
    const f = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const err = part(last(await collect(streamAssistantRun(body, { fetch: f as any }))), 'error');
    expect(err).toBeDefined();
    expect(err.message.length).toBeGreaterThan(0);
  });

  // AC4 Contract: Stop aborts -> signal reaches fetch; AbortError ends quietly (no error part)
  it('AC4 the AbortSignal reaches fetch and an AbortError ends the stream quietly', async () => {
    const ctrl = new AbortController();
    const f = vi.fn().mockImplementation((_u: string, init: RequestInit) => new Promise((_, reject) => {
      init.signal!.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const p = collect(streamAssistantRun(body, { fetch: f as any, signal: ctrl.signal }));
    await Promise.resolve();
    ctrl.abort();
    const all = await p;
    expect(f.mock.calls[0][1].signal.aborted).toBe(true);
    for (const parts of all) expect(part(parts, 'error')).toBeUndefined();
  });
});

describe('M-EDIT-10 run record', () => {
  it('TC-01 meta keeps the runId as message metadata and never renders it', async () => {
    const fetchMock = vi.fn().mockResolvedValue(sseResponse([
      frame({ type: 'meta', runId: 'run-7' }), frame({ type: 'text', text: 'Hi' }), frame({ type: 'done' }),
    ]));
    const model = toChatModelAdapter(createAssistantAdapter({ getContext: () => ({}), fetch: fetchMock as any }));
    const controller = new AbortController();
    const out = await collect(model.run({ messages: [{ role: 'user', content: [{ type: 'text', text: 'hello' }] }], abortSignal: controller.signal, runConfig: {} } as any) as AsyncGenerator<any>);
    const final = out[out.length - 1];
    expect(final.metadata).toEqual({ custom: { runId: 'run-7' } });
    expect(final.content).toEqual([{ type: 'text', text: 'Hi' }]);
    expect(final.status).toEqual({ type: 'complete', reason: 'stop' });
  });

  it('TC-02 a run without meta has no metadata', async () => {
    const fetchMock = vi.fn().mockResolvedValue(sseResponse([frame({ type: 'text', text: 'Hi' }), frame({ type: 'done' })]));
    const model = toChatModelAdapter(createAssistantAdapter({ getContext: () => ({}), fetch: fetchMock as any }));
    const out = await collect(model.run({ messages: [{ role: 'user', content: [{ type: 'text', text: 'hello' }] }], abortSignal: new AbortController().signal, runConfig: {} } as any) as AsyncGenerator<any>);
    expect(out[out.length - 1].metadata).toBeUndefined();
  });
});

// TC-PAY-122-01: 429 with typed JSON body is parsed into a typed error part (AC1 / AC6).
describe('US-PAY-122 adapter 429 parsing', () => {
  const json429 = (payload: object) => ({
    ok: false, status: 429,
    json: async () => payload,
    body: null,
  } as unknown as Response);

  it('TC-PAY-122-01a 429 daily_limit JSON -> error.code=daily_limit + resetsAt', async () => {
    const resetsAt = new Date(Date.now() + 3_600_000).toISOString();
    const f = vi.fn().mockResolvedValue(json429({ code: 'daily_limit', resetsAt }));
    const err = part(last(await collect(streamAssistantRun(body, { fetch: f as any }))), 'error');
    expect(err.code).toBe('daily_limit');
    expect(err.message).toBe('Daily limit reached · resets at midnight IST');
    expect(err.resetsAt).toBe(resetsAt);
  });

  it('TC-PAY-122-01b 429 burst_limit JSON -> error.code=burst_limit + retryAfterSeconds', async () => {
    const f = vi.fn().mockResolvedValue(json429({ code: 'burst_limit', retryAfterSeconds: 30 }));
    const err = part(last(await collect(streamAssistantRun(body, { fetch: f as any }))), 'error');
    expect(err.code).toBe('burst_limit');
    expect(err.message).toBe('Too many requests — try again in a moment');
    expect(err.retryAfterSeconds).toBe(30);
  });

  it('TC-PAY-122-01c 429 no JSON body still falls back to generic rate-limited message', async () => {
    // sseResponse mock has no .json() method: guard typeof response.json === 'function' applies.
    const f = vi.fn().mockResolvedValue(sseResponse([], { ok: false, status: 429 }));
    const err = part(last(await collect(streamAssistantRun(body, { fetch: f as any }))), 'error');
    expect(err.message).toBe('Too many requests — try again in a minute');
  });
});
