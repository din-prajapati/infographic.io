import { z } from 'zod';
import { CREDIT_COSTS } from './credits';

/**
 * US-EDIT-045 — the one contract shared by the V3 editor (Assistant panel, Quick edit) and the
 * NestJS `assistant` module. Neither side redeclares these types.
 */

export const ASSISTANT_ACTION_IDS = ['design-ideas', 'make-version', 'rewrite-text', 'photo-adjust', 'generate-background', 'check-design'] as const;
export type AssistantActionId = (typeof ASSISTANT_ACTION_IDS)[number];
export const assistantActionIdSchema = z.enum(ASSISTANT_ACTION_IDS);

/**
 * Credits per Assistant action, from the shared credit cost table (US-EDIT-058). Text, style and framing actions are
 * free within fair use; only a new background image costs credits. Shown before running; not charged here.
 */
export const ASSISTANT_CREDITS: Readonly<Record<AssistantActionId, number>> = {
  'design-ideas': 0,
  'make-version': 0,
  'rewrite-text': 0,
  'photo-adjust': 0,
  'generate-background': CREDIT_COSTS['background-image'],
  'check-design': 0,
};

/**
 * US-EDIT-080 — "Check before you send". The browser sends the design's text and the layout findings only it can
 * measure; the server compares the text with the saved listing, finds placeholders and orders the problems. Only
 * the wording of each problem comes from the model.
 */
export const DESIGN_CHECK_LAYOUT_CODES = ['overflow', 'small-price', 'empty-image', 'sample-photo', 'pending', 'stale'] as const;
export type DesignCheckLayoutCode = (typeof DESIGN_CHECK_LAYOUT_CODES)[number];
// US-EDIT-084: beds (a design that says "3 & 4 BHK" on a 3 BHK listing).
export const DESIGN_CHECK_FACTS = ['price', 'rera', 'address', 'phone', 'beds'] as const;
export type DesignCheckFact = (typeof DESIGN_CHECK_FACTS)[number];
export const DESIGN_CHECK_FIXES = [
  'apply-listing', 'use-listing-value', 'shorter-headline', 'fit-to-box', 'price-stand-out',
  'open-agent', 'open-brand', 'open-uploads', 'open-listing', 'show',
] as const;
export type DesignCheckFix = (typeof DESIGN_CHECK_FIXES)[number];
export const DESIGN_CHECK_CODES = ['wrong-fact', 'listing-updates', 'placeholder-text', 'empty-image', 'sample-photo', 'overflow', 'small-price'] as const;
export type DesignCheckCode = (typeof DESIGN_CHECK_CODES)[number];
export type DesignCheckGroup = 'fact' | 'placeholder' | 'layout';
export const DESIGN_CHECK_MAX_PROBLEMS = 5;
export const DESIGN_CHECK_MAX_ELEMENTS = 120;
export const DESIGN_CHECK_MAX_LAYOUT = 60;
export const DESIGN_CHECK_TEXT_MAX = 500;
/** The button label for each fix, shown as "{n} · {label}". */
export const DESIGN_CHECK_FIX_LABELS: Readonly<Record<DesignCheckFix, string>> = {
  'apply-listing': 'Apply listing updates',
  'use-listing-value': 'Use the listing value',
  'shorter-headline': 'Shorter headline',
  'fit-to-box': 'Fit text to its box',
  'price-stand-out': 'Make the price stand out',
  'open-agent': 'Open Agent',
  'open-brand': 'Open Brand',
  'open-uploads': 'Open Uploads',
  'open-listing': 'Open Listing',
  show: 'Show me',
};
export const DESIGN_CHECK_FACT_LABELS: Readonly<Record<DesignCheckFact, string>> = { price: 'Price', rera: 'RERA number', address: 'address', phone: 'phone', beds: 'bedrooms' };

export interface DesignCheckProblem {
  n: number;
  code: DesignCheckCode;
  group: DesignCheckGroup;
  elementId?: string;
  fact?: DesignCheckFact;
  /** For a wrong fact: the value the listing has, and what the design shows instead. */
  listingValue?: string;
  found?: string;
  title: string;
  text: string;
  fix: DesignCheckFix;
}
export interface DesignCheckResultData {
  kind: 'design-check';
  matched: DesignCheckFact[];
  problems: DesignCheckProblem[];
  /** How many problems were found before the list was cut to DESIGN_CHECK_MAX_PROBLEMS. */
  found: number;
  looked: { listing: string; design: string; checks: string; notUsed?: string };
  /** True when the model's wording was used for at least one problem. */
  worded: boolean;
}

