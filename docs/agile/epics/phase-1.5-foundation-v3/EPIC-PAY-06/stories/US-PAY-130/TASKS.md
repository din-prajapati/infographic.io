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

- [ ] **Brain** — STORY.md is filled: ACs written, out-of-scope listed, AI Implementation Prompt ready
- [ ] **Muscle** — This TASKS.md has T1..Tn + exact test commands
- [ ] **Map** — [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd) exists for this epic
- [ ] **Env** — [ENV.yaml](../../ENV.yaml) loaded (paths not guessed)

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
| `api/src/modules/payments/services/payments.service.ts` | T1, T2, T4, T5 | AC1, AC2, AC4, AC5 |  |
| `shared/schema.ts` | T2 | AC2 | GST helper |
| `api/src/modules/email/templates/payment-receipt.template.ts` | T3 | AC3 |  |
| `api/src/config/env.validation.ts` | T1, T3, T4 | AC1, AC3, AC4 | optional env vars |
| `.env.example` | T1 | AC1, AC3, AC4 |  |
| `docs/agile/HUMAN_TASKS.md` | T6 | AC6 |  |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-PAY-06/ENV.yaml` | T1 | AC1 |  |
| `api/tests/payments/checkout-v2.spec.ts` | T7 | AC1–AC5 | new |
| `api/tests/payments/payments.service.spec.ts` | T7 | AC2 | contract change (TBC) |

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

- [ ] T1
- [ ] T2
- [ ] T3
- [ ] T4
- [ ] T5
- [ ] T6
- [ ] T7
- [ ] Gate 1 passes ✅
- [ ] STORY.md ACs ticked off ✅
- [ ] EPIC.md "Implementation Update" log appended ✅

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
