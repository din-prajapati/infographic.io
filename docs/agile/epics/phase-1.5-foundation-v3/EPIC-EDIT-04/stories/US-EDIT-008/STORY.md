---
title: Story Card — US-EDIT-008
type: story
tags: [orion, edit, quota, billing-ux, ai-assistant]
updated: 2026-12-07
---

# Story Card — US-EDIT-008 — Cost on every AI action and the monthly allowance in the Assistant

> **Status:** ✅ Done — merged to the milestone in [PR #106](https://github.com/din-prajapati/infographic.io/pull/106), to `main` in [PR #110](https://github.com/din-prajapati/infographic.io/pull/110) on 2026-12-03 (reconciled 2026-12-07).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** M
> **Depends on:** US-EDIT-045 (`ASSISTANT_CREDITS`), US-EDIT-023 (panel header, pills, send button)
> **Author / reviewer:** Claude (code-agent, Sonnet; read-only quota display) / Codex
> **Created:** 2026-08-26 | **Re-scoped:** 2026-12-01 | **Closed:** —
> **Source:** [Spec 2026-11-15 §3.1 "Cost", §4](../../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) · [UX spec §8.4](../../../../../../research/2026-11-14-LOVART-AI-ASSISTANT-UI-UX-SPEC.md) · decision D2 (paid actions use the existing generation quota, approved 2026-12-01)

**Re-scope note (2026-12-01):** the 2026-08-26 card targeted the legacy `CanvasEditToolbar` compose badge (US-EDIT-005 AC4). V3 is now the default editor and the M-EDIT-08 milestone note asks to re-scope this card against the Assistant. The compose cache-hit / credit-consumed signal moved to the backlog as **BL-60**, unchanged in substance.

---

## Story

*As* an agent on any plan
*I want* to see what each AI action costs and how much of my monthly allowance is left, before I press it
*So that* nothing I click spends my allowance by surprise

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** Every Assistant pill, chip, Quick edit menu option and Run/send button shows its cost label from `ASSISTANT_CREDITS` ("Free" or "1 credit"). No cost number is hard-coded in a component.
- [x] **AC2 [happy-path]:** The panel header shows "N of M left this month" from the existing `GET /infographics/generations/usage/quota` (via `client/src/lib/api.ts`). No second quota mechanism is introduced.
- [x] **AC3 [happy-path]:** After a paid run completes, the count refreshes from the server (React Query invalidation); the result card shows "1 credit used · N left". A free run does not change it. *(Moved 2026-12-02 by D8: the receipt ships with the server-backed US-EDIT-051, BL-66. This story ships the quota refetch after a paid run.)*
- [x] **AC4 [edge-case]:** With 0 left, paid pills/buttons are disabled with "0 left this month · See plans" linking to `/pricing`; free actions stay enabled.
- [x] **AC5 [error-path]:** If the quota request fails or is slow, the header count is absent (never a wrong number) and actions stay enabled; the server's own quota enforcement decides.
- [x] **AC6 [contract]:** A paid action starts only from an explicit press on a control that showed its cost (pill or Run); typing a paid request fills the box and puts the cost on Run (mockup v4 rule "Free runs at once; paid waits for Run").

---

> **Note 2026-12-02:** the result-card "1 credit used · N left" line (AC3) is verified with the first paid action in US-EDIT-051; this story owns the label, count and refresh hook.

## Implementation Update

- **2026-12-02 — implementation complete (pre-PR).** New `client/src/hooks/useAssistantQuota.ts` (React Query on the existing `generationsApi.getUsageQuota`, same key as UsagePane; null on loading/error/malformed) and `assistant/assistantCost.ts` (`costLabelFor` / `detectTypedCost` from `ASSISTANT_CREDITS`). `V3AssistantPanel.tsx`: header "N of M left this month", pill + Send cost labels from the table, typed paid wording puts the cost on Send, 0 left disables paid pills/Send (Enter too) with a "0 left this month · See plans" link to `/pricing`, completed paid runs invalidate the quota. `QuickEdit.tsx`: Run + menu cost labels via `costLabelFor`. AC1/2/4/5/6 covered; AC3 refresh hook is in place, the "1 credit used · N left" result line waits for US-EDIT-051. BL-60 was already in BACKLOG.md. Gates: `npm run check` clean; client vitest 94 files / 1231 passed; `v3-assistant-cost.spec.ts` 3/3.
- **2026-12-02 — PR #106 Codex review round 1.** Typed text that asks for design ideas is free (and can be sent at 0 left). `useAssistantQuota` returns `{ remaining, limit, stale: true }` while a refetch is in flight, so paid actions are enabled and the header keeps the last known count. Make a version choices and question chips (`.v3-cost`) show their cost. The Quick edit image Run label reads `photo-adjust`. Each Quick edit menu option now carries its own cost in a `<span className="v3-cost" aria-hidden="true">`, so its accessible name stays its label. Fit and Light show Free, Re-centre reads `photo-adjust`, and text options read `rewrite-text`. The label beside the menu button is gone.
- **2026-12-02 — Codex round 2.** Typed text is paid only when it explicitly asks for a background or backdrop (theme words alone are free; asking for design ideas is free). While a question is pending, Send's cost and its 0-left gating come from the action that asked it (an open-house answer is make-version, so Free). A quota request still running after 1500 ms hides the header count; paid controls stay enabled during any refetch. The timer runs inside the request because React Query notifies observers on its own scheduler.
- **2026-12-02 — D8 (US-EDIT-051 out of the milestone).** New `assistantFeatures.ts` sets `GENERATE_BACKGROUND_ENABLED = false` (BL-66), which hides the Generate a background pill. While the flag is off, a typed backdrop request is Free and stays enabled at 0 left. `V3AssistantPanel.spec` and `assistantCost.spec` mock the flag to true; the new `assistantFeatures.spec.tsx` covers the real flag. `e2e/editor/v3-assistant-cost.spec.ts` now asserts that the pill is absent. **Not updated:** `e2e/editor/v3-assistant-panel.spec.ts` (US-EDIT-023) still expects the pill at lines 40, 113 and 136-147.

---

## Out of Scope

- Changing prices, plan limits or what counts as a generation (EPIC-PAY-05)
- A credits ledger or credit purchase
- The legacy editor compose badge (BL-60)
- Quota anywhere other than the Assistant panel and Quick edit

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-008-assistant-cost-quota` · **PR:** #_____
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-008 — cost labels + monthly allowance in the Assistant (display only)
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-008/.
VERIFIED CONTEXT (2026-12-01):
- Quota: GET /infographics/generations/usage/quota (generations.controller.ts:18, usageLimitService.getUsageQuotaForUser);
  client call already exists in client/src/lib/api.ts:391.
- Cost table: ASSISTANT_CREDITS in shared/assistant.ts (US-EDIT-045).
- Panel: V3AssistantPanel.tsx (US-EDIT-023); Quick edit has no paid options in this milestone.
Rules: display only — never change charging; touch only mapped files; gates; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-008-01 | E2E | P0 | Panel home shows "Free" / "1 credit" on pills and "3 of 3 left this month" (mocked quota) | 🔲 | |
| TC-EDIT-008-02 | E2E | P0 | Quota 0 → Generate a background disabled with See plans; Design ideas enabled | 🔲 | |
| TC-EDIT-008-03 | E2E | P1 | Quota endpoint 500 → no count shown; actions enabled | 🔲 | |
| TC-EDIT-008-04 | Unit | P1 | Typed "diwali background" → Run shows 1 credit; nothing starts until Run | 🔲 | |
| TC-EDIT-008-05 | E2E | P1 | Paid run completes → count refetched and decreases by 1 | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 + editor E2E · reviewed by Codex · squash-merged
- [ ] BL-60 row present in `docs/agile/BACKLOG.md`

---

*Story created: 2026-08-26 · re-scoped: 2026-12-01*

## Orchestrator verification — 2026-12-02

- Reviews: Codex rounds 1–3 → **Approve** (round 3). Author Claude Opus (quota → Opus per ADR-004).
- Gates: `npm run check` exit 0; client unit **1312 passed / 1 skipped** + 2 round-3 tests (fail-before/pass-after); assistant + Quick edit E2E **19/19**; CI Gate 1 + Scope pass.
- D8: `GENERATE_BACKGROUND_ENABLED = false` hides the paid pill; AC3 receipt moves with US-EDIT-051 (BL-66).
- Follow-up (non-blocking, Codex): an Enter-key test for a typed paid request at 0 left with the flag on.

- 2026-12-07 — Reconciled: merged in PR #106 (milestone branch) and PR #110 (`main`, 2026-12-03).
