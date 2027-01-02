import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { z } from 'zod';
import {
  ASSISTANT_CONVERSATION_MAX_BYTES,
  ASSISTANT_CONVERSATION_MAX_MESSAGES,
  ASSISTANT_CONVERSATION_SURFACES,
  ASSISTANT_MESSAGE_MAX_BYTES,
  ASSISTANT_RUNS_HISTORY_LIMIT,
  ASSISTANT_SURFACES,
  assistantConversationContinueSchema,
  assistantConversationCreateSchema,
  assistantConversationIdSchema,
  assistantConversationPatchSchema,
  assistantConversationSaveSchema,
  assistantLocalRunSchema,
  assistantMessageCreateSchema,
  assistantRunDecisionSchema,
  assistantThreadSchema,
  type AssistantConversationDetail,
  type AssistantConversationStatus,
  type AssistantConversationSummary,
  type AssistantConversationSurface,
  type AssistantMessageRecord,
  type AssistantMessageRole,
  type AssistantRunDecision,
  type AssistantRunHistoryItem,
} from '@shared/assistant';
import { prisma } from '../../database/prisma.client';
import { UsageLedgerService } from '../usage/usage-ledger.service';

export interface ConversationUser { id: string; organizationId?: string | null }

const SUMMARY = {
  id: true, title: true, designId: true, updatedAt: true, messageCount: true,
  surface: true, status: true, currentLeafId: true, elementId: true, anchorX: true, anchorY: true, continuedInId: true,
} as const;
const MESSAGE = { id: true, parentId: true, role: true, parts: true, request: true, runId: true, meta: true, createdAt: true } as const;
const LIST_LIMIT = 50;
const RUN_HISTORY = {
  id: true, surface: true, requestKind: true, actionId: true, skillId: true, elementId: true,
  variant: true, decision: true, outcome: true, credits: true, createdAt: true,
} as const;
type RunHistoryRow = Omit<AssistantRunHistoryItem, 'createdAt' | 'decision'> & { decision: string | null; createdAt: Date };
const runItem = (row: RunHistoryRow): AssistantRunHistoryItem => ({
  ...row,
  decision: row.decision === 'kept' || row.decision === 'discarded' ? row.decision : null,
  createdAt: row.createdAt.toISOString(),
});
const DEFAULT_TITLE: Record<AssistantConversationSurface, string> = { panel: 'New chat', ask: 'Ask', studio: 'New chat' };

type SummaryRow = {
  id: string; title: string; designId: string | null; updatedAt: Date; messageCount: number;
  surface: string; status: string; currentLeafId: string | null;
  elementId: string | null; anchorX: number | null; anchorY: number | null; continuedInId: string | null;
};
type MessageRow = {
  id: string; parentId: string | null; role: string; parts: unknown; request: unknown; runId: string | null; meta: unknown; createdAt: Date;
};
type Tx = Prisma.TransactionClient;
type Thread = ReturnType<typeof assistantThreadSchema.parse>;

const summary = (row: SummaryRow): AssistantConversationSummary => ({
  id: row.id,
  title: row.title,
  designId: row.designId,
  updatedAt: row.updatedAt.toISOString(),
  messageCount: row.messageCount,
  surface: row.surface as AssistantConversationSurface,
  status: row.status as AssistantConversationStatus,
  currentLeafId: row.currentLeafId ?? null,
  anchor: row.elementId && row.anchorX !== null && row.anchorY !== null ? { elementId: row.elementId, x: row.anchorX, y: row.anchorY } : null,
  continuedInId: row.continuedInId ?? null,
});

const asObject = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;

const record = (row: MessageRow): AssistantMessageRecord => ({
  id: row.id,
  parentId: row.parentId,
  role: row.role as AssistantMessageRole,
  parts: Array.isArray(row.parts) ? row.parts as Record<string, unknown>[] : [],
  request: asObject(row.request),
  runId: row.runId,
  meta: asObject(row.meta),
  createdAt: row.createdAt.toISOString(),
});