/** Actions that change the whole design; Quick edit hands these over to the panel instead of running them. */
export const ASSISTANT_WHOLE_DESIGN_ACTIONS: ReadonlySet<AssistantActionId> = new Set(['design-ideas', 'make-version', 'generate-background', 'check-design']);

/** The two answers to "that isn't in your listing, do you still want it?" for a generated background. */
export const BACKDROP_UNLISTED_ANSWERS = { include: 'Yes, include it', 'leave-out': 'No, leave it out' } as const;
export type BackdropUnlistedAnswer = keyof typeof BACKDROP_UNLISTED_ANSWERS;

/** Where a run started. `ask` (US-EDIT-059) is a ✦ Ask on one element; like a quick edit it records its element. */
export const ASSISTANT_SURFACES = ['panel', 'quick-edit', 'ask'] as const;
export type AssistantSurface = (typeof ASSISTANT_SURFACES)[number];
/** Surfaces that act on one element: they record it on the run and hand whole-design actions over. */
export const ASSISTANT_ELEMENT_SURFACES: ReadonlySet<AssistantSurface> = new Set(['quick-edit', 'ask']);

/**
 * US-EDIT-059 (board C2-5) — typed words that reach beyond one element ("make the whole poster warmer"). An Ask hands
 * these over without a model call and offers "Only the {element}" instead.
 */
export const BEYOND_ELEMENT_WORDING =
  /\b(?:whole|entire|overall|full)\s+(?:poster|design|flyer|layout|page|creative|thing|image|post)\b|\beverything\b|\ball\s+(?:the\s+)?(?:text|texts|elements|colou?rs|fonts)\b|\b(?:rest|all)\s+of\s+the\s+(?:poster|design|flyer|layout|page)\b/i;
export const reachesBeyondElement = (text: string): boolean => BEYOND_ELEMENT_WORDING.test(text);

/** Quick edit wording modes for rewrite-text; `translate:<language>` takes one of REWRITE_TEXT_LANGUAGES. */
export const REWRITE_TEXT_LANGUAGES = ['हिन्दी', 'मराठी', 'ગુજરાતી', 'Hinglish'] as const;
export const REWRITE_TEXT_TONES = ['shorter', 'premium', 'warmer'] as const;
export const isRewriteTone = (tone: string): boolean =>
  (REWRITE_TEXT_TONES as readonly string[]).includes(tone)
  || (tone.startsWith('translate:') && (REWRITE_TEXT_LANGUAGES as readonly string[]).includes(tone.slice('translate:'.length)));

const shortText = (max: number) => z.string().trim().min(1).max(max);

/**
 * Per-action argument schemas. Model output and direct requests are dispatched only when the
 * args parse here. Each action story may tighten its own entry.
 */
export const assistantActionArgsSchemas = {
  // US-EDIT-083: the template the design came from, when the panel knows it; never offered as an idea.
  'design-ideas': z.object({ count: z.number().int().min(1).max(4).optional(), currentTemplateId: z.string().max(200).optional() }),
  'make-version': z.object({
    // Older router responses use instruction (or {}); the handler reports an unavailable version.
    instruction: z.string().max(500).optional(),
    kind: z.enum(['open-house', 'sold', 'price-improved', 'just-listed']).optional(),
    time: z.string().trim().max(500).optional(),
    skip: z.boolean().optional(),
    pendingPrice: shortText(100).optional(),
  }),
  'rewrite-text': z.object({
    targetId: z.string().max(200).optional(),
    elementId: z.string().max(200).optional(),
    instruction: z.string().max(1000).optional(),
    text: z.string().max(2000).optional(),
    /** Current full text of the target, including unsaved edits (Quick edit). */
    sourceText: z.string().max(5000).optional(),
    tone: z.string().max(50).refine(isRewriteTone, 'Unsupported tone').optional(),
    /**
     * Owner decision 2026-12-29: a rewrite aimed at listing-linked text asks first. Absent = not asked yet (the server
     * asks, free); 'confirmed' = the agent said yes (the paid rewrite runs and Keep writes the wording to Listing);
     * 'declined' = the agent said no (free reply, nothing changes).
     */
    listingChange: z.enum(['confirmed', 'declined']).optional(),
  }),
  'photo-adjust': z.object({
    elementId: z.string().max(200).optional(),
    adjustment: z.string().max(200).optional(),
    subject: z.enum(['home', 'face']).optional(),
    imageUrl: z.string().max(8000).optional(),
  }),
  'generate-background': z.object({
    prompt: z.string().max(1000).optional(),
    instruction: z.string().max(500).optional(),
    /** The agent's answer about features the Listing doesn't have (owner decision 2026-12-19). Absent = not asked yet. */
    unlisted: z.enum(['include', 'leave-out']).optional(),
  }),
  'check-design': z.object({
    elements: z.array(z.object({
      id: shortText(200),
      type: shortText(50),
      slot: z.string().max(100).optional(),
      name: z.string().max(80).optional(),
      text: z.string().max(DESIGN_CHECK_TEXT_MAX).optional(),
    })).max(DESIGN_CHECK_MAX_ELEMENTS).default([]),
    layout: z.array(z.object({ code: z.enum(DESIGN_CHECK_LAYOUT_CODES), elementId: z.string().max(200).optional() })).max(DESIGN_CHECK_MAX_LAYOUT).default([]),
    canvasWidth: z.number().int().positive().max(20000).optional(),
    canvasHeight: z.number().int().positive().max(20000).optional(),
    templateId: z.string().max(100).optional(),
  }),
} satisfies Record<AssistantActionId, z.ZodTypeAny>;
export type AssistantActionArgs<T extends AssistantActionId> = z.infer<(typeof assistantActionArgsSchemas)[T]>;

