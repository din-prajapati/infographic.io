import type { AssistantRunRequestInput } from '@shared/assistant';
import type { TextElement } from '../../../../../lib/canvasTypes';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { streamAssistantRun, runIdOf, ASSISTANT_MESSAGES, type AssistantPart } from '../assistantAdapter';
import { notifyDailyLimit, notifyBurstLimit } from '../useFairUse';
import { notifyOutOfCredits } from '../../../../../hooks/useAssistantQuota';
import { elementSummary, getAssistantContext } from '../assistantContext';
import { creditsOf, detectTypedCost } from '../assistantCost';
import { BOLDEST_NOTICE, LIGHTEST_NOTICE, nextFontWeight } from '../quick-edit/menus/style';
import { addAskMessage, getAsk, newAskMessageId, optionsOf, previewPatchOf, updateAsk, useV3Asks, type AskMessage, type AskPart, type AskRequest } from './askStore';
import { persistAsk } from './askSync';

/**
 * US-EDIT-059 — runs one Ask request on its element with run surface `ask`, and records both sides in the thread.
 * A reply starts from the option on the canvas. Bolder / Lighter are a free local weight step, never sent.
 */
export const ASK_ERROR = "Couldn't change this — try again";
const REQUEST_TIMEOUT_MS = 35_000;
const MAX_SOURCE_CHARS = 5000;
const controllers = new Map<string, AbortController>();
const key = () => `ask-${newAskMessageId().slice(2)}`;

const elementOf = (id: string) => useCanvasStore.getState().elements.find(item => item.id === id) as TextElement | undefined;
const linkedSlotOf = (element: TextElement) => {
  const listing = useV3ListingStore.getState().snapshot;
  return listing.detached?.includes(element.id) ? '' : element.slot || listing.bindings?.[element.id]?.slot || '';
};
export const isLinkedText = (elementId: string) => { const element = elementOf(elementId); return !!element && !!linkedSlotOf(element); };

/** The words the person sees for a request in the thread. */
export const requestText = (request: AskRequest) => request.kind === 'message' ? request.text : request.label;

/** Credits the request costs, from the shared table (US-EDIT-058). Typed words use the panel's typed-cost reading. */
export function requestCredits(request: AskRequest): number {
  if (request.kind === 'style') return 0;
  if (request.kind === 'message') { const { actionId } = detectTypedCost(request.text); return actionId ? creditsOf(actionId) : 0; }
  return creditsOf('rewrite-text');
}

/** The run request: typed words go to the router; a chip or "Only the …" is a wording change on this element. */
export function buildAskRequest(askId: string, request: Exclude<AskRequest, { kind: 'style' }>, designId: string | null): AssistantRunRequestInput | null {
  const ask = getAsk(askId);
  const element = ask && elementOf(ask.elementId);
  if (!ask || !element) return null;
  const linked = !!linkedSlotOf(element);
  const preview = previewPatchOf(ask);
  const sourceText = (typeof preview?.content === 'string' ? preview.content : element.content).slice(0, MAX_SOURCE_CHARS);
  const context = getAssistantContext({ designId });
  const body: AssistantRunRequestInput['request'] = request.kind === 'message'
    ? { kind: 'message', text: request.text, ...(linked ? {} : { sourceText }) }
    : { kind: 'action', actionId: 'rewrite-text', args: { targetId: element.id, sourceText, ...(request.kind === 'tone' ? { tone: request.tone } : { instruction: request.text.slice(0, 1000) }) } };
  return {
    ...(context.designId ? { designId: context.designId } : {}),
    ...(context.propertyId ? { propertyId: context.propertyId } : {}),
    surface: 'ask',
    request: body,
    selection: elementSummary([element.id]),
    idempotencyKey: key(),
  };
}

/** The assistant message for a finished run: a wording result, a handover, a reply or an error. */
export function settleParts(parts: AssistantPart[], elementId: string, credits: number): AskPart[] {
  const failure = parts.find((part): part is Extract<AssistantPart, { type: 'error' }> => part.type === 'error');
  if (failure) {
    // AC2 (US-PAY-122): typed limit messages replace the generic error on the ask card thread.
    const message = failure.code === 'daily_limit' ? ASSISTANT_MESSAGES.dailyLimit
      : failure.code === 'burst_limit' ? ASSISTANT_MESSAGES.burstLimit
      : ASK_ERROR;
    return [{ type: 'data', name: 'error', data: { message, code: failure.code } }];
  }
  const handover = parts.find((part): part is Extract<AssistantPart, { type: 'handover' }> => part.type === 'handover');
  if (handover) return [{ type: 'data', name: 'handover', data: { text: handover.text, ...(handover.actionId ? { actionId: handover.actionId } : {}) } }];
  const tool = parts.find((part): part is Extract<AssistantPart, { type: 'tool-call' }> => part.type === 'tool-call');
  if (tool) {
    const content: AskPart = { type: 'tool-call', toolCallId: tool.toolCallId, toolName: tool.toolName, args: {}, argsText: tool.argsText, result: tool.result };
    const probe: AskMessage = { id: 'probe', role: 'assistant', createdAt: 0, content: [content] };
    if (tool.toolName === 'rewrite-text' && optionsOf(probe, elementId).length) return [content, { type: 'data', name: 'ask-cost', data: { credits } }];
    return [{ type: 'data', name: 'error', data: { message: ASK_ERROR } }];
  }
  const reply = parts.find((part): part is Extract<AssistantPart, { type: 'text' | 'question' }> => part.type === 'text' || part.type === 'question');
  if (reply?.text) return [{ type: 'text', text: reply.text }];
  return [{ type: 'data', name: 'error', data: { message: ASK_ERROR } }];
}

