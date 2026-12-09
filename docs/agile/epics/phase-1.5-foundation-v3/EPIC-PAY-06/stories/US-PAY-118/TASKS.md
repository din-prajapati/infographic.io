---
title: PR Task List — US-PAY-118
type: tasks
tags: [orion, pay, m-pay-06]
updated: 2026-12-08
---

# PR Task List — US-PAY-118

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

**One-liner:** AI design, regenerate and make editable write ledger rows with tier, model and cost.

```
feat(pay): T{n} <summary> — M-PAY-06
```

---

## Task Breakdown

> Changes are filled in during implementation, after runtime inspection.

### T1 — Orchestrator generation rows
- **File:** `api/src/modules/ai-generation/services/ai-orchestrator.service.ts`
- **Type:** `feat`
- **AC(s) covered:** AC1, AC5, AC6, AC7
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T1 orchestrator generation rows — M-PAY-06`

---

### T2 — Queue-path generation rows
- **File:** `api/src/modules/ai-generation/services/infographic.processor.ts`
- **Type:** `feat`
- **AC(s) covered:** AC2, AC5
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T2 queue-path generation rows — M-PAY-06`

---

### T3 — Regenerate action id
- **File:** `api/src/modules/infographics/services/generations.service.ts`
- **Type:** `feat`
- **AC(s) covered:** AC3
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T3 regenerate action id — M-PAY-06`

---

### T4 — Make editable rows
- **File:** `api/src/modules/ai-generation/services/layer-extraction.service.ts or generations.controller.ts (TBC)`
- **Type:** `feat`
- **AC(s) covered:** AC4, AC7
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T4 make editable rows — M-PAY-06`

---

### T5 — Tests
- **File:** `api/tests/ai-generation/*.spec.ts, api/tests/infographics/*.spec.ts`
- **Type:** `test`
- **AC(s) covered:** AC1–AC8
- **Changes:** _(filled during implementation)_

**Commit:** `test(pay): T5 tests — M-PAY-06`

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` | T1, T4 | AC1, AC4–AC8 |  |
| `api/src/modules/ai-generation/services/infographic.processor.ts` | T2 | AC2, AC5 |  |
| `api/src/modules/infographics/services/generations.service.ts` | T3 | AC3 |  |
| `api/tests/ai-generation/usage-ledger-generation.spec.ts` | T5 | AC1–AC8 | new |
| `api/src/modules/infographics/controllers/generations.controller.ts` | — | AC8 | prompt-log hotfix `a70810c` (cherry-picked; same commit as `hotfix/ai/no-prompt-text-in-logs`) |
| `api/src/modules/infographics/services/prompt-extractor.service.ts` | — | AC8 | prompt-log hotfix `a70810c` |
| `api/src/modules/ai-generation/services/openai.service.ts` | — | AC8 | prompt-log hotfix `a70810c` |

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

- [x] T1 — Orchestrator generation rows (`feat`)
- [x] T2 — Queue-path generation rows (`feat`)
- [x] T3 — Regenerate action id (`feat`)
- [x] T4 — Make editable rows (`feat`)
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

- Do NOT change models or image counts (US-PAY-119).
- Do NOT remove or alter the UsageRecord write.
- Do NOT log prompts or listing facts in new lines.

---

*Tasks created: 2026-12-08*
