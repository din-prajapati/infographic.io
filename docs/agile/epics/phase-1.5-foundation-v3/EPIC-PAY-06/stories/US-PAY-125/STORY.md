---
title: Story Card — US-PAY-125
type: story
tags: [orion, pay, m-pay-07, credits]
updated: 2026-12-09
---

# Story Card — US-PAY-125

> **Status:** 🔲 Not Started
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-07-credits-pricing-switch](../../milestones/M-PAY-07-credits-pricing-switch.md)
> **Linear:** —
> **Size:** M
> **Created:** 2026-12-09 | **Closed:** —

---

## Story

*As* the owner of Buildographic
*I want* the agreed plans — credits, prices, annual prices and seats — to be the one plan definition the product reads
*So that* every other part of the switch (balance, checkout, pricing page, seats) uses the same numbers.

**Title:** Plans v2 in PLAN_CONFIG — credits, prices, seats, Starter, Brokerage retired

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `PLAN_CONFIG` in `shared/schema.ts` holds, per tier: FREE ₹0 / 30 credits / 1 seat; STARTER ₹1,499 / ₹14,399 annual / 100 / 1; SOLO ₹2,999 / ₹28,799 / 250 / 1; PRO ₹5,999 / ₹57,599 / 550 / 1; TEAM ₹11,999 / ₹1,15,199 / 950 shared / 5; AGENCY ₹24,999 / ₹2,39,999 / 2,000 shared / 10 — as a new `monthlyCredits` field; prices in integer rupees, before GST.
- [ ] **AC2 [happy-path]:** A new `STARTER` tier exists in `PlanTier`, `planTierEnum` and the zod plan enum in `shared/schema.ts`, and every exhaustive `Record<PlanTier, …>` in `api/src` and `client/src` compiles with it.
- [ ] **AC3 [happy-path]:** `features` copy per tier says "≈ N designs" from credits (`designsWorth`-style, N = credits ÷ 10) and lists watermark-free export on paid tiers; no tier still says "AI Marketing Designs/month".
- [ ] **AC4 [edge-case]:** `BROKERAGE` stays in the type (old rows still parse) but is not sellable: `isSellableTier('BROKERAGE')` is false, checkout refuses it with 400 `plan_retired`, and an organization still on BROKERAGE is treated as AGENCY for limits and credits.
- [ ] **AC5 [happy-path]:** Seats come from `userLimit` as today (`users.service.ts`): TEAM 5, AGENCY 10 (was unlimited); a test pins both.
- [ ] **AC6 [security]:** The legacy `limit` (designs per month) and `editableLimit` fields are removed or marked deprecated and no longer read by enforcement code (US-PAY-126 replaces them); a unit test proves no API code path reads `PLAN_CONFIG[t].limit` for quota.

---

## Out of Scope

- Credit balances, grants and charging (US-PAY-126 / 127)
- Razorpay plan ids and checkout (US-PAY-130)
- The pricing page (US-PAY-131)
- API tiers (API_STARTER / GROWTH / ENTERPRISE) — unchanged

---

## Engineering / PR

- **Branch:** `feat/pay/m-07-credits-pricing-switch`
- **PR:** milestone PR (opens when M-PAY-07's Acceptance is complete; stacked on #116)
- **Primary files touched:**
  - `shared/schema.ts` — plans, STARTER, features, sellable
  - `shared/credits.ts` — designs-worth helper reused
  - `api/src/modules/users/users.service.ts` — seat limits (verify only)
  - `api/src/modules/payments/services/payments.service.ts` — refuse retired tier
  - `api/src/modules/infographics/services/usage-limit.service.ts` — BROKERAGE → AGENCY
  - `client/src/features/settings/billingFormat.ts` — client tier labels gain STARTER
  - `api/tests/payments/plan-config-v2.spec.ts` — new

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root; EPIC-PAY-06 "Decisions taken" for every number.

Story: US-PAY-125 — Plans v2 in PLAN_CONFIG — credits, prices, seats, Starter, Brokerage retired

As the owner of Buildographic, I want the agreed plans — credits, prices, annual prices and seats — to be the one plan definition the product reads so that every other part of the switch (balance, checkout, pricing page, seats) uses the same numbers.

Acceptance Criteria: see STORY.md. Out of Scope: see STORY.md.
Files: see TASKS.md "File → Task Map" — touch nothing else (the CI scope check enforces it).

Rules:
- Prisma is canonical; direct Prisma via `import { prisma } from '../../database/prisma.client'`. Wouter only.
- Money in integer rupees / paise; never floats for amounts.
- Ids and amounts only in rows and logs; never prompt text or listing facts; never a model or provider name to the client.
- Never weaken or skip failing tests; when a contract changes, say so in a comment in the test.
- Run Gate 1 before declaring done.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PAY-125-01 | Unit | P0 | PLAN_CONFIG matches the agreed table for every tier (credits, price, annual, seats) | 🔲 | |
| TC-PAY-125-02 | Unit | P0 | checkout for BROKERAGE → 400 plan_retired; an org on BROKERAGE gets AGENCY limits | 🔲 | |
| TC-PAY-125-03 | Unit | P1 | no feature string says "AI Marketing Designs/month" | 🔲 | |

---

## Definition of Done

- [ ] All ACs checked ✅
- [ ] All test cases run and recorded
- [ ] Gate 1 passes
- [ ] Gates 2/3/4 pass where they apply
- [ ] [TASKS.md](./TASKS.md) task list fully checked
- [ ] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

---

*Story created: 2026-12-09*
