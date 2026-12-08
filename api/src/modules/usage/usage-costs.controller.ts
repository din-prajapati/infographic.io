/**
 * US-PAY-123 — Admin-only cost aggregation endpoint.
 *
 * AC2: only user ids in OPS_ADMIN_USER_IDS get data; any other signed-in user gets 404;
 *      signed-out callers receive 401 from the JWT guard before reaching this code.
 *
 * AC7: responses contain ids, amounts and group names only — no emails, prompts or listing facts.
 */
import { BadRequestException, Controller, Get, Inject, NotFoundException, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { UsageCostsService, type GroupByOption } from './usage-costs.service';

type AuthedUser = { id: string };

function adminIds(): Set<string> {
  return new Set(
    (process.env.OPS_ADMIN_USER_IDS ?? '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean),
  );
}

@Controller('usage')
@UseGuards(AuthGuard('jwt'))
export class UsageCostsController {
  constructor(@Inject(UsageCostsService) private readonly costs: UsageCostsService) {}

  /**
   * GET /api/v1/usage/costs?from=YYYY-MM-DD&to=YYYY-MM-DD&groupBy=day|tier|action|plan
   *
   * Returns one object per group with calls, providerCalls, credits, providerCostUsd,
   * providerCostInr, costPerCreditInr; and revenueInr + marginPct for groupBy=plan.
   */
  @Get('costs')
  async getCosts(
    @Req() req: Request,
    @Query('from') from = '',
    @Query('to') to = '',
    @Query('groupBy') groupBy = 'day',
  ) {
    const user = req.user as AuthedUser;

    // 404 — the route is not revealed to non-admin signed-in users (AC2).
    if (!adminIds().has(user.id)) throw new NotFoundException();

    // A missing or malformed range is a 400, not a silent empty list (dates are UTC calendar days, `to` inclusive).
    const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
    if (!isDay(from) || !isDay(to) || from > to) {
      throw new BadRequestException({ code: 'invalid_range', message: 'from and to must be YYYY-MM-DD dates with from <= to' });
    }

    const validGroups: GroupByOption[] = ['day', 'tier', 'action', 'plan'];
    const resolvedGroupBy: GroupByOption = validGroups.includes(groupBy as GroupByOption)
      ? (groupBy as GroupByOption)
      : 'day';

    return this.costs.aggregate({ from, to, groupBy: resolvedGroupBy });
  }
}
