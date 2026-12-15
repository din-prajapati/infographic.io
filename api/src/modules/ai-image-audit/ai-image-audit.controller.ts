import { Controller, Get, Inject, Param, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { AiImageAuditService } from './ai-image-audit.service';

/** US-EDIT-065 AC6 — internal read of one AI image audit record. Organization-scoped; anything else is 404. No UI. */
@ApiTags('ai-image-audits')
@Controller('ai-image-audits')
@UseGuards(AuthGuard('jwt'))
export class AiImageAuditController {
  constructor(@Inject(AiImageAuditService) private readonly audits: AiImageAuditService) {}

  @Get(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Read one AI image audit record (internal)' })
  read(@Param('id') id: string, @Req() req: Request) {
    const user = req.user as { id: string; organizationId?: string | null };
    return this.audits.read({ id: user.id, organizationId: user.organizationId ?? null }, String(id).slice(0, 64));
  }
}
