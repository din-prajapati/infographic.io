---
title: PR Task List — US-PAY-130
type: tasks
tags: [orion, pay, m-pay-07]
updated: 2026-12-09
---

# PR Task List — US-PAY-130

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

**One-liner:** Razorpay plans and checkout — new plan ids, GST at checkout, annual plans behind a flag

```
{type}(pay): T{n} <summary> — M-PAY-07
```

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `api/src/modules/payments/services/payments.service.ts` | T1, T2, T4, T5 | AC1, AC2, AC4, AC5 | v2 plan ids, 503, GST, annual flag, webhook, history |
| `api/src/modules/payments/services/subscription-storage.service.ts` | T2 | AC2 | base / GST passed through |
| `api/src/modules/payments/controllers/payments.controller.ts` | T3, T4 | AC3, AC4 | `annualEnabled`, `gstin` |
| `api/prisma/schema.prisma` | T2 | AC2 | `baseAmount`, `gstAmount` on Subscription and Payment (nullable, additive) |
| `shared/schema.ts` | T2 | AC2 | `withGst`, `splitGst`, `formatRupees` |
| `api/src/modules/email/templates/payment-receipt.template.ts` | T3 | AC3 |  |
| `api/src/config/env.validation.ts` | T1, T3, T4 | AC1, AC3, AC4 | optional env vars |
| `.env.example` | T1 | AC1, AC3, AC4 |  |
| `client/src/lib/api.ts` | T3, T4 | AC3, AC4 | types |
| `client/src/pages/PricingPage.tsx` | T4 | AC4 | toggle hidden while off |
| `client/src/features/settings/panes/BillingPane.tsx` | T3 | AC3 | base + GST line, GSTIN |
| `docs/agile/HUMAN_TASKS.md` | T6 | AC6 |  |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-PAY-06/ENV.yaml` | T1 | AC1 |  |
| `api/tests/payments/checkout-v2.spec.ts` | T7 | AC1–AC5 | new |
| `api/tests/payments/payments.service.spec.ts` | T7 | AC1, AC2, AC4 | contract change |
| `api/tests/payments/plan-availability.spec.ts` | T7 | AC1 | contract change |
| `e2e/payments/us-pay-130-annual-toggle.spec.ts` | T7 | AC4 | new |

> Env names: the v2 plans are `RAZORPAY_PLAN_V2_<TIER>_<MONTHLY|ANNUAL>`, not `RAZORPAY_PLAN_<TIER>_<…>` as the
> card's example read — those older names already hold old-price plans, and reusing them would bill the old price.
> The request contract rejects a client-sent `amount` / `planId` (400, unknown field) rather than ignoring it.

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

- [x] T1 v2 plan ids per tier × interval (no fallback to old-price ids); env validation, `.env.example`, ENV.yaml
- [x] T2 GST in integer paise (`withGst`); subscription and payment rows keep base, GST and total
- [x] T3 Receipt and payment history show price, GST 18%, total and `BUSINESS_GSTIN`
- [x] T4 `ANNUAL_PLANS_ENABLED`: 400 `annual_unavailable` when off; pricing toggle hidden
- [x] T5 Server-side pricing only; webhook compares against the GST-inclusive total; missing id → 503 `plan_not_configured`
- [x] T6 HUMAN_TASKS #10 with the ten GST-inclusive amounts
- [x] T7 Tests: checkout-v2 spec, annual-toggle e2e; contract changes in two payment specs
- [x] Gate 1 passes ✅
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT implement: Stripe / USD pricing
- Do NOT implement: Promo pricing (EPIC-PAY-05)
- Do NOT implement: Pricing page layout (US-PAY-131)

---

*Tasks created: 2026-12-09*
