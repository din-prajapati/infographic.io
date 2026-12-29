import { BadRequestException, Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { errorLogFields } from '../../common/utils/log-privacy';
import { DECEPTION_REFUSAL, isDeceptiveImageRequest, requestStrings } from '@shared/ai-image-policy';
import { z } from 'zod';
import {
  ASSISTANT_CREDITS,
  ASSISTANT_WHOLE_DESIGN_ACTIONS,
  assistantActionArgsSchemas,
  assistantActionIdSchema,
  assistantRunRequestSchema,
  type AssistantActionId,
  type AssistantActionArgs,
  type AssistantEvent,
  type AssistantRunRequest,
  type AssistantSelectionItem, quickEditVariantOf, ASSISTANT_ELEMENT_SURFACES, reachesBeyondElement, isRewriteTone,
  LISTING_CHANGE_ANSWERS, LISTING_KEPT_REPLY, listingChangeQuestion, ASSISTANT_CANT_DO } from '@shared/assistant';
import { prisma } from '../../database/prisma.client';
import { AssistantLlmService, type AssistantLlm } from './assistant-llm.service';
import { UsageLedgerService } from '../usage/usage-ledger.service';
import { CreditsService } from '../usage/credits.service';
import { FairUseService } from '../usage/fair-use.service';
import { LLM_MODELS, tokenCostUsd } from '../../config/ai-models.config';
import type { LlmUsage } from './assistant-llm.service';
import { listingPhotos, resolveMentions, type ListingPhoto } from './assistant-mentions';
import { getSkill, missingSkillInputs, skillArgs } from '@shared/skills';
import { getActionHandler, type AssistantActionInput, type AssistantActionUser, type AssistantContext, type AssistantPropertyFacts } from './actions/registry';

export interface AssistantRunInput {
  user: AssistantActionUser;
  body: unknown;
  signal: AbortSignal;
}

/** One body for "not yours" and "does not exist" so ownership cannot be probed. */
const NOT_FOUND_MESSAGE = 'Not found';

export const LISTING_REFUSAL =
  'Listing facts like price, size and contact details come from Listing. Change them in Listing and the design updates.';

/**
 * Requests that change a listing fact are always refused, even when the model proposes an action
 * (spec "What the assistant will not do").
 */
/**
 * AC4 structural rule, part 2: a change verb plus a NEW fact value. A fact that is only mentioned
 * ("design ideas for this 3 BHK", "make the price bigger") is not a fact edit.
 */
const CHANGE_VERB = /\b(change|update|set|edit|correct|rewrite|make|say|write|replace|put)\b/i;
/** A price amount: currency symbol + number, or number + Indian/short-scale unit. */
const PRICE_AMOUNT = /(?:[₹$£€]\s?\d)|(?:\b\d[\d,]*(?:\.\d+)?\s?(?:cr|crores?|lakhs?|lacs?|k)\b)/i;
const PHONE_VALUE = /\+?\d[\d\s().-]{6,}\d/;
const EMAIL_VALUE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
/** A spec value: N BHK / bed / bath / sq ft / sqm. */
const SPEC_VALUE =
  /\b\d+(?:\.\d+)?\s?(?:bhk|bed(?:room)?s?|bath(?:room)?s?|sq\.?\s?ft|sqft|square\s+(?:feet|foot|met(?:er|re)s?)|sqm|sq\.?\s?m)\b/i;

const FACT_WORD = /\b(price|rent|area|sq\.?\s?ft|sqft|bhk|beds?|bedrooms?|baths?|bathrooms?|phone|e-?mail|address|contact)\b/i;

const isFactValueChange = (text: string) =>
  CHANGE_VERB.test(text) &&
  ([PRICE_AMOUNT, PHONE_VALUE, EMAIL_VALUE, SPEC_VALUE].some(re => re.test(text)) || (FACT_WORD.test(text) && /\d/.test(text)));

const VALUE_START = String.raw`(?:[₹$£€+]\s?\d|\d|[^\s@]+@[^\s@]+\.[^\s@]+)`;
const UNIT_VALUE = String.raw`(?:[₹$£€]\s?\d|\d[\d,]*(?:\.\d+)?\s?(?:cr|crores?|lakhs?|lacs?|k|bhk|bed(?:room)?s?|bath(?:room)?s?|sq\.?\s?ft|sqft|sqm)\b)`;
/**
 * AC4 rule 1: an EXPLICIT fact change — the verb's object is a fact and a value follows
 * ("change the price to 500000", "update the phone to 9876543210"), or "make/set it <value-with-unit>".
 * Refused whatever the routed action and on both surfaces.
 */
/** Patterns whose object is a named listing fact. */
const FACT_OBJECT_CHANGE = [
  new RegExp(
    String.raw`\b(?:change|update|set|edit|correct|rewrite|make|say|write|replace|put|lower|raise|increase|reduce)\s+(?:the\s+|my\s+|our\s+)?` +
      String.raw`(?:price|rent|area|sq\.?\s?ft|sqft|bhk|beds?|bedrooms?|baths?|bathrooms?|phone(?:\s+number)?|mobile|e-?mail|address|contact)\s*` +
      String.raw`(?:to|as|=|at|into|:)?\s*` + VALUE_START,
    'i',
  ),
  // Text values ("change the address to Park Road") need an explicit connector, so "make the price bigger" passes.
  new RegExp(
    String.raw`\b(?:change|update|set|edit|correct|rewrite|make|replace|put|rename)\s+(?:the\s+|my\s+|our\s+)?` +
      String.raw`(?:(?:property|listing|agent)(?:'s)?\s+name|name|address|location|contact(?:\s+details)?|e-?mail|phone(?:\s+number)?|mobile|price|rent|area|beds?|bedrooms?|baths?|bathrooms?|bhk)` +
      String.raw`\s*(?:to|as|=|into|:)\s*\S`,
    'i',
  ),
  /\brename\s+(?:the\s+|my\s+|our\s+|this\s+)?(?:property|listing|home|house|villa|flat|apartment)\s+(?:to|as)\s+\S/i,
];
/** "make/set it <value+unit>": in a message, "it" is the listing. */
const IT_VALUE_CHANGE = new RegExp(String.raw`\b(?:make|set)\s+it\s+(?:to\s+)?` + UNIT_VALUE, 'i');
const isExplicitFactChange = (text: string) => IT_VALUE_CHANGE.test(text) || FACT_OBJECT_CHANGE.some(re => re.test(text));
/**
 * Direct-action free text (args.instruction etc.). Here "it" is the targeted element, which the
 * structural slot rule already covers, so only changes that name a listing fact count.
 */
const isExplicitFactChangeInArgs = (args: unknown) => {
  const a = (args && typeof args === 'object' ? args : {}) as Record<string, unknown>;
  return ['instruction', 'text', 'prompt', 'adjustment']
    .map(key => a[key])
    .some(value => typeof value === 'string' && FACT_OBJECT_CHANGE.some(re => re.test(value)));
};

/** Elements bound to a listing fact; their text is owned by Listing. */
const isListingSlot = (slot: string | undefined) => !!slot && (/^(property|agent)\./.test(slot) || slot === 'brand.name' || slot === 'brand.tagline');

/**
 * AC4 structural rule, part 1: rewrite-text aimed at a listing-linked element. The target is
 * args.targetId (or elementId); without one, the single selected element.
 */
function linkedRewriteTarget(actionId: AssistantActionId, args: unknown, selection: AssistantSelectionItem[]): (AssistantSelectionItem & { slot: string }) | undefined {
  if (actionId !== 'rewrite-text') return undefined;
  const a = (args && typeof args === 'object' ? args : {}) as { targetId?: unknown; elementId?: unknown };
  const targetId = typeof a.targetId === 'string' ? a.targetId : typeof a.elementId === 'string' ? a.elementId : undefined;
  const target = targetId !== undefined ? selection.find(el => el.id === targetId) : selection.length === 1 ? selection[0] : undefined;
  return target && isListingSlot(target.slot) ? target as AssistantSelectionItem & { slot: string } : undefined;
}

const routeResultSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('action'), actionId: z.string(), args: z.unknown() }),
  z.object({ type: z.literal('question'), text: z.string().trim().min(1).max(1000) }),
  z.object({ type: z.literal('refusal'), text: z.string().trim().min(1).max(1000) }),
]);