/** The two answers to "this text comes from your listing — change it there too?". */
export const LISTING_CHANGE_ANSWERS = { confirmed: 'Yes, change the listing', declined: 'No, keep the listing' } as const;
export type ListingChangeAnswer = keyof typeof LISTING_CHANGE_ANSWERS;
export const LISTING_KEPT_REPLY = 'Okay, your listing stays as it is. Nothing was changed or charged.';
/** Listing field names for the question, from a slot such as property.headline or agent.phone. */
export function listingFieldLabel(slot: string): string {
  const key = slot.replace(/^(property|agent|brand)\./, '');
  const names: Record<string, string> = { amount: 'price', price: 'price', location: 'address', rera: 'licence number', cta: 'call to action' };
  return names[key] ?? key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
}
export const listingChangeQuestion = (slot: string): string =>
  `This text is your listing's ${listingFieldLabel(slot)}. If you keep a new version, I'll change the ${listingFieldLabel(slot)} `
  + 'in Listing too, so the text stays linked. Go ahead?';

export const ASSISTANT_SELECTION_MAX = 20;

export const assistantSelectionItemSchema = z.object({
  id: shortText(200),
  type: shortText(50),
  slot: z.string().max(100).optional(),
  text: z.string().max(500).optional(),
});
export type AssistantSelectionItem = z.infer<typeof assistantSelectionItemSchema>;

export const assistantRequestSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('message'),
    text: shortText(2000),
    /** Quick edit only: the target's current full text, forwarded to rewrite-text. Ignored on the panel. */
    sourceText: z.string().max(5000).optional(),
    /** Panel only: the local pending price, merged into a routed Price improved request (US-EDIT-048). */
    pendingPrice: shortText(100).optional(),
  }),
  z.object({ kind: z.literal('action'), actionId: assistantActionIdSchema, args: z.unknown() }),
  /** M-EDIT-10 Skills Phase A: a saved recipe from shared/skills, with answers to its questions. */
  z.object({ kind: z.literal('skill'), skillId: z.string().regex(/^[a-z][a-z0-9-]{1,59}$/), inputs: z.record(z.string().max(500)).optional() }),
]);

/**
 * M-EDIT-10 — @ mentions. The client sends what was mentioned (ids only); the server resolves listing
 * facts and photos from the owned Property, and keeps an element only if it is in the selection.
 * Facts and photos are always references: listing facts change in Listing, never through the Assistant.
 */
