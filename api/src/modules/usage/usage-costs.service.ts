/**
 * US-PAY-123 — Cost and margin aggregation service.
 *
 * Aggregates UsageLedger rows in the database (raw parameterised SQL) by day, tier,
 * action or plan.  INR figures use USD_INR_RATE from env (default 85).
 * Rows and results contain ids, amounts and group names only — never prompt text,
 * emails or listing facts.
 */
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { prisma } from '../../database/prisma.client';
import { PLAN_CONFIG, type PlanTier } from '@shared/schema';

export type GroupByOption = 'day' | 'tier' | 'action' | 'plan';

export interface CostResult {
  group: string;
  calls: number;
  providerCalls: number;
  credits: number;
  providerCostUsd: number;
  providerCostInr: number;
  costPerCreditInr: number;
  revenueInr?: number;
  marginPct?: number | null;
}

interface RawRow {
  group: string | null;
  calls: bigint;
  providerCalls: bigint;
  credits: bigint;
  providerCostUsd: number;
}

@Injectable()
export class UsageCostsService {
  private get usdInrRate(): number {
    const raw = process.env.USD_INR_RATE;
    const parsed = raw ? parseFloat(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 85;
  }

  async aggregate(params: { from: string; to: string; groupBy: GroupByOption }): Promise<CostResult[]> {
    const { from, to, groupBy } = params;

    // from/to are YYYY-MM-DD; treat both as UTC dates. upper bound is exclusive.
    const fromDate = new Date(`${from}T00:00:00.000Z`);
    const toDate = new Date(`${to}T00:00:00.000Z`);
    toDate.setUTCDate(toDate.getUTCDate() + 1);

    if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime())) return [];

    const rate = this.usdInrRate;

    if (groupBy === 'plan') {
      return this.aggregateByPlan(fromDate, toDate, rate, from, to);
    }
    return this.aggregateByField(fromDate, toDate, groupBy, rate);
  }

  private async aggregateByField(
    fromDate: Date,
    toDate: Date,
    groupBy: 'day' | 'tier' | 'action',
    rate: number,
  ): Promise<CostResult[]> {
    // Build the grouping expression as a SQL fragment so it is never a bind parameter.
    let groupExpr: Prisma.Sql;
    switch (groupBy) {
      case 'day':
        groupExpr = Prisma.sql`DATE(ul."createdAt")`;
        break;
      case 'tier':
        groupExpr = Prisma.sql`COALESCE(ul.tier, 'unknown')`;
        break;
      case 'action':
        groupExpr = Prisma.sql`COALESCE(ul."actionId", 'unknown')`;
        break;
    }

    const rows = await prisma.$queryRaw<RawRow[]>(
      Prisma.sql`
        SELECT
          (${groupExpr})::text                                                 AS "group",
          COUNT(*)::int                                                        AS calls,
          SUM(CASE WHEN ul."providerCalled" THEN 1 ELSE 0 END)::int           AS "providerCalls",
          COALESCE(SUM(ul.credits), 0)::bigint                                AS credits,
          COALESCE(SUM(ul."providerCostUsd"), 0.0)                            AS "providerCostUsd"
        FROM "UsageLedger" ul
        WHERE ul."createdAt" >= ${fromDate}
          AND ul."createdAt" <  ${toDate}
        GROUP BY ${groupExpr}
        ORDER BY "group"
      `,
    );

    return rows.map(row => this.toResult(row, rate));
  }

  private async aggregateByPlan(
    fromDate: Date,
    toDate: Date,
    rate: number,
    from: string,
    to: string,
  ): Promise<CostResult[]> {
    // Join with Organization to get the plan tier; normalise to UPPER to match PLAN_CONFIG keys.
    const rows = await prisma.$queryRaw<RawRow[]>(
      Prisma.sql`
        SELECT
          COALESCE(UPPER(o."planTier"), 'FREE')::text                         AS "group",
          COUNT(*)::int                                                        AS calls,
          SUM(CASE WHEN ul."providerCalled" THEN 1 ELSE 0 END)::int           AS "providerCalls",
          COALESCE(SUM(ul.credits), 0)::bigint                                AS credits,
          COALESCE(SUM(ul."providerCostUsd"), 0.0)                            AS "providerCostUsd"
        FROM "UsageLedger" ul
        LEFT JOIN "Organization" o ON ul."organizationId" = o.id
        WHERE ul."createdAt" >= ${fromDate}
          AND ul."createdAt" <  ${toDate}
        GROUP BY UPPER(o."planTier")
        ORDER BY "group"
      `,
    );

    // Count active paying orgs per plan (current snapshot — normalised UPPER to match PLAN_CONFIG).
    const orgCountRows = await prisma.$queryRaw<Array<{ planTier: string; count: bigint }>>(
      Prisma.sql`
        SELECT UPPER("planTier") AS "planTier", COUNT(*)::int AS count
        FROM "Organization"
        WHERE "planTier"              IS NOT NULL
          AND UPPER("planTier")       != 'FREE'
          AND "activeSubscriptionId"  IS NOT NULL
        GROUP BY UPPER("planTier")
      `,
    );

    const orgCountMap = new Map<string, number>(
      orgCountRows.map(r => [r.planTier, Number(r.count)]),
    );

    // Pro-rate: numDays = calendar days between from and to (inclusive).
    const fromD = new Date(`${from}T00:00:00.000Z`);
    const toD   = new Date(`${to}T00:00:00.000Z`);
    const numDays = Math.round((toD.getTime() - fromD.getTime()) / 86_400_000) + 1;

    return rows.map(row => {
      const base      = this.toResult(row, rate);
      const planTier  = (row.group ?? 'FREE').toUpperCase() as PlanTier;
      const planCfg   = PLAN_CONFIG[planTier];
      const orgCount  = orgCountMap.get(planTier) ?? 0;

      // AC6: plan with no paying orgs → revenueInr 0, marginPct null, no alert.
      if (!planCfg || planCfg.price <= 0 || orgCount === 0) {
        return { ...base, revenueInr: 0, marginPct: null };
      }

      const revenueInr = Math.round(planCfg.price * orgCount * (numDays / 30) * 100) / 100;
      const marginPct  = revenueInr > 0
        ? Math.round(((revenueInr - base.providerCostInr) / revenueInr) * 10_000) / 100
        : null;

      return { ...base, revenueInr, marginPct };
    });
  }

  private toResult(row: RawRow, rate: number): CostResult {
    const calls          = Number(row.calls);
    const providerCalls  = Number(row.providerCalls);
    const credits        = Number(row.credits);
    const providerCostUsd = Number(row.providerCostUsd) || 0;
    const providerCostInr = providerCostUsd * rate;
    const costPerCreditInr = credits > 0 ? providerCostInr / credits : 0;

    return {
      group: row.group ?? 'unknown',
      calls,
      providerCalls,
      credits,
      providerCostUsd,
      providerCostInr,
      costPerCreditInr,
    };
  }
}
