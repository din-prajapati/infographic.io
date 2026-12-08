import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { FAIR_USE } from '@shared/credits';
import { prisma } from '../../database/prisma.client';

/** India has no daylight saving: the fair-use day always starts at 00:00 IST = 18:30 UTC the day before. */
const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
const MINUTE_MS = 60_000;

export interface FairUseUser { id: string; organizationId?: string | null; planTier?: string | null }
export interface FairUseStatus { limit: number; used: number; remaining: number; resetsAt: string }

/** Start of today and of tomorrow in IST, as UTC instants. */
export function istDay(now: Date = new Date()): { start: Date; next: Date } {
  const start = Math.floor((now.getTime() + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
  return { start: new Date(start), next: new Date(start + DAY_MS) };
}

/** No organization, no plan or the FREE plan → the Free cap; any other plan → the paid cap. */
export function dailyLimitFor(user: FairUseUser): number {
  const tier = (user.planTier ?? '').toUpperCase();
  return !user.organizationId || !tier || tier === 'FREE' ? FAIR_USE.freePlanDaily : FAIR_USE.paidPlanDaily;
}

export class FairUseLimitError extends HttpException {
  constructor(body: Record<string, unknown>) { super(body, HttpStatus.TOO_MANY_REQUESTS); }
}

/**
 * US-PAY-121 (ADR-006 rule 10) — fair-use caps on free AI actions.
 *
 * - Daily: today's ledger rows for the user with source `assistant`, credits 0 and providerCalled true, plus the free
 *   runs this process has admitted that have not finished yet (so N asks started together count as N).
 * - Burst: run starts per user in the last 60 s, free or paid (in memory, per process).
 * Fails open: if the ledger can't be read, the run proceeds and `fair_use_check_failed` is logged (ids only).
 */
@Injectable()
export class FairUseService {
  private readonly logger = new Logger(FairUseService.name);
  private readonly inFlight = new Map<string, number>();
  private readonly starts = new Map<string, number[]>();

  /** The current time; tests control it with fake timers. */
  protected clock(): Date { return new Date(); }

  /** Today's count and limit for the user, for `GET /assistant/fair-use` and the check below. */
  async status(user: FairUseUser): Promise<FairUseStatus> {
    const { start, next } = istDay(this.clock());
    const counted = await prisma.usageLedger.count({
      where: { userId: user.id, source: 'assistant', credits: 0, providerCalled: true, createdAt: { gte: start, lt: next } },
    });
    const limit = dailyLimitFor(user);
    const used = counted + (this.inFlight.get(user.id) ?? 0);
    return { limit, used, remaining: Math.max(0, limit - used), resetsAt: next.toISOString() };
  }

  /**
   * Call before any model call. Throws 429 `burst_limit` or (for a free run) `daily_limit`. Returns a release function
   * to call when the run finishes, whatever its outcome; the ledger row the run writes then takes over the count.
   */
  async admit(user: FairUseUser, free: boolean): Promise<() => void> {
    this.checkBurst(user.id);
    if (!free) return () => undefined;
    let status: FairUseStatus;
    try {
      status = await this.status(user);
    } catch (err) {
      this.logger.warn(JSON.stringify({ msg: 'fair_use_check_failed', userId: user.id, error: (err as Error)?.name ?? 'Error' }));
      return () => undefined;
    }
    if (status.remaining <= 0) {
      throw new FairUseLimitError({ code: 'daily_limit', limit: status.limit, used: status.used, resetsAt: status.resetsAt });
    }
    this.inFlight.set(user.id, (this.inFlight.get(user.id) ?? 0) + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const left = (this.inFlight.get(user.id) ?? 1) - 1;
      if (left > 0) this.inFlight.set(user.id, left); else this.inFlight.delete(user.id);
    };
  }

  private checkBurst(userId: string): void {
    const now = this.clock().getTime();
    const recent = (this.starts.get(userId) ?? []).filter(at => now - at < MINUTE_MS);
    if (recent.length >= FAIR_USE.burstPerMinute) {
      this.starts.set(userId, recent);
      const retryAfterSeconds = Math.max(1, Math.ceil((recent[0] + MINUTE_MS - now) / 1000));
      throw new FairUseLimitError({ code: 'burst_limit', retryAfterSeconds });
    }
    recent.push(now);
    this.starts.set(userId, recent);
  }
}