export const ASSISTANT_MENTION_MAX = 8;
export const ASSISTANT_MENTION_KINDS = ['element', 'fact', 'photo'] as const;
export const ASSISTANT_MENTION_ROLES = ['target', 'reference'] as const;
export type AssistantMentionKind = (typeof ASSISTANT_MENTION_KINDS)[number];
export type AssistantMentionRole = (typeof ASSISTANT_MENTION_ROLES)[number];
export const ASSISTANT_MENTION_FACTS = [
  'property.name', 'property.address', 'property.price', 'property.beds', 'property.baths', 'property.area', 'property.features',
  'agent.name', 'agent.phone', 'agent.email',
] as const;
export type AssistantMentionFact = (typeof ASSISTANT_MENTION_FACTS)[number];
export const assistantMentionSchema = z.object({
  kind: z.enum(ASSISTANT_MENTION_KINDS),
  id: shortText(200),
  role: z.enum(ASSISTANT_MENTION_ROLES),
  label: shortText(80),
});
export type AssistantMention = z.infer<typeof assistantMentionSchema>;

/** Non-strict: unknown keys (body-supplied facts, user/org ids) are stripped, never trusted. */
export const assistantRunRequestSchema = z.object({
  designId: shortText(100).optional(),
  propertyId: shortText(100).optional(),
  surface: z.enum(ASSISTANT_SURFACES).default('panel'),
  request: assistantRequestSchema,
  selection: z.array(assistantSelectionItemSchema).max(ASSISTANT_SELECTION_MAX).default([]),
  /** @ mentions (M-EDIT-10). */
  context: z.array(assistantMentionSchema).max(ASSISTANT_MENTION_MAX).default([]),
  idempotencyKey: shortText(200),
});
export type AssistantRunRequest = z.infer<typeof assistantRunRequestSchema>;
export type AssistantRunRequestInput = z.input<typeof assistantRunRequestSchema>;

/** US-EDIT-082: what the panel says when a request is not something the Assistant can do; it offers what it can. */
export const ASSISTANT_CANT_DO = "I can't do that yet.";

export const ASSISTANT_ERROR_CODES = ['unsupported', 'unavailable', 'model_unavailable', 'internal'] as const;
export type AssistantErrorCode = (typeof ASSISTANT_ERROR_CODES)[number];

export const assistantEventSchema = z.discriminatedUnion('type', [
  /** First frame of a recorded run (M-EDIT-10). Feedback and saved messages refer to runId. */
  z.object({ type: z.literal('meta'), runId: z.string().min(1).max(100), messageId: z.string().min(1).max(100).optional() }),
  z.object({ type: z.literal('step'), label: z.string() }),
  z.object({ type: z.literal('text'), text: z.string() }),
  z.object({ type: z.literal('question'), text: z.string(), options: z.array(z.string().max(200)).max(6).optional(), actionId: assistantActionIdSchema.optional(), args: z.record(z.unknown()).optional() }),
  z.object({ type: z.literal('result'), actionId: assistantActionIdSchema, data: z.unknown() }),
  z.object({ type: z.literal('handover'), text: z.string(), actionId: assistantActionIdSchema.optional() }),
  z.object({ type: z.literal('cost'), actionId: assistantActionIdSchema, credits: z.number().int().min(0) }),
  z.object({ type: z.literal('error'), code: z.enum(ASSISTANT_ERROR_CODES), message: z.string() }),
  /** US-EDIT-082: how many model calls the run made, for the panel's "Done · … · 1 AI request" line. */
  z.object({ type: z.literal('done'), modelCalls: z.number().int().min(0).optional() }),
]);
export type AssistantEvent = z.infer<typeof assistantEventSchema>;
export type AssistantEventType = AssistantEvent['type'];

/** M-EDIT-10 — thumbs feedback on one run. Only the rating and a fixed reason; never free text. */
export const ASSISTANT_FEEDBACK_REASONS = ['wrong-facts', 'not-what-i-asked', 'looks-bad', 'other'] as const;
export type AssistantFeedbackReason = (typeof ASSISTANT_FEEDBACK_REASONS)[number];
export const ASSISTANT_FEEDBACK_REASON_LABELS: Readonly<Record<AssistantFeedbackReason, string>> = {
  'wrong-facts': 'Wrong facts',
  'not-what-i-asked': "Didn't do what I asked",
  'looks-bad': 'Looks bad',
  other: 'Other',
};
export const assistantFeedbackRequestSchema = z.object({
  runId: shortText(100),
  rating: z.enum(['up', 'down']),
  /** Only with a thumbs down. */
  reason: z.enum(ASSISTANT_FEEDBACK_REASONS).optional(),
}).strict().refine(value => value.rating === 'down' || value.reason === undefined, { message: 'A reason goes with a thumbs down only', path: ['reason'] });
export type AssistantFeedbackRequest = z.infer<typeof assistantFeedbackRequestSchema>;

