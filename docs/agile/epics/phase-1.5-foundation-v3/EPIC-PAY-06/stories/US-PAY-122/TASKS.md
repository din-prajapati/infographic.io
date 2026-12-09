---
title: PR Task List — US-PAY-122
type: tasks
tags: [orion, pay, m-pay-06]
updated: 2026-12-08
---

# PR Task List — US-PAY-122

> **Story:** [STORY.md](./STORY.md)
> **Milestone branch:** `feat/pay/m-06-usage-ledger-fair-use`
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

**One-liner:** Limit state in the preview bar, Ask card and panel; burst message; fair-use read on load.

```
feat(pay): T{n} <summary> — M-PAY-06
```

---

## Task Breakdown

> Changes are filled in during implementation, after runtime inspection.

### T1 — Parse 429 codes
- **File:** `client/src/components/editor/v3/assistant/assistantAdapter.ts`
- **Type:** `feat`
- **AC(s) covered:** AC1, AC6
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T1 parse 429 codes — M-PAY-06`

---

### T2 — useFairUse hook
- **File:** `client/src/components/editor/v3/assistant/useFairUse.ts`
- **Type:** `feat`
- **AC(s) covered:** AC4, AC7
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T2 useFairUse hook — M-PAY-06`

---

### T3 — Preview bar + Quick edit
- **File:** `client/src/components/editor/v3/assistant/quick-edit/PreviewBar.tsx, QuickEdit.tsx`
- **Type:** `feat`
- **AC(s) covered:** AC1, AC5, AC6
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T3 preview bar + Quick edit — M-PAY-06`

---

### T4 — Ask card
- **File:** `client/src/components/editor/v3/assistant/asks/AskCard.tsx, askRunner.ts`
- **Type:** `feat`
- **AC(s) covered:** AC2
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T4 ask card — M-PAY-06`

---

### T5 — Assistant panel
- **File:** `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx`
- **Type:** `feat`
- **AC(s) covered:** AC3, AC5
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T5 assistant panel — M-PAY-06`

---

### T6 — Tests
- **File:** `client/src/components/editor/v3/assistant/__tests__/*.spec.tsx, e2e/editor/v3-assistant-fair-use.spec.ts`
- **Type:** `test`
- **AC(s) covered:** AC1–AC7
- **Changes:** _(filled during implementation)_

**Commit:** `test(pay): T6 tests — M-PAY-06`

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `client/src/components/editor/v3/assistant/assistantAdapter.ts` | T1 | AC1, AC6 |  |
| `client/src/components/editor/v3/assistant/useFairUse.ts` | T2 | AC4, AC6, AC7 | new |
| `client/src/components/editor/v3/assistant/quick-edit/PreviewBar.tsx` | T3 | AC1, AC6 |  |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T3 | AC1, AC5 |  |
| `client/src/components/editor/v3/assistant/quick-edit/v3-quick-edit.css` | T3 | AC1 |  |
| `client/src/components/editor/v3/assistant/asks/AskCard.tsx` | T4 | AC2, AC8 |  |
| `client/src/components/editor/v3/assistant/asks/askRunner.ts` | T4 | AC2 |  |
| `client/src/components/editor/v3/assistant/asks/askBatch.ts` | T4 | AC2, AC8 | Run N footer |
| `client/src/components/editor/v3/assistant/asks/askStore.ts` | T4 | AC2 | `limited` batch row |
| `client/src/components/editor/v3/assistant/asks/AskStatus.tsx` | T4 | AC8 |  |
| `client/src/components/editor/v3/assistant/asks/v3-ask.css` | T4 | AC8 |  |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T5 | AC3, AC5 |  |
| `client/src/components/editor/v3/assistant/__tests__/assistantAdapter.spec.ts` | T6 | AC1, AC6 |  |
| `client/src/components/editor/v3/assistant/__tests__/fairUse.spec.ts` | T6 | AC2–AC5, AC7 | new |
| `client/src/components/editor/v3/assistant/__tests__/askBatchLimit.spec.ts` | T6 | AC2, AC8 | new |
| `e2e/editor/v3-assistant-fair-use.spec.ts` | T6 | AC1, AC4, AC5 | new |

---

## Exact Test Commands

```bash
# Gate 1 — mandatory
npm run check && npm run test:unit

# Backend only
cd api && npx vitest run --config vitest.config.ts

# Client
cd client && npx vitest run

# Gate 3 — mocked e2e (cloud: bundled Chromium via a temporary, uncommitted config)
npx playwright test -c e2e/mocked.config.ts e2e/editor/v3-assistant-fair-use.spec.ts e2e/editor/v3-quick-edit-text.spec.ts e2e/editor/v3-ask.spec.ts e2e/editor/v3-assistant-panel.spec.ts --trace off
```

---

## Task Checklist

- [x] T1 — Parse 429 codes (`feat`)
- [x] T2 — useFairUse hook (`feat`)
- [x] T3 — Preview bar + Quick edit (`feat`)
- [x] T4 — Ask card (`feat`)
- [x] T5 — Assistant panel (`feat`)
- [x] T6 — Tests (`test`)
- [x] Gate 1 passes ✅
- [ ] Gate 2/3/4 passes for applicable domains ✅
- [ ] STORY.md ACs ticked off ✅
- [ ] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT add upgrade prompts or plan comparisons.
- Do NOT disable local presets, paid options or manual editing.
- Do NOT add per-day counters to the UI.

---

*Tasks created: 2026-12-08*
