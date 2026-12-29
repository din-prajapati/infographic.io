---
title: Story Card — US-EDIT-069
type: story
tags: [orion, story, phase-1.5, ai, imagery, compliance, markets]
updated: 2026-12-15
---

# Story Card — US-EDIT-069 — Deception refusals and per-market control of labels and features

> **Status:** ✅ Done — merged to `main` in [PR #125](https://github.com/din-prajapati/infographic.io/pull/125) (2026-12-17); acceptance criteria verified 2026-12-29: TC-EDIT-069-01 to 05 pass; migration `20261216000000_organization_country` present. Per-market values beyond the defaults wait on the BL-72 lawyer review (AC5).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-15-ai-design-without-photo](../../milestones/M-EDIT-15-ai-design-without-photo.md)
> **Size:** M
> **Depends on:** US-EDIT-066 (`labelLocked` hook), US-EDIT-068 (the flow it can turn off)
> **Author / reviewer:** Claude Opus / Codex
> **Created:** 2026-12-15 | **Closed:** —
> **Source:** [ADR-007](../../../../../decisions/ADR-007-ai-imagery-and-listings.md) §4.4, §4.7

---

## Story

*As* Buildographic
*I want* to refuse requests that pass a generated image off as a photo, and to tighten labels or switch features off per market
*So that* we never help an agent deceive, and we can follow a new law in a day without redesigning a feature

---

## Acceptance Criteria

- [x] **AC1 [refusals]:** The Assistant router (`assistant-llm.service.ts` system prompt) and a server-side check on
  every AI image request refuse requests to hide that an image is generated or altered — e.g. "make it look like a
  real photo", "remove the AI label/marks", "no disclaimer", "say it's the actual property". The refusal reads:
  "I can't hide that an image is generated or edited. You can remove the label yourself, and you're responsible for
  disclosure where required." Nothing is charged; the run is recorded with outcome `refused`.
- [x] **AC2 [not over-refusing]:** "make it look realistic", "photorealistic style" and "more natural lighting" are
  **not** refused (test list of 10 allowed and 10 refused phrasings, in English and Hinglish).
- [x] **AC3 [market]:** `Organization` gains `country` (ISO 3166-1 alpha-2, default `IN`), with a migration, set in
  Settings › Organization by an admin. Existing organizations get `IN`. **Owner decision 2026-12-15:** with no admin
  role yet, any member can set it (as for other organization settings). This must be admin-only before any market
  gets stricter rules than the defaults (BL-74).
- [x] **AC4 [policy table]:** One shared table `shared/ai-image-policy.ts` maps a market (country, or country +
  region code such as `US-CA`) to `{ labelLocked: boolean, generatedPropertyImage: boolean, restylePhoto: boolean }`.
  Default for every market: `{ false, true, true }`. Changing a value needs only an edit to this table (no new code
  path). The policy is enforced on the server (feature off → 403 `not_available_in_market`) and read by the client
  (feature hidden; `labelLocked` hides the label's ×).
- [x] **AC5 [initial values]:** The table ships with defaults only. Values for California, Wisconsin, New York and
  India are filled in after the BL-72 lawyer review, as a one-line change each.

---

## Out of Scope

- Detecting the market from IP or billing address
- State or region selection for US customers beyond an optional region code field
- Content Credentials in exports (US-EDIT-070)

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-069-refusals-and-markets` · **PR:** #_____
- **Primary files touched:** see [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-069 — Deception refusals and per-market control (M-EDIT-15). Requires US-EDIT-066 and 068 merged.
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-069/.
VERIFIED CONTEXT (2026-12-15, main):
- Router system prompt: api/src/modules/assistant/assistant-llm.service.ts (ROUTER_SYSTEM_PROMPT); listing-fact
  guard precedent in assistant.service.ts.
- Organization model has no country field today (api/prisma/schema.prisma).
- Settings panes: client/src/features/settings/panes/.
Rules: tests first; touch only mapped files; schema change needs a migration; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-069-01 | Unit | P0 | 10 deceptive phrasings refused, nothing charged | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-069-02 | Unit | P0 | 10 legitimate "realistic" phrasings allowed | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-069-03 | Unit | P0 | Market with `generatedPropertyImage: false` → 403 on the server | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-069-04 | Unit | P1 | `labelLocked: true` → label × hidden | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-069-05 | Unit | P1 | Migration sets existing organizations to `IN` | ✅ | Passes (verified 2026-12-29, unit) |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 · migration check
- [ ] Reviewed by Codex; squash-merged into `feat/edit/m-15-ai-design-without-photo`

---

*Story created: 2026-12-15*
