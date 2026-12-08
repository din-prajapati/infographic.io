import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ASSISTANT_ACTION_IDS, REWRITE_TEXT_TONES } from '@shared/assistant';
import type { AssistantContext } from './actions/registry';

/**
 * 💰 AI CALLS — text model for the Assistant. Tier routing copied from
 * ai-generation/services/openai.service.ts (not shared, by story scope):
 * Gemini 2.5 Flash for FREE/SOLO/TEAM, GPT-4o for BROKERAGE and as the Gemini fallback,
 * a deterministic demo route when neither key is configured.
 *
 * Never logs prompt text, listing facts or element text (PII — PR #89).
 */
const GEMINI_TIERS = new Set(['free', 'solo', 'team']);
/** Upper bound on user + selection content sent to a provider (cost and prompt-stuffing guard). */
export const PROMPT_BUDGET_CHARS = 8000;
const ROUTER_MAX_OUTPUT_TOKENS = 300;

const ROUTER_SYSTEM_PROMPT = `You route requests for a real estate design editor to exactly one outcome.
Return ONLY a JSON object, one of:
{"type":"action","actionId":"<id>","args":{...}}
{"type":"question","text":"<one short clarification question>"}
{"type":"refusal","text":"<short reason>"}
"type" is always exactly "action", "question" or "refusal" — never an action id. The action id goes in "actionId".
Allowed action ids: ${ASSISTANT_ACTION_IDS.join(', ')}.
Always include "args" as an object; use {} when no argument applies.
- design-ideas args: {"count"?: 1-4}
- make-version args: {"instruction"?: "Open house"|"Sold"|"Price improved", "kind"?: "open-house"|"sold"|"price-improved", "time"?: string, "skip"?: boolean, "pendingPrice"?: string}
- rewrite-text args: {"targetId"?: string, "instruction"?: string, "tone"?: ${REWRITE_TEXT_TONES.map(tone => `"${tone}"`).join(' | ')}} — set "tone" only when the request is exactly one of those; put any other wording in "instruction"
- photo-adjust args: {"elementId"?: string, "adjustment"?: string, "subject"?: "home" | "face", "imageUrl"?: string}
Photo corrections only re-frame or adjust light. Refuse requests to add/remove objects, stage furniture or change the camera angle. Never invent an imageUrl.
- generate-background args: {"prompt"?: string}
Never change listing facts (price, beds, baths, area, address, phone, email, contact). For those, refuse and say they are edited in Listing.
If the request is ambiguous, ask one question. If it matches no allowed action, refuse.`;

export interface AssistantLlm {
  route(text: string, context: AssistantContext, signal: AbortSignal, planTier?: string): Promise<unknown>;
  streamText(prompt: string, signal: AbortSignal, planTier?: string): AsyncIterable<string>;
  /** US-PAY-117: which provider and model a text call on this plan uses — internal, for the usage ledger only. */
  textModel?(planTier?: string): { provider: string; model: string };
}