/**
 * GPT-4o sometimes answers {"type":"rewrite-text","args":{…}} — the action id in "type" instead of
 * {"type":"action","actionId":"rewrite-text"}. Read that as the action it names; anything else passes
 * through unchanged. The result still goes through Rule 0 and every refusal check below.
 */
export function normalizeRouteResult(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const { type, actionId, ...rest } = raw as Record<string, unknown>;
  if (actionId !== undefined || typeof type !== 'string' || !assistantActionIdSchema.safeParse(type).success) return raw;
  return { ...rest, type: 'action', actionId: type, args: rest.args ?? {} };
}

type Outcome = 'ok' | 'question' | 'refused' | 'handover' | 'unsupported' | 'unavailable' | 'internal' | 'model_unavailable' | 'aborted';
/** US-PAY-117: `modelCalls` counts every model call the run made, so the ledger knows whether a provider was called. */
interface RunState {
  outcome: Outcome; actionId?: AssistantActionId; credits?: number; modelCalls?: number;
  /** US-PAY-120: token usage reported by the model calls, summed over the run. */
  usage?: { reports: number; counted: number; inputTokens: number; outputTokens: number; costUsd: number; provider?: string; model?: string };
}

/** US-PAY-120: where each LLM method takes its optional usage sink (after planTier). */
const USAGE_ARG_INDEX: Record<string, number> = { route: 4, streamText: 3, vision: 4 };

