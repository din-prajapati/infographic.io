import { ASSISTANT_CANT_DO, isRewriteTone, type AssistantEvent, type AssistantSelectionItem } from '@shared/assistant';
import { prisma } from '../../../database/prisma.client';
import { AssistantLlmService, type AssistantLlm } from '../assistant-llm.service';
import type { AssistantActionHandler, AssistantActionInput } from './registry';

/**
 * Quick edit wording and language (US-AI-015). Targets one FREE text element: a listing-linked
 * element is refused here too, resolved from the stored design, not from the client selection —
 * unless the agent confirmed the listing change (`listingChange: 'confirmed'`, owner decision 2026-12-29).
 * Never logs element text or the model output (PII).
 */
const MODEL_TIMEOUT_MS = 30_000;
const MAX_VARIANT_CHARS = 5000;
const MAX_SOURCE_CHARS = 5000;

const UNSUPPORTED: AssistantEvent = { type: 'error', code: 'unsupported', message: ASSISTANT_CANT_DO };
// Kept local: importing assistant.service here would create an import cycle through the action registry.
const LISTING_REFUSAL =
  'Listing facts like price, size and contact details come from Listing. Change them in Listing and the design updates.';

/** Same rule as assistant.service: these slots are owned by Listing. */
const isListingSlot = (slot: unknown): boolean =>
  typeof slot === 'string' && (/^(property|agent)\./.test(slot) || slot === 'brand.name' || slot === 'brand.tagline');

interface RewriteArgs { targetId?: string; elementId?: string; instruction?: string; text?: string; tone?: string; sourceText?: string; listingChange?: string }

const MODE_BRIEF: Record<string, string> = {
  shorter: 'Make it clearly shorter while keeping the meaning and every fact.',
  premium: 'Make it sound more premium and refined, like luxury real estate copy. Keep every fact.',
  warmer: 'Make it warmer and friendlier, like a welcoming home. Keep every fact.',
};

/**
 * The language label alone ("हिन्दी") is not enough: for short phrases the model answered in romanized Hindi.
 * Name the language in English and the script it must be written in (found in manual TC-06, 2026-12-02).
 */
const LANGUAGE_BRIEF: Record<string, string> = {
  'हिन्दी': 'Hindi (हिन्दी), written in Devanagari script — not in Latin letters',
  'मराठी': 'Marathi (मराठी), written in Devanagari script — not in Latin letters',
  'ગુજરાતી': 'Gujarati (ગુજરાતી), written in Gujarati script — not in Latin letters',
  Hinglish: 'Hinglish: Hindi written in Latin letters',
};

function buildBrief(args: RewriteArgs): string | null {
  if (args.tone) {
    if (!isRewriteTone(args.tone)) return null;
    if (args.tone.startsWith('translate:')) {
      const language = args.tone.slice('translate:'.length);
      return `Translate it into ${LANGUAGE_BRIEF[language] ?? language}. Keep numbers, currency and names unchanged.`;
    }
    return MODE_BRIEF[args.tone];
  }
  const instruction = (args.instruction ?? args.text ?? '').trim();
  return instruction ? `Follow this request from the user about the wording: "${instruction}".` : null;
}

function buildPrompt(original: string, brief: string, listingField = false): string {
  return [
    'You rewrite one short piece of text on a real estate poster.',
    brief,
    // A confirmed listing change may carry a new value the agent typed ("make the price 1.1 Cr"); nothing else is invented.
    listingField
      ? 'Give exactly 3 different options. This text is a listing field and the user agreed to change it: use any new value the user gave, and do not invent any other facts, prices or contact details.'
      : 'Give exactly 3 different options. Do not add facts, prices or contact details that are not in the original.',
    'Return ONLY a JSON array of 3 strings, no commentary.',
    `Original text: ${JSON.stringify(original)}`,
  ].join('\n');
}

function parseVariants(raw: string): string[] | null {
  const body = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let parsed: unknown;
  try { parsed = JSON.parse(body); } catch { return null; }
  if (!Array.isArray(parsed) || parsed.length !== 3) return null;
  const variants = parsed.map(item => (typeof item === 'string' ? item.trim() : ''));
  // A variant is returned whole or the response is rejected; it is never cut.
  return variants.every(item => item.length > 0 && item.length <= MAX_VARIANT_CHARS) ? variants : null;
}

class ModelTimeoutError extends Error {
  readonly name = 'ModelTimeoutError';
}

