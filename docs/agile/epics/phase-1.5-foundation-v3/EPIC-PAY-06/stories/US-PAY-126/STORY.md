---
title: Story Card — US-PAY-126
type: story
tags: [orion, pay, m-pay-07, credits]
updated: 2026-12-09
---

# Story Card — US-PAY-126

> **Status:** ✅ Done (2026-12-09)
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-07-credits-pricing-switch](../../milestones/M-PAY-07-credits-pricing-switch.md)
> **Linear:** —
> **Size:** M
> **Created:** 2026-12-09 | **Closed:** —

---

## Story

*As* an agent on a paid plan
*I want* one credit balance for my organization that refills each billing month
*So that* I always know what I can still make, and my team shares one pool.

**Title:** Credit balance — monthly grants per organization, balance from credit entries, short balance refused

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** A new Prisma model `CreditEntry` in `api/prisma/schema.prisma` (append-only): `id`, `createdAt`, `organizationId`, `userId?`, `kind` (`grant` | `charge` | `refund` | `trial`), `credits` (signed: grant +, charge −, refund +), `actionId?`, `tier?`, `usageLedgerId?`, `cycleStart`, `idempotencyKey`; unique on (`organizationId`, `kind`, `idempotencyKey`); indexed on (`organizationId`, `cycleStart`).
- [x] **AC2 [happy-path]:** `CreditsService.balance(orgId)` in `api/src/modules/usage/credits.service.ts` returns `{ granted, used, remaining, cycleStart, cycleEnd }` for the current cycle only — no rollover. The cycle is the subscription's billing month (monthly for annual plans too); Free's cycle is the calendar month (IST).
- [x] **AC3 [happy-path]:** The cycle's grant (`PLAN_CONFIG[tier].monthlyCredits`) is written lazily on the first balance read of a cycle, idempotent on (`org`, `grant`, `cycleStart`), and on `subscription.charged` / activation webhooks; a plan change mid-cycle grants the difference once (upgrade) and never claws back (downgrade applies next cycle).
- [x] **AC4 [error-path]:** `CreditsService.assertCanSpend(orgId, credits)` throws 402 `{ code: 'out_of_credits', remaining, needed, resetsAt }` when the balance is short; the generation path calls it before any provider call, replacing `UsageLimitService.assertCanGenerate*`'s design count.
- [x] **AC5 [happy-path]:** `GET /api/v1/usage/credits` returns the balance for the signed-in user's organization (401 signed out); the old `GET /infographics/generations/usage/quota` returns the same numbers mapped to its old shape so older clients keep working until US-PAY-129.
- [x] **AC6 [concurrent]:** Two paid actions started together cannot both pass on the last credits: the check holds an in-flight reservation (same pattern as `FairUseService`) released when the action is charged or fails.
- [x] **AC7 [security]:** Organization comes from the session, never the request body; another organization's balance is never readable.

---

## Out of Scope

- Writing charges and refunds for each action (US-PAY-127)
- UI wording (US-PAY-129)
- Top-up packs (out of epic)
- Backfilling credits for past months

---

## Engineering / PR

- **Branch:** `feat/pay/m-07-credits-pricing-switch`
- **PR:** milestone PR (opens when M-PAY-07's Acceptance is complete; stacked on #116)
- **Primary files touched:**
  - `api/prisma/schema.prisma` — CreditEntry
  - `api/src/modules/usage/credits.service.ts` — new
  - `api/src/modules/usage/usage.module.ts` — see TASKS.md
  - `api/src/modules/usage/credits.controller.ts` — new
  - `api/src/modules/payments/services/payments.service.ts` — grant on webhooks
  - `api/src/modules/infographics/services/usage-limit.service.ts` — credits replace design count
  - `api/src/modules/infographics/services/generations.service.ts` — assertCanSpend before provider
  - `api/src/modules/infographics/controllers/generations.controller.ts` — old quota shape
  - `api/tests/usage/credits.service.spec.ts` — new
  - `api/tests/usage/credits.controller.spec.ts` — new
  - `api/tests/infographics/usage-limit.service.spec.ts` — contract change

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root; EPIC-PAY-06 "Decisions taken" for every number.

Story: US-PAY-126 — Credit balance — monthly grants per organization, balance from credit entries, short balance refused

As an agent on a paid plan, I want one credit balance for my organization that refills each billing month so that I always know what I can still make, and my team shares one pool.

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
| TC-PAY-126-01 | Unit | P0 | first read of a cycle writes one grant; a second read writes none | ✅ | pass |
| TC-PAY-126-02 | Unit | P0 | balance 5, action needing 10 → 402 out_of_credits with resetsAt | ✅ | pass |
| TC-PAY-126-03 | Unit | P0 | upgrade mid-cycle grants the difference once; downgrade waits for next cycle | ✅ | pass |
| TC-PAY-126-04 | Unit | P1 | two actions on the last 10 credits → only one passes | ✅ | pass |
| TC-PAY-126-05 | Unit | P1 | annual plan grants monthly, not yearly | ✅ | pass |

---

## Definition of Done

- [x] All ACs checked ✅
- [x] All test cases run and recorded
- [x] Gate 1 passes
- [x] Gates 2/3/4 pass where they apply (no UI or e2e change in this story)
- [x] [TASKS.md](./TASKS.md) task list fully checked
- [ ] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

---

*Story created: 2026-12-09*
