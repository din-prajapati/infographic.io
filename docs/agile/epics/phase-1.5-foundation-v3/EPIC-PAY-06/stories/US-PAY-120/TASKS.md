---
title: PR Task List — US-PAY-120
type: tasks
tags: [orion, pay, m-pay-06]
updated: 2026-12-08
---

# PR Task List — US-PAY-120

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

**One-liner:** One small text model for every plan's Assistant; token usage and cost recorded in the ledger.

```
feat(pay): T{n} <summary> — M-PAY-06
```

---

## Task Breakdown

> Changes are filled in during implementation, after runtime inspection.

### T1 — Token rates
- **File:** `api/src/config/ai-models.config.ts`
- **Type:** `feat`
- **AC(s) covered:** AC2
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T1 token rates — M-PAY-06`

---

### T2 — Single model setting, fallback, usage returned
- **File:** `api/src/modules/assistant/assistant-llm.service.ts`
- **Type:** `feat`
- **AC(s) covered:** AC1, AC3, AC4, AC6
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T2 single model setting, fallback, usage returned — M-PAY-06`

---

### T3 — Sum usage into the run's ledger row
- **File:** `api/src/modules/assistant/assistant.service.ts`
- **Type:** `feat`
- **AC(s) covered:** AC3, AC4
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T3 sum usage into the run's ledger row — M-PAY-06`

---

### T4 — Tests
- **File:** `api/tests/assistant/*.spec.ts`
- **Type:** `test`
- **AC(s) covered:** AC1–AC6
- **Changes:** _(filled during implementation)_

**Commit:** `test(pay): T4 tests — M-PAY-06`

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `api/src/config/ai-models.config.ts` | T1 | AC2 |  |
| `api/src/modules/assistant/assistant-llm.service.ts` | T2 | AC1, AC3, AC4, AC6 |  |
| `api/src/modules/assistant/actions/photo-adjust.action.ts` | T2 | AC3 | vision through the metered handle |
| `api/src/modules/assistant/assistant.service.ts` | T3 | AC3, AC4 |  |
| `api/tests/assistant/assistant-llm.service.spec.ts` | T4 | AC1 | contract change |
| `api/tests/assistant/photo-adjust.action.spec.ts` | T4 | AC1 | contract change |
| `api/tests/assistant/assistant-llm-usage.spec.ts` | T5 | AC1–AC6 | new |

---

## Exact Test Commands

```bash
# Gate 1 — mandatory
npm run check && npm run test:unit

# Backend only
cd api && npx vitest run --config vitest.config.ts

# Gate 3 — mocked e2e (cloud: bundled Chromium via a temporary, uncommitted config)
npx playwright test -c e2e/mocked.config.ts e2e/editor/v3-assistant-panel.spec.ts e2e/editor/v3-quick-edit-text.spec.ts e2e/editor/v3-ask.spec.ts e2e/editor/v3-assistant-make-version.spec.ts --trace off
```

---

## Task Checklist

- [x] T1 — Token rates (`feat`)
- [x] T2 — Single model setting, fallback, usage returned (`feat`)
- [x] T3 — Sum usage into the run's ledger row (`feat`)
- [x] T4 — Tests (`test`)
- [x] Gate 1 passes ✅
- [x] Gate 2/3/4 passes for applicable domains ✅
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT change the generation pipeline's text model.
- Do NOT rewrite prompts.
- Do NOT expose model names in Assistant events.

---

*Tasks created: 2026-12-08*
