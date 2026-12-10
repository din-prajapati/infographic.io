---
title: PR Task List — US-PAY-131
type: tasks
tags: [orion, pay, m-pay-07]
updated: 2026-12-09
---

# PR Task List — US-PAY-131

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

**One-liner:** Pricing page v2 — six plans, "≈ N designs", tiers, "+18% GST", launch pricing

```
{type}(pay): T{n} <summary> — M-PAY-07
```

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `client/src/pages/PricingPage.tsx` | T1–T4 | AC1–AC5 | six plans, `planCardFacts`, GST note, launch label + terms, comparison rows, FAQ |
| `client/src/pages/__tests__/PricingPage.spec.tsx` | T5 | AC1–AC4 | new US-PAY-131 cases |
| `e2e/platform/pricing-v2.spec.ts` | T5 | AC1–AC3, AC5 | new; 375 / 1440 px, light and dark |

> Every number on the cards and in the comparison table comes from `planCardFacts()` (PLAN_CONFIG, CREDIT_COSTS,
> FAIR_USE, @shared/quality). The old comparison rows filtered pre-credits feature strings and rendered nothing; they
> were replaced with one row per plan fact. The page's colours are fixed light, so dark mode renders the same.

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

- [x] T1 Six plans (Starter added, Brokerage gone) with price "+18% GST"
- [x] T2 Card facts: credits, ≈ designs, seats / shared pool, free AI actions a day, quality (no Ultra), watermark, editable cost
- [x] T3 "Launch pricing" label and terms line; FAQ answers in credits
- [x] T4 Comparison table from the same facts; annual toggle only when enabled
- [x] T5 Tests: unit cases and pricing-v2 e2e (375 / 1440 px, light and dark)
- [x] Gate 1 passes ✅
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT implement: Checkout flow changes (US-PAY-130)
- Do NOT implement: Marketing landing page
- Do NOT implement: Competitor comparison copy

---

*Tasks created: 2026-12-09*
