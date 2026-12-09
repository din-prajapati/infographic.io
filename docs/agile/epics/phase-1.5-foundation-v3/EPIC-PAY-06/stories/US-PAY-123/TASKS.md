---
title: PR Task List — US-PAY-123
type: tasks
tags: [orion, pay, m-pay-06]
updated: 2026-12-08
---

# PR Task List — US-PAY-123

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

**One-liner:** Admin-only cost endpoint by day/tier/action/plan; daily alert job (Sentry + structured log).

```
feat(pay): T{n} <summary> — M-PAY-06
```

---

## Task Breakdown

> Changes are filled in during implementation, after runtime inspection.

### T1 — Cost aggregation service
- **File:** `api/src/modules/usage/usage-costs.service.ts`
- **Type:** `feat`
- **AC(s) covered:** AC1, AC3, AC6, AC7
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T1 cost aggregation service — M-PAY-06`

---

### T2 — Admin-only controller
- **File:** `api/src/modules/usage/usage-costs.controller.ts`
- **Type:** `feat`
- **AC(s) covered:** AC1, AC2
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T2 admin-only controller — M-PAY-06`

---

### T3 — Daily alert job
- **File:** `api/src/modules/usage/cost-alerts.service.ts`
- **Type:** `feat`
- **AC(s) covered:** AC4, AC5
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T3 daily alert job — M-PAY-06`

---

### T4 — Module wiring
- **File:** `api/src/modules/usage/usage.module.ts`
- **Type:** `chore`
- **AC(s) covered:** AC1, AC4
- **Changes:** _(filled during implementation)_

**Commit:** `chore(pay): T4 module wiring — M-PAY-06`

---

### T5 — Env vars
- **File:** `docs/agile/epics/phase-1.5-foundation-v3/EPIC-PAY-06/ENV.yaml, .env.example`
- **Type:** `docs`
- **AC(s) covered:** AC3
- **Changes:** _(filled during implementation)_

**Commit:** `docs(pay): T5 env vars — M-PAY-06`

---

### T6 — Tests
- **File:** `api/tests/usage/*.spec.ts`
- **Type:** `test`
- **AC(s) covered:** AC1–AC7
- **Changes:** _(filled during implementation)_

**Commit:** `test(pay): T6 tests — M-PAY-06`

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `api/src/modules/usage/usage-costs.service.ts` | T1 | AC1, AC3, AC6, AC7 | new |
| `api/src/modules/usage/usage-costs.controller.ts` | T2 | AC1, AC2 | new |
| `api/src/modules/usage/cost-alerts.service.ts` | T3 | AC4, AC5 | new |
| `api/src/modules/usage/usage.module.ts` | T4 | AC1, AC4 |  |
| `api/src/config/env.validation.ts` | T5 | AC3 | both vars optional |
| `.env.example` | T5 | AC3 |  |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-PAY-06/ENV.yaml` | T5 | AC3 |  |
| `api/tests/usage/usage-costs.service.spec.ts` | T6 | AC1, AC6 | new |
| `api/tests/usage/usage-costs.controller.spec.ts` | T6 | AC2 | new |
| `api/tests/usage/cost-alerts.service.spec.ts` | T6 | AC4–AC6 | new |
| `PROJECT_CONTEXT.yaml` | — | — | PAY story counter (milestone card commits) |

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

- [x] T1 — Cost aggregation service (`feat`)
- [x] T2 — Admin-only controller (`feat`)
- [x] T3 — Daily alert job (`feat`)
- [x] T4 — Module wiring (`chore`)
- [x] T5 — Env vars (`docs`)
- [x] T6 — Tests (`test`)
- [x] Gate 1 passes ✅
- [ ] Gate 2/3/4 passes for applicable domains ✅
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT build an admin page.
- Do NOT change prices automatically.
- Do NOT include emails, prompts or listing facts in responses or logs.

---

*Tasks created: 2026-12-08*
