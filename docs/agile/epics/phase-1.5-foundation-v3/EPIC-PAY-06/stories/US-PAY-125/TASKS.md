---
title: PR Task List — US-PAY-125
type: tasks
tags: [orion, pay, m-pay-07]
updated: 2026-12-09
---

# PR Task List — US-PAY-125

> **Story:** [STORY.md](./STORY.md)
> **Milestone branch:** `feat/pay/m-07-credits-pricing-switch`
> **PR:** milestone PR (see .orion/rules/AGILE.md §"Git Standards")
> **Linear:** —

---

## Four Pillars Pre-flight

- [x] **Brain** — STORY.md is filled: ACs written, out-of-scope listed, AI Implementation Prompt ready
- [x] **Muscle** — This TASKS.md has T1..Tn + exact test commands
- [x] **Map** — [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd) exists for this epic
- [x] **Env** — [ENV.yaml](../../ENV.yaml) loaded (paths not guessed)

---

## PR Scope Summary

**One-liner:** Plans v2 in PLAN_CONFIG — credits, prices, seats, Starter, Brokerage retired

```
{type}(pay): T{n} <summary> — M-PAY-07
```

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `shared/schema.ts` | T1, T2, T3, T4, T6 | AC1–AC4, AC6 | plans, STARTER, features, sellable |
| `shared/credits.ts` | T3 | AC3 | designs-worth helper reused |
| `api/src/modules/users/users.service.ts` | T5 | AC5 | seat limits (verify only) |
| `api/src/modules/payments/services/payments.service.ts` | T4 | AC4 | refuse retired tier |
| `api/src/modules/infographics/services/usage-limit.service.ts` | T4 | AC4 | BROKERAGE → AGENCY |
| `client/src/features/settings/billingFormat.ts` | T2 | AC2 | client tier labels gain STARTER |
| `server/payments/services/subscription.service.ts` | T2 | AC2 | legacy Express plan-id map gains STARTER |
| `api/prisma/schema.prisma` | T2 | AC2 | `PlanTier` enum gains STARTER (additive, db push) |
| `api/tests/payments/plan-user-limits.spec.ts` | T7 | AC5, AC6 | contract change |
| `api/tests/payments/plan-availability.spec.ts` | T7 | AC4 | contract change |
| `api/tests/payments/payments.service.spec.ts` | T7 | AC1 | contract change |
| `api/tests/payments/subscription-reconciliation.spec.ts` | T7 | AC6 | contract change |
| `api/tests/infographics/usage-limit.service.spec.ts` | T7 | AC4, AC6 | contract change |
| `client/src/lib/__tests__/planConfig.spec.ts` | T7 | AC1 | contract change |
| `api/tests/payments/plan-config-v2.spec.ts` | T7 | AC1–AC6 | new |
| `PROJECT_CONTEXT.yaml` | — | — | PAY story counter (M-PAY-07 card commits) |

> Task details are filled in during implementation, after runtime inspection. One commit per task.

---

## Exact Test Commands

```bash
# Gate 1 — mandatory
npm run check && npm run test:unit
cd api && npx vitest run --config vitest.config.ts
```

---

## Task Checklist

- [x] T1
- [x] T2
- [x] T3
- [x] T4
- [x] T5
- [x] T6
- [x] T7
- [x] Gate 1 passes ✅
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT implement: Credit balances, grants and charging (US-PAY-126 / 127)
- Do NOT implement: Razorpay plan ids and checkout (US-PAY-130)
- Do NOT implement: The pricing page (US-PAY-131)
- Do NOT implement: API tiers (API_STARTER / GROWTH / ENTERPRISE) — unchanged

---

*Tasks created: 2026-12-09*
