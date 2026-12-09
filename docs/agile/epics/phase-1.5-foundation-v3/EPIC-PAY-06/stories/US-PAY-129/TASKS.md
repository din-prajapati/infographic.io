---
title: PR Task List — US-PAY-129
type: tasks
tags: [orion, pay, m-pay-07]
updated: 2026-12-09
---

# PR Task List — US-PAY-129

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

**One-liner:** Credits in the UI — "N credits left · ≈ M designs" and the out-of-credits state

```
{type}(pay): T{n} <summary> — M-PAY-07
```

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `client/src/hooks/useAssistantQuota.ts` | T1 | AC1 | → useCredits |
| `client/src/lib/api.ts` | T1 | AC1 | credits endpoint |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2 | AC1, AC3 |  |
| `client/src/components/editor/v3/assistant/quick-edit/PreviewBar.tsx` | T2 | AC2, AC3 |  |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T2 | AC3 |  |
| `client/src/components/editor/v3/assistant/asks/AskCard.tsx` | T2 | AC3 |  |
| `client/src/components/editor/v3/assistant/assistantAdapter.ts` | T2 | AC3 | 402 parse |
| `client/src/features/settings/panes/UsagePane.tsx` | T3 | AC4 |  |
| `client/src/components/editor/v3/assistant/__tests__/credits.spec.tsx` | T4 | AC1–AC4 | new |
| `e2e/editor/v3-assistant-cost.spec.ts` | T4 | AC1, AC3 | contract change |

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
- [ ] Gate 1 passes ✅
- [ ] STORY.md ACs ticked off ✅
- [ ] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT implement: Top-up purchase
- Do NOT implement: Per-seat usage breakdown
- Do NOT implement: Pricing page (US-PAY-131)

---

*Tasks created: 2026-12-09*