/** Collects the stream; the call is cancelled and rejected when the caller aborts or the timer fires. */
async function collect(
  llm: AssistantLlm, prompt: string, parent: AbortSignal, planTier: string | undefined,
): Promise<string | null> {
  const child = new AbortController();
  const onParentAbort = () => child.abort();
  if (parent.aborted) return null;
  parent.addEventListener('abort', onParentAbort, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => { reject(new ModelTimeoutError('Model call timed out')); child.abort(); }, MODEL_TIMEOUT_MS);
  });
  timeout.catch(() => undefined);
  try {
    const iterator = llm.streamText(prompt, child.signal, planTier)[Symbol.asyncIterator]();
    let text = '';
    for (;;) {
      const next = await Promise.race([iterator.next(), timeout]);
      if (parent.aborted) return null;
      if (next.done) break;
      text += next.value;
    }
    return text;
  } finally {
    clearTimeout(timer);
    parent.removeEventListener('abort', onParentAbort);
  }
}

interface StoredDesignElement { id?: unknown; type?: unknown; content?: unknown; slot?: unknown }
interface StoredCanvas {
  elements?: StoredDesignElement[];
  v3Listing?: { detached?: unknown; bindings?: Record<string, { slot?: unknown }>; appliedBindings?: Record<string, { slot?: unknown }> };
}

export const rewriteTextAction: AssistantActionHandler = async function* (input: AssistantActionInput & { llm?: AssistantLlm }) {
  const { context, user, signal } = input;
  const args = (input.args && typeof input.args === 'object' ? input.args : {}) as RewriteArgs;

  const brief = buildBrief(args);
  const requestedId = args.targetId ?? args.elementId;
  const selection = context.selection;
  const target: AssistantSelectionItem | undefined =
    requestedId !== undefined ? selection.find(item => item.id === requestedId) : selection.length === 1 ? selection[0] : undefined;
  if (!brief || !target || target.type !== 'text' || (args.sourceText !== undefined && args.sourceText.length > MAX_SOURCE_CHARS)) {
    yield UNSUPPORTED;
    yield { type: 'done' };
    return;
  }

  let storedContent: string | undefined;
  let storedLinked = false;
  let storedSlot: string | undefined;
  let detached = false;
  if (context.design) {
    const row = await prisma.infographic.findFirst({
      where: { id: context.design.id, userId: user.id, aiModel: 'canvas-editor' },
      select: { propertyData: true },
    });
    // The design JSON lives in propertyData.canvasDesign.canvasData (designs.service); a bare canvasData is the unit-test fixture shape.
    const saved = row as { propertyData?: { canvasDesign?: { canvasData?: unknown } }; canvasData?: unknown } | null;
    const canvas = (saved?.propertyData?.canvasDesign?.canvasData ?? saved?.canvasData ?? {}) as StoredCanvas;
    const stored = Array.isArray(canvas.elements) ? canvas.elements.find(el => el?.id === target.id) : undefined;
    const bindings = canvas.v3Listing;
    // Each stored source is checked on its own: one listing binding is enough, whatever the others say.
    const slots = [stored?.slot, bindings?.bindings?.[target.id]?.slot, bindings?.appliedBindings?.[target.id]?.slot];
    storedLinked = slots.some(isListingSlot);
    storedSlot = slots.find((slot): slot is string => isListingSlot(slot));
    detached = Array.isArray(bindings?.detached) && bindings.detached.includes(target.id);
    if (typeof stored?.content === 'string') storedContent = stored.content;
  }

  // A detached element is free text again: a stale slot or binding no longer owns its wording.
  const linked = !detached && (isListingSlot(target.slot) || storedLinked);
  // Owner decision 2026-12-29: linked text is rewritten only after the agent agreed to change the listing field.
  const confirmed = linked && args.listingChange === 'confirmed';
  if (linked && !confirmed) {
    yield { type: 'text', text: LISTING_REFUSAL };
    yield { type: 'done' };
    return;
  }

  // The client text is the live content (unsaved edits included); the stored text is complete; the selection summary is cut at 500 characters.
  const original = args.sourceText ?? storedContent ?? target.text;
  if (!original?.trim()) {
    yield UNSUPPORTED;
    yield { type: 'done' };
    return;
  }

  yield { type: 'step', label: 'Rewriting your text' };
  const llm = input.llm ?? new AssistantLlmService();
  const raw = await collect(llm, buildPrompt(original, brief, confirmed), signal, user.planTier);
  if (raw === null) return;

  const variants = parseVariants(raw);
  if (!variants) {
    yield { type: 'error', code: 'internal', message: 'The rewrite could not be read. Try again.' };
    yield { type: 'done' };
    return;
  }
  yield {
    type: 'result',
    actionId: 'rewrite-text',
    data: {
      kind: 'element-patches',
      // The client writes the kept wording to this Listing field, so the text stays linked.
      ...(confirmed ? { listingSlot: isListingSlot(target.slot) ? target.slot : storedSlot } : {}),
      variants: variants.map((content, index) => ({ name: `Option ${index + 1}`, patches: [{ id: target.id, patch: { content } }] })),
    },
  };
  yield { type: 'done' };
};
