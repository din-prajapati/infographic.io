---
title: PR Task List — US-PAY-126
type: tasks
tags: [orion, pay, m-pay-07]
updated: 2026-12-09
---

# PR Task List — US-PAY-126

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

**One-liner:** Credit balance — monthly grants per organization, balance from credit entries, short balance refused

```
{type}(pay): T{n} <summary> — M-PAY-07
```

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `api/prisma/schema.prisma` | T1 | AC1 | CreditEntry |
| `api/src/modules/usage/credits.service.ts` | T2, T3, T4, T6 | AC2–AC4, AC6 | new |
| `api/src/modules/usage/usage.module.ts` | T2 | AC2 |  |
| `api/src/modules/usage/credits.controller.ts` | T5 | AC5, AC7 | new |
| `api/src/modules/payments/services/payments.service.ts` | T3 | AC3 | grant on webhooks |
| `api/src/modules/infographics/services/generations.service.ts` | T4 | AC4 | assertCanSpend before provider |
| `api/src/modules/infographics/controllers/generations.controller.ts` | T5 | AC5 | old quota shape |
| `api/tests/usage/credits.service.spec.ts` | T7 | AC1–AC7 | new |
| `api/tests/usage/credits.controller.spec.ts` | T7 | AC5, AC7 | new |
| `api/tests/usage/credits.generation.spec.ts` | T7 | AC4, AC6 | new |
| `api/tests/infographics/quality-tiers.spec.ts` | T7 | AC4 | contract change: credits stub |

> `usage-limit.service.ts` needed no change: `getEffectiveTier` and `resolveOrganizationIdForUser` are reused as-is.

---

## Exact Test Commands

```bash
# Gate 1 — mandatory
npm run check && npm run test:unit
cd api && npx vitest run --config vitest.config.ts
```

---

## Task Checklist

- [x] T1 `CreditEntry` model (append-only, unique on org + kind + key, indexed on org + cycle)
- [x] T2 `CreditsService.balance` + cycles (billing month; annual cut monthly; Free on the IST month) + module wiring
- [x] T3 Lazy idempotent grant, upgrade top-up, no claw-back; grant after payment webhooks
- [x] T4 `assertCanSpend` (402 `out_of_credits`) in generate and regenerate, before any provider call
- [x] T5 `GET /usage/credits`; old quota endpoint mapped from credits
- [x] T6 In-flight reservation, released when the run ends
- [x] T7 Tests: credits service, controller, generation path; quality-tier spec contract change
- [x] Gate 1 passes ✅
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT implement: Writing charges and refunds for each action (US-PAY-127)
- Do NOT implement: UI wording (US-PAY-129)
- Do NOT implement: Top-up packs (out of epic)
- Do NOT implement: Backfilling credits for past months

---

*Tasks created: 2026-12-09*
