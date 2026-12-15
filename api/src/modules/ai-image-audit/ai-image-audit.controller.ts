import { BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, HttpStatus, Inject, Param, Post, Req, UseGuards } from '@nestjs/common';
import { aiImagePolicyFor } from '@shared/ai-image-policy';
import { prisma } from '../../database/prisma.client';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { AiImageAuditService, type AiImageAuditEventInput } from './ai-image-audit.service';

const EXPORT_FORMATS = ['png', 'jpg', 'pdf'] as const;
const CLIENT_EVENT_ID = /^[A-Za-z0-9:_-]{1,100}$/;

/**
 * US-EDIT-066 — the events the editor may record: label removed or restored, and each export with the label state at
 * that moment. `acknowledged` is server-only (written by the generation that asked for it). Exact shapes; anything
 * else is 400.
 */
export function parseClientAuditEvent(body: unknown): AiImageAuditEventInput {
  const b = (body && typeof body === 'object' && !Array.isArray(body) ? body : {}) as Record<string, unknown>;
  const fail = () => { throw new BadRequestException({ code: 'bad_event', message: 'Invalid label event.' }); };
  const allowed = b.type === 'exported' ? ['type', 'labelOn', 'clientEventId', 'format', 'provenance'] : ['type', 'labelOn', 'clientEventId'];
  if (Object.keys(b).some(key => !allowed.includes(key))) fail();
  if (typeof b.clientEventId !== 'string' || !CLIENT_EVENT_ID.test(b.clientEventId)) fail();
  const clientEventId = b.clientEventId as string;
  if (b.type === 'label-removed' && b.labelOn === false) return { type: 'label-removed', labelOn: false, clientEventId };
  if (b.type === 'label-restored' && b.labelOn === true) return { type: 'label-restored', labelOn: true, clientEventId };
  // US-EDIT-072 AC4 — `provenance: 'xmp'` when the file carried the provenance metadata; nothing else is accepted.
  if (b.type === 'exported' && typeof b.labelOn === 'boolean' && EXPORT_FORMATS.includes(b.format as (typeof EXPORT_FORMATS)[number])
    && (b.provenance === undefined || b.provenance === 'xmp')) {
    return { type: 'exported', labelOn: b.labelOn, clientEventId, meta: { format: b.format as string, ...(b.provenance === 'xmp' ? { provenance: 'xmp' } : {}) } };
  }
  return fail();
}

/** US-EDIT-065 AC6 — internal read of one AI image audit record. Organization-scoped; anything else is 404. No UI. */
@ApiTags('ai-image-audits')
@Controller('ai-image-audits')
@UseGuards(AuthGuard('jwt'))
export class AiImageAuditController {
  constructor(@Inject(AiImageAuditService) private readonly audits: AiImageAuditService) {}

  private caller(req: Request) {
    const user = req.user as { id: string; organizationId?: string | null };
    return { id: user.id, organizationId: user.organizationId ?? null };
  }

  @Get(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Read one AI image audit record (internal)' })
  read(@Param('id') id: string, @Req() req: Request) {
    return this.audits.read(this.caller(req), String(id).slice(0, 64));
  }

  /** US-EDIT-066 AC3/AC5 — append a label or export event to the caller's own audit (404 otherwise). Idempotent. */
  @Post(':id/events')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Record a label change or an export on an AI image audit' })
  async recordEvent(@Param('id') id: string, @Body() body: unknown, @Req() req: Request): Promise<{ stored: boolean }> {
    const event = parseClientAuditEvent(body);
    const caller = this.caller(req);
    const audit = await this.audits.read(caller, String(id).slice(0, 64));
    // US-EDIT-069 — where the market locks labels, removing one is refused here, not only hidden in the editor.
    if (event.type === 'label-removed') {
      const org = await prisma.organization.findUnique({ where: { id: audit.organizationId }, select: { country: true, region: true } });
      if (aiImagePolicyFor(org?.country, org?.region).labelLocked) throw new ForbiddenException({ code: 'label_locked', message: 'Labels are required in your market.' });
    }
    return { stored: await this.audits.record(audit.id, event) };
  }
}
