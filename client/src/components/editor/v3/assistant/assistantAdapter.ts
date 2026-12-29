import type { ChatModelAdapter, ChatModelRunOptions, ThreadAssistantMessagePart } from '@assistant-ui/react';
import {
  assistantActionIdSchema, assistantEventSchema,
  type AssistantActionId, type AssistantMention, type AssistantRunRequestInput, type AssistantSelectionItem,
} from '@shared/assistant';
import { getApiUrl } from '../../../../lib/api';

export type AssistantPart =
  /**
   * US-EDIT-082: `startedAt` is when the request was sent; `endedAt`, `modelCalls` and `outcome: 'done'` are set by
   * the `done` event of a run that ended without an error. Older saved messages have only `steps`.
   */
  | { type: 'steps'; steps: string[]; startedAt?: number; endedAt?: number; modelCalls?: number; outcome?: 'done' }
  | { type: 'text'; text: string }
  | { type: 'question'; text: string; options?: string[]; actionId?: AssistantActionId; args?: Record<string, unknown> }
  | { type: 'handover'; text: string; actionId?: AssistantActionId }
  | { type: 'error'; code: string; message: string; resetsAt?: string; retryAfterSeconds?: number }
  /** The server's record of this run (M-EDIT-10). Moved into message metadata; never rendered. */
  | { type: 'run'; runId: string; messageId?: string }
  | { type: 'tool-call'; toolCallId: string; toolName: AssistantActionId; args: Record<string, never>; argsText: string; result: unknown };

export const ASSISTANT_MESSAGES = {
  unavailable: "This isn't available yet",
  signIn: 'Your session has ended. Sign in again to use the Assistant.',
  rateLimited: 'Too many requests — try again in a minute',
  /** AC6 (US-PAY-122): burst limit — neutral grey, never daily-limit copy. */
  burstLimit: 'Too many requests — try again in a moment',
  /** AC1 (US-PAY-122): daily limit — exact approved copy. */
  dailyLimit: 'Daily limit reached · resets at midnight IST',
  outOfCredits: 'Out of credits',

  network: "Connection lost. Your message is back in the box — send it when you're online.",
  unreadable: 'The Assistant sent a reply this editor could not read.',
  endedEarly: 'The reply stopped before it finished. Try again.',
  failed: 'Something went wrong. Try again.',
} as const;

export interface StreamOptions { signal?: AbortSignal; fetch?: typeof fetch }

const isAbort = (error: unknown) => error instanceof Error && error.name === 'AbortError'
  || typeof DOMException !== 'undefined' && error instanceof DOMException && error.name === 'AbortError';

