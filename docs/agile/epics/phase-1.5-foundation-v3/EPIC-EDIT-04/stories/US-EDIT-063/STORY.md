---
title: Story Card — US-EDIT-063
type: story
tags: [orion, story, phase-1.5, ai-assistant, credits, charging]
updated: 2026-12-16
---

# Story Card — US-EDIT-063 — Backdrop pricing and charge: 5 credits, charged on success, once per request

> **Status:** ✅ Done — merged to `main` in [PR #126](https://github.com/din-prajapati/infographic.io/pull/126) (2026-12-17); charge verified live (5 credits once per request).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-13-generate-background](../../milestones/M-EDIT-13-generate-background.md)
> **Size:** S
> **Depends on:** US-EDIT-062 (the `backdrop` request and its `requestId`)
> **Author / reviewer:** Claude Opus (charging, ADR-004) / Codex
> **Created:** 2026-12-14 | **Closed:** —
> **Source:** [ADR-006](../../../../../decisions/ADR-006-usage-ledger-and-charging.md) rules 3, 6, 7, 9 · `shared/credits.ts` (`background-image`: 5) · BL-66 item 5 (receipt) · US-EDIT-008 AC3

---

## Story

*As* an agent generating backdrops
*I want* to pay the backdrop price (5 credits), only when the backdrops actually arrive, and only once per press
*So that* a backdrop never costs me the price of a full AI design, a failure costs nothing, and a network retry never charges me twice

---

## Acceptance Criteria

- [x] **AC1 [price]:** A generation started with `backdrop` (US-EDIT-062) is priced `CREDIT_COSTS['background-image']`
  (5): `assertCanSpend` reserves 5, the usage ledger row records `actionId: 'background-image'` and `credits: 5`, and
  the charge is 5. A request without `backdrop` is still priced `ai-design` by tier (unchanged). No credit number is
  written outside `shared/credits.ts`.
- [x] **AC2 [charge on success only]:** A backdrop run that completes is charged once, keyed by the run's
  idempotency key. A run that fails or times out writes a ledger row with its failed outcome and charges nothing; the
  reservation is released. (ADR-006 rule 7.)
- [x] **AC3 [once per request]:** Two requests with the same `backdrop.requestId` produce exactly one ledger row and
  one charge (TC-03 asserts both counts).
- [x] **AC4 [refused before spend]:** An organization with fewer than 5 credits left gets 402 `out_of_credits` before
  any provider call and before any generation row is created. HD or Ultra `quality` on a backdrop request → 400
  (backdrops are Standard only in this milestone).
- [x] **AC5 [receipt data]:** `GET /infographics/generations/:id/variations` for a completed backdrop run returns
  `creditsCharged: 5`; `GET /infographics/generations/usage/quota` reflects the new balance on the next read. No
  provider or model name appears in either response (ADR-006 rule 9).

---

## Out of Scope

- The client confirm bar and the "5 credits used · N left" line on the result card: US-EDIT-051 (it reads AC5's fields)
- Changing any price in `shared/credits.ts`, or the AI design / regenerate prices
- HD backdrops (`hd-photo-action`)
- Refund flows for a completed run the user discards (Discard after a successful run is still charged)
- Fair-use caps (free actions only; US-PAY-121)

---

## Engineering / PR

- **Branch:** `feat/edit/m-13-generate-background` (milestone branch; no per-story branch) · **PR:** #_____
- **Primary files touched:** see [TASKS.md](./TASKS.md)
  - `api/src/modules/infographics/services/generations.service.ts`
  - `api/src/modules/ai-generation/services/ai-orchestrator.service.ts`
  - `api/src/modules/infographics/dto/generate-from-chat.dto.ts` (quality rule for `backdrop`)

---

## AI Implementation Prompt

```
Story: US-EDIT-063 — Backdrop pricing and charge (M-EDIT-13). Requires US-EDIT-062 merged into the milestone branch.
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-063/.
VERIFIED CONTEXT (2026-12-14, main @ 50700e8):
- generations.service.ts generateFromChat: assertTierAccess, then assertCanSpend(orgId, creditsFor('ai-design', tier))
  returns a release callback; the release runs when the background run ends.
- ai-orchestrator.service.ts (~580-615): ledger.record({ source:'generation', actionId: action, credits:
  creditsFor(action, tier), idempotencyKey: infographicId, ... }) and, only when run.outcome === 'ok',
  credits.charge({ credits, actionId, idempotencyKey: infographicId }). creditsFor only knows 'ai-design' and
  'regenerate-design' — a backdrop must use CREDIT_COSTS['background-image'] instead.
- CreditsService (api/src/modules/usage/credits.service.ts): balance, assertCanSpend, charge, refund.
- Usage quota endpoint: GET /infographics/generations/usage/quota (client: client/src/lib/api.ts ~412).
Rules: tests first; touch only mapped files; never hard-code 5 — read CREDIT_COSTS; ids only in logs;
/security-review not required unless auth changes. Report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-063-01 | Unit | P0 | Backdrop run → `assertCanSpend(5)`, ledger `background-image`/5, charge 5 | ✅ | |
| TC-EDIT-063-02 | Unit | P0 | Failed backdrop run → ledger row with failed outcome, no charge, reservation released | ✅ | |
| TC-EDIT-063-03 | Unit | P0 | Same `requestId` twice → one ledger row, one charge | ✅ | |
| TC-EDIT-063-04 | Unit | P0 | Non-backdrop request still priced `ai-design` by tier (regression) | ✅ | |
| TC-EDIT-063-05 | Unit | P1 | 4 credits left → 402 `out_of_credits`, no provider call, no row | ✅ | |
| TC-EDIT-063-06 | Unit | P1 | `quality: 'hd'` with `backdrop` → 400 | ✅ | |
| TC-EDIT-063-07 | Unit | P1 | Variations for a completed backdrop run carry `creditsCharged: 5`, no provider/model fields | ✅ | |

---

## Definition of Done

- [x] All ACs ✅ · Gate 1 (`npm run check`, `npm run test:unit`) · payments unit tests (`npm run test:payments:unit`) green
- [ ] Reviewed by Codex; squash-merged into `feat/edit/m-13-generate-background`

---

*Story created: 2026-12-14*