/**
 * M-EDIT-10 — server-saved conversations. `thread` is the panel's exported message tree
 * ({ headId, messages: [{ message, parentId }] }); the server checks its shape and size only.
 */
export const ASSISTANT_CONVERSATION_MAX_MESSAGES = 400;
export const ASSISTANT_CONVERSATION_MAX_BYTES = 1_000_000;
export const assistantConversationIdSchema = z.string().regex(/^[A-Za-z0-9_-]{8,100}$/);
export const assistantThreadSchema = z.object({
  headId: z.string().max(200).nullable().optional(),
  messages: z.array(z.object({
    message: z.object({ id: z.string().min(1).max(200), role: z.enum(['user', 'assistant', 'system']) }).passthrough(),
    parentId: z.string().max(200).nullable(),
  })).max(ASSISTANT_CONVERSATION_MAX_MESSAGES),
});
export const assistantConversationSaveSchema = z.object({
  designId: shortText(100).nullable().optional(),
  title: shortText(80),
  thread: assistantThreadSchema,
}).strict();
export const assistantConversationRenameSchema = z.object({ title: shortText(80) }).strict();

/**
 * M-EDIT-12 (ADR-005) — messages as rows. A panel conversation is about the whole design; an Ask is a short thread
 * anchored to one element by a ✦ marker. Quick edits are runs, never conversations. A `studio` chat (US-EDIT-089) is a
 * Buildographic Studio request: it belongs to no single design, so it is created without one.
 */
export const ASSISTANT_CONVERSATION_SURFACES = ['panel', 'ask', 'studio'] as const;
export type AssistantConversationSurface = (typeof ASSISTANT_CONVERSATION_SURFACES)[number];
export const ASSISTANT_CONVERSATION_STATUSES = ['open', 'kept', 'discarded', 'continued'] as const;
export type AssistantConversationStatus = (typeof ASSISTANT_CONVERSATION_STATUSES)[number];
/** Statuses a client may set with PATCH; `continued` is set only by the handoff endpoint. */
export const ASSISTANT_SETTABLE_STATUSES = ['open', 'kept', 'discarded'] as const;
export const ASSISTANT_MESSAGE_ROLES = ['user', 'assistant', 'system'] as const;
export type AssistantMessageRole = (typeof ASSISTANT_MESSAGE_ROLES)[number];
export const ASSISTANT_MESSAGE_MAX_BYTES = 256_000;
export const ASSISTANT_MESSAGE_MAX_PARTS = 50;
export const ASSISTANT_RUNS_HISTORY_LIMIT = 100;

export const assistantMessageIdSchema = z.string().regex(/^[A-Za-z0-9_.:-]{1,200}$/);
/** One typed content part. The server checks the shape and size only; parts are rendered by the client. */
export const assistantMessagePartSchema = z.object({ type: z.string().min(1).max(50) }).passthrough();
export const assistantAskAnchorSchema = z.object({
  elementId: shortText(200),
  x: z.number().finite(),
  y: z.number().finite(),
}).strict();
export type AssistantAskAnchor = z.infer<typeof assistantAskAnchorSchema>;

export const assistantConversationCreateSchema = z.object({
  id: assistantConversationIdSchema,
  designId: shortText(100).nullable().optional(),
  surface: z.enum(ASSISTANT_CONVERSATION_SURFACES).default('panel'),
  title: shortText(80).optional(),
  anchor: assistantAskAnchorSchema.optional(),
}).strict()
  .refine(value => value.surface === 'ask' ? Boolean(value.anchor && value.designId) : value.anchor === undefined, {
    message: 'An Ask needs a design and an anchor; other conversations have no anchor',
    path: ['anchor'],
  });
export type AssistantConversationCreate = z.input<typeof assistantConversationCreateSchema>;

export const assistantMessageCreateSchema = z.object({
  id: assistantMessageIdSchema,
  parentId: assistantMessageIdSchema.nullable(),
  role: z.enum(ASSISTANT_MESSAGE_ROLES),
  parts: z.array(assistantMessagePartSchema).max(ASSISTANT_MESSAGE_MAX_PARTS),
  request: z.record(z.unknown()).optional(),
  runId: shortText(100).optional(),
  /** Client bookkeeping kept with the message (assistant-ui createdAt, status, metadata). Never rendered by the server. */
  meta: z.record(z.unknown()).optional(),
}).strict();
export type AssistantMessageCreate = z.infer<typeof assistantMessageCreateSchema>;

