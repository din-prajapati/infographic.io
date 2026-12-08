---
title: Story Card — US-PAY-123
type: story
tags: [orion, pay, monitoring, margin, alerts, usage-ledger]
updated: 2026-12-08
---

# Story Card — US-PAY-123

> **Status:** ✅ Done (milestone branch) — awaiting the M-PAY-06 milestone PR
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-06-usage-ledger-fair-use](../../milestones/M-PAY-06-usage-ledger-fair-use.md)
> **Linear:** —
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** —

---

## Story

*As* the owner of Buildographic
*I want* credits used, provider cost and margin readable per day, tier, action and plan, with alerts when costs drift
*So that* the week-6 pricing review runs on measured numbers, and I know within a day when a model needs swapping.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** `GET /api/v1/usage/costs?from=YYYY-MM-DD&to=YYYY-MM-DD&groupBy=day|tier|action|plan`
      (new `UsageCostsController` in `api/src/modules/usage/`) returns, per group: `calls`, `providerCalls`,
      `credits`, `providerCostUsd`, `providerCostInr`, `costPerCreditInr` and, for `groupBy=plan`, `revenueInr`
      (plan monthly price from `PLAN_CONFIG` × active paying organizations on that plan, pro-rated to the period) and
      `marginPct`.
- [x] **AC2 [security]:** The endpoint is available only to user ids listed in the new env var `OPS_ADMIN_USER_IDS`
      (comma-separated); any other signed-in user gets 404 (the route is not revealed), a signed-out caller 401.
- [x] **AC3 [happy-path]:** INR figures use `USD_INR_RATE` (env, default 85). Both new variables are added to
      `docs/agile/epics/phase-1.5-foundation-v3/EPIC-PAY-06/ENV.yaml` and `.env.example` (no real values).
- [x] **AC4 [happy-path]:** A daily job (`@Cron`, outside 06:00–09:00 PT) in `api/src/modules/usage/cost-alerts.service.ts`
      evaluates the trailing 7 days and raises an alert when: any tier's `costPerCreditInr` > 2.30 (revised 2026-12-08
      with Standard on V4 Default, expected ~₹2.00); the average cost of
      free Assistant calls (`credits = 0`, `providerCalled = true`) > ₹0.15; any paid plan's `marginPct` < 80.
- [x] **AC5 [happy-path]:** Each alert is one structured `warn` log (`msg: 'cost_alert'`, `alert`, `group`, `value`,
      `threshold`) and one `Sentry.captureMessage` at warning level; no alert when every value is within threshold.
- [x] **AC6 [edge-case]:** Groups with no rows return zeros, not errors; a plan with no paying organizations returns
      `revenueInr: 0` and `marginPct: null` and raises no margin alert.
- [x] **AC7 [security]:** Responses and alert logs contain ids, amounts and group names only — no user emails, prompts
      or listing facts.

---

## Out of Scope

- An admin page or dashboard UI (endpoint and alerts only in this milestone)
- Changing prices or credit costs automatically when an alert fires
- Exporting to a BI tool or spreadsheet
- Per-customer cost views

---

## Engineering / PR

- **Branch:** `feat/pay/m-06-usage-ledger-fair-use`
- **PR:** milestone PR
- **Primary files touched:**
  - `api/src/modules/usage/usage-costs.service.ts`, `usage-costs.controller.ts` — new
  - `api/src/modules/usage/cost-alerts.service.ts` — new (daily cron)
  - `api/src/modules/usage/usage.module.ts` — register them
  - `docs/agile/epics/phase-1.5-foundation-v3/EPIC-PAY-06/ENV.yaml`, `.env.example` — `OPS_ADMIN_USER_IDS`, `USD_INR_RATE`
  - `api/tests/usage/usage-costs.service.spec.ts`, `cost-alerts.service.spec.ts`, controller spec — tests

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root.

Story: US-PAY-123 — Cost and margin monitoring with alerts

As the owner, I want credits, provider cost and margin per day, tier, action and plan, with alerts when costs drift, so
that the week-6 pricing review runs on measured numbers.

Acceptance Criteria: see STORY.md AC1–AC7. Depends on US-PAY-117, 118, 120.
Out of Scope: see STORY.md.
Primary files: see STORY.md — touch nothing else.

Rules:
- Aggregate in the database (Prisma groupBy / raw SQL with parameters), not in memory over all rows.
- Endpoint gated by OPS_ADMIN_USER_IDS; 404 for anyone else.
- ScheduleModule is already registered; pick a cron minute that is not :00 or :30.
- Ids and amounts only in responses and logs.
- Run Gate 1 before declaring done.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PAY-123-01 | Unit | P0 | Given ledger rows across two tiers, `groupBy=tier` returns credits, cost and cost per credit per tier | ✅ | |
| TC-PAY-123-02 | Unit | P0 | Given a non-admin user, the endpoint returns 404; an admin gets 200 | ✅ | |
| TC-PAY-123-03 | Unit | P0 | Given standard-tier cost of ₹2.40 per credit over 7 days, the job logs one `cost_alert` and calls Sentry once | ✅ | |
| TC-PAY-123-04 | Unit | P0 | Given all values within thresholds, no alert is raised | ✅ | |
| TC-PAY-123-05 | Unit | P1 | Given a plan with no paying organizations, `marginPct` is null and no margin alert fires | ✅ | |
| TC-PAY-123-06 | Unit | P1 | Given free-call average ₹0.20, the free-action alert fires | ✅ | |

---

## Definition of Done

- [x] All ACs checked ✅
- [x] All test cases run and recorded
- [x] Gate 1 passes
- [ ] Gate 4 passes (backend)
- [x] [TASKS.md](./TASKS.md) task list fully checked
- [x] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

### 2026-12-08 — reviewed and squash-merged into the milestone branch
- Merged from `feat/pay/us-pay-123-cost-monitoring`; resolved a conflict in `usage.module.ts` with US-PAY-121's
  `FairUseService`. Review fix: a missing, malformed or reversed `from` / `to` now returns 400 `invalid_range` to an
  admin instead of an empty list (non-admins still get 404 first). Backend suite 101 files / 1,470 tests green.

### 2026-12-08 — US-PAY-123 implementation complete (pre-PR)
- **Files touched:** `api/src/modules/usage/usage-costs.service.ts`, `usage-costs.controller.ts`, `cost-alerts.service.ts`, `usage.module.ts`, `api/src/config/env.validation.ts`, `docs/agile/epics/phase-1.5-foundation-v3/EPIC-PAY-06/ENV.yaml`, `.env.example`, `api/tests/usage/usage-costs.service.spec.ts`, `cost-alerts.service.spec.ts`, `usage-costs.controller.spec.ts`
- **ACs covered:** AC1, AC2, AC3, AC4, AC5, AC6, AC7 (all covered by unit tests)
- **Commits:** 6 on branch `feat/pay/us-pay-123-cost-monitoring`
- **Notes:** Revenue for `groupBy=plan` is computed as `PLAN_CONFIG[tier].price × activePayingOrgCount × (numDays / 30)`. "Active paying" means `activeSubscriptionId IS NOT NULL AND UPPER(planTier) != 'FREE'`. Organization.planTier can be mixed-case in the DB (lowercase default 'free' from Prisma schema; uppercase 'SOLO'/'TEAM' set by webhook). All SQL normalises via `UPPER()` to match PLAN_CONFIG keys. The cron runs at `43 11 * * *` (11:43 UTC = 03:43 AM Pacific Standard, safely outside 06:00–09:00 Pacific). Gate 4 (integration) deferred to `/test-story`.

---

*Story created: 2026-12-08*
