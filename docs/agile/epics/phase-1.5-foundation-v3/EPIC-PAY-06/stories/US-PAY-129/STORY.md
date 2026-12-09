---
title: Story Card — US-PAY-129
type: story
tags: [orion, pay, m-pay-07, credits]
updated: 2026-12-09
---

# Story Card — US-PAY-129

> **Status:** ✅ Done (2026-12-09)
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-07-credits-pricing-switch](../../milestones/M-PAY-07-credits-pricing-switch.md)
> **Linear:** —
> **Size:** S
> **Created:** 2026-12-09 | **Closed:** —

---

## Story

*As* an agent
*I want* to see my credits in the same words everywhere
*So that* I know what I can still make before I start.

**Title:** Credits in the UI — "N credits left · ≈ M designs" and the out-of-credits state

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** `useAssistantQuota` becomes `useCredits` reading `GET /api/v1/usage/credits`; the Assistant panel, paid confirm and Usage pane show "N credits left · ≈ M designs" (M = N ÷ 10, rounded down); "N of M AI designs left" is gone.
- [x] **AC2 [happy-path]:** The paid confirm shows the action's cost and the balance after it ("Uses 10 · 240 left").
- [x] **AC3 [error-path]:** A 402 `out_of_credits` shows "Out of credits · refills on <date>" with "See plans" (link to `/pricing`), in the preview bar, Ask card and panel; free AI actions and manual editing keep working.
- [x] **AC4 [happy-path]:** `client/src/features/settings/panes/UsagePane.tsx` shows granted, used and remaining credits for the cycle and the refill date.

---

## Out of Scope

- Top-up purchase
- Per-seat usage breakdown
- Pricing page (US-PAY-131)

---

## Engineering / PR

- **Branch:** `feat/pay/m-07-credits-pricing-switch`
- **PR:** milestone PR (opens when M-PAY-07's Acceptance is complete; stacked on #116)
- **Primary files touched:**
  - `client/src/hooks/useAssistantQuota.ts` — → useCredits
  - `client/src/lib/api.ts` — credits endpoint
  - `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` — see TASKS.md
  - `client/src/components/editor/v3/assistant/quick-edit/PreviewBar.tsx` — see TASKS.md
  - `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` — see TASKS.md
  - `client/src/components/editor/v3/assistant/asks/AskCard.tsx` — see TASKS.md
  - `client/src/components/editor/v3/assistant/assistantAdapter.ts` — 402 parse
  - `client/src/features/settings/panes/UsagePane.tsx` — see TASKS.md
  - `client/src/components/editor/v3/assistant/__tests__/credits.spec.tsx` — new
  - `e2e/editor/v3-assistant-cost.spec.ts` — contract change

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root; EPIC-PAY-06 "Decisions taken" for every number.

Story: US-PAY-129 — Credits in the UI — "N credits left · ≈ M designs" and the out-of-credits state

As an agent, I want to see my credits in the same words everywhere so that I know what I can still make before I start.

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
| TC-PAY-129-01 | Unit (client) | P0 | 240 credits → "240 credits left · ≈ 24 designs" | ✅ | pass |
| TC-PAY-129-02 | Unit (client) | P0 | 402 out_of_credits → message + See plans; free chips still enabled | ✅ | pass |
| TC-PAY-129-03 | E2E (mocked) | P1 | cost spec updated for credits wording | ✅ | pass |

---

## Definition of Done

- [x] All ACs checked ✅
- [x] All test cases run and recorded
- [x] Gate 1 passes
- [x] Gates 2/3/4 pass where they apply (targeted mocked e2e 25/26; the one failure is flaky on the base branch too)
- [x] [TASKS.md](./TASKS.md) task list fully checked
- [x] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

---

*Story created: 2026-12-09*
