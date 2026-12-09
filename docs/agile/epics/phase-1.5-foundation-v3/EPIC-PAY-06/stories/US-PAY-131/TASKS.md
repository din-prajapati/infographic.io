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

- [ ] **Brain** — STORY.md is filled: ACs written, out-of-scope listed, AI Implementation Prompt ready
- [ ] **Muscle** — This TASKS.md has T1..Tn + exact test commands
- [ ] **Map** — [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd) exists for this epic
- [ ] **Env** — [ENV.yaml](../../ENV.yaml) loaded (paths not guessed)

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
| `client/src/pages/PricingPage.tsx` | T1–T4 | AC1–AC5 |  |
| `client/src/pages/__tests__/PricingPage.spec.tsx` | T5 | AC1–AC4 | contract change |
| `e2e/platform/pricing-v2.spec.ts` | T5 | AC1, AC3, AC5 | new (TBC path) |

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
- [ ] T4
- [ ] T5
- [ ] Gate 1 passes ✅
- [ ] STORY.md ACs ticked off ✅
- [ ] EPIC.md "Implementation Update" log appended ✅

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
