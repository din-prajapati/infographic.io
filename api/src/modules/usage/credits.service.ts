import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { PLAN_CONFIG, effectivePlanTier, type PlanTier } from '@shared/schema';
import {
  QUALITY_TIERS, QUALITY_TIER_ENABLED, QUALITY_TIER_FROM_PLAN, QUALITY_TIER_TRIALS, tierInPlan,
  type QualityTier, type QualityTierAccess,
} from '@shared/quality';
import { prisma } from '../../database/prisma.client';
import { UsageLimitService } from '../infographics/services/usage-limit.service';

/** India has no daylight saving: IST = UTC+5:30 all year. */
const IST_OFFSET_MS = 330 * 60_000;
const ENTITLING = ['ACTIVE', 'PAST_DUE'];

export interface CreditCycle { start: Date; end: Date }
export interface CreditBalance {
  organizationId: string;
  planTier: string;
  granted: number;
  used: number;
  remaining: number;
  cycleStart: string;
  cycleEnd: string;
}

/** One paid action's charge (US-PAY-127). The key is the action's own idempotency key, so a retry never charges twice. */
export interface CreditCharge {
  organizationId: string | null | undefined;
  userId?: string | null;
  credits: number;
  actionId: string;
  tier?: string | null;
  idempotencyKey: string;
  /** The usage-ledger row this charge pays for, found by its unique (userId, source, idempotencyKey). */
  ledger?: { userId: string; source: string; idempotencyKey: string };
}

export class OutOfCreditsError extends HttpException {
  constructor(body: { remaining: number; needed: number; resetsAt: string }) {
    super({ code: 'out_of_credits', message: 'Not enough credits for this action.', ...body }, HttpStatus.PAYMENT_REQUIRED);
  }
}

/** US-PAY-128 AC3: the plan does not include this tier and no trial is left. */
export class TierNotInPlanError extends HttpException {
  constructor(tier: QualityTier) {
    super({ code: 'tier_not_in_plan', tier, message: 'This quality is not included in your plan.' }, HttpStatus.FORBIDDEN);
  }
}

/** Adds whole months in UTC, clamping the day (31 Jan + 1 month = 28/29 Feb). */
export function addMonthsUTC(date: Date, months: number): Date {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + months;
  const target = new Date(Date.UTC(y, m, 1, date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds()));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return target;
}

/** The IST calendar month containing `now`, as UTC instants. */
export function istMonth(now: Date): CreditCycle {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const start = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - IST_OFFSET_MS;
  const end = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 1) - IST_OFFSET_MS;
  return { start: new Date(start), end: new Date(end) };
}

/**
 * The monthly credit cycle for a subscription anchored at `anchor`: monthly plans use the billing month itself; annual
 * plans are cut into months from the same anchor, so credits refill monthly (EPIC-PAY-06: no rollover).
 */
