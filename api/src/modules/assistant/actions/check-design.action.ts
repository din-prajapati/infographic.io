import { Logger } from '@nestjs/common';
import { assistantActionArgsSchemas, type DesignCheckProblem, type DesignCheckResultData } from '@shared/assistant';
import type { AssistantLlm } from '../assistant-llm.service';
import { checkDesign, topProblems } from '../design-check';
import type { AssistantActionHandler, AssistantActionInput, AssistantPropertyFacts } from './registry';

/**
 * US-EDIT-080 — "Check before you send". Problems come from code (design-check.ts); one model call, only when there is
 * something to say, rewrites each problem's explanation sentence. Titles always stay the fixed ones from code (owner
 * decision 2026-12-30: the model inverted a title's meaning in the localhost walk). Any failure keeps the fixed wording,
 * so the agent always gets an answer. Free (0 credits). Never logs element text, listing facts or model output.
 */
const logger = new Logger('CheckDesignAction');
export const CHECK_MODEL_TIMEOUT_MS = 30_000;
const MAX_LINE = 160;

interface Worded { n: number; text: string }

function buildPrompt(problems: DesignCheckProblem[], names: Map<number, string>, property: AssistantPropertyFacts | undefined): string {
  // Codes, element names and the listing facts the server loaded. Never the design's own text.
  const items = problems.map(problem => ({
    // The fixed title says exactly what is wrong, so the rewrite keeps the meaning. Never the fixed sentence: it can quote the design.
    n: problem.n, code: problem.code, problem: problem.title, ...(problem.fact ? { fact: problem.fact } : {}),
    ...(problem.listingValue ? { listingValue: problem.listingValue } : {}),
    element: names.get(problem.n) ?? '',
    fix: problem.fix,
  }));
  return [
    'You write short notes for a real estate agent in India who is about to send a listing design on WhatsApp.',
    'For each numbered problem write one plain sentence (at most 25 words) that keeps exactly what "problem" says and adds why it matters to buyers.',
    'Never reverse the meaning: if something is left in, say it is left in; if something is empty, say it is empty.',
    'Use only the facts given. Do not add numbers, prices, phone numbers or names that are not given. No emoji.',
    'Return ONLY JSON: {"items":[{"n":1,"text":"..."}]} with one item per problem.',
    `Listing: ${property ? JSON.stringify({ name: property.name, type: property.type, transaction: property.transaction }) : 'none applied'}`,
    `Problems: ${JSON.stringify(items)}`,
  ].join('\n');
}

function parseWording(raw: string): Worded[] | null {
  const body = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let parsed: unknown;
  try { parsed = JSON.parse(body); } catch { return null; }
  const items = (parsed as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) return null;
  return items.flatMap(item => {
    const value = item as Partial<Worded> | null;
    return value && typeof value.n === 'number' && typeof value.text === 'string'
      ? [{ n: value.n, text: value.text.trim() }] : [];
  });
}

/** A line is usable when it is short and every number in it appears in the listing facts or the fixed wording. */
function usable(line: string, allowed: string): boolean {
  if (!line || line.length > MAX_LINE) return false;
  const numbers: string[] = line.match(/\d[\d,.]*/g) ?? [];
  const pool = allowed.replace(/,/g, '');
  return numbers.every(number => pool.includes(number.replace(/,/g, '').replace(/\.$/, '')));
}

function allowedNumbers(problem: DesignCheckProblem, property: AssistantPropertyFacts | undefined): string {
  return [problem.title, problem.text, problem.listingValue ?? '', String(problem.n),
    property ? [property.amount ?? '', property.beds, property.baths, property.area, property.agent?.phone ?? '', property.agent?.license ?? ''].join(' ') : ''].join(' ');
}

async function collect(llm: AssistantLlm, prompt: string, parent: AbortSignal, planTier: string | undefined): Promise<string | null> {
  const child = new AbortController();
  if (parent.aborted) return null;
  const onAbort = () => child.abort();
  parent.addEventListener('abort', onAbort, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>(resolve => {
    timer = setTimeout(() => { child.abort(); resolve(null); }, CHECK_MODEL_TIMEOUT_MS);
  });
  try {
    const read = (async () => {
      let text = '';
      for await (const piece of llm.streamText(prompt, child.signal, planTier)) {
        if (child.signal.aborted) return null;
        text += piece;
      }
      return text;
    })();
    read.catch(() => undefined);
    return await Promise.race([read, timeout]);
  } finally {
    clearTimeout(timer);
    parent.removeEventListener('abort', onAbort);
  }
}

export const checkDesignAction: AssistantActionHandler = async function* (input: AssistantActionInput & { llm?: AssistantLlm }) {
  const { context, user, signal } = input;
  const parsed = assistantActionArgsSchemas['check-design'].safeParse(input.args ?? {});
  const args = parsed.success ? parsed.data : { elements: [], layout: [] };
  const property = context.property;
  const started = Date.now();

  yield { type: 'step', label: property ? 'Checking listing facts: price, RERA, address, phone, bedrooms' : 'No listing applied, so skipping the facts' };
  const check = checkDesign(args, property);
  yield { type: 'step', label: 'Finding anything left as a placeholder' };
  yield { type: 'step', label: `Checking the layout of ${args.elements.length} ${args.elements.length === 1 ? 'element' : 'elements'}` };
  if (signal.aborted) return;

  let problems = topProblems(check.all);
  let worded = false;
  if (problems.length && input.llm) {
    yield { type: 'step', label: 'Writing the fix list' };
    let raw: string | null = null;
    try {
      raw = await collect(input.llm, buildPrompt(problems, check.names, property), signal, user.planTier);
    } catch (err) {
      if (signal.aborted) return;
      logger.warn(JSON.stringify({ msg: 'design_check_wording_failed', userId: user.id, error: (err as Error)?.name ?? 'Error' }));
    }
    if (signal.aborted) return;
    const lines = raw === null ? null : parseWording(raw);
    if (lines) {
      problems = problems.map(problem => {
        const line = lines.find(item => item.n === problem.n);
        const allowed = allowedNumbers(problem, property);
        if (!line || !usable(line.text, allowed)) return problem;
        worded = true;
        // The title is never the model's.
        return { ...problem, text: line.text };
      });
    } else if (raw !== null) {
      logger.warn(JSON.stringify({ msg: 'design_check_wording_unreadable', userId: user.id }));
    }
  }

  logger.log(JSON.stringify({ msg: 'design_check', userId: user.id, elements: args.elements.length, problems: check.all.length, matched: check.matched.length, worded, latencyMs: Date.now() - started }));
  const data: DesignCheckResultData = { kind: 'design-check', matched: check.matched, problems, found: check.all.length, looked: check.looked, worded };
  yield { type: 'result', actionId: 'check-design', data };
  yield { type: 'done' };
};