// US-EDIT-082: the panel follows this with buttons for what the Assistant can do.
const UNSUPPORTED: AssistantEvent = { type: 'error', code: 'unsupported', message: ASSISTANT_CANT_DO };

const MODEL_UNAVAILABLE: AssistantEvent = {
  type: 'error',
  code: 'model_unavailable',
  message: 'The assistant is not available right now. Please try again in a moment.',
};

export const MODEL_TIMEOUT_MS = 30_000;

class ModelTimeoutError extends Error {
  readonly name = 'ModelTimeoutError';
}

/**
 * Runs a model call on a child signal and races it against a timer. The child aborts when the
 * caller's signal aborts (client disconnect) or when the timer fires, so a timeout also cancels
 * the provider request instead of leaving it running and billing.
 */
export function withTimeout<T>(call: (signal: AbortSignal) => Promise<T>, ms: number, parent: AbortSignal): Promise<T> {
  const child = new AbortController();
  // Not removed on settle: it lives only as long as the per-request caller signal, and keeps
  // aborting anything still holding the child signal if the client disconnects later.
  if (parent.aborted) child.abort(parent.reason);
  else parent.addEventListener('abort', () => child.abort(parent.reason), { once: true });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new ModelTimeoutError('Model call timed out'));
      child.abort(new ModelTimeoutError('Model call timed out'));
    }, ms);
  });
  const pending = call(child.signal);
  // The losing call may reject later; that must not surface as an unhandled rejection.
  pending.catch(() => undefined);
  return Promise.race([pending, timeout]).finally(() => clearTimeout(timer));
}