export type AskRunOutcome = 'done' | 'failed' | 'daily_limit' | 'confirm' | 'skipped';

/**
 * Runs a request on an Ask. A paid request waits for its confirm unless `confirmed`. `written` re-runs the person's
 * last message (Run N asks) instead of adding a new one.
 */
export async function runAsk(askId: string, request: AskRequest, opts: { confirmed?: boolean; written?: boolean } = {}): Promise<AskRunOutcome> {
  const ask = getAsk(askId);
  const element = ask && elementOf(ask.elementId);
  if (!ask || !element || ask.running) return 'skipped';
  const credits = requestCredits(request);
  if (credits > 0 && !opts.confirmed) {
    updateAsk(askId, { pending: { request, label: requestText(request), credits } });
    return 'confirm';
  }
  updateAsk(askId, { pending: null });
  if (!opts.written) {
    addAskMessage(askId, { id: newAskMessageId(), role: 'user', content: [{ type: 'text', text: requestText(request) }], createdAt: Date.now() });
  }

  if (request.kind === 'style') {
    const base = { ...element, ...(previewPatchOf(getAsk(askId)!) ?? {}) } as TextElement;
    const weight = nextFontWeight(base.fontWeight, request.direction);
    const content: AskPart[] = weight === null
      ? [{ type: 'text', text: request.direction === 'bolder' ? BOLDEST_NOTICE : LIGHTEST_NOTICE }]
      // US-EDIT-061: stored as the same element-patches result a wording run returns (carrying the previewed wording), so
      // an Ask continued in the Assistant previews this step there too. Local and free: no run, no runId.
      : [{ type: 'tool-call', toolCallId: `local-${request.direction}-${newAskMessageId().slice(2)}`, toolName: 'rewrite-text', args: {}, argsText: '{}',
          result: { kind: 'element-patches', variants: [{ name: request.label, patches: [{ id: element.id, patch: { ...(previewPatchOf(getAsk(askId)!) ?? {}), fontWeight: weight } }] }] } },
        { type: 'data', name: 'ask-step', data: { direction: request.direction } }, { type: 'data', name: 'ask-cost', data: { credits: 0 } }];
    addAskMessage(askId, { id: newAskMessageId(), role: 'assistant', content, createdAt: Date.now() });
    void persistAsk(askId);
    return weight === null ? 'failed' : 'done';
  }

  void persistAsk(askId);
  const body = buildAskRequest(askId, request, useV3Asks.getState().designId);
  if (!body) return 'skipped';
  const controller = new AbortController();
  controllers.set(askId, controller);
  updateAsk(askId, { running: true });
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, REQUEST_TIMEOUT_MS);
  let last: AssistantPart[] = [];
  try {
    for await (const parts of streamAssistantRun(body, { signal: controller.signal })) last = parts;
  } catch { last = [{ type: 'error', code: 'internal', message: ASK_ERROR }]; }
  clearTimeout(timer);
  controllers.delete(askId);
  if (controller.signal.aborted && !timedOut) { updateAsk(askId, { running: false }); return 'skipped'; }
  if (timedOut) last = [{ type: 'error', code: 'timeout', message: ASK_ERROR }];
  // AC2 (US-PAY-122): notify fair-use state before settling so the UI updates atomically.
  const errorPart = last.find((part): part is Extract<AssistantPart, { type: 'error' }> => part.type === 'error');
  if (errorPart?.code === 'daily_limit' && errorPart.resetsAt) notifyDailyLimit(errorPart.resetsAt);
  if (errorPart?.code === 'burst_limit' && errorPart.retryAfterSeconds !== undefined) notifyBurstLimit(errorPart.retryAfterSeconds);
  if (errorPart?.code === 'out_of_credits') {
    // US-PAY-129 AC3: the confirm comes back, now "Out of credits · refills on <date> · See plans"; nothing was charged.
    if (errorPart.resetsAt) notifyOutOfCredits(errorPart.resetsAt);
    if (getAsk(askId)) updateAsk(askId, { running: false, pending: { request, label: requestText(request), credits } });
    return 'skipped';
  }
  const content = settleParts(last, element.id, credits);
  const runId = runIdOf(last);
  if (!getAsk(askId)) return 'skipped';
  addAskMessage(askId, { id: newAskMessageId(), role: 'assistant', content, createdAt: Date.now(), ...(runId ? { runId } : {}) });
  updateAsk(askId, { running: false });
  void persistAsk(askId);
  if (errorPart?.code === 'daily_limit') return 'daily_limit';
  return content.some(part => part.type === 'data' && part.name === 'error') ? 'failed' : 'done';
}

/** Stops a running Ask (Discard). Nothing is recorded for a stopped run. */
export function stopAsk(askId: string): void { controllers.get(askId)?.abort(); controllers.delete(askId); }