export function monthlyCycle(anchor: Date, now: Date): CreditCycle {
  let start = anchor;
  if (now < anchor) return { start: anchor, end: addMonthsUTC(anchor, 1) };
  let months = (now.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + (now.getUTCMonth() - anchor.getUTCMonth());
  start = addMonthsUTC(anchor, months);
  if (start > now) { months -= 1; start = addMonthsUTC(anchor, months); }
  return { start, end: addMonthsUTC(anchor, months + 1) };
}

/**
 * US-PAY-126 (ADR-006) — the organization's credit balance.
 *
 * - One pool per organization; the cycle's grant is written lazily on the first read of a cycle (and from payment
 *   webhooks), idempotent on (org, grant, cycle, tier). An upgrade mid-cycle tops up the difference once; a downgrade
 *   never claws back (the lower grant applies next cycle).
 * - `assertCanSpend` refuses a short balance with 402 `out_of_credits` before any provider call, and holds an in-flight
 *   reservation so two actions can't both spend the last credits (released when the action is charged or fails).
 * - The organization always comes from the session; nothing here takes an organization id from a request body.
 */
@Injectable()
export class CreditsService {
  private readonly logger = new Logger(CreditsService.name);
  private readonly reserved = new Map<string, number>();
  /** US-PAY-128: trials held by requests still running, per `${org}:${tier}`, so two can't both take the last trial. */
  private readonly trialsHeld = new Map<string, number>();
  private readonly limits = new UsageLimitService();

  /** The current time; tests control it with fake timers. */
  protected clock(): Date { return new Date(); }

  /** The plan this organization may use now (entitlement checked the same way as the generate path) and its cycle. */
  async planAndCycle(organizationId: string): Promise<{ tier: PlanTier; cycle: CreditCycle }> {
    const effective = await this.limits.getEffectiveTier(organizationId);
    const tier = effectivePlanTier(((effective.planTier || 'FREE').toUpperCase() as PlanTier)) ;
    const now = this.clock();
    if (tier === 'FREE' || !(tier in PLAN_CONFIG)) return { tier: tier in PLAN_CONFIG ? tier : 'FREE', cycle: istMonth(now) };
    const sub = await prisma.subscription.findFirst({
      where: { organizationId, status: { in: ENTITLING as any } },
      orderBy: { createdAt: 'desc' },
      select: { currentPeriodStart: true },
    });
    // A manually provisioned paid organization (no subscription row) refills on the IST calendar month.
    return { tier, cycle: sub?.currentPeriodStart ? monthlyCycle(sub.currentPeriodStart, now) : istMonth(now) };
  }

  /** Writes this cycle's grant (or the upgrade top-up) once. Safe to call on every read and from webhooks. */
  async ensureGrant(organizationId: string): Promise<{ tier: PlanTier; cycle: CreditCycle }> {
    const { tier, cycle } = await this.planAndCycle(organizationId);
    const due = PLAN_CONFIG[tier].monthlyCredits;
    if (due < 0) return { tier, cycle }; // unlimited (API Enterprise): nothing to grant
    const granted = await prisma.creditEntry.aggregate({
      where: { organizationId, kind: 'grant', cycleStart: cycle.start },
      _sum: { credits: true },
    });
    const missing = due - (granted._sum.credits ?? 0);
    if (missing > 0) {
      await prisma.creditEntry.createMany({
        data: [{ organizationId, kind: 'grant', credits: missing, tier, cycleStart: cycle.start, idempotencyKey: `grant:${cycle.start.toISOString()}:${tier}` }],
        skipDuplicates: true,
      });
    }
    return { tier, cycle };
  }

  async balance(organizationId: string): Promise<CreditBalance> {
    const { tier, cycle } = await this.ensureGrant(organizationId);
    const entries = await prisma.creditEntry.groupBy({
      by: ['kind'],
      where: { organizationId, cycleStart: cycle.start },
      _sum: { credits: true },
    });
    const sum = (kind: string) => entries.find(e => e.kind === kind)?._sum.credits ?? 0;
    const unlimited = PLAN_CONFIG[tier].monthlyCredits < 0;
    const granted = unlimited ? -1 : sum('grant');
    const used = -(sum('charge') + sum('refund'));
    const remaining = unlimited ? -1 : Math.max(0, granted - used);
    return { organizationId, planTier: tier, granted, used: Math.max(0, used), remaining, cycleStart: cycle.start.toISOString(), cycleEnd: cycle.end.toISOString() };
  }

  /**
   * Refuses a short balance (402 `out_of_credits`, with `resetsAt` = the next refill) before any provider call. Returns
   * a release function for the in-flight reservation; call it once the action is charged or has failed.
   */
  async assertCanSpend(organizationId: string, credits: number): Promise<() => void> {
    const balance = await this.balance(organizationId);
    if (balance.remaining === -1 || credits <= 0) return () => undefined;
    const held = this.reserved.get(organizationId) ?? 0;
    const available = balance.remaining - held;
    if (available < credits) {
      throw new OutOfCreditsError({ remaining: Math.max(0, available), needed: credits, resetsAt: balance.cycleEnd });
    }
    this.reserved.set(organizationId, held + credits);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const left = (this.reserved.get(organizationId) ?? credits) - credits;
      if (left > 0) this.reserved.set(organizationId, left); else this.reserved.delete(organizationId);
    };
  }

  /**
   * US-PAY-127 — writes one `charge` entry for a successful action. Idempotent on (org, charge, key). Never throws: the
   * action already succeeded, so a failed write is logged as `credit_charge_failed` (ids only) for reconciliation.
   * Resolves true when the charge exists afterwards (or nothing was due).
   */
  async charge(c: CreditCharge): Promise<boolean> {
    if (!c.organizationId || !(c.credits > 0)) return true;
    try {
      const { cycle } = await this.planAndCycle(c.organizationId);
      const ledgerRow = c.ledger
        ? await prisma.usageLedger.findUnique({
          where: { userId_source_idempotencyKey: c.ledger },
          select: { id: true },
        }).catch(() => null)
        : null;
      await prisma.creditEntry.createMany({
        data: [{
          organizationId: c.organizationId,
          userId: c.userId ?? null,
          kind: 'charge',
          credits: -Math.round(c.credits),
          actionId: c.actionId,
          tier: c.tier ?? null,
          usageLedgerId: ledgerRow?.id ?? null,
          cycleStart: cycle.start,
          idempotencyKey: c.idempotencyKey,
        }],
        skipDuplicates: true,
      });
      return true;
    } catch (err) {
      this.logger.error(JSON.stringify({
        msg: 'credit_charge_failed', organizationId: c.organizationId, userId: c.userId ?? null, actionId: c.actionId,
        credits: c.credits, idempotencyKey: c.idempotencyKey, error: (err as Error)?.name ?? 'Error',
      }));
      return false;
    }
  }

  /**
   * US-PAY-127 AC2 — gives back a charge that was written before the action's outcome was known. Writes one `refund`
   * of the charged amount, in the charge's own cycle, only if that charge exists; idempotent on the same key.
   */
  async refund(organizationId: string | null | undefined, idempotencyKey: string): Promise<boolean> {
    if (!organizationId) return true;
    try {
      const charged = await prisma.creditEntry.findUnique({
        where: { organizationId_kind_idempotencyKey: { organizationId, kind: 'charge', idempotencyKey } },
      });
      if (!charged) return true;
      await prisma.creditEntry.createMany({
        data: [{
          organizationId, userId: charged.userId, kind: 'refund', credits: -charged.credits, actionId: charged.actionId,
          tier: charged.tier, usageLedgerId: charged.usageLedgerId, cycleStart: charged.cycleStart, idempotencyKey,
        }],
        skipDuplicates: true,
      });
      return true;
    } catch (err) {
      this.logger.error(JSON.stringify({ msg: 'credit_refund_failed', organizationId, idempotencyKey, error: (err as Error)?.name ?? 'Error' }));
      return false;
    }
  }

  /**
   * US-PAY-128 — what each tier means for this organization now: on sale, included in the plan, or trials left.
   * Trials are counted from `trial` credit entries: per account (ever) or per credit month.
   */
  async tierAccess(organizationId: string): Promise<QualityTierAccess[]> {
    const { tier: plan, cycle } = await this.planAndCycle(organizationId);
    return Promise.all(QUALITY_TIERS.filter(t => QUALITY_TIER_ENABLED[t]).map(async t => {
      const allowed = tierInPlan(t, plan);
      return { tier: t, allowed, trialsLeft: allowed ? 0 : await this.trialsLeft(organizationId, t, plan, cycle.start), fromPlan: QUALITY_TIER_FROM_PLAN[t] };
    }));
  }

  private async trialsLeft(organizationId: string, tier: QualityTier, plan: string, cycleStart: Date): Promise<number> {
    const trial = QUALITY_TIER_TRIALS[tier][plan];
    if (!trial) return 0;
    const used = await prisma.creditEntry.count({
      where: { organizationId, kind: 'trial', tier, ...(trial.per === 'month' ? { cycleStart } : {}) },
    });
    return Math.max(0, trial.count - used - (this.trialsHeld.get(`${organizationId}:${tier}`) ?? 0));
  }

  /**
   * US-PAY-128 AC3 — refuses a tier that is off, or not in the plan with no trial left (403 `tier_not_in_plan`), before
   * any provider call. A trial use is held in memory until the request ends; `trial` tells the caller to record it
   * (with `recordTrial`) once the design exists, so a failed generation does not use up the trial.
   */
  async assertTierAccess(organizationId: string, tier: QualityTier): Promise<{ trial: boolean; release: () => void }> {
    if (!QUALITY_TIER_ENABLED[tier]) throw new TierNotInPlanError(tier);
    const { tier: plan, cycle } = await this.planAndCycle(organizationId);
    if (tierInPlan(tier, plan)) return { trial: false, release: () => undefined };
    if ((await this.trialsLeft(organizationId, tier, plan, cycle.start)) <= 0) throw new TierNotInPlanError(tier);
    const key = `${organizationId}:${tier}`;
    this.trialsHeld.set(key, (this.trialsHeld.get(key) ?? 0) + 1);
    let released = false;
    return {
      trial: true,
      release: () => {
        if (released) return;
        released = true;
        const left = (this.trialsHeld.get(key) ?? 1) - 1;
        if (left > 0) this.trialsHeld.set(key, left); else this.trialsHeld.delete(key);
      },
    };
  }

  /** US-PAY-128 AC4 — one `trial` entry (0 credits) per design made on a trial; idempotent on the design id. */
  async recordTrial(organizationId: string | null | undefined, userId: string | null | undefined, tier: string, idempotencyKey: string): Promise<void> {
    if (!organizationId) return;
    try {
      const { cycle } = await this.planAndCycle(organizationId);
      await prisma.creditEntry.createMany({
        data: [{ organizationId, userId: userId ?? null, kind: 'trial', credits: 0, tier, cycleStart: cycle.start, idempotencyKey }],
        skipDuplicates: true,
      });
    } catch (err) {
      this.logger.error(JSON.stringify({ msg: 'credit_trial_failed', organizationId, tier, idempotencyKey, error: (err as Error)?.name ?? 'Error' }));
    }
  }

  /** Grants for an organization after a payment webhook; logs and swallows errors (the next read grants lazily). */
  async grantAfterPayment(organizationId: string | null | undefined): Promise<void> {
    if (!organizationId) return;
    try {
      await this.ensureGrant(organizationId);
    } catch (err) {
      this.logger.warn(JSON.stringify({ msg: 'credit_grant_failed', organizationId, error: (err as Error)?.name ?? 'Error' }));
    }
  }
}