const isAbort = (err: unknown, signal: AbortSignal) =>
  signal.aborted || (err as { name?: string } | null)?.name === 'AbortError';

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    @Inject(AssistantLlmService) private readonly llm: AssistantLlm,
    @Optional() @Inject(UsageLedgerService) private readonly ledger: UsageLedgerService = new UsageLedgerService(),
    @Optional() @Inject(FairUseService) private readonly fairUse: FairUseService = new FairUseService(),
    @Optional() @Inject(CreditsService) private readonly credits: CreditsService = new CreditsService(),
  ) {}

  /** US-PAY-121: a run is free unless the action it asks for is priced in credits. A typed message is free. */
  private isFreeRun(body: AssistantRunRequest): boolean {
    return this.runCredits(body) === 0;
  }

  /** The credits the requested action costs (0 for a typed message or a free action). */
  private runCredits(body: AssistantRunRequest): number {
    const actionId = body.request.kind === 'action' ? body.request.actionId
      : body.request.kind === 'skill' ? getSkill(body.request.skillId)?.action.actionId
        : undefined;
    return actionId ? ASSISTANT_CREDITS[actionId as AssistantActionId] ?? 0 : 0;
  }

  /** US-PAY-117: the run's view of the model — every call through it is counted in `state.modelCalls`. */
  private metered(state: RunState): AssistantLlm {
    const llm = this.llm;
    const logger = this.logger;
    const count = () => { state.modelCalls = (state.modelCalls ?? 0) + 1; };
    // US-PAY-120: each call reports its tokens here; cost is tokens × rates, or the per-call estimate when a provider
    // returned no counts (logged as llm_usage_missing, ids only).
    const sink = (u: LlmUsage) => {
      const usage = state.usage ??= { reports: 0, counted: 0, inputTokens: 0, outputTokens: 0, costUsd: 0 };
      usage.reports += 1;
      usage.provider = u.provider;
      usage.model = u.model;
      const exact = tokenCostUsd(u.model, u.inputTokens, u.outputTokens);
      if (exact === null) {
        usage.costUsd += LLM_MODELS[u.model]?.costPerRequest ?? 0;
        logger.warn(JSON.stringify({ msg: 'llm_usage_missing', model: u.model }));
        return;
      }
      usage.counted += 1;
      usage.inputTokens += u.inputTokens as number;
      usage.outputTokens += u.outputTokens as number;
      usage.costUsd += exact;
    };
    return new Proxy(llm, {
      get(target, prop, receiver) {
        const value = Reflect.get(target, prop, receiver);
        if (typeof value !== 'function' || prop === 'textModel') return value;
        const at = typeof prop === 'string' ? USAGE_ARG_INDEX[prop] : undefined;
        return (...args: unknown[]) => {
          count();
          if (at !== undefined) { const padded = args.slice(0, at); padded.length = at; padded[at] = sink; return value.apply(target, padded); }
          return value.apply(target, args);
        };
      },
    });
  }

  /**
   * US-PAY-117 (ADR-006): one ledger row per finished run, any outcome, any surface. Ids, amounts and outcome only.
   * US-PAY-120: cost is the reported tokens × LLM_TOKEN_RATES, plus the per-call estimate for any call that reported none.
   */
  private async recordUsage(user: AssistantActionUser, body: AssistantRunRequest, context: AssistantContext, state: RunState, runId: string | null, latencyMs: number): Promise<void> {
    const calls = state.modelCalls ?? 0;
    const usage = state.usage;
    const described = calls > 0 ? this.llm.textModel?.(user.planTier) : undefined;
    // Calls that reported no usage at all (a provider error, a cancel, a test double) cost the per-call estimate.
    const unreported = Math.max(0, calls - (usage?.reports ?? 0));
    const model = usage?.model ?? described?.model;
    const estimate = model ? LLM_MODELS[model]?.costPerRequest ?? 0 : 0;
    await this.ledger.record({
      userId: user.id,
      organizationId: user.organizationId ?? null,
      designId: context.design?.id ?? null,
      propertyId: body.propertyId ?? null,
      source: 'assistant',
      surface: body.surface,
      actionId: state.actionId ?? null,
      provider: usage?.provider ?? described?.provider ?? null,
      model: model ?? null,
      outcome: state.outcome,
      providerCalled: calls > 0,
      credits: state.credits ?? 0,
      providerCostUsd: (usage?.costUsd ?? 0) + unreported * estimate,
      // Unknown, not zero, when no call returned token counts.
      inputTokens: usage && usage.counted > 0 ? usage.inputTokens : null,
      outputTokens: usage && usage.counted > 0 ? usage.outputTokens : null,
      latencyMs,
      runId,
      idempotencyKey: body.idempotencyKey,
    });
    // US-PAY-127: a paid action is charged only when the run finished with a result; free actions are never charged.
    if (state.outcome === 'ok' && (state.credits ?? 0) > 0 && state.actionId) {
      await this.credits.charge({
        organizationId: user.organizationId, userId: user.id, credits: state.credits as number, actionId: state.actionId,
        idempotencyKey: body.idempotencyKey,
        ledger: { userId: user.id, source: 'assistant', idempotencyKey: body.idempotencyKey },
      });
    }
  }

  /** Ownership checks run here, before any stream opens, so a 404 is a plain HTTP error. */
  async run({ user, body, signal }: AssistantRunInput): Promise<AsyncIterable<AssistantEvent>> {
    const parsed = assistantRunRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const context = await this.loadContext(user, parsed.data);
    // US-PAY-121: fair use is checked after ownership (404 first) and before any model call; 429 is a plain HTTP error.
    const releaseFairUse = await this.fairUse.admit(user, this.isFreeRun(parsed.data));
    // US-PAY-129 AC3: a paid action the balance can't cover is refused with 402 out_of_credits before any model call.
    let releaseCredits: () => void = () => undefined;
    const cost = this.runCredits(parsed.data);
    if (cost > 0 && user.organizationId) {
      try {
        releaseCredits = await this.credits.assertCanSpend(user.organizationId, cost);
      } catch (err) {
        releaseFairUse();
        throw err;
      }
    }
    const release = () => { releaseCredits(); releaseFairUse(); };
    const runId = await this.startRun(user, parsed.data, context);
    return this.stream(user, parsed.data, context, signal, runId, release);
  }

  /**
   * M-EDIT-10: one AssistantRun row per run, written after ownership checks pass. Best effort: if the
   * write fails the run still answers, it just has no runId (no feedback or saved messages for it).
   */
  private async startRun(user: AssistantActionUser, body: AssistantRunRequest, context: AssistantContext): Promise<string | null> {
    try {
      const row = await prisma.assistantRun.create({
        data: {
          userId: user.id,
          organizationId: user.organizationId ?? null,
          designId: context.design?.id ?? null,
          surface: body.surface,
          requestKind: body.request.kind,
          actionId: body.request.kind === 'action' ? body.request.actionId : body.request.kind === 'skill' ? getSkill(body.request.skillId)?.action.actionId ?? null : null,
          skillId: body.request.kind === 'skill' ? body.request.skillId : null,
          idempotencyKey: body.idempotencyKey,
          // ADR-005 rule 2: a quick edit (or, US-EDIT-059, an Ask) on one element records it.
          ...(ASSISTANT_ELEMENT_SURFACES.has(body.surface) && body.selection.length === 1 ? { elementId: body.selection[0].id } : {}),
          // US-EDIT-055: the preset from a fixed list, so History can say "Shorter"; never typed text.
          ...(body.surface === 'quick-edit' && quickEditVariantOf(body.request) ? { variant: quickEditVariantOf(body.request) } : {}),
        },
        select: { id: true },
      });
      return row?.id ?? null;
    } catch (err) {
      this.logger.warn(JSON.stringify({ msg: 'assistant_run_record_failed', userId: user.id, ...errorLogFields(err) }));
      return null;
    }
  }

  private async finishRun(runId: string, state: RunState, latencyMs: number): Promise<void> {
    try {
      await prisma.assistantRun.update({
        where: { id: runId },
        data: { outcome: state.outcome, actionId: state.actionId ?? undefined, credits: state.credits ?? 0, latencyMs, finishedAt: new Date() },
      });
    } catch (err) {
      this.logger.warn(JSON.stringify({ msg: 'assistant_run_finish_failed', runId, ...errorLogFields(err) }));
    }
  }

  private async loadContext(user: AssistantActionUser, body: AssistantRunRequest): Promise<AssistantContext> {
    const context: AssistantContext = { surface: body.surface, selection: body.selection };
    let photos: ListingPhoto[] = [];

    if (body.propertyId) {
      if (!user.organizationId) throw new NotFoundException(NOT_FOUND_MESSAGE);
      const row = await prisma.property.findFirst({
        where: { id: body.propertyId, organizationId: user.organizationId },
        select: {
          id: true, record: true, name: true, address: true, type: true, transaction: true, amount: true, currency: true,
          beds: true, baths: true, sqft: true, features: true,
        },
      });
      if (!row) throw new NotFoundException(NOT_FOUND_MESSAGE);
      context.property = propertyFacts(row);
      photos = listingPhotos(row.record);
    }

    if (body.designId) {
      const row = await prisma.infographic.findFirst({
        where: { id: body.designId, userId: user.id, aiModel: 'canvas-editor' },
        select: { id: true, propertyData: true },
      });
      if (!row) throw new NotFoundException(NOT_FOUND_MESSAGE);
      context.design = { id: row.id };
      // Read dimensions from the owned design, never from untrusted action args.
      const canvasDesign = (row.propertyData as { canvasDesign?: { canvasData?: Record<string, unknown>; sourceTemplateId?: unknown } } | null)
        ?.canvasDesign;
      const canvas = canvasDesign?.canvasData;
      if (typeof canvasDesign?.sourceTemplateId === 'string' && canvasDesign.sourceTemplateId) context.design.sourceTemplateId = canvasDesign.sourceTemplateId;
      const width = canvas?.canvasWidth;
      const height = canvas?.canvasHeight;
      if (typeof width === 'number' && Number.isFinite(width) && width > 0
        && typeof height === 'number' && Number.isFinite(height) && height > 0) {
        context.design.canvasWidth = width;
        context.design.canvasHeight = height;
      }
    }

    if (body.context.length) {
      const mentions = resolveMentions(body.context, { selection: body.selection, property: context.property, photos });
      if (mentions.length) context.mentions = mentions;
    }
    return context;
  }

  private async *stream(
    user: AssistantActionUser,
    body: AssistantRunRequest,
    context: AssistantContext,
    signal: AbortSignal,
    runId: string | null = null,
    release: () => void = () => undefined,
  ): AsyncGenerator<AssistantEvent> {
    const started = Date.now();
    const state: RunState = { outcome: 'ok' };
    let doneSent = false;

    try {
      if (runId) yield { type: 'meta', runId };
      for await (const event of this.execute(user, body, context, signal, state)) {
        if (signal.aborted) {
          state.outcome = 'aborted';
          break;
        }
        if (event.type === 'cost') state.credits = (state.credits ?? 0) + event.credits;
        if (event.type === 'done') {
          // US-EDIT-082: the panel's Done line counts the run's model calls.
          yield { type: 'done', modelCalls: state.modelCalls ?? 0 };
          doneSent = true;
          break;
        }
        yield event;
      }
    } catch (err) {
      if (isAbort(err, signal)) {
        state.outcome = 'aborted';
      } else {
        // AC9: provider failure, timeout or misconfiguration. Nothing was dispatched past this point.
        state.outcome = 'model_unavailable';
        this.logger.error(
          JSON.stringify({ msg: 'assistant_run_failed', actionId: state.actionId ?? null, userId: user.id, outcome: state.outcome, ...errorLogFields(err) }),
        );
        yield MODEL_UNAVAILABLE;
      }
    } finally {
      // Only ids, latency and outcome — never prompt text, listing facts or element text (AC8).
      this.logger.log(
        JSON.stringify({ msg: 'assistant_run', runId, actionId: state.actionId ?? null, userId: user.id, latencyMs: Date.now() - started, outcome: state.outcome }),
      );
      const latencyMs = Date.now() - started;
      if (runId) await this.finishRun(runId, state, latencyMs);
      await this.recordUsage(user, body, context, state, runId, latencyMs);
      // The ledger row now carries this run in the daily count (if it called a provider); drop the in-flight hold.
      release();
    }

    if (!doneSent && !signal.aborted) yield { type: 'done', modelCalls: state.modelCalls ?? 0 };
  }

  private async *execute(
    user: AssistantActionUser,
    body: AssistantRunRequest,
    context: AssistantContext,
    signal: AbortSignal,
    state: RunState,
  ): AsyncGenerator<AssistantEvent> {
    const llm = this.metered(state);
    yield { type: 'step', label: 'Reading your request' };

    const message = body.request.kind === 'message' ? body.request.text : null;
    // US-EDIT-069 (ADR-007 §4.4): a request to hide that an image is generated or edited is refused before any model
    // call, on every surface. Typed text, action args and skill answers are all checked. Nothing is charged.
    const asked = [
      ...(message !== null ? [message] : []),
      // US-EDIT-080: check-design args carry the design's own text, not a request; they ask for nothing to be generated.
      ...requestStrings(body.request.kind === 'action' ? (body.request.actionId === 'check-design' ? undefined : body.request.args) : body.request.kind === 'skill' ? body.request.inputs : undefined),
    ];
    if (asked.some(isDeceptiveImageRequest)) {
      state.outcome = 'refused';
      yield { type: 'text', text: DECEPTION_REFUSAL };
      return;
    }
    let requested: { actionId: unknown; args: unknown };
    if (body.request.kind === 'action') {
      requested = { actionId: body.request.actionId, args: body.request.args };
    } else if (body.request.kind === 'skill') {
      // Skills Phase A: a skill only presets one allowlisted action; every check below still applies.
      const skill = getSkill(body.request.skillId);
      if (!skill) {
        state.outcome = 'unsupported';
        yield UNSUPPORTED;
        return;
      }
      const missing = missingSkillInputs(skill, body.request.inputs);
      if (missing.length) {
        state.outcome = 'question';
        yield { type: 'question', text: missing[0].label, ...(missing[0].options?.length ? { options: missing[0].options } : {}) };
        return;
      }
      yield { type: 'step', label: `Using ${skill.name}` };
      requested = { actionId: skill.action.actionId, args: skillArgs(skill, body.request.inputs) };
    } else {
      const text = body.request.text;
      // US-EDIT-059: an Ask about the whole poster is handed over before any model call; the client offers
      // "Only the {element}" or the Assistant. Fact changes still get the Listing refusal first.
      if (body.surface === 'ask' && reachesBeyondElement(text) && !isExplicitFactChange(text) && !isFactValueChange(text)) {
        state.outcome = 'handover';
        yield { type: 'handover', text };
        return;
      }
      const routed = routeResultSchema.safeParse(normalizeRouteResult(await withTimeout(child => llm.route(text, context, child, user.planTier), MODEL_TIMEOUT_MS, signal)));
      if (signal.aborted) return;
      if (!routed.success || routed.data.type !== 'action') {
        // Text-writing outcomes (refusal, question, unsupported): the broad wording check applies.
        const modelRefusal = routed.success && routed.data.type === 'refusal' ? routed.data.text : null;
        if (isExplicitFactChange(text) || isFactValueChange(text)) {
          // A model refusal is kept only if it already points to Listing.
          state.outcome = 'refused';
          yield { type: 'text', text: modelRefusal && /\blisting\b/i.test(modelRefusal) ? modelRefusal : LISTING_REFUSAL };
          return;
        }
        if (modelRefusal !== null) {
          state.outcome = 'refused';
          yield { type: 'text', text: modelRefusal };
          return;
        }
        if (routed.success && routed.data.type === 'question') {
          state.outcome = 'question';
          yield { type: 'question', text: routed.data.text };
          return;
        }
        state.outcome = 'unsupported';
        yield UNSUPPORTED;
        return;
      }
      const action = routed.data as { actionId: string; args: unknown };
      // The router sometimes fills rewrite-text's tone with its own words ("friendly", "friendly and inviting").
      // Only Quick edit's fixed modes are tones; anything else would fail Rule 0 and turn a plain typed request
      // into "unsupported". Drop it and let the typed words carry the request as the instruction.
      if (action.actionId === 'rewrite-text' && action.args && typeof action.args === 'object' && !Array.isArray(action.args)) {
        const { tone, ...rest } = action.args as Record<string, unknown>;
        if (typeof tone === 'string' && !isRewriteTone(tone)) action.args = { ...rest, instruction: rest.instruction ?? text.slice(0, 1000) };
      }
      requested = { actionId: action.actionId, args: action.args };
      // The client knows its pending price; a typed Price improved request carries it to the handler.
      const pendingPrice = body.request.pendingPrice;
      if (pendingPrice && action.actionId === 'make-version' && action.args && typeof action.args === 'object' && !('pendingPrice' in action.args)) {
        requested = { actionId: action.actionId, args: { ...action.args, pendingPrice } };
      }
      // Quick edit and Ask send the live text of their target; the panel has no target, so it never forwards one.
      const sourceText = body.request.kind === 'message' ? body.request.sourceText : undefined;
      if (ASSISTANT_ELEMENT_SURFACES.has(body.surface) && action.actionId === 'rewrite-text' && sourceText !== undefined) {
        const routedArgs: Record<string, unknown> = action.args && typeof action.args === 'object' && !Array.isArray(action.args) ? (action.args as Record<string, unknown>) : {};
        requested = { actionId: action.actionId, args: { ...routedArgs, ...(routedArgs.instruction === undefined && routedArgs.tone === undefined ? { instruction: text.slice(0, 1000) } : {}), sourceText } };
      }
    }

    // Rule 0: only an allowlisted id with schema-valid args goes any further.
    const id = assistantActionIdSchema.safeParse(requested.actionId);
    const args = id.success ? assistantActionArgsSchemas[id.data].safeParse(requested.args) : null;
    if (!id.success || !args?.success) {
      state.outcome = 'unsupported';
      yield UNSUPPORTED;
      return;
    }
    // Rule 1: explicit fact change, any action, any surface. Rule 2: rewrite-text on a listing-linked element.
    // Rule 3: broader wording check, only when the action writes text.
    // Skill answers are free text under any arg name, so each one gets the explicit fact-change check.
    const skillAnswers = body.request.kind === 'skill' ? Object.values(body.request.inputs ?? {}) : [];
    // Owner decision 2026-12-29: on the panel, a rewrite aimed at listing-linked text asks before anything is changed
    // or charged, instead of being refused. Yes runs the rewrite and Keep writes the wording to Listing; no ends free.
    const linkedTarget = body.surface === 'panel' ? linkedRewriteTarget(id.data, requested.args, body.selection) : undefined;
    if (linkedTarget) {
      const rewriteArgs = args.data as AssistantActionArgs<'rewrite-text'>;
      if (rewriteArgs.listingChange === 'declined') {
        state.outcome = 'refused';
        yield { type: 'text', text: LISTING_KEPT_REPLY };
        return;
      }
      if (rewriteArgs.listingChange !== 'confirmed') {
        state.outcome = 'question';
        const { listingChange: _unset, ...rest } = rewriteArgs;
        // A typed request carries its own words into the answer, so "yes" rewrites what was asked, not a guess.
        const carried = rest.instruction === undefined && rest.tone === undefined && message !== null ? { instruction: message.slice(0, 1000) } : {};
        yield {
          type: 'question', text: listingChangeQuestion(linkedTarget.slot),
          options: [LISTING_CHANGE_ANSWERS.confirmed, LISTING_CHANGE_ANSWERS.declined],
          actionId: 'rewrite-text', args: { ...rest, ...carried, targetId: linkedTarget.id },
        };
        return;
      }
    }
    const refuse = !linkedTarget && (
      skillAnswers.some(answer => isExplicitFactChange(answer)) ||
      (message !== null && isExplicitFactChange(message)) ||
      (message === null && isExplicitFactChangeInArgs(args.data)) ||
      !!linkedRewriteTarget(id.data, requested.args, body.selection) ||
      (id.data === 'rewrite-text' && message !== null && isFactValueChange(message)));
    if (refuse) {
      state.outcome = 'refused';
      yield { type: 'text', text: LISTING_REFUSAL };
      return;
    }
    const handler = getActionHandler(id.data);
    if (!handler) {
      state.outcome = 'unsupported';
      yield UNSUPPORTED;
      return;
    }
    state.actionId = id.data;

    if (ASSISTANT_ELEMENT_SURFACES.has(body.surface) && ASSISTANT_WHOLE_DESIGN_ACTIONS.has(id.data)) {
      state.outcome = 'handover';
      yield { type: 'handover', text: message ?? '', actionId: id.data };
      return;
    }

    for await (const event of handler({ args: args.data, context, user, signal, llm } as AssistantActionInput)) {
      if (event.type === 'error') state.outcome = event.code;
      // The client answers a make-version question as that action, whatever the question's wording.
      yield event.type === 'question' && id.data === 'make-version' ? { ...event, actionId: id.data, args: { kind: 'open-house' } } : event;
    }
  }
}

