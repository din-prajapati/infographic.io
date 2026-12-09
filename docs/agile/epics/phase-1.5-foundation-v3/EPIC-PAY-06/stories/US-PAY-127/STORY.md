---
title: Story Card — US-PAY-127
type: story
tags: [orion, pay, m-pay-07, credits]
updated: 2026-12-09
---

# Story Card — US-PAY-127

> **Status:** ✅ Done (2026-12-09)
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-07-credits-pricing-switch](../../milestones/M-PAY-07-credits-pricing-switch.md)
> **Linear:** —
> **Size:** M
> **Created:** 2026-12-09 | **Closed:** —

---

## Story

*As* an agent
*I want* to be charged credits only for results I actually get
*So that* a failed or cancelled action never costs me anything.

**Title:** Charge on success, refund on failure for every paid action

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When an AI design, regenerate, make editable, extra editable version, background image or paid Assistant action succeeds, exactly one `charge` entry is written for its credits (tier-priced via `shared/credits.ts`), linked to its usage-ledger row, idempotent on the action's key.
- [x] **AC2 [rollback]:** An action that fails or is aborted after its reservation writes no charge (or, if a charge was written before the outcome was known, one `refund` entry of the same amount); the balance returns to what it was.
- [x] **AC3 [happy-path]:** Make editable is 2 credits per design (first and every later compose of the same variation is cached and not charged again); an extra editable version is 6 credits.
- [x] **AC4 [happy-path]:** Regenerate makes 3 images on the original design's tier model (it made 1 before — `generations.service.ts` passes the tier's variations), and is charged like a new design.
- [x] **AC5 [idempotency]:** A retried request or webhook with the same key never charges twice; a test drives the same action key three times.
- [x] **AC6 [error-path]:** If the charge write fails after a successful action, the action still returns its result and `credit_charge_failed` is logged (ids only) for reconciliation; it is never silently dropped.

---

## Out of Scope

- Tier pricing and plan checks (US-PAY-128)
- UI (US-PAY-129)
- Charging for free Assistant actions (they stay free within fair use)

---

## Engineering / PR

- **Branch:** `feat/pay/m-07-credits-pricing-switch`
- **PR:** milestone PR (opens when M-PAY-07's Acceptance is complete; stacked on #116)
- **Primary files touched:**
  - `api/src/modules/usage/credits.service.ts` — charge / refund
  - `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` — see TASKS.md
  - `api/src/modules/ai-generation/services/infographic.processor.ts` — see TASKS.md
  - `api/src/modules/infographics/services/generations.service.ts` — regenerate 3 images
  - `api/src/modules/assistant/assistant.service.ts` — paid actions
  - `api/tests/usage/credits-charging.spec.ts` — new

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root; EPIC-PAY-06 "Decisions taken" for every number.

Story: US-PAY-127 — Charge on success, refund on failure for every paid action

As an agent, I want to be charged credits only for results I actually get so that a failed or cancelled action never costs me anything.

Acceptance Criteria: see STORY.md. Out of Scope: see STORY.md.
Files: see TASKS.md "File → Task Map" — touch nothing else (the CI scope check enforces it).

Rules:
- Prisma is canonical; direct Prisma via `import { prisma } from '../../database/prisma.client'`. Wouter only.
- Money in integer rupees / paise; never floats for amounts.
- Ids and amounts only in rows and logs; never prompt text or listing facts; never a model or provider name to the client.
- Never weaken or skip failing tests; when a contract changes, say so in a comment in the test.
- Run Gate 1 before declaring done.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PAY-127-01 | Unit | P0 | successful design → one charge of 10; failed design → no net charge | ✅ | pass |
| TC-PAY-127-02 | Unit | P0 | same key three times → one charge | ✅ | pass |
| TC-PAY-127-03 | Unit | P0 | regenerate passes 3 variations and charges 10 | ✅ | pass |
| TC-PAY-127-04 | Unit | P1 | charge write fails → result returned, credit_charge_failed logged | ✅ | pass |

---

## Definition of Done

- [x] All ACs checked ✅
- [x] All test cases run and recorded
- [x] Gate 1 passes
- [x] Gates 2/3/4 pass where they apply (no UI change in this story)
- [x] [TASKS.md](./TASKS.md) task list fully checked
- [ ] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

---

*Story created: 2026-12-09*
