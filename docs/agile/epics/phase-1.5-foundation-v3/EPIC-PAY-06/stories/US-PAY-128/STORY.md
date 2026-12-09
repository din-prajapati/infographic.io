---
title: Story Card — US-PAY-128
type: story
tags: [orion, pay, m-pay-07, credits]
updated: 2026-12-09
---

# Story Card — US-PAY-128

> **Status:** ✅ Done (2026-12-09)
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-07-credits-pricing-switch](../../milestones/M-PAY-07-credits-pricing-switch.md)
> **Linear:** —
> **Size:** M
> **Created:** 2026-12-09 | **Closed:** —

---

## Story

*As* an agent choosing HD
*I want* HD to be available on my plan at its price, and on lower plans as a trial
*So that* there is a reason to upgrade, and nobody gets a tier they have not paid for.

**Title:** Tier credit costs and server-side plan checks with HD trials

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** `shared/credits.ts` holds the tier table: AI design / regenerate Standard 10 · HD 20 · Ultra 40; make editable 2; extra editable 6; background / photo action 5; HD photo 10; listing kit 20; `premium-design` removed and every reader updated.
- [x] **AC2 [happy-path]:** `QUALITY_TIERS_ENABLED` is replaced by per-tier availability: Standard and HD launch; Ultra stays off (`ULTRA_ENABLED = false`) until spike US-PAY-124 picks its model.
- [x] **AC3 [security]:** The server decides access: HD is allowed on Starter, Solo, Pro, Team, Agency; Free gets 1 HD trial per account; Ultra (when enabled) is allowed on Pro+ with 1 trial a month on Starter and 3 on Solo. A request for a tier the plan does not allow and no trial left → 403 `{ code: 'tier_not_in_plan', tier }` before any provider call.
- [x] **AC4 [happy-path]:** A trial use writes a `trial` credit entry (0 credits) so trials are counted per account / month from the credit table.
- [x] **AC5 [happy-path]:** The quality picker (`AIChatIconBar.tsx`) shows Standard and HD with their credit cost and approved descriptions; a locked tier shows its plan ("Pro plan") or trials left; no model or provider name anywhere.

---

## Out of Scope

- Ultra launch (after spike US-PAY-124)
- Rendering differences beyond the model
- Credit balance UI (US-PAY-129)

---

## Engineering / PR

- **Branch:** `feat/pay/m-07-credits-pricing-switch`
- **PR:** milestone PR (opens when M-PAY-07's Acceptance is complete; stacked on #116)
- **Primary files touched:**
  - `shared/credits.ts` — see TASKS.md
  - `shared/quality.ts` — availability + plan matrix
  - `api/src/modules/infographics/services/generations.service.ts` — see TASKS.md
  - `api/src/modules/usage/credits.service.ts` — trials
  - `client/src/lib/aiGenerationSettings.ts` — see TASKS.md
  - `client/src/components/ai-chat/AIChatIconBar.tsx` — see TASKS.md
  - `client/src/components/editor/v3/assistant/assistantCost.ts` — premium-design reader (TBC)
  - `api/tests/infographics/quality-tiers.spec.ts` — contract change
  - `api/tests/usage/tier-trials.spec.ts` — new
  - `client/src/components/ai-chat/__tests__/QualityPicker.spec.tsx` — contract change

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root; EPIC-PAY-06 "Decisions taken" for every number.

Story: US-PAY-128 — Tier credit costs and server-side plan checks with HD trials

As an agent choosing HD, I want HD to be available on my plan at its price, and on lower plans as a trial so that there is a reason to upgrade, and nobody gets a tier they have not paid for.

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
| TC-PAY-128-01 | Unit | P0 | Free requests HD with its trial unused → allowed and trial recorded; second HD → 403 tier_not_in_plan | ✅ | pass |
| TC-PAY-128-02 | Unit | P0 | Ultra request while ULTRA_ENABLED is false → refused | ✅ | pass |
| TC-PAY-128-03 | Unit | P0 | HD design charged 20 credits | ✅ | pass |
| TC-PAY-128-04 | Unit (client) | P1 | picker shows Standard 10 / HD 20, no provider name | ✅ | pass |

---

## Definition of Done

- [x] All ACs checked ✅
- [x] All test cases run and recorded
- [x] Gate 1 passes
- [x] Gates 2/3/4 pass where they apply (mocked e2e 353/355; the 2 failures are outside this story and pass alone)
- [x] [TASKS.md](./TASKS.md) task list fully checked
- [x] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

---

*Story created: 2026-12-09*
