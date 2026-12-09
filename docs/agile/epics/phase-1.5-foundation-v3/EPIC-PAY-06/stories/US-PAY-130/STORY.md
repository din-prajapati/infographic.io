---
title: Story Card — US-PAY-130
type: story
tags: [orion, pay, m-pay-07, credits]
updated: 2026-12-09
---

# Story Card — US-PAY-130

> **Status:** ✅ Done (2026-12-09) — dashboard plans pending (HUMAN_TASKS #10)
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-07-credits-pricing-switch](../../milestones/M-PAY-07-credits-pricing-switch.md)
> **Linear:** —
> **Size:** M
> **Created:** 2026-12-09 | **Closed:** —

---

## Story

*As* an agent upgrading
*I want* to pay the new plan price plus GST and get a proper invoice
*So that* checkout matches the pricing page and the law.

**Title:** Razorpay plans and checkout — new plan ids, GST at checkout, annual plans behind a flag

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** `RAZORPAY_PLAN_KEYS` in `payments.service.ts` covers STARTER, SOLO, PRO, TEAM, AGENCY × monthly / annual with new env vars (`RAZORPAY_PLAN_STARTER_MONTHLY`, …); a missing id refuses checkout with 503 `plan_not_configured` (never falls back to an old plan).
- [x] **AC2 [currency-edge]:** The amount charged is the plan price + 18% GST, computed in paise as integers (₹1,499 → 176,882 paise); the subscription row stores base, GST and total separately; the webhook amount check (US-PAY-111) compares against the GST-inclusive total.
- [x] **AC3 [happy-path]:** The receipt email and payment history show base price, GST 18% and total, plus the business GSTIN from env `BUSINESS_GSTIN` (configuration, not code).
- [x] **AC4 [happy-path]:** Annual checkout is behind `ANNUAL_PLANS_ENABLED` (env, default false): when off, the API refuses `interval: 'annual'` with 400 `annual_unavailable` and the client hides the toggle; turning it on needs no code change.
- [x] **AC5 [security]:** The tier, interval and amount come from `PLAN_CONFIG` on the server; any amount or plan id sent by the client is ignored.
- [x] **AC6 [happy-path]:** `docs/agile/HUMAN_TASKS.md` lists the owner dashboard task: create the 10 Razorpay Plan objects at the GST-inclusive amounts and set their ids and `BUSINESS_GSTIN` in staging and production.

---

## Out of Scope

- Stripe / USD pricing
- Promo pricing (EPIC-PAY-05)
- Pricing page layout (US-PAY-131)

---

## Engineering / PR

- **Branch:** `feat/pay/m-07-credits-pricing-switch`
- **PR:** milestone PR (opens when M-PAY-07's Acceptance is complete; stacked on #116)
- **Primary files touched:**
  - `api/src/modules/payments/services/payments.service.ts` — see TASKS.md
  - `shared/schema.ts` — GST helper
  - `api/src/modules/email/templates/payment-receipt.template.ts` — see TASKS.md
  - `api/src/config/env.validation.ts` — optional env vars
  - `.env.example` — see TASKS.md
  - `docs/agile/HUMAN_TASKS.md` — see TASKS.md
  - `docs/agile/epics/phase-1.5-foundation-v3/EPIC-PAY-06/ENV.yaml` — see TASKS.md
  - `api/tests/payments/checkout-v2.spec.ts` — new
  - `api/tests/payments/payments.service.spec.ts` — contract change (TBC)

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root; EPIC-PAY-06 "Decisions taken" for every number.

Story: US-PAY-130 — Razorpay plans and checkout — new plan ids, GST at checkout, annual plans behind a flag

As an agent upgrading, I want to pay the new plan price plus GST and get a proper invoice so that checkout matches the pricing page and the law.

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
| TC-PAY-130-01 | Unit | P0 | STARTER monthly checkout charges 176,882 paise with the STARTER plan id | ✅ | pass |
| TC-PAY-130-02 | Unit | P0 | annual checkout with the flag off → 400 annual_unavailable | ✅ | pass |
| TC-PAY-130-03 | Unit | P0 | missing plan id → 503, never an old plan | ✅ | pass |
| TC-PAY-130-04 | Unit | P1 | receipt shows base, GST 18%, total and GSTIN | ✅ | pass |

---

## Definition of Done

- [x] All ACs checked ✅
- [x] All test cases run and recorded
- [x] Gate 1 passes
- [x] Gates 2/3/4 pass where they apply (annual-toggle e2e 3/3; real Razorpay charge is the owner's staging check)
- [x] [TASKS.md](./TASKS.md) task list fully checked
- [x] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

---

*Story created: 2026-12-09*
