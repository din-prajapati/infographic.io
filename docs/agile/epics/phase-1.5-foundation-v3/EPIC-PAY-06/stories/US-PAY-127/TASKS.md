---
title: PR Task List — US-PAY-127
type: tasks
tags: [orion, pay, m-pay-07]
updated: 2026-12-09
---

# PR Task List — US-PAY-127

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

**One-liner:** Charge on success, refund on failure for every paid action

```
{type}(pay): T{n} <summary> — M-PAY-07
```

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `api/src/modules/usage/credits.service.ts` | T1, T2, T6 | AC1, AC2, AC5, AC6 | charge / refund |
| `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` | T3 | AC1–AC3 |  |
| `api/src/modules/ai-generation/services/infographic.processor.ts` | T3 | AC1 |  |
| `api/src/modules/infographics/services/generations.service.ts` | T3, T4 | AC1, AC4 | regenerate 3 images |
| `api/src/modules/assistant/assistant.service.ts` | T3 | AC1 | paid actions |
| `api/tests/usage/credits-charging.spec.ts` | T5 | AC1–AC6 | new |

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

- Do NOT implement: Tier pricing and plan checks (US-PAY-128)
- Do NOT implement: UI (US-PAY-129)
- Do NOT implement: Charging for free Assistant actions (they stay free within fair use)

---

*Tasks created: 2026-12-09*
