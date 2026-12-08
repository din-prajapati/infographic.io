/**
 * US-PAY-123 — Daily cost and margin alert job.
 *
 * Runs at 11:43 UTC (03:43 AM Pacific) — outside 06:00–09:00 Pacific, not at :00 or :30.
 * Evaluates the trailing 7 days.  Thresholds decided 2026-12-08:
 *   - tier costPerCreditInr > 2.30 (Standard on V4 Default, expected ~₹2.00)
 *   - average cost of free Assistant calls > ₹0.15
 *   - paid plan marginPct < 80 %
 *
 * Each alert = one structured warn log + one Sentry.captureMessage at warning level.
 * No alert when every value is within threshold (AC5).
 * Plans with no paying orgs: revenueInr 0, marginPct null, no margin alert (AC6).
 * Logs contain ids, amounts and group names only — no emails or listing facts (AC7).
 */
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import * as Sentry from '@sentry/nestjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../../database/prisma.client';
import { PLAN_CONFIG, type PlanTier } from '@shared/schema';

const COST_PER_CREDIT_THRESHOLD_INR  = 2.30;
const FREE_ASSISTANT_AVG_THRESHOLD_INR = 0.15;
const MARGIN_THRESHOLD_PCT = 80;

@Injectable()
export class CostAlertsService {
  private readonly logger = new Logger(CostAlertsService.name);

  private get usdInrRate(): number {
    const raw = process.env.USD_INR_RATE;
    const parsed = raw ? parseFloat(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 85;
  }

  /** 11:43 UTC = 03:43 AM Pacific Standard (UTC-8) — safely outside 06:00–09:00 Pacific. */
  @Cron('43 11 * * *')
  async runAlerts(): Promise<void> {
    const to = new Date();
    const from = new Date(to.getTime() - 7 * 86_400_000);

    await Promise.all([
      this.checkTierCostPerCredit(from, to),
      this.checkFreeAssistantAvgCost(from, to),
      this.checkPlanMargins(from, to),
    ]);
  }

  /** Alert when any tier's costPerCreditInr exceeds the threshold. */
  private async checkTierCostPerCredit(from: Date, to: Date): Promise<void> {
    const rows = await prisma.$queryRaw<Array<{ tier: string; providerCostUsd: number; credits: bigint }>>(
      Prisma.sql`
        SELECT
          COALESCE(tier, 'unknown')             AS tier,
          COALESCE(SUM("providerCostUsd"), 0.0) AS "providerCostUsd",
          COALESCE(SUM(credits), 0)::bigint     AS credits
        FROM "UsageLedger"
        WHERE "createdAt" >= ${from}
          AND "createdAt" <  ${to}
        GROUP BY tier
      `,
    );

    const rate = this.usdInrRate;
    for (const row of rows) {
      const credits = Number(row.credits);
      if (credits <= 0) continue;
      const costPerCreditInr = (Number(row.providerCostUsd) * rate) / credits;
      if (costPerCreditInr > COST_PER_CREDIT_THRESHOLD_INR) {
        this.fireAlert('tier_cost_per_credit', row.tier, costPerCreditInr, COST_PER_CREDIT_THRESHOLD_INR);
      }
    }
  }

  /** Alert when average cost of free-tier Assistant calls exceeds the threshold. */
  private async checkFreeAssistantAvgCost(from: Date, to: Date): Promise<void> {
    const rows = await prisma.$queryRaw<Array<{ count: bigint; providerCostUsd: number }>>(
      Prisma.sql`
        SELECT
          COUNT(*)::bigint                      AS count,
          COALESCE(SUM("providerCostUsd"), 0.0) AS "providerCostUsd"
        FROM "UsageLedger"
        WHERE source          = 'assistant'
          AND credits         = 0
          AND "providerCalled" = true
          AND "createdAt"     >= ${from}
          AND "createdAt"     <  ${to}
      `,
    );

    const row = rows[0];
    if (!row) return;
    const count = Number(row.count);
    if (count === 0) return;

    const avgCostInr = (Number(row.providerCostUsd) * this.usdInrRate) / count;
    if (avgCostInr > FREE_ASSISTANT_AVG_THRESHOLD_INR) {
      this.fireAlert('free_assistant_avg_cost', 'assistant:credits=0', avgCostInr, FREE_ASSISTANT_AVG_THRESHOLD_INR);
    }
  }

  /** Alert when any paid plan's margin falls below the threshold. Plans with no paying orgs are skipped. */
  private async checkPlanMargins(from: Date, to: Date): Promise<void> {
    const costRows = await prisma.$queryRaw<Array<{ planTier: string; providerCostUsd: number }>>(
      Prisma.sql`
        SELECT
          COALESCE(UPPER(o."planTier"), 'FREE') AS "planTier",
          COALESCE(SUM(ul."providerCostUsd"), 0.0) AS "providerCostUsd"
        FROM "UsageLedger" ul
        LEFT JOIN "Organization" o ON ul."organizationId" = o.id
        WHERE ul."createdAt" >= ${from}
          AND ul."createdAt" <  ${to}
        GROUP BY UPPER(o."planTier")
      `,
    );

    const orgCountRows = await prisma.$queryRaw<Array<{ planTier: string; count: bigint }>>(
      Prisma.sql`
        SELECT UPPER("planTier") AS "planTier", COUNT(*)::int AS count
        FROM "Organization"
        WHERE "planTier"             IS NOT NULL
          AND UPPER("planTier")      != 'FREE'
          AND "activeSubscriptionId" IS NOT NULL
        GROUP BY UPPER("planTier")
      `,
    );

    const orgCountMap = new Map<string, number>(
      orgCountRows.map(r => [r.planTier, Number(r.count)]),
    );

    const rate     = this.usdInrRate;
    const numDays  = 7;

    for (const row of costRows) {
      const planTier = (row.planTier ?? 'FREE').toUpperCase() as PlanTier;
      if (planTier === 'FREE') continue;

      const orgCount = orgCountMap.get(planTier) ?? 0;
      if (orgCount === 0) continue; // AC6: no alert for plans with no paying orgs

      const planCfg = PLAN_CONFIG[planTier];
      if (!planCfg || planCfg.price <= 0) continue;

      const revenueInr     = planCfg.price * orgCount * (numDays / 30);
      const providerCostInr = Number(row.providerCostUsd) * rate;
      const marginPct       = ((revenueInr - providerCostInr) / revenueInr) * 100;

      if (marginPct < MARGIN_THRESHOLD_PCT) {
        this.fireAlert('plan_margin_low', planTier, marginPct, MARGIN_THRESHOLD_PCT);
      }
    }
  }

  private fireAlert(alert: string, group: string, value: number, threshold: number): void {
    this.logger.warn(JSON.stringify({ msg: 'cost_alert', alert, group, value, threshold }));
    Sentry.captureMessage(`cost_alert: ${alert} — ${group}`, 'warning');
  }
}
