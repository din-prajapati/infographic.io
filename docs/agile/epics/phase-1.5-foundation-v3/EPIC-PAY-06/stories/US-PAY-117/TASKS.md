---
title: PR Task List — US-PAY-117
type: tasks
tags: [orion, pay, m-pay-06]
updated: 2026-12-08
---

# PR Task List — US-PAY-117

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

**One-liner:** UsageLedger model and service; Assistant and local runs write ledger rows; ADR-006.

```
feat(pay): T{n} <summary> — M-PAY-06
```

---

## Task Breakdown

> Changes are filled in during implementation, after runtime inspection.

### T1 — UsageLedger model
- **File:** `api/prisma/schema.prisma`
- **Type:** `feat`
- **AC(s) covered:** AC1
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T1 usageLedger model — M-PAY-06`

---

### T2 — UsageLedgerService + UsageModule
- **File:** `api/src/modules/usage/usage-ledger.service.ts, usage.module.ts, api/src/app.module.ts`
- **Type:** `feat`
- **AC(s) covered:** AC2, AC5, AC6
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T2 usageLedgerService + UsageModule — M-PAY-06`

---

### T3 — Assistant runs write ledger rows
- **File:** `api/src/modules/assistant/assistant.service.ts`
- **Type:** `feat`
- **AC(s) covered:** AC3, AC6, AC7
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T3 assistant runs write ledger rows — M-PAY-06`

---

### T4 — Local presets write ledger rows
- **File:** `api/src/modules/assistant/assistant-conversations.service.ts`
- **Type:** `feat`
- **AC(s) covered:** AC4
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T4 local presets write ledger rows — M-PAY-06`

---

### T5 — Tests
- **File:** `api/tests/usage/usage-ledger.service.spec.ts, api/tests/assistant/*.spec.ts`
- **Type:** `test`
- **AC(s) covered:** AC1–AC7
- **Changes:** _(filled during implementation)_

**Commit:** `test(pay): T5 tests — M-PAY-06`

---

### T6 — ADR-006
- **File:** `docs/agile/decisions/ADR-006-usage-ledger-and-charging.md`
- **Type:** `docs`
- **AC(s) covered:** AC8
- **Changes:** _(filled during implementation)_

**Commit:** `docs(pay): T6 aDR-006 — M-PAY-06`

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `api/prisma/schema.prisma` | T1 | AC1 |  |
| `api/src/modules/usage/usage-ledger.service.ts` | T2 | AC2, AC5, AC6 |  |
| `api/src/modules/usage/usage.module.ts` | T2 | AC2 | new |
| `api/src/app.module.ts` | T2 | AC2 | register UsageModule |
| `api/src/modules/assistant/assistant.service.ts` | T3 | AC3, AC6, AC7 |  |
| `api/src/modules/assistant/assistant-llm.service.ts` | T3 | AC3 | `textModel()` for the ledger |
| `api/src/modules/assistant/assistant-conversations.service.ts` | T4 | AC4 |  |
| `api/tests/usage/usage-ledger.service.spec.ts` | T5 | AC1–AC7 | new |
| `api/tests/assistant/assistant-usage-ledger.spec.ts` | T5 | AC1–AC7 | new |
| `docs/agile/decisions/ADR-006-usage-ledger-and-charging.md` | T6 | AC8 | new |

---

## Exact Test Commands

```bash
# Gate 1 — mandatory
npm run check && npm run test:unit

# Backend only
cd api && npx vitest run --config vitest.config.ts

# Schema
npx prisma generate --schema=api/prisma/schema.prisma
npx prisma db push --schema=api/prisma/schema.prisma

# Gate 3 — mocked e2e (cloud: bundled Chromium via a temporary, uncommitted config)
npx playwright test -c e2e/mocked.config.ts e2e/editor/v3-assistant-panel.spec.ts e2e/editor/v3-quick-edit-text.spec.ts e2e/editor/v3-ask.spec.ts --trace off
```

---

## Task Checklist

- [x] T1 — UsageLedger model (`feat`)
- [x] T2 — UsageLedgerService + UsageModule (`feat`)
- [x] T3 — Assistant runs write ledger rows (`feat`)
- [x] T4 — Local presets write ledger rows (`feat`)
- [x] T5 — Tests (`test`)
- [x] T6 — ADR-006 (`docs`)
- [x] Gate 1 passes ✅
- [x] Gate 2/3/4 passes for applicable domains ✅
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT write generation or make-editable rows (US-PAY-118).
- Do NOT change UsageRecord, UsageLimitService or quota counting.
- Do NOT store or log prompt text, listing facts or element text.
- Do NOT let a ledger failure break or delay the Assistant stream.

---

*Tasks created: 2026-12-08*