@Injectable()
export class AssistantLlmService implements AssistantLlm {
  private readonly logger = new Logger(AssistantLlmService.name);
  private readonly openai: OpenAI | null;
  private readonly gemini: GoogleGenerativeAI | null;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    this.openai = apiKey ? new OpenAI({ apiKey }) : null;
    const geminiApiKey = process.env.GEMINI_API_KEY;
    this.gemini = geminiApiKey ? new GoogleGenerativeAI(geminiApiKey) : null;
    if (!this.openai && !this.gemini) {
      this.logger.warn('Neither OPENAI_API_KEY nor GEMINI_API_KEY is configured — Assistant runs in demo mode.');
    }
  }

  textModel(planTier?: string): { provider: string; model: string } {
    return this.useGemini(planTier) ? { provider: 'google', model: 'gemini-2.5-flash' } : { provider: 'openai', model: 'gpt-4o' };
  }

  private useGemini(planTier?: string): boolean {
    return GEMINI_TIERS.has((planTier || '').toLowerCase()) && !!this.gemini;
  }

  /** Vision only: references the uploaded image; never downloads or alters pixels. */
  async vision(imageUrl: string, prompt: string, signal: AbortSignal, planTier?: string): Promise<unknown> {
    const url = new URL(imageUrl);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Uploaded HTTPS photo required');
    prompt = prompt.slice(0, PROMPT_BUDGET_CHARS);
    signal.throwIfAborted();
    const child = new AbortController();
    const abort = () => child.abort(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const pending = (async () => {
        if (this.useGemini(planTier)) {
          const model = this.gemini!.getGenerativeModel({
            model: 'gemini-2.5-flash',
            generationConfig: { responseMimeType: 'application/json', maxOutputTokens: ROUTER_MAX_OUTPUT_TOKENS },
          });
          const result = await model.generateContent([
            { text: prompt },
            { fileData: { mimeType: 'image/jpeg', fileUri: imageUrl } },
          ], { signal: child.signal });
          return parseJson(result.response.text());
        }
        if (this.openai) {
          const response = await this.openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [{ role: 'user', content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: imageUrl } },
            ] }],
            response_format: { type: 'json_object' },
            max_completion_tokens: ROUTER_MAX_OUTPUT_TOKENS,
          }, { signal: child.signal });
          return parseJson(response.choices[0]?.message?.content ?? '');
        }
        throw new Error('Vision model unavailable');
      })();
      const cancelled = new Promise<never>((_, reject) => {
        child.signal.addEventListener('abort', () => reject(child.signal.reason), { once: true });
        timer = setTimeout(() => child.abort(new Error('Vision model timed out')), 30_000);
        if (child.signal.aborted) reject(child.signal.reason);
      });
      return await Promise.race([pending, cancelled]);
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    }
  }

  /**
   * 💰 AI CALL — returns the model's parsed JSON (or the raw string when it is not JSON).
   * The caller validates it against the shared schemas; nothing here is trusted.
   */
  async route(text: string, context: AssistantContext, signal: AbortSignal, planTier?: string): Promise<unknown> {
    const userPrompt = buildRouterPrompt(text, context);

    if (this.useGemini(planTier)) {
      const model = this.gemini!.getGenerativeModel({
        model: 'gemini-2.5-flash',
        systemInstruction: ROUTER_SYSTEM_PROMPT,
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: ROUTER_MAX_OUTPUT_TOKENS },
      });
      const result = await model.generateContent(userPrompt, { signal });
      return parseJson(result.response.text());
    }

    if (this.openai) {
      const response = await this.openai.chat.completions.create(
        {
          model: 'gpt-4o',
          messages: [
            { role: 'system', content: ROUTER_SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
          max_completion_tokens: ROUTER_MAX_OUTPUT_TOKENS,
        },
        { signal },
      );
      return parseJson(response.choices[0]?.message?.content ?? '');
    }

    return demoRoute(text);
  }

  /** 💰 AI CALL — streams plain text chunks; stops when `signal` aborts. */
  async *streamText(prompt: string, signal: AbortSignal, planTier?: string): AsyncIterable<string> {
    prompt = prompt.slice(0, PROMPT_BUDGET_CHARS);
    if (this.useGemini(planTier)) {
      const model = this.gemini!.getGenerativeModel({ model: 'gemini-2.5-flash' });
      const result = await model.generateContentStream(prompt, { signal });
      for await (const chunk of result.stream) {
        if (signal.aborted) return;
        const piece = chunk.text();
        if (piece) yield piece;
      }
      return;
    }

    if (this.openai) {
      const stream = await this.openai.chat.completions.create(
        { model: 'gpt-4o', messages: [{ role: 'user', content: prompt }], stream: true },
        { signal },
      );
      for await (const chunk of stream) {
        if (signal.aborted) return;
        const piece = chunk.choices[0]?.delta?.content;
        if (piece) yield piece;
      }
      return;
    }

    yield 'The assistant is running in demo mode — no text model is configured.';
  }
}

/** Photo URLs never go to the router: the label and id are enough to route, and a long URL would eat the budget. */
const routerContext = (context: AssistantContext): AssistantContext => context.mentions
  ? { ...context, mentions: context.mentions.map(mention => (mention.kind === 'photo' ? { ...mention, value: undefined } : mention)) }
  : context;
const renderRouterPrompt = (text: string, context: AssistantContext) => `Context: ${JSON.stringify(routerContext(context))}\n\nRequest: ${text}`;

/**
 * Fits the router prompt into PROMPT_BUDGET_CHARS deterministically: selection texts are cut
 * first (last element first), then the tail of the message.
 */
export function buildRouterPrompt(text: string, context: AssistantContext): string {
  let prompt = renderRouterPrompt(text, context);
  if (prompt.length <= PROMPT_BUDGET_CHARS) return prompt;

  const selection = context.selection.map(item => ({ ...item }));
  const trimmed: AssistantContext = { ...context, selection };
  for (let i = selection.length - 1; i >= 0 && prompt.length > PROMPT_BUDGET_CHARS; i--) {
    const current = selection[i].text;
    if (!current) continue;
    const keep = Math.max(0, current.length - (prompt.length - PROMPT_BUDGET_CHARS));
    selection[i] = { ...selection[i], text: current.slice(0, keep) };
    prompt = renderRouterPrompt(text, trimmed);
  }

  if (prompt.length > PROMPT_BUDGET_CHARS) {
    const keep = Math.max(0, text.length - (prompt.length - PROMPT_BUDGET_CHARS));
    prompt = renderRouterPrompt(text.slice(0, keep), trimmed);
  }

  return prompt.length > PROMPT_BUDGET_CHARS ? prompt.slice(0, PROMPT_BUDGET_CHARS) : prompt;
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/** Deterministic keyword route used only when no model key is configured. */
function demoRoute(text: string): unknown {
  const t = text.toLowerCase();
  if (/\bideas?\b/.test(t)) return { type: 'action', actionId: 'design-ideas', args: {} };
  if (/\bbackground\b/.test(t)) return { type: 'action', actionId: 'generate-background', args: {} };
  if (/\bversion\b|open house|\bsold\b/.test(t)) return { type: 'action', actionId: 'make-version', args: {} };
  if (/\bphoto\b|\bbrighter\b|\bcrop\b/.test(t)) return { type: 'action', actionId: 'photo-adjust', args: {} };
  if (/\brewrite\b|\bshorten\b|\bheadline\b|\btext\b/.test(t)) return { type: 'action', actionId: 'rewrite-text', args: {} };
  return { type: 'question', text: 'What would you like to change — the text, the photo, or the whole design?' };
}
