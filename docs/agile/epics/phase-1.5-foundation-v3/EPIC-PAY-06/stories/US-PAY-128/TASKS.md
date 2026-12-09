---
title: PR Task List — US-PAY-128
type: tasks
tags: [orion, pay, m-pay-07]
updated: 2026-12-09
---

# PR Task List — US-PAY-128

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

**One-liner:** Tier credit costs and server-side plan checks with HD trials

```
{type}(pay): T{n} <summary> — M-PAY-07
```

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `shared/credits.ts` | T1 | AC1 |  |
| `shared/quality.ts` | T2, T3 | AC2, AC3 | availability + plan matrix |
| `api/src/modules/infographics/services/generations.service.ts` | T3 | AC3 |  |
| `api/src/modules/usage/credits.service.ts` | T4 | AC4 | trials |
| `client/src/lib/aiGenerationSettings.ts` | T5 | AC5 |  |
| `client/src/components/ai-chat/AIChatIconBar.tsx` | T5 | AC5 |  |
| `client/src/components/editor/v3/assistant/assistantCost.ts` | T1 | AC1 | premium-design reader (TBC) |
| `api/tests/infographics/quality-tiers.spec.ts` | T6 | AC2, AC3 | contract change |
| `api/tests/usage/tier-trials.spec.ts` | T6 | AC3, AC4 | new |
| `client/src/components/ai-chat/__tests__/QualityPicker.spec.tsx` | T6 | AC5 | contract change |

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
- [ ] T5
- [ ] T6
- [ ] Gate 1 passes ✅
- [ ] STORY.md ACs ticked off ✅
- [ ] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT implement: Ultra launch (after spike US-PAY-124)
- Do NOT implement: Rendering differences beyond the model
- Do NOT implement: Credit balance UI (US-PAY-129)

---

*Tasks created: 2026-12-09*
