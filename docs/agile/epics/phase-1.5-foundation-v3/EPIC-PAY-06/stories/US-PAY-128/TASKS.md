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

- [x] **Brain** — STORY.md is filled: ACs written, out-of-scope listed, AI Implementation Prompt ready
- [x] **Muscle** — This TASKS.md has T1..Tn + exact test commands
- [x] **Map** — [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd) exists for this epic
- [x] **Env** — [ENV.yaml](../../ENV.yaml) loaded (paths not guessed)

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
| `shared/credits.ts` | T1 | AC1 | tier price table, `creditsFor`, `premium-design` removed, HD photo 10 |
| `shared/quality.ts` | T2, T3 | AC2, AC3 | per-tier availability (`ULTRA_ENABLED`), plan matrix, trials |
| `api/src/modules/usage/credits.service.ts` | T3, T4 | AC3, AC4 | `assertTierAccess`, `tierAccess`, `recordTrial`, 403 `tier_not_in_plan` |
| `api/src/modules/usage/credits.controller.ts` | T5 | AC5 | `GET /usage/quality` for the picker |
| `api/src/modules/infographics/services/generations.service.ts` | T3 | AC3 | plan check + tier price on generate and regenerate |
| `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` | T4 | AC1, AC4 | charge by tier; record the trial on success |
| `api/src/modules/ai-generation/services/infographic.processor.ts` | T4 | AC1, AC4 | same on the queue path |
| `client/src/lib/api.ts` | T5 | AC5 | `getQualityAccess` |
| `client/src/lib/aiGenerationSettings.ts` | T5 | AC5 | options carry credits |
| `client/src/components/ai-chat/AIChatIconBar.tsx` | T5 | AC5 | cost, trials left, locked plan |
| `api/tests/usage/tier-trials.spec.ts` | T6 | AC1–AC5 | new |
| `api/tests/infographics/quality-tiers.spec.ts` | T6 | AC2 | contract change |
| `api/tests/usage/credits.generation.spec.ts` | T6 | AC3 | contract change: tier-access stub |
| `api/tests/usage/credits-charging.spec.ts` | T6 | AC3 | contract change: tier-access stub |
| `api/tests/assistant/credits.spec.ts` | T6 | AC1 | contract change: cost table |
| `client/src/components/ai-chat/__tests__/QualityPicker.spec.tsx` | T6 | AC5 | contract change |

> `assistantCost.ts` needed no change: it never read `premium-design`. A trial grants access to the tier; the design
> is still charged the tier's credits (HD 20). A trial is recorded only when the design exists, so a failed run keeps it.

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

- [x] T1 Tier price table in `shared/credits.ts`; `premium-design` removed
- [x] T2 Per-tier availability: Standard + HD on, `ULTRA_ENABLED = false`
- [x] T3 Server plan checks with trials (403 `tier_not_in_plan` before any provider call) on generate and regenerate
- [x] T4 Trial entries (0 credits) recorded on success; designs charged by tier
- [x] T5 `GET /usage/quality`; picker shows cost, trials left, locked plan
- [x] T6 Tests: tier-trials spec; contract changes in five specs
- [x] Gate 1 passes ✅
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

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
