import { BadRequestException, Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Optional, Param, Patch, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { assistantRunRequestSchema } from '@shared/assistant';
import { AssistantService } from './assistant.service';
import { AssistantFeedbackService } from './assistant-feedback.service';
import { AssistantConversationsService } from './assistant-conversations.service';
import { SKILLS, summarizeSkill } from '@shared/skills';
import { FairUseService, type FairUseStatus } from '../usage/fair-use.service';

const queryText = (value: unknown): string | undefined => (typeof value === 'string' && value ? value.slice(0, 100) : undefined);

type AuthedUser = { id: string; organizationId?: string | null; organization?: { planTier?: string | null } | null };

@ApiTags('assistant')
@Controller('assistant')
// The rate limit is enforced by the global ProxyAwareThrottlerGuard (APP_GUARD); adding it here would count each request twice.
@UseGuards(AuthGuard('jwt'))
export class AssistantController {
  constructor(
    @Inject(AssistantService) private readonly assistant: AssistantService,
    @Inject(AssistantFeedbackService) private readonly feedback: AssistantFeedbackService,
    @Inject(AssistantConversationsService) private readonly conversations: AssistantConversationsService,
    // Optional with a default, like AssistantService's usage services: in the app the global UsageModule's single
    // instance is injected here and in AssistantService, so the endpoint sees the same in-flight count as the runs.
    @Optional() @Inject(FairUseService) private readonly fairUse: FairUseService = new FairUseService(),
  ) {}

  private caller(req: Request) {
    const authed = req.user as AuthedUser;
    return { id: authed.id, organizationId: authed.organizationId ?? null };
  }

  /** US-PAY-121: today's free AI actions for the signed-in user — `{ limit, used, remaining, resetsAt }` (IST day). */
  @Get('fair-use')
  @ApiOperation({ summary: "Today's free AI action count and limit for the signed-in user" })
  fairUseStatus(@Req() req: Request): Promise<FairUseStatus> {
    const authed = req.user as AuthedUser;
    return this.fairUse.status({ id: authed.id, organizationId: authed.organizationId ?? null, planTier: authed.organization?.planTier ?? null });
  }

  /** Skills Phase A: the built-in skills for the / menu. Action args stay on the server. */
  @Get('skills')
  @ApiOperation({ summary: 'List Assistant skills' })
  listSkills() {
    return SKILLS.map(summarizeSkill);
  }

  /** The caller's saved conversations, newest first; filtered to one design when designId is given. Panel by default. */
  @Get('conversations')
  @ApiOperation({ summary: 'List saved Assistant conversations' })
  listConversations(@Req() req: Request, @Query('designId') designId?: string, @Query('surface') surface?: string) {
    return this.conversations.list(this.caller(req), queryText(designId), queryText(surface));
  }

  /** M-EDIT-12 (ADR-005): create a panel conversation or an Ask with its anchor. Idempotent on the client id. */
  @Post('conversations')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Create an Assistant conversation or Ask' })
  createConversation(@Req() req: Request, @Body() body: unknown) {
    return this.conversations.create(this.caller(req), body);
  }

  /** M-EDIT-12 (ADR-005): append one message. Idempotent on the message id. */
  @Post('conversations/:id/messages')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @ApiOperation({ summary: 'Append one message to an Assistant conversation' })
  appendMessage(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.conversations.appendMessage(this.caller(req), id, body);
  }

  /** M-EDIT-12 (ADR-005): Ask → Assistant panel handoff. Nothing is re-run or charged. */
  @Post('conversations/:id/continue')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Continue an Ask in an Assistant panel conversation' })
  continueConversation(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.conversations.continueInPanel(this.caller(req), id, body);
  }

  /** US-EDIT-055: record a quick-edit preset that ran in the browser, when it is kept or discarded. */
  @Post('runs/local')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Record a quick-edit preset that ran in the browser' })
  recordLocalRun(@Req() req: Request, @Body() body: unknown) {
    return this.conversations.recordLocalRun(this.caller(req), body);
  }

  /** US-EDIT-055: kept or discarded, for one of the caller's quick-edit runs. */
  @Patch('runs/:id')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Record whether a quick edit was kept or discarded' })
  decideRun(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.conversations.decideRun(this.caller(req), id, body);
  }

  /** M-EDIT-12 (ADR-005): the caller's runs on one design, for Quick edits in History. */
  @Get('runs')
  @ApiOperation({ summary: 'List the caller runs on one design' })
  listRuns(@Req() req: Request, @Query('designId') designId?: string, @Query('surface') surface?: string) {
    return this.conversations.listRuns(this.caller(req), queryText(designId), queryText(surface));
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Read one saved Assistant conversation' })
  getConversation(@Req() req: Request, @Param('id') id: string) {
    return this.conversations.get(this.caller(req), id);
  }

  @Put('conversations/:id')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Create or replace one saved Assistant conversation' })
  saveConversation(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.conversations.save(this.caller(req), id, body);
  }

  @Patch('conversations/:id')
  @ApiOperation({ summary: 'Update the title, status, current message or Ask anchor of one conversation' })
  patchConversation(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.conversations.patch(this.caller(req), id, body);
  }

  @Delete('conversations/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete one saved Assistant conversation' })
  async deleteConversation(@Req() req: Request, @Param('id') id: string): Promise<{ deleted: true }> {
    await this.conversations.remove(this.caller(req), id);
    return { deleted: true };
  }

  /** Thumbs up / down on one of the caller's own runs (M-EDIT-10). 404 for any run that is not theirs. */
  @Post('feedback')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Rate one Assistant run' })
  async rate(@Req() req: Request, @Body() body: unknown) {
    return this.feedback.submit(this.caller(req), body);
  }

  /**
   * SSE stream of AssistantEvent frames. Validation, auth (401), rate limit (429) and ownership (404)
   * all fail before the first header is written.
   */
  @Post('runs')
  @HttpCode(HttpStatus.OK)
  // US-PAY-121: the per-USER burst limit (20 a minute, 429 `burst_limit`) lives in FairUseService. This per-IP limit is
  // only an abuse backstop, raised so several agents behind one office IP never hit it before their own limit.
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Run one Assistant request as a server-sent event stream' })
  async run(@Req() req: Request, @Res() res: Response, @Body() body: unknown): Promise<void> {
    const parsed = assistantRunRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    const authed = req.user as AuthedUser;
    const user = {
      id: authed.id,
      organizationId: authed.organizationId ?? null,
      planTier: authed.organization?.planTier ?? undefined,
    };

    const controller = new AbortController();
    let closed = false;
    const onClose = () => {
      if (closed || res.writableEnded) return;
      // Node >= 16 emits req 'close' as soon as the body has been read; only a destroyed socket is a disconnect.
      if (req.socket && !req.socket.destroyed) return;
      closed = true;
      controller.abort();
    };
    req.on('close', onClose);
    if (typeof res.on === 'function') res.on('close', onClose);

    try {
      const events = await this.assistant.run({ user, body: parsed.data, signal: controller.signal });

      res.status?.(HttpStatus.OK);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      for await (const event of events) {
        if (closed) break;
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    } finally {
      req.off?.('close', onClose);
      if (typeof res.off === 'function') res.off('close', onClose);
    }

    if (!closed) res.end();
  }
}
