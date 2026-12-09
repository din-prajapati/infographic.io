---
title: PR Task List — US-PAY-121
type: tasks
tags: [orion, pay, m-pay-06]
updated: 2026-12-08
---

# PR Task List — US-PAY-121

> **Story:** [STORY.md](./STORY.md)
> **Milestone branch:** `feat/pay/m-06-usage-ledger-fair-use`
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

**One-liner:** Daily (5 Free / 20 paid) and burst (20/min) caps from the ledger; fair-use read endpoint.

```
feat(pay): T{n} <summary> — M-PAY-06
```

---

## Task Breakdown

> Changes are filled in during implementation, after runtime inspection.

### T1 — FAIR_USE constants
- **File:** `shared/credits.ts`
- **Type:** `feat`
- **AC(s) covered:** AC1
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T1 fAIR_USE constants — M-PAY-06`

---

### T2 — FairUseService
- **File:** `api/src/modules/usage/fair-use.service.ts`
- **Type:** `feat`
- **AC(s) covered:** AC2, AC5, AC8
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T2 fairUseService — M-PAY-06`

---

### T3 — Check before the run
- **File:** `api/src/modules/assistant/assistant.service.ts`
- **Type:** `feat`
- **AC(s) covered:** AC3, AC5, AC6
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T3 check before the run — M-PAY-06`

---

### T4 — Per-user burst limit + GET fair-use
- **File:** `api/src/modules/assistant/assistant.controller.ts (+ throttler guard, TBC)`
- **Type:** `feat`
- **AC(s) covered:** AC4, AC7
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T4 per-user burst limit + GET fair-use — M-PAY-06`

---

### T5 — Tests
- **File:** `api/tests/usage/fair-use.service.spec.ts, api/tests/assistant/*.spec.ts`
- **Type:** `test`
- **AC(s) covered:** AC1–AC8
- **Changes:** _(filled during implementation)_

**Commit:** `test(pay): T5 tests — M-PAY-06`

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `shared/credits.ts` | T1 | AC1 |  |
| `api/src/modules/usage/fair-use.service.ts` | T2 | AC2, AC4, AC5, AC6, AC8 | new |
| `api/src/modules/usage/usage.module.ts` | T2 | AC2 |  |
| `api/src/modules/assistant/assistant.service.ts` | T3 | AC3, AC5, AC6 |  |
| `api/src/modules/assistant/assistant.controller.ts` | T4 | AC4, AC7 |  |
| `api/src/common/filters/http-exception.filter.ts` | T4 | AC3, AC4 | 429 details reach the client |
| `api/tests/assistant/assistant.controller.spec.ts` | T4 | AC4 | contract change |
| `api/tests/assistant/assistant.http.spec.ts` | T4 | AC4 | contract change |
| `api/tests/common/http-exception-filter.spec.ts` | T4 | AC3, AC4 |  |
| `api/tests/usage/fair-use.service.spec.ts` | T5 | AC1–AC8 | new |

---

## Exact Test Commands

```bash
# Gate 1 — mandatory
npm run check && npm run test:unit

# Backend only
cd api && npx vitest run --config vitest.config.ts
```

---

## Task Checklist

- [x] T1 — FAIR_USE constants (`feat`)
- [x] T2 — FairUseService (`feat`)
- [x] T3 — Check before the run (`feat`)
- [x] T4 — Per-user burst limit + GET fair-use (`feat`)
- [x] T5 — Tests (`test`)
- [x] Gate 1 passes ✅
- [x] Gate 2/3/4 passes for applicable domains ✅
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT build the UI message (US-PAY-122).
- Do NOT cap paid actions, local presets or generation.
- Do NOT count runs that never called a provider.

---

*Tasks created: 2026-12-08*
