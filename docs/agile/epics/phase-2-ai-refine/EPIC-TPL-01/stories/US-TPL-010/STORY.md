---
title: Story Card — US-TPL-010
type: story
tags: [orion, story, tpl, compliance, assistant]
updated: 2026-12-09
---

# Story Card — US-TPL-010 — Assistant card for cross-market licences

> **Status:** ⏸ On hold (owner, 2026-12-09) — multi-market needs a brainstorm first; see [M-TPL-03](../../milestones/M-TPL-03-multi-market-on-hold.md). **Not for Codex.** Re-harden every AC before un-parking.
> **Feature:** F-TPL-05 — Cross-market compliance
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-03-multi-market-on-hold](../../milestones/M-TPL-03-multi-market-on-hold.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-09 | **Closed:** —
> **Blocked by:** US-TPL-009
> **Domain note:** touches the V3 Assistant (EPIC-EDIT-04 code) but lives here so the epic ships on one branch.
> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screen 10 (Assistant card).

---

## Story

*As an* agent opening a listing in a country that isn't my main market
*I want* the Assistant to tell me straight away that my licence won't show correctly, and let me fix it in one click
*So that* I sort it out before I've designed anything, not at export

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` shows a `MarketLicenceCard` when `designMarket !== org.primaryMarket` **and** `reviewV3Compliance()` (US-TPL-009) returns a `missing-licence` or `foreign-licence` advisory. It appears on the panel home the first time that design opens for that user (remembered per user + design in `localStorage`, try/catch) and whenever Export's "Fix in Assistant" is used.
- [ ] **AC2 [happy-path]:** Copy is fixed text built from `MARKETS` and the advisory — "This listing is in {Market}. Your licence is set up for {Primary market}. Add your {idLabel} number to show it correctly." No model call; no generated wording.
- [ ] **AC3 [happy-path]:** Actions: **Add {idLabel}** opens an inline field and saves to `licenses[market]` via `PUT /api/v1/listing-profiles` (US-TPL-008), then re-binds only the licence line; **Hide licence line on this design** removes the `agent.rera` element as one undo step; **Add {Market} to my markets** (only when the market is not in `org.markets`) calls `PATCH /api/v1/users/organization` (US-TPL-003). After any action the card closes and the advisory is re-checked.
- [ ] **AC4 [security]:** Each action is recorded through `POST /api/v1/assistant/runs/local`, extending `assistantLocalRunSchema` in `shared/assistant.ts` with `COMPLIANCE_LOCAL_VARIANTS = ['licence-add', 'licence-hide', 'market-add']` (`elementId` optional for these). Rows store ids, variant and outcome only — never the licence number, market text or any listing fact. Free action: no credits, not counted against the fair-use cap.
- [ ] **AC5 [error-path]:** If saving fails, the card stays open with "Couldn't save your {idLabel} number. Try again." and nothing on the canvas changes.
- [ ] **AC6 [edge-case]:** The Assistant never suggests, completes or guesses a licence number and gives no legal advice; the inline field starts empty. "Dismiss" hides the card for this design; Export still shows the advisory.
- [ ] **AC7 [regression]:** Existing Assistant actions, `ASSISTANT_ACTION_IDS`, the server registry and quick-edit local runs are unchanged; their tests pass.

---

## Out of Scope

- A server-side Assistant action or model call for compliance
- Proactive cards for anything other than licences
- Kits (EPIC-KIT-01)

---

## Engineering / PR

- **Branch:** `feat/tpl/epic-tpl-01-market-templates`
- **PR:** #_____ (M-TPL-03 PR)
- **Primary files touched:**
  - `client/src/components/editor/v3/assistant/MarketLicenceCard.tsx` (new) + test
  - `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` — mount the card
  - `client/src/components/editor/v3/V3ExportReview.tsx` — "Fix in Assistant" on licence advisories
  - `shared/assistant.ts` — `COMPLIANCE_LOCAL_VARIANTS`, schema extension
  - `api/src/modules/assistant/assistant-conversations.service.ts` — `recordLocalRun` (line ~431) parses `assistantLocalRunSchema`; accept the new variants
  - `api/tests/assistant/*` — local-run cases

---

## AI Implementation Prompt

```
Story: US-TPL-010 — Assistant card for cross-market licences.
Detection = reviewV3Compliance() from US-TPL-009; the card only presents it. No model call, no generated copy,
no licence values in AssistantRun rows or logs. Reuse existing card styles in v3-assistant.css.
Touch only listed files. Gates 1, 2, 4.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-TPL-010-01 | Unit | P0 | IN org, AE design, no AE licence → card shown once per design | 🔲 | |
| TC-TPL-010-02 | Unit | P0 | IN org, IN design → no card | 🔲 | |
| TC-TPL-010-03 | Unit | P0 | recordLocalRun with variant licence-add stores no number | 🔲 | |
| TC-TPL-010-04 | Unit | P1 | Save fails → card stays, canvas unchanged | 🔲 | |
| TC-TPL-010-05 | Manual | P0 | Add DLD Permit → poster line reads "DLD Permit 71234567"; Export shows no advisory | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · tests recorded · Gates 1, 2, 4 pass
- [ ] PR merged · [TASKS.md](./TASKS.md) checked · status ✅ Done
