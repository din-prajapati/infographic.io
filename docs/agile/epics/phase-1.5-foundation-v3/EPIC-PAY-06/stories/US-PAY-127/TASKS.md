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

- [x] **Brain** — STORY.md is filled: ACs written, out-of-scope listed, AI Implementation Prompt ready
- [x] **Muscle** — This TASKS.md has T1..Tn + exact test commands
- [x] **Map** — [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd) exists for this epic
- [x] **Env** — [ENV.yaml](../../ENV.yaml) loaded (paths not guessed)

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
| `shared/credits.ts` | T3 | AC3 | `make-editable` 2, new `extra-editable` 6 (the rest of the tier table is US-PAY-128) |
| `api/tests/usage/credits-charging.spec.ts` | T5 | AC1–AC6 | new |
| `api/tests/infographics/editable-gating.spec.ts` | T5 | AC3 | contract change: credits replace the design count on editable versions |
| `api/tests/assistant/credits.spec.ts` | T5 | AC3 | contract change: cost table |

> Charges are written after the outcome is known, so no normal path needs a refund; `refund()` exists for a charge
> written early and is covered by tests. The only paid Assistant action (generate background) is still a stub; its
> charge is wired generically and applies when it ships.

---

## Exact Test Commands

```bash
# Gate 1 — mandatory
npm run check && npm run test:unit
cd api && npx vitest run --config vitest.config.ts
```

---

## Task Checklist

- [x] T1 `CreditsService.charge` (idempotent, linked to the ledger row, never throws)
- [x] T2 `CreditsService.refund` (once, only for an existing charge, in the charge's cycle)
- [x] T3 Charges wired: AI design + regenerate (orchestrator, queue processor), make editable 2 / extra 6 with a credit check before extraction, paid Assistant runs
- [x] T4 Regenerate makes 3 images on the original design's tier model
- [x] T5 Tests: charging spec; editable-gating and cost-table contract changes
- [x] T6 `credit_charge_failed` logged with ids only
- [x] Gate 1 passes ✅
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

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