export const assistantConversationPatchSchema = z.object({
  title: shortText(80).optional(),
  status: z.enum(ASSISTANT_SETTABLE_STATUSES).optional(),
  currentLeafId: assistantMessageIdSchema.optional(),
  anchor: assistantAskAnchorSchema.optional(),
}).strict().refine(value => Object.keys(value).length > 0, { message: 'Nothing to change' });
export type AssistantConversationPatch = z.infer<typeof assistantConversationPatchSchema>;

/** Ask → panel handoff. `targetId` is a new panel conversation id chosen by the client, or an existing one to reuse. */
export const assistantConversationContinueSchema = z.object({
  targetId: assistantConversationIdSchema,
  title: shortText(80).optional(),
}).strict();
export type AssistantConversationContinue = z.infer<typeof assistantConversationContinueSchema>;

export interface AssistantConversationSummary {
  id: string;
  title: string;
  designId: string | null;
  updatedAt: string;
  messageCount: number;
  surface: AssistantConversationSurface;
  status: AssistantConversationStatus;
  currentLeafId: string | null;
  anchor: AssistantAskAnchor | null;
  continuedInId: string | null;
}
export interface AssistantMessageRecord {
  id: string;
  parentId: string | null;
  role: AssistantMessageRole;
  parts: Record<string, unknown>[];
  request: Record<string, unknown> | null;
  runId: string | null;
  meta: Record<string, unknown> | null;
  createdAt: string;
}
/** `messages` for conversations saved from M-EDIT-12 on; `thread` only for a legacy conversation with no messages. */
export interface AssistantConversationDetail extends AssistantConversationSummary {
  messages: AssistantMessageRecord[];
  thread?: z.infer<typeof assistantThreadSchema>;
}

/**
 * US-EDIT-055 — quick-edit presets a run may record as `variant`: a rewrite tone (shorter, premium, warmer,
 * translate:<language>), a photo re-centre, or a preset that runs in the browser. Never typed text.
 */
export const QUICK_EDIT_LOCAL_VARIANTS = ['fit', 'brighten', 'warmer-tone', 'bolder', 'lighter'] as const;
export type QuickEditLocalVariant = (typeof QUICK_EDIT_LOCAL_VARIANTS)[number];
export const QUICK_EDIT_PHOTO_VARIANTS = ['recentre-home', 'recentre-face'] as const;
export const isQuickEditVariant = (value: string): boolean =>
  (QUICK_EDIT_LOCAL_VARIANTS as readonly string[]).includes(value)
  || (QUICK_EDIT_PHOTO_VARIANTS as readonly string[]).includes(value)
  || isRewriteTone(value);
/** The preset a quick-edit request used, or null for a typed change or anything outside the fixed list. */
export function quickEditVariantOf(request: AssistantRunRequest['request']): string | null {
  if (request.kind !== 'action' || !request.args || typeof request.args !== 'object') return null;
  const args = request.args as { tone?: unknown; subject?: unknown };
  if (request.actionId === 'rewrite-text' && typeof args.tone === 'string' && isRewriteTone(args.tone)) return args.tone;
  if (request.actionId === 'photo-adjust' && (args.subject === 'home' || args.subject === 'face')) return `recentre-${args.subject}`;
  return null;
}
export const ASSISTANT_RUN_DECISIONS = ['kept', 'discarded'] as const;
export type AssistantRunDecision = (typeof ASSISTANT_RUN_DECISIONS)[number];
export const assistantRunDecisionSchema = z.object({ decision: z.enum(ASSISTANT_RUN_DECISIONS) }).strict();
/** A preset that ran in the browser (no server run), recorded when the person keeps or discards it. */
export const assistantLocalRunSchema = z.object({
  designId: shortText(100),
  elementId: shortText(200),
  variant: z.enum(QUICK_EDIT_LOCAL_VARIANTS),
  decision: z.enum(ASSISTANT_RUN_DECISIONS),
  idempotencyKey: shortText(200),
}).strict();
export type AssistantLocalRun = z.infer<typeof assistantLocalRunSchema>;

/** One run, as History's Quick edits list shows it. Ids, presets, outcome and credits only; never request text. */
export interface AssistantRunHistoryItem {
  id: string;
  surface: string;
  requestKind: string;
  actionId: string | null;
  skillId: string | null;
  elementId: string | null;
  variant: string | null;
  decision: AssistantRunDecision | null;
  outcome: string;
  credits: number;
  createdAt: string;
}
