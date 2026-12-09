---
title: PR Task List — US-PAY-119
type: tasks
tags: [orion, pay, m-pay-06]
updated: 2026-12-08
---

# PR Task List — US-PAY-119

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

**One-liner:** Quality tiers replace model names; tier → model on the server; Standard = V4 Default × 3; HD/Ultra behind a flag.

```
feat(pay): T{n} <summary> — M-PAY-06
```

---

## Task Breakdown

> Changes are filled in during implementation, after runtime inspection.

### T1 — Shared quality tiers + flag
- **File:** `shared/quality.ts`
- **Type:** `feat`
- **AC(s) covered:** AC1
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T1 shared quality tiers + flag — M-PAY-06`

---

### T2 — Server tier → model config
- **File:** `api/src/config/quality-tiers.config.ts`
- **Type:** `feat`
- **AC(s) covered:** AC2
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T2 server tier → model config — M-PAY-06`

---

### T3 — DTO accepts quality, ignores model
- **File:** `api/src/modules/infographics/dto/generate-from-chat.dto.ts`
- **Type:** `feat`
- **AC(s) covered:** AC3, AC4, AC5
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T3 dTO accepts quality, ignores model — M-PAY-06`

---

### T4 — Resolve model and variations from tier
- **File:** `api/src/modules/infographics/services/generations.service.ts`
- **Type:** `feat`
- **AC(s) covered:** AC3, AC4, AC5
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T4 resolve model and variations from tier — M-PAY-06`

---

### T5 — Client quality picker
- **File:** `client/src/lib/aiGenerationSettings.ts, client/src/components/ai-chat/AIChatIconBar.tsx`
- **Type:** `feat`
- **AC(s) covered:** AC6
- **Changes:** _(filled during implementation)_

**Commit:** `feat(pay): T5 client quality picker — M-PAY-06`

---

### T6 — Remove model names from the client
- **File:** `client/src/lib/api.ts, client/src/lib/modelLabels.ts`
- **Type:** `refactor`
- **AC(s) covered:** AC7
- **Changes:** _(filled during implementation)_

**Commit:** `refactor(pay): T6 remove model names from the client — M-PAY-06`

---

### T7 — Tests
- **File:** `api/tests/infographics/*.spec.ts, client picker spec, ai-generation mocked e2e`
- **Type:** `test`
- **AC(s) covered:** AC1–AC7
- **Changes:** _(filled during implementation)_

**Commit:** `test(pay): T7 tests — M-PAY-06`

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `shared/quality.ts` | T1 | AC1 | new |
| `api/src/config/quality-tiers.config.ts` | T2, T8 | AC2 | new; T8 Standard → V4 Default |
| `api/src/modules/infographics/dto/generate-from-chat.dto.ts` | T3 | AC3–AC5 |  |
| `api/src/modules/infographics/services/generations.service.ts` | T4 | AC3–AC5 |  |
| `client/src/lib/aiGenerationSettings.ts` | T5 | AC6 |  |
| `client/src/components/ai-chat/AIChatIconBar.tsx` | T5 | AC6 |  |
| `client/src/components/ai-chat/AIChatInputField.tsx` | T5 | AC6 | prop rename |
| `client/src/components/ai-chat/AIChatBox.tsx` | T5 | AC6 | sends `quality` |
| `client/src/lib/api.ts` | T6 | AC7 |  |
| `client/src/components/editor/legacy/RightSidebar.tsx` | T6 | AC7 | one line: `quality` instead of a model |
| `api/tests/infographics/quality-tiers.spec.ts` | T7 | AC1–AC5 | new |
| `client/src/components/ai-chat/__tests__/QualityPicker.spec.tsx` | T7 | AC6, AC7 | new |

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
npx playwright test -c e2e/mocked.config.ts e2e/ai-generation --trace off
```

---

## Task Checklist

- [x] T1 — Shared quality tiers + flag (`feat`)
- [x] T2 — Server tier → model config (`feat`)
- [x] T3 — DTO accepts quality, ignores model (`feat`)
- [x] T4 — Resolve model and variations from tier (`feat`)
- [x] T5 — Client quality picker (`feat`)
- [x] T6 — Remove model names from the client (`refactor`)
- [x] T7 — Tests (`test`)
- [x] Gate 1 passes ✅
- [x] Gate 2/3/4 passes for applicable domains ✅ (Gate 3 for the chat bar N/A: real-backend suite)
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT add plan checks, trials or tier credits (M-PAY-07).
- Do NOT turn QUALITY_TIERS_ENABLED on.
- Do NOT add Nano Banana or any non-Ideogram model.
- Do NOT send any model or provider name to the client.

---

*Tasks created: 2026-12-08*