const newId = (prefix: string) => `${prefix}-${typeof crypto !== 'undefined' && 'randomUUID' in crypto
  ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;

class PartsBuilder {
  private order: string[] = [];
  private parts = new Map<string, AssistantPart>();
  constructor(private readonly startedAt: number = Date.now()) {}
  private set(key: string, part: AssistantPart) {
    if (!this.parts.has(key)) this.order.push(key);
    this.parts.set(key, part);
  }
  get(key: string) { return this.parts.get(key); }
  step(label: string) {
    const current = this.parts.get('steps');
    const steps = current?.type === 'steps' ? current.steps : [];
    // US-EDIT-082 AC3: a label the run already showed is not shown twice.
    if (steps.includes(label)) return false;
    this.set('steps', { ...(current?.type === 'steps' ? current : { type: 'steps' as const, startedAt: this.startedAt }), steps: [...steps, label] });
    return true;
  }
  /** The run ended: steps fold into one Done line, unless the run ended with an error. */
  finish(modelCalls?: number) {
    const current = this.parts.get('steps');
    if (current?.type !== 'steps' || this.parts.has('error')) return;
    this.set('steps', { ...current, endedAt: Date.now(), outcome: 'done', ...(modelCalls !== undefined ? { modelCalls } : {}) });
  }
  text(text: string) {
    const current = this.parts.get('text');
    this.set('text', { type: 'text', text: current?.type === 'text' && current.text ? `${current.text}\n\n${text}` : text });
  }
  question(text: string, options?: string[], source?: { actionId?: AssistantActionId; args?: Record<string, unknown> }) {
    this.set('question', { type: 'question', text, ...(options?.length ? { options: [...options] } : {}), ...(source?.actionId ? { actionId: source.actionId, args: { ...source.args } } : {}) });
  }
  handover(text: string, actionId?: AssistantActionId) { this.set('handover', { type: 'handover', text, ...(actionId ? { actionId } : {}) }); }
  error(code: string, message: string, extra?: { resetsAt?: string; retryAfterSeconds?: number }) {
    this.set('error', { type: 'error', code, message, ...extra });
  }
  run(runId: string, messageId?: string) { this.set('run', { type: 'run', runId, ...(messageId ? { messageId } : {}) }); }
  result(actionId: AssistantActionId, data: unknown) {
    const toolCallId = newId(`result-${actionId}`);
    this.set(toolCallId, { type: 'tool-call', toolCallId, toolName: actionId, args: {}, argsText: '{}', result: data });
  }
  snapshot(): AssistantPart[] {
    // Fresh objects each yield: the runtime replaces content wholesale and consumers must not share mutable state.
    return this.order.map(key => {
      const part = this.parts.get(key)!;
      if (part.type === 'steps') return { ...part, steps: [...part.steps] };
      if (part.type === 'question' && part.options) return { ...part, options: [...part.options] };
      return { ...part };
    });
  }
}

function httpError(status: number): { code: string; message: string } {
  if (status === 401) return { code: 'unauthorized', message: ASSISTANT_MESSAGES.signIn };
  if (status === 429) return { code: 'rate_limited', message: ASSISTANT_MESSAGES.rateLimited };
  return { code: 'http', message: ASSISTANT_MESSAGES.failed };
}

/** Parses one SSE block; returns null for blocks without data (comments, keep-alives). */
function parseBlock(block: string): string | null {
  const data: string[] = [];
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith('data:')) data.push(line.slice(line.startsWith('data: ') ? 6 : 5));
  }
  return data.length ? data.join('\n') : null;
}

/**
 * POSTs one Assistant run and yields the FULL cumulative parts after every event. Never throws for
 * HTTP, parse or network failures (they become a visible 'error' part); an abort ends quietly.
 */
export async function* streamAssistantRun(body: AssistantRunRequestInput, opts: StreamOptions = {}): AsyncGenerator<AssistantPart[]> {
  const doFetch = opts.fetch ?? fetch;
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'text/event-stream' };
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('auth_token') : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  const parts = new PartsBuilder(Date.now());

  let response: Response;
  try {
    response = await doFetch(getApiUrl('/assistant/runs'), { method: 'POST', headers, body: JSON.stringify(body), signal: opts.signal });
  } catch (error) {
    if (isAbort(error) || opts.signal?.aborted) return;
    parts.error('network', ASSISTANT_MESSAGES.network);
    yield parts.snapshot();
    return;
  }
  if (!response.ok || !response.body) {
    if (response.status === 402) {
      // US-PAY-129 AC3: a paid run the balance can't cover; every paid surface shows "Out of credits · refills on …".
      let parsed: { code?: string; resetsAt?: string } | null = null;
      try { parsed = typeof response.json === 'function' ? await response.json() : null; } catch { /* ignore */ }
      if (parsed?.code === 'out_of_credits' && typeof parsed.resetsAt === 'string') {
        parts.error('out_of_credits', ASSISTANT_MESSAGES.outOfCredits, { resetsAt: parsed.resetsAt });
      } else {
        parts.error('out_of_credits', ASSISTANT_MESSAGES.outOfCredits);
      }
    } else if (response.status === 429) {
      // Try to read a typed body; mocked responses in tests may have no .json() — guard accordingly.
      let parsed: { code?: string; resetsAt?: string; retryAfterSeconds?: number } | null = null;
      try { parsed = typeof response.json === 'function' ? await response.json() : null; } catch { /* ignore */ }
      if (parsed?.code === 'daily_limit' && typeof parsed.resetsAt === 'string') {
        parts.error('daily_limit', ASSISTANT_MESSAGES.dailyLimit, { resetsAt: parsed.resetsAt });
      } else if (parsed?.code === 'burst_limit' && typeof parsed.retryAfterSeconds === 'number') {
        parts.error('burst_limit', ASSISTANT_MESSAGES.burstLimit, { retryAfterSeconds: parsed.retryAfterSeconds });
      } else {
        parts.error('rate_limited', ASSISTANT_MESSAGES.rateLimited);
      }
    } else {
      const { code, message } = response.ok ? { code: 'http', message: ASSISTANT_MESSAGES.failed } : httpError(response.status);
      parts.error(code, message);
    }
    yield parts.snapshot();
    return;
  }

  const reader = response.body.getReader();
  // A body that ignores the signal must not keep a Stopped run alive: every read races the abort.
  const ABORTED = Symbol('aborted');
  const aborted = new Promise<typeof ABORTED>(resolve => {
    if (opts.signal?.aborted) resolve(ABORTED);
    opts.signal?.addEventListener('abort', () => resolve(ABORTED), { once: true });
  });
  const decoder = new TextDecoder();
  let buffer = '';
  let done = false;
  try {
    while (!done) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        const next = await Promise.race([reader.read(), aborted]);
        if (next === ABORTED) { void reader.cancel().catch(() => {}); return; }
        chunk = next;
      } catch (error) {
        if (isAbort(error) || opts.signal?.aborted) return;
        parts.error('network', ASSISTANT_MESSAGES.network);
        yield parts.snapshot();
        return;
      }
      if (opts.signal?.aborted) return;
      buffer += chunk.done ? decoder.decode() : decoder.decode(chunk.value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = chunk.done ? '' : blocks.pop() ?? '';
      for (const block of blocks) {
        const data = parseBlock(block);
        if (data === null) continue;
        let raw: unknown;
        try { raw = JSON.parse(data); } catch { raw = undefined; }
        const parsed = assistantEventSchema.safeParse(raw);
        if (!parsed.success) { parts.error('unreadable', ASSISTANT_MESSAGES.unreadable); yield parts.snapshot(); continue; }
        const event = parsed.data;
        if (event.type === 'done') { if (parts.get('steps')) { parts.finish(event.modelCalls); yield parts.snapshot(); } done = true; break; }
        if (event.type === 'cost') continue; // Quota display belongs to US-EDIT-008.
        if (event.type === 'meta') { parts.run(event.runId, event.messageId); continue; }
        if (event.type === 'step') { if (!parts.step(event.label)) continue; }
        else if (event.type === 'text') parts.text(event.text);
        else if (event.type === 'question') parts.question(event.text, event.options, event);
        else if (event.type === 'handover') parts.handover(event.text, event.actionId);
        else if (event.type === 'result') parts.result(event.actionId, event.data);
        else if (event.type === 'error') parts.error(event.code, event.code === 'unavailable' ? ASSISTANT_MESSAGES.unavailable : event.message || ASSISTANT_MESSAGES.failed);
        yield parts.snapshot();
      }
      if (chunk.done && !done) {
        if (!parts.get('error')) { parts.error('ended_early', ASSISTANT_MESSAGES.endedEarly); yield parts.snapshot(); }
        return;
      }
    }
  } finally {
    if (done) void reader.cancel().catch(() => {});
  }
}

export interface AssistantRunContext {
  designId?: string;
  propertyId?: string;
  selection?: AssistantSelectionItem[];
  pendingPrice?: string;
  /** @ mentions for this request (M-EDIT-10). */
  mentions?: AssistantMention[];
}
export interface AssistantRunConfigCustom {
  actionId?: AssistantActionId; args?: Record<string, unknown>;
  /** Skills Phase A (M-EDIT-10): run a shared/skills recipe instead of an action. */
  skillId?: string; inputs?: Record<string, string>;
}

interface RunInput {
  messages: readonly { role: string; content: readonly { type: string; text?: string }[] }[];
  abortSignal?: AbortSignal;
  runConfig?: { custom?: Record<string, unknown> };
}

const pickSelection = (items: AssistantSelectionItem[] | undefined): AssistantSelectionItem[] =>
  (items ?? []).map(item => ({ id: item.id, type: item.type, ...(item.slot ? { slot: item.slot } : {}), ...(item.text !== undefined ? { text: item.text } : {}) }));

/** Builds the request from ids + selection only; listing facts are loaded server-side (US-EDIT-045 AC3). */
export function createAssistantAdapter({ getContext, fetch: doFetch }: { getContext: () => AssistantRunContext; fetch?: typeof fetch }) {
  return {
    async *run({ messages, abortSignal, runConfig }: RunInput): AsyncGenerator<{ content: AssistantPart[] }> {
      const context = getContext();
      const lastUser = [...messages].reverse().find(message => message.role === 'user');
      const text = (lastUser?.content ?? []).filter(part => part.type === 'text').map(part => part.text ?? '').join('\n').trim();
      const custom = runConfig?.custom as AssistantRunConfigCustom | undefined;
      const action = assistantActionIdSchema.safeParse(custom?.actionId);
      const body: AssistantRunRequestInput = {
        ...(context.designId ? { designId: context.designId } : {}),
        ...(context.propertyId ? { propertyId: context.propertyId } : {}),
        surface: 'panel',
        request: custom?.skillId ? { kind: 'skill', skillId: custom.skillId, ...(custom.inputs ? { inputs: custom.inputs } : {}) }
          : action.success ? { kind: 'action', actionId: action.data, args: custom?.args ?? {} }
          : { kind: 'message', text, ...(context.pendingPrice ? { pendingPrice: context.pendingPrice } : {}) },
        selection: pickSelection(context.selection),
        ...(context.mentions?.length ? { context: context.mentions.map(({ kind, id, role, label }) => ({ kind, id, role, label })) } : {}),
        idempotencyKey: newId('run'),
      };
      for await (const content of streamAssistantRun(body, { signal: abortSignal, fetch: doFetch })) yield { content };
    },
  };
}

/** The run record id, when the server recorded this run. */
export const runIdOf = (parts: AssistantPart[]): string | undefined =>
  parts.find((part): part is Extract<AssistantPart, { type: 'run' }> => part.type === 'run')?.runId;

/** Maps our parts onto assistant-ui message parts: our non-standard parts travel as named `data` parts. */
export function toMessageParts(parts: AssistantPart[]): ThreadAssistantMessagePart[] {
  return parts.filter(part => part.type !== 'run').map((part): ThreadAssistantMessagePart => {
    if (part.type === 'text') return { type: 'text', text: part.text };
    if (part.type === 'tool-call') return { type: 'tool-call', toolCallId: part.toolCallId, toolName: part.toolName, args: part.args, argsText: part.argsText, result: part.result };
    return { type: 'data', name: part.type, data: part };
  });
}

/** LocalRuntime adapter. The final status is explicit so a tool-call with a result never auto-continues (no replayed run). */
/** What a request was sent with (listing, selection, mentions, skill), shown above the user's message. */
export interface AssistantRequestInfo { listing?: string; selection?: string; mentions?: string[]; skill?: string }

export function toChatModelAdapter(adapter: ReturnType<typeof createAssistantAdapter>, onSettled?: (parts: AssistantPart[], options: ChatModelRunOptions, aborted: boolean) => void,
  describe?: (options: ChatModelRunOptions) => AssistantRequestInfo | undefined): ChatModelAdapter {
  return {
    async *run(options) {
      // Read before the run: the adapter clears one-shot context (mentions) when it builds the request.
      const request = describe?.(options);
      const withRun = (parts: AssistantPart[]) => withRequest(parts, request);
      let last: AssistantPart[] = [];
      // The runtime stops iterating on abort, so the abort is observed on the signal, not after the loop.
      const onAbort = () => onSettled?.(last, options, true);
      options.abortSignal.addEventListener('abort', onAbort, { once: true });
      try {
        for await (const { content } of adapter.run(options as unknown as RunInput)) {
          last = content;
          yield withRun(content);
        }
      } finally {
        options.abortSignal.removeEventListener('abort', onAbort);
      }
      if (options.abortSignal.aborted) return;
      onSettled?.(last, options, false);
      yield { ...withRun(last), status: { type: 'complete', reason: 'stop' } };
    },
  };
}

/**
 * The runId rides on message metadata so feedback and history can find the run without rendering it;
 * the request info rides there too, so the chips above the user's message survive History.
 */
function withRequest(parts: AssistantPart[], request?: AssistantRequestInfo) {
  const runId = runIdOf(parts);
  const custom = { ...(runId ? { runId } : {}), ...(request && Object.keys(request).length ? { request } : {}) };
  return { content: toMessageParts(parts), ...(Object.keys(custom).length ? { metadata: { custom } } : {}) };
}
