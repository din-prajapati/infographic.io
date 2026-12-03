import { BadRequestException, Injectable, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import {
  ASSISTANT_CONVERSATION_MAX_BYTES,
  assistantConversationIdSchema,
  assistantConversationRenameSchema,
  assistantConversationSaveSchema,
  type AssistantConversationDetail,
  type AssistantConversationSummary,
} from '@shared/assistant';
import { prisma } from '../../database/prisma.client';

export interface ConversationUser { id: string; organizationId?: string | null }

const SUMMARY = { id: true, title: true, designId: true, updatedAt: true, messageCount: true } as const;
const LIST_LIMIT = 50;
type SummaryRow = { id: string; title: string; designId: string | null; updatedAt: Date; messageCount: number };
const summary = (row: SummaryRow): AssistantConversationSummary => ({ ...row, updatedAt: row.updatedAt.toISOString() });

/**
 * M-EDIT-10 — Assistant conversations saved on the server. Private to their user: every query is
 * scoped to the caller's user and organization (BL-55), and another user's id reads as not found.
 */
@Injectable()
export class AssistantConversationsService {
  private scope(user: ConversationUser) { return { userId: user.id, organizationId: user.organizationId ?? null }; }

  private id(raw: string): string {
    const parsed = assistantConversationIdSchema.safeParse(raw);
    if (!parsed.success) throw new NotFoundException('Not found');
    return parsed.data;
  }

  async list(user: ConversationUser, designId?: string): Promise<AssistantConversationSummary[]> {
    const rows = await prisma.assistantConversation.findMany({
      where: { ...this.scope(user), ...(designId ? { designId } : {}) },
      orderBy: { updatedAt: 'desc' },
      take: LIST_LIMIT,
      select: SUMMARY,
    });
    return rows.map(summary);
  }

  async get(user: ConversationUser, rawId: string): Promise<AssistantConversationDetail> {
    const row = await prisma.assistantConversation.findFirst({ where: { id: this.id(rawId), ...this.scope(user) }, select: { ...SUMMARY, thread: true } });
    if (!row) throw new NotFoundException('Not found');
    return { ...summary(row), thread: row.thread as unknown as AssistantConversationDetail['thread'] };
  }

  /** Creates or replaces one conversation. The id is chosen by the client, so an id owned by anyone else is a 404. */
  async save(user: ConversationUser, rawId: string, body: unknown): Promise<AssistantConversationSummary> {
    const id = this.id(rawId);
    const parsed = assistantConversationSaveSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    if (Buffer.byteLength(JSON.stringify(parsed.data.thread)) > ASSISTANT_CONVERSATION_MAX_BYTES) throw new PayloadTooLargeException('Conversation is too long to save');
    const { title, thread } = parsed.data;
    const designId = parsed.data.designId ?? null;
    if (designId) {
      const design = await prisma.infographic.findFirst({ where: { id: designId, userId: user.id, aiModel: 'canvas-editor' }, select: { id: true } });
      if (!design) throw new NotFoundException('Not found');
    }
    const existing = await prisma.assistantConversation.findUnique({ where: { id }, select: { userId: true, organizationId: true } });
    const scope = this.scope(user);
    if (existing && (existing.userId !== scope.userId || existing.organizationId !== scope.organizationId)) throw new NotFoundException('Not found');
    const data = { title, thread: thread as object, messageCount: thread.messages.length, designId };
    const row = existing
      ? await prisma.assistantConversation.update({ where: { id }, data, select: SUMMARY })
      : await prisma.assistantConversation.create({ data: { id, ...scope, ...data }, select: SUMMARY });
    return summary(row);
  }

  async rename(user: ConversationUser, rawId: string, body: unknown): Promise<AssistantConversationSummary> {
    const parsed = assistantConversationRenameSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const result = await prisma.assistantConversation.updateMany({ where: { id: this.id(rawId), ...this.scope(user) }, data: { title: parsed.data.title } });
    if (result.count === 0) throw new NotFoundException('Not found');
    return this.get(user, rawId).then(({ thread: _thread, ...rest }) => rest);
  }

  async remove(user: ConversationUser, rawId: string): Promise<void> {
    const result = await prisma.assistantConversation.deleteMany({ where: { id: this.id(rawId), ...this.scope(user) } });
    if (result.count === 0) throw new NotFoundException('Not found');
  }
}
