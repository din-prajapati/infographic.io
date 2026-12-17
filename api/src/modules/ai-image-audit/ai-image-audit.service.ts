import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TERMS_VERSION } from '@shared/terms';
import { prisma } from '../../database/prisma.client';

/**
 * US-EDIT-065 (ADR-007 §4.1, §4.5) — the audit record for AI image runs.
 *
 * One `AiImageAudit` per run (unique on runId + kind) holding the agent's structured answers, their optional note and
 * the Terms version; `AiImageAuditEvent` rows append what happened next (acknowledged, label removed or restored,
 * exported). Nothing here updates or deletes: only the retention job and the user-delete cascade remove rows.
 * Kept apart from the usage ledger (ADR-006 rule 5). Logs carry ids only — never answers or note text.
 */
export const AI_IMAGE_KINDS = ['generated-property', 'background', 'photo-action', 'restyle'] as const;
export type AiImageKind = (typeof AI_IMAGE_KINDS)[number];
export const AI_IMAGE_AUDIT_EVENT_TYPES = ['acknowledged', 'label-removed', 'label-restored', 'exported'] as const;
export type AiImageAuditEventType = (typeof AI_IMAGE_AUDIT_EVENT_TYPES)[number];
export const AI_IMAGE_AUDIT_NOTE_MAX = 300;

export interface AiImageRun {
  userId: string;
  organizationId: string;
  runId: string;
  kind: AiImageKind;
  designId?: string | null;
  propertyId?: string | null;
}

export interface AiImageAuditEventInput {
  type: AiImageAuditEventType;
  labelOn: boolean;
  /** Caller-chosen id that makes a retried event a no-op (e.g. the run id for `acknowledged`, an export id). */
  clientEventId: string;
  /** Ids and enums only (export format, label kind). Never free text. */
  meta?: Record<string, string | number | boolean | null>;
}

export interface AiImageAuditCaller { id: string; organizationId?: string | null }

@Injectable()
export class AiImageAuditService {
  private readonly logger = new Logger(AiImageAuditService.name);

  /** Opens the audit for a run, or returns the existing one for the same (runId, kind). */
  async open(run: AiImageRun, answers: Prisma.InputJsonValue, note?: string | null): Promise<{ id: string }> {
    if (!AI_IMAGE_KINDS.includes(run.kind)) throw new Error('ai_image_audit_bad_kind');
    const trimmed = typeof note === 'string' ? note.trim().slice(0, AI_IMAGE_AUDIT_NOTE_MAX) : '';
    await prisma.aiImageAudit.createMany({
      data: [{
        userId: run.userId,
        organizationId: run.organizationId,
        designId: run.designId ?? null,
        propertyId: run.propertyId ?? null,
        runId: run.runId,
        kind: run.kind,
        answers,
        note: trimmed || null,
        termsVersion: TERMS_VERSION,
      }],
      skipDuplicates: true,
    });
    const row = await prisma.aiImageAudit.findUnique({ where: { runId_kind: { runId: run.runId, kind: run.kind } }, select: { id: true } });
    if (!row) throw new Error('ai_image_audit_open_failed');
    this.logger.log(JSON.stringify({ msg: 'ai_image_audit_opened', auditId: row.id, runId: run.runId, kind: run.kind, noteChars: trimmed.length }));
    return { id: row.id };
  }

  /** Appends one event. Idempotent on (auditId, type, clientEventId): resolves false when it was already stored. */
  async record(auditId: string, event: AiImageAuditEventInput): Promise<boolean> {
    if (!AI_IMAGE_AUDIT_EVENT_TYPES.includes(event.type)) throw new Error('ai_image_audit_bad_event');
    if (!event.clientEventId) throw new Error('ai_image_audit_missing_client_event_id');
    const { count } = await prisma.aiImageAuditEvent.createMany({
      data: [{
        auditId,
        type: event.type,
        labelOn: event.labelOn,
        clientEventId: event.clientEventId.slice(0, 100),
        ...(event.meta ? { meta: event.meta } : {}),
      }],
      skipDuplicates: true,
    });
    this.logger.log(JSON.stringify({ msg: 'ai_image_audit_event', auditId, type: event.type, labelOn: event.labelOn, stored: count > 0 }));
    return count > 0;
  }

  /** Whether the label is on now: the labelOn of the latest event; on when nothing has been recorded yet. */
  async labelState(auditId: string): Promise<{ labelOn: boolean }> {
    const latest = await prisma.aiImageAuditEvent.findFirst({
      where: { auditId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { labelOn: true },
    });
    return { labelOn: latest ? latest.labelOn : true };
  }

  /**
   * AC6 — read one audit with its events. Scoped to the caller's organization and to the agent who made the run:
   * there is no organization-admin role in the schema yet (open point raised on US-EDIT-065). Anything else is 404.
   */
  async read(caller: AiImageAuditCaller, id: string) {
    if (!caller.organizationId) throw new NotFoundException('Not found');
    const row = await prisma.aiImageAudit.findFirst({
      where: { id, organizationId: caller.organizationId, userId: caller.id },
      include: { events: { orderBy: { createdAt: 'asc' }, select: { type: true, labelOn: true, meta: true, createdAt: true } } },
    });
    if (!row) throw new NotFoundException('Not found');
    return row;
  }
}