const isUniqueViolation = (err: unknown) => (err as { code?: unknown } | null)?.code === 'P2002';

/**
 * ADR-005 — converts a legacy exported thread ({ headId, messages: [{ message, parentId }] }) into message rows.
 * Ids, parents, roles and content are kept; the message's other fields go in meta.legacy. Rows get increasing
 * createdAt values from `base` so they read back in thread order. Shared with the backfill script (US-EDIT-055).
 */
export function threadToMessages(thread: Thread, conversationId: string, base: Date) {
  const rows = thread.messages.map(({ message, parentId }, index) => {
    const { id, role, content, ...rest } = message as { id: string; role: string; content?: unknown } & Record<string, unknown>;
    return {
      conversationId,
      id,
      parentId,
      role,
      parts: (Array.isArray(content) ? content : []) as Prisma.InputJsonValue,
      meta: (Object.keys(rest).length ? { legacy: rest } : undefined) as Prisma.InputJsonValue | undefined,
      createdAt: new Date(base.getTime() + index),
    };
  });
  const ids = new Set(rows.map(row => row.id));
  const leaf = thread.headId && ids.has(thread.headId) ? thread.headId : rows[rows.length - 1]?.id ?? null;
  return { rows, leaf };
}

/** The path from the root to `leafId` (or to the newest message), oldest first. */
function branch(messages: MessageRow[], leafId: string | null): MessageRow[] {
  const byId = new Map(messages.map(message => [message.id, message]));
  const path: MessageRow[] = [];
  const seen = new Set<string>();
  let current = (leafId && byId.get(leafId)) || messages[messages.length - 1];
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.push(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path.reverse();
}

/**
 * M-EDIT-10 / M-EDIT-12 (ADR-005) — Assistant conversations saved on the server: panel conversations and ✦ Asks,
 * with messages as rows. Private to their user: every query is scoped to the caller's user and organization
 * (BL-55), and another user's id reads as not found. Quick edits are runs, listed by `listRuns`.
 */
@Injectable()
export class AssistantConversationsService {
  /** US-PAY-117: local presets are recorded in the usage ledger as free, zero-cost rows. */
  private readonly ledger = new UsageLedgerService();

  private scope(user: ConversationUser) { return { userId: user.id, organizationId: user.organizationId ?? null }; }

  private id(raw: string): string {
    const parsed = assistantConversationIdSchema.safeParse(raw);
    if (!parsed.success) throw new NotFoundException('Not found');
    return parsed.data;
  }

  private parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.output<S> {
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return parsed.data;
  }

  private async assertDesign(user: ConversationUser, designId: string | null | undefined): Promise<void> {
    if (!designId) return;
    const design = await prisma.infographic.findFirst({ where: { id: designId, userId: user.id, aiModel: 'canvas-editor' }, select: { id: true } });
    if (!design) throw new NotFoundException('Not found');
  }

  private owns(user: ConversationUser, row: { userId: string; organizationId: string | null }): boolean {
    const scope = this.scope(user);
    return row.userId === scope.userId && row.organizationId === scope.organizationId;
  }

  /** Converts a legacy thread to rows when the conversation has none yet. Returns the message count and leaf. */
  private async convertLegacy(tx: Tx, conversation: { id: string; thread: unknown; currentLeafId: string | null }) {
    const count = await tx.assistantMessage.count({ where: { conversationId: conversation.id } });
    if (count > 0 || !conversation.thread) return { count, leaf: conversation.currentLeafId, converted: false };
    const thread = assistantThreadSchema.safeParse(conversation.thread);
    if (!thread.success) throw new ConflictException('This conversation cannot be updated');
    const { rows, leaf } = threadToMessages(thread.data, conversation.id, new Date());
    if (rows.length) await tx.assistantMessage.createMany({ data: rows });
    return { count: rows.length, leaf, converted: true };
  }

  async list(user: ConversationUser, designId?: string, surface?: string): Promise<AssistantConversationSummary[]> {
    const parsed = (ASSISTANT_CONVERSATION_SURFACES as readonly string[]).includes(surface ?? 'panel') ? (surface ?? 'panel') : null;
    if (!parsed) throw new BadRequestException('Unknown surface');
    const rows = await prisma.assistantConversation.findMany({
      where: { ...this.scope(user), ...(designId ? { designId } : {}), surface: parsed },
      orderBy: { updatedAt: 'desc' },
      take: LIST_LIMIT,
      select: SUMMARY,
    });
    return rows.map(summary);
  }

  async get(user: ConversationUser, rawId: string): Promise<AssistantConversationDetail> {
    const row = await prisma.assistantConversation.findFirst({
      where: { id: this.id(rawId), ...this.scope(user) },
      select: { ...SUMMARY, thread: true, messages: { orderBy: { createdAt: 'asc' }, select: MESSAGE } },
    });
    if (!row) throw new NotFoundException('Not found');
    const messages = (row.messages ?? []).map(record);
    return {
      ...summary(row),
      messages,
      ...(messages.length === 0 && row.thread ? { thread: row.thread as unknown as AssistantConversationDetail['thread'] } : {}),
    };
  }

  /** Creates a panel conversation or an Ask. The id is chosen by the client; repeating it returns the same row. */
  async create(user: ConversationUser, body: unknown): Promise<AssistantConversationSummary> {
    const input = this.parse(assistantConversationCreateSchema, body);
    await this.assertDesign(user, input.designId);
    const existing = await prisma.assistantConversation.findUnique({ where: { id: input.id }, select: { ...SUMMARY, userId: true, organizationId: true } });
    if (existing) {
      if (!this.owns(user, existing)) throw new NotFoundException('Not found');
      return summary(existing);
    }
    const row = await prisma.assistantConversation.create({
      data: {
        id: input.id,
        ...this.scope(user),
        designId: input.designId ?? null,
        surface: input.surface,
        title: input.title ?? DEFAULT_TITLE[input.surface],
        ...(input.anchor ? { elementId: input.anchor.elementId, anchorX: input.anchor.x, anchorY: input.anchor.y } : {}),
      },
      select: SUMMARY,
    });
    return summary(row);
  }

  /** Appends one message and moves the current leaf to it. Idempotent on the message id. */
  async appendMessage(user: ConversationUser, rawId: string, body: unknown): Promise<AssistantMessageRecord> {
    const id = this.id(rawId);
    const message = this.parse(assistantMessageCreateSchema, body);
    if (Buffer.byteLength(JSON.stringify(message)) > ASSISTANT_MESSAGE_MAX_BYTES) throw new PayloadTooLargeException('Message is too long to save');
    const key = { conversationId_id: { conversationId: id, id: message.id } };
    try {
      return await prisma.$transaction(async tx => {
        const conversation = await tx.assistantConversation.findFirst({ where: { id, ...this.scope(user) }, select: { id: true, thread: true, currentLeafId: true } });
        if (!conversation) throw new NotFoundException('Not found');
        const existing = await tx.assistantMessage.findUnique({ where: key, select: MESSAGE });
        if (existing) return record(existing);

        const legacy = await this.convertLegacy(tx, conversation);
        if (legacy.count >= ASSISTANT_CONVERSATION_MAX_MESSAGES) throw new ConflictException('This conversation is full; start a new chat');
        if (message.parentId) {
          const parent = await tx.assistantMessage.findUnique({ where: { conversationId_id: { conversationId: id, id: message.parentId } }, select: { id: true } });
          if (!parent) throw new BadRequestException('Unknown parent message');
        }
        if (message.runId) {
          const run = await tx.assistantRun.findFirst({ where: { id: message.runId, userId: user.id }, select: { id: true } });
          if (!run) throw new NotFoundException('Not found');
          await tx.assistantRun.updateMany({ where: { id: message.runId, userId: user.id, conversationId: null }, data: { conversationId: id } });
        }
        const created = await tx.assistantMessage.create({
          data: {
            conversationId: id,
            id: message.id,
            parentId: message.parentId,
            role: message.role,
            parts: message.parts as Prisma.InputJsonValue,
            ...(message.request ? { request: message.request as Prisma.InputJsonValue } : {}),
            runId: message.runId ?? null,
            ...(message.meta ? { meta: message.meta as Prisma.InputJsonValue } : {}),
          },
          select: MESSAGE,
        });
        await tx.assistantConversation.update({
          where: { id },
          data: { messageCount: legacy.count + 1, currentLeafId: message.id, ...(legacy.converted ? { thread: Prisma.DbNull } : {}) },
        });
        return record(created);
      });
    } catch (err) {
      // Two sends of the same message raced: the loser returns what the winner stored.
      if (!isUniqueViolation(err)) throw err;
      const stored = await prisma.assistantMessage.findUnique({ where: key, select: MESSAGE });
      if (!stored) throw err;
      return record(stored);
    }
  }

  /** Title, status (open | kept | discarded, Asks only), current leaf and, for an Ask, the anchor. */
  async patch(user: ConversationUser, rawId: string, body: unknown): Promise<AssistantConversationSummary> {
    const id = this.id(rawId);
    const input = this.parse(assistantConversationPatchSchema, body);
    const conversation = await prisma.assistantConversation.findFirst({ where: { id, ...this.scope(user) }, select: { surface: true, status: true } });
    if (!conversation) throw new NotFoundException('Not found');
    if ((input.status || input.anchor) && conversation.surface !== 'ask') throw new BadRequestException('Only an Ask has a status and an anchor');
    if (input.status && conversation.status === 'continued') throw new ConflictException('This Ask continued in the Assistant');
    if (input.currentLeafId) {
      const leaf = await prisma.assistantMessage.findUnique({ where: { conversationId_id: { conversationId: id, id: input.currentLeafId } }, select: { id: true } });
      if (!leaf) throw new BadRequestException('Unknown message');
    }
    const row = await prisma.assistantConversation.update({
      where: { id },
      data: {
        ...(input.title ? { title: input.title } : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.currentLeafId ? { currentLeafId: input.currentLeafId } : {}),
        ...(input.anchor ? { elementId: input.anchor.elementId, anchorX: input.anchor.x, anchorY: input.anchor.y } : {}),
      },
      select: SUMMARY,
    });
    return summary(row);
  }

  /** M-EDIT-10 rename, kept for existing callers: a title-only patch. */
  async rename(user: ConversationUser, rawId: string, body: unknown): Promise<AssistantConversationSummary> {
    return this.patch(user, rawId, body);
  }

  /**
   * Ask → panel handoff (ADR-005 rule 3). Copies the Ask's current branch into a new or existing panel conversation
   * of the same design, with new ids (the original id in meta.from), and marks the Ask continued. No run, no charge.
   */
  async continueInPanel(user: ConversationUser, rawId: string, body: unknown): Promise<AssistantConversationSummary> {
    const askId = this.id(rawId);
    const input = this.parse(assistantConversationContinueSchema, body);
    if (input.targetId === askId) throw new ConflictException('An Ask cannot continue in itself');
    return prisma.$transaction(async tx => {
      const ask = await tx.assistantConversation.findFirst({ where: { id: askId, ...this.scope(user) }, select: { ...SUMMARY } });
      if (!ask) throw new NotFoundException('Not found');
      if (ask.surface !== 'ask') throw new ConflictException('Only an Ask can continue in the Assistant');
      if (ask.status === 'continued') {
        if (ask.continuedInId !== input.targetId) throw new ConflictException('This Ask already continued in another conversation');
        const done = await tx.assistantConversation.findFirst({ where: { id: input.targetId, ...this.scope(user) }, select: SUMMARY });
        if (!done) throw new NotFoundException('Not found');
        return summary(done);
      }

      let target = await tx.assistantConversation.findUnique({
        where: { id: input.targetId },
        select: { ...SUMMARY, userId: true, organizationId: true, thread: true },
      });
      if (target && !this.owns(user, target)) throw new NotFoundException('Not found');
      if (target && (target.surface !== 'panel' || target.designId !== ask.designId)) throw new ConflictException('Continue in a panel conversation of the same design');
      if (!target) {
        target = await tx.assistantConversation.create({
          data: { id: input.targetId, ...this.scope(user), designId: ask.designId, surface: 'panel', title: input.title ?? ask.title },
          select: { ...SUMMARY, userId: true, organizationId: true, thread: true },
        });
      }

      const legacy = await this.convertLegacy(tx, target);
      const askMessages = await tx.assistantMessage.findMany({ where: { conversationId: askId }, orderBy: { createdAt: 'asc' }, select: MESSAGE });
      const path = branch(askMessages, ask.currentLeafId);
      if (legacy.count + path.length > ASSISTANT_CONVERSATION_MAX_MESSAGES) throw new ConflictException('The Assistant conversation is full; start a new chat');

      const base = Date.now();
      let parentId = legacy.leaf;
      const rows = path.map((message, index) => {
        const id = `ho_${randomUUID().replace(/-/g, '').slice(0, 20)}`;
        const row = {
          conversationId: target!.id,
          id,
          parentId,
          role: message.role,
          parts: (Array.isArray(message.parts) ? message.parts : []) as Prisma.InputJsonValue,
          ...(message.request ? { request: message.request as Prisma.InputJsonValue } : {}),
          runId: message.runId,
          meta: { ...(asObject(message.meta) ?? {}), from: message.id, fromConversationId: askId } as Prisma.InputJsonValue,
          createdAt: new Date(base + index),
        };
        parentId = id;
        return row;
      });
      if (rows.length) await tx.assistantMessage.createMany({ data: rows });

      const updated = await tx.assistantConversation.update({
        where: { id: target.id },
        data: {
          messageCount: legacy.count + rows.length,
          currentLeafId: parentId,
          ...(legacy.converted ? { thread: Prisma.DbNull } : {}),
        },
        select: SUMMARY,
      });
      await tx.assistantConversation.update({ where: { id: askId }, data: { status: 'continued', continuedInId: target.id } });
      return summary(updated);
    });
  }

  /**
   * Legacy full-thread save (M-EDIT-10), kept for one release (ADR-005 rule 4). Refused once the conversation has
   * message rows, and for Asks, so the two write paths cannot diverge.
   */
  async save(user: ConversationUser, rawId: string, body: unknown): Promise<AssistantConversationSummary> {
    const id = this.id(rawId);
    const parsed = assistantConversationSaveSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    if (Buffer.byteLength(JSON.stringify(parsed.data.thread)) > ASSISTANT_CONVERSATION_MAX_BYTES) throw new PayloadTooLargeException('Conversation is too long to save');
    const { title, thread } = parsed.data;
    const designId = parsed.data.designId ?? null;
    await this.assertDesign(user, designId);
    const existing = await prisma.assistantConversation.findUnique({
      where: { id },
      select: { userId: true, organizationId: true, surface: true, _count: { select: { messages: true } } },
    });
    if (existing && !this.owns(user, existing)) throw new NotFoundException('Not found');
    if (existing && (existing.surface === 'ask' || existing.surface === 'studio' || (existing._count?.messages ?? 0) > 0)) throw new ConflictException('This conversation is saved message by message');
    const data = { title, thread: thread as object, messageCount: thread.messages.length, designId };
    const row = existing
      ? await prisma.assistantConversation.update({ where: { id }, data, select: SUMMARY })
      : await prisma.assistantConversation.create({ data: { id, ...this.scope(user), ...data }, select: SUMMARY });
    return summary(row);
  }

  async remove(user: ConversationUser, rawId: string): Promise<void> {
    const result = await prisma.assistantConversation.deleteMany({ where: { id: this.id(rawId), ...this.scope(user) } });
    if (result.count === 0) throw new NotFoundException('Not found');
  }

  /** The caller's runs on one design, newest first, for History's Quick edits (ADR-005 rule 2). */
  async listRuns(user: ConversationUser, designId: string | undefined, surface?: string): Promise<AssistantRunHistoryItem[]> {
    if (!designId) throw new BadRequestException('designId is required');
    if (surface !== undefined && !(ASSISTANT_SURFACES as readonly string[]).includes(surface)) throw new BadRequestException('Unknown surface');
    const rows = await prisma.assistantRun.findMany({
      where: { ...this.scope(user), designId, ...(surface ? { surface } : {}) },
      orderBy: { createdAt: 'desc' },
      take: ASSISTANT_RUNS_HISTORY_LIMIT,
      select: RUN_HISTORY,
    });
    return rows.map(runItem);
  }

  /** US-EDIT-055: what the person did with a previewed quick edit. Only the caller's own quick-edit runs. */
  async decideRun(user: ConversationUser, rawRunId: string, body: unknown): Promise<{ decision: AssistantRunDecision }> {
    const input = this.parse(assistantRunDecisionSchema, body);
    const runId = typeof rawRunId === 'string' ? rawRunId.slice(0, 100) : '';
    const result = await prisma.assistantRun.updateMany({ where: { id: runId, ...this.scope(user), surface: 'quick-edit' }, data: { decision: input.decision } });
    if (result.count === 0) throw new NotFoundException('Not found');
    return { decision: input.decision };
  }

  /**
   * US-EDIT-055: a quick-edit preset that ran in the browser (Fit to box, Brighten, Warmer tone; US-EDIT-058 Bolder,
   * Lighter) is recorded as a
   * finished, free quick-edit run when it is kept or discarded. Idempotent on the client's key.
   */
  async recordLocalRun(user: ConversationUser, body: unknown): Promise<AssistantRunHistoryItem> {
    const input = this.parse(assistantLocalRunSchema, body);
    await this.assertDesign(user, input.designId);
    const existing = await prisma.assistantRun.findFirst({ where: { userId: user.id, idempotencyKey: input.idempotencyKey }, select: RUN_HISTORY });
    if (existing) return runItem(existing);
    const now = new Date();
    const row = await prisma.assistantRun.create({
      data: {
        ...this.scope(user),
        designId: input.designId,
        surface: 'quick-edit',
        requestKind: 'local',
        actionId: input.variant === 'brighten' || input.variant === 'warmer-tone' ? 'photo-adjust' : null,
        elementId: input.elementId,
        variant: input.variant,
        decision: input.decision,
        outcome: 'ok',
        credits: 0,
        latencyMs: 0,
        idempotencyKey: input.idempotencyKey,
        finishedAt: now,
      },
      select: RUN_HISTORY,
    });
    // US-PAY-117: a browser preset never calls a provider and costs nothing, but it is still one ledger row.
    await this.ledger.record({
      userId: user.id,
      organizationId: user.organizationId ?? null,
      designId: input.designId,
      source: 'local',
      surface: 'quick-edit',
      actionId: input.variant === 'brighten' || input.variant === 'warmer-tone' ? 'photo-adjust' : null,
      outcome: 'ok',
      providerCalled: false,
      credits: 0,
      providerCostUsd: 0,
      latencyMs: 0,
      runId: row?.id ?? null,
      idempotencyKey: input.idempotencyKey,
    });
    return runItem(row);
  }
}
