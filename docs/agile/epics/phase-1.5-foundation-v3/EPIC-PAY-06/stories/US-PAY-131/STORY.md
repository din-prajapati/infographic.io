---
title: Story Card — US-PAY-131
type: story
tags: [orion, pay, m-pay-07, credits]
updated: 2026-12-09
---

# Story Card — US-PAY-131

> **Status:** ✅ Done (2026-12-10)
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-07-credits-pricing-switch](../../milestones/M-PAY-07-credits-pricing-switch.md)
> **Linear:** —
> **Size:** S
> **Created:** 2026-12-09 | **Closed:** —

---

## Story

*As* an agent comparing plans
*I want* a pricing page that shows what each plan really gives me
*So that* I can pick the plan that fits how many listings I post.

**Title:** Pricing page v2 — six plans, "≈ N designs", tiers, "+18% GST", launch pricing

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** `client/src/pages/PricingPage.tsx` shows Free, Starter, Solo, Pro, Team, Agency with price, "+18% GST", credits and "≈ N designs", seats, free AI actions a day, quality tiers and watermark-free export; Brokerage is gone.
- [x] **AC2 [happy-path]:** A "Launch pricing" label and the terms line ("Models and credit costs may change with 30 days' notice; credits already granted for a month are kept; we use third-party AI models") are shown.
- [x] **AC3 [happy-path]:** The monthly / annual toggle is shown only when the server reports annual plans enabled; annual prices come from `PLAN_CONFIG`, never computed.
- [x] **AC4 [happy-path]:** Team and Agency are labelled "seats + shared pool"; Ultra is not shown while it is off.
- [x] **AC5 [null-input]:** The page renders at 375px and 1440px in light and dark without overflow (Gate 2).

---

## Out of Scope

- Checkout flow changes (US-PAY-130)
- Marketing landing page
- Competitor comparison copy

---

## Engineering / PR

- **Branch:** `feat/pay/m-07-credits-pricing-switch`
- **PR:** milestone PR (opens when M-PAY-07's Acceptance is complete; stacked on #116)
- **Primary files touched:**
  - `client/src/pages/PricingPage.tsx` — see TASKS.md
  - `client/src/pages/__tests__/PricingPage.spec.tsx` — contract change
  - `e2e/platform/pricing-v2.spec.ts` — new (TBC path)

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root; EPIC-PAY-06 "Decisions taken" for every number.

Story: US-PAY-131 — Pricing page v2 — six plans, "≈ N designs", tiers, "+18% GST", launch pricing

As an agent comparing plans, I want a pricing page that shows what each plan really gives me so that I can pick the plan that fits how many listings I post.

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
| TC-PAY-131-01 | Unit (client) | P0 | six plans render with credits, ≈ designs and +18% GST; no Brokerage | ✅ | pass |
| TC-PAY-131-02 | Unit (client) | P1 | annual toggle hidden when disabled | ✅ | pass |
| TC-PAY-131-03 | Manual → E2E | P1 | 375 / 1440 px, light and dark | ✅ | automated in pricing-v2.spec.ts (no overflow; screenshots reviewed) |

---

## Definition of Done

- [x] All ACs checked ✅
- [x] All test cases run and recorded
- [x] Gate 1 passes
- [x] Gates 2/3/4 pass where they apply (Gate 2: pricing-v2 e2e at 375 / 1440 px, light and dark)
- [x] [TASKS.md](./TASKS.md) task list fully checked
- [x] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

---

*Story created: 2026-12-09*