type PropertyRow = {
  id: string;
  record: unknown;
  name?: string | null;
  address?: string | null;
  type?: string | null;
  transaction?: string | null;
  amount?: unknown;
  currency?: string | null;
  beds?: number | null;
  baths?: number | null;
  sqft?: string | null;
  features?: string[] | null;
};

/** Saved record values are authoritative, explicit nulls included; legacy rows (record: null) use the scalar columns. */
function propertyFacts(row: PropertyRow): AssistantPropertyFacts {
  const record = (row.record ?? null) as { property?: Record<string, unknown>; agent?: Record<string, unknown> } | null;
  const str = (value: unknown) => (typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value));
  const nullableAmount = (value: unknown) => (value === null || value === undefined || value === '' ? null : str(value));
  const strings = (value: unknown) => (Array.isArray(value) ? value.filter((f): f is string => typeof f === 'string') : []);

  if (!record) {
    return {
      id: row.id, name: str(row.name), address: str(row.address), type: str(row.type), transaction: str(row.transaction),
      currency: str(row.currency), amount: nullableAmount(row.amount), beds: str(row.beds), baths: str(row.baths),
      area: str(row.sqft), features: strings(row.features),
    };
  }

  const p = record.property ?? {};
  const facts: AssistantPropertyFacts = {
    id: row.id, name: str(p.name), address: str(p.address), type: str(p.type), transaction: str(p.transaction),
    currency: str(p.currency), amount: nullableAmount(p.amount), beds: str(p.beds), baths: str(p.baths),
    area: str(p.area), features: strings(p.features),
  };
  if (record.agent) {
    facts.agent = { name: str(record.agent.name), phone: str(record.agent.phone), email: str(record.agent.email) };
    // US-EDIT-080: the licence (RERA) number, for the design check. Added only when saved, so older contexts stay equal.
    if (str(record.agent.license).trim()) facts.agent.license = str(record.agent.license);
  }
  if (str(p.country).trim()) facts.country = str(p.country);
  if (str(p.rentalPeriod).trim()) facts.rentalPeriod = str(p.rentalPeriod);
  return facts;
}
