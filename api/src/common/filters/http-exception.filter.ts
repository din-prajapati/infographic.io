import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

/**
 * Catches all exceptions. For non-HttpException (e.g. from Prisma, Razorpay),
 * Nest's default filter returns 500 "Internal server error" and hides the real message.
 * This filter returns the actual error message so clients and logs see the cause.
 */
/**
 * US-PAY-121 — the few extra fields a typed error may carry to the client, by name. The fair-use 429s
 * (`daily_limit`, `burst_limit`) need them for the editor's limit message (US-PAY-122): without them the client
 * cannot say when free actions come back. Only numbers and strings, only these names — never arbitrary payloads.
 */
const PASSTHROUGH_FIELDS = ['limit', 'used', 'remaining', 'resetsAt', 'retryAfterSeconds'] as const;
function pickDetails(res: Record<string, unknown>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const key of PASSTHROUGH_FIELDS) {
    const value = res[key];
    if (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))) out[key] = value;
  }
  return out;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    // Use duck typing to detect HttpException (avoids instanceof issues with multiple module instances)
    const isHttpException = exception instanceof HttpException ||
      (exception !== null && typeof exception === 'object' &&
       typeof (exception as any).getStatus === 'function' &&
       typeof (exception as any).getResponse === 'function');

    const status = isHttpException
      ? (exception as HttpException).getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string;
    // US-LAUNCH-014 T5b — a thrower-supplied typed code (e.g. EMAIL_NOT_VERIFIED,
    // BETA_MODE_ACTIVE) used to be discarded here, so clients could only match on
    // the status + message text. Passed through when present; never invented.
    let code: string | undefined;
    let details: Record<string, string | number> = {};
    if (isHttpException) {
      const res = (exception as HttpException).getResponse();
      message = typeof res === 'object' && res !== null && 'message' in res
        ? (Array.isArray((res as any).message) ? (res as any).message[0] : (res as any).message)
        : String(res);
      if (typeof res === 'object' && res !== null && typeof (res as any).code === 'string') {
        code = (res as any).code;
        details = pickDetails(res as Record<string, unknown>);
      }
    } else {
      message = exception instanceof Error
        ? exception.message
        : this.stringifyUnknownException(exception);
      this.logger.error(
        `Unhandled exception: ${message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(status).json({
      statusCode: status,
      message: message || 'Internal server error',
      ...(code ? { code, ...details } : {}),
    });
  }

  /** Razorpay SDK and some clients throw plain objects — avoid "[object Object]" in logs and API responses. */
  private stringifyUnknownException(exception: unknown): string {
    if (exception == null) return String(exception);
    if (typeof exception === 'string') return exception;
    if (typeof exception !== 'object') return String(exception);
    const rec = exception as Record<string, unknown>;
    const inner = rec.error as Record<string, unknown> | undefined;
    const fromInner =
      typeof inner?.description === 'string' ? inner.description : '';
    const fromMsg = typeof rec.message === 'string' ? rec.message : '';
    if (fromInner) return fromInner;
    if (fromMsg) return fromMsg;
    try {
      return JSON.stringify(exception);
    } catch {
      return String(exception);
    }
  }
}
