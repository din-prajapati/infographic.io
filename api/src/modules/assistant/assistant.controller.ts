import { BadRequestException, Body, Controller, HttpCode, HttpStatus, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { assistantRunRequestSchema } from '@shared/assistant';
import { AssistantService } from './assistant.service';
import { AssistantFeedbackService } from './assistant-feedback.service';

type AuthedUser = { id: string; organizationId?: string | null; organization?: { planTier?: string | null } | null };

@ApiTags('assistant')
@Controller('assistant')
// The rate limit is enforced by the global ProxyAwareThrottlerGuard (APP_GUARD); adding it here would count each request twice.
@UseGuards(AuthGuard('jwt'))
export class AssistantController {
  constructor(
    @Inject(AssistantService) private readonly assistant: AssistantService,
    @Inject(AssistantFeedbackService) private readonly feedback: AssistantFeedbackService,
  ) {}

  /** Thumbs up / down on one of the caller's own runs (M-EDIT-10). 404 for any run that is not theirs. */
  @Post('feedback')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Rate one Assistant run' })
  async rate(@Req() req: Request, @Body() body: unknown) {
    const authed = req.user as AuthedUser;
    return this.feedback.submit({ id: authed.id, organizationId: authed.organizationId ?? null }, body);
  }

  /**
   * SSE stream of AssistantEvent frames. Validation, auth (401), rate limit (429) and ownership (404)
   * all fail before the first header is written.
   */
  @Post('runs')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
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
