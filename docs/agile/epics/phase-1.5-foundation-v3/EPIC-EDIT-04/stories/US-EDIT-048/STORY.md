---
title: Story Card — US-EDIT-048
type: story
tags: [orion, story, phase-1.5, ai-assistant, lifecycle]
updated: 2026-12-07
---

# Story Card — US-EDIT-048 — Make a version: Open house, Sold, Price improved

> **Status:** ✅ Done — merged to the milestone in [PR #103](https://github.com/din-prajapati/infographic.io/pull/103), to `main` in [PR #110](https://github.com/din-prajapati/infographic.io/pull/110) on 2026-12-03 (reconciled 2026-12-07).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** M
> **Depends on:** US-EDIT-045, US-EDIT-023, US-EDIT-046, US-EDIT-052 (status element on curated templates)
> **Author / reviewer:** Claude (code-agent, Sonnet) / Codex
> **Created:** 2026-12-01 | **Closed:** —
> **Source:** [Spec 2026-11-15 §4 call 15](../../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) · mockup v4 scene 5 · decision D3 (pulled forward from US-KIT-004, approved 2026-12-01)

---

## Story

*As* an agent whose listing moves from Just listed to Open house to Sold
*I want* the Assistant to turn my current design into the next version in one step
*So that* I stop rebuilding the same poster every time the listing's status changes

---

## Acceptance Criteria

- [x] **AC [happy-path]:** **Open house** — asks exactly one `question` — "When is the open house?" — with a free-text answer and **Skip**. The result previews the design with `property.status` = `OPEN HOUSE · <answer>` (Skip → `OPEN HOUSE`, and the card's "I assumed" line says the time was left off). A free-text CTA element (`agent.cta` or name "CTA") is reworded to an invitation by the text model. Price, specs, contact and photos are listed under "Not touched".
- [x] **AC [happy-path]:** **Sold** — no question; preview sets status to `SOLD` and rewords the CTA to invite sellers (e.g. "Thinking of selling?").
- [x] **AC [happy-path]:** **Price improved** — if the listing has a pending price change (`listingPendingChanges` includes the price), the preview applies the new price and sets status to `PRICE IMPROVED`. If not, no preview: a message "Update the price in Listing first. Your listing still says <price>." with **Open Listing**.
- [x] **AC [contract]:** **Keep** stages the status through the listing workflow (`v3ListingActions.setPending` + `applyToDesign`) as one undo step, so the change shows in the Listing panel as a pending listing edit and is saved to the Property only through the existing **Save property** flow. The Assistant never writes the Property itself.
- [x] **AC [edge-case]:** A design with no element bound to `property.status` gets a result card that says "This design has no status label" with **Design ideas** as the next step; nothing is changed.
- [x] **AC [error-path]:** If the text model fails while rewording the CTA, the version still previews with the status change and the CTA unchanged, and the card notes "Button wording left as it was"; if the action itself fails, the card says so and the canvas is unchanged.
- [x] **AC [cost]:** All three are Free (`ASSISTANT_CREDITS['make-version'] = 0`); CTA rewording uses the text model only.

---

## Template limits from US-EDIT-053 (merged #97, 2026-12-01)

- **Open-house flyer has no `property.status` element** (its fixed "OPEN HOUSE" title states the status) → AC5's "This design has no status label" message is the expected result there.
- **One-line status capacity** (`floor(width / (0.62 × fontSize))`): IG story **36**, square **34**, MLS sheet **35** characters. IG story and square wrap to two lines (≥ 48 chars); **MLS has no second line**, so keep statuses ≤ 35 characters there (e.g. `OPEN HOUSE · Sun 15 Nov · 4–6 pm` = 32).

---

## Out of Scope

- Festival greeting version (it is a background — US-EDIT-051)
- Multi-asset lifecycle kits, scheduling, or posting (EPIC-KIT-01)
- Editing the open-house date as a structured field (`openHouse.date` slot) — v1 writes status text only

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-048-make-a-version` · **PR:** #_____
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-048 — Make a version (Open house / Sold / Price improved), free, via the listing workflow
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-048/.
VERIFIED CONTEXT (2026-12-01):
- property.status is a free string on the listing (shared/listingWorkflow.ts:6); resolveSlot maps
  'property.status' → p.status (client/src/lib/v3ListingWorkflow.ts:23-37).
- Listing actions: v3ListingActions in client/src/hooks/useV3ListingWorkflow.ts:68 — setPending, applyToDesign,
  undoLastApply …; listingPendingChanges(snapshot) in v3ListingWorkflow.ts:94; applyListingSnapshot is pure (62)
  and is how to build the preview candidate without touching the store.
- CTA elements in curated templates use slot 'agent.cta' (premium-templates.data.ts:393).
Rules: replace only your stubs + tests; gates; report ≤10 lines. If Keep cannot be one undo step with the
existing actions, STOP and ask — do not edit useV3ListingWorkflow.ts.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-048-01 | Unit | P0 | Open house + "Sun 15 Nov · 4–6 pm" → candidate status text exact; price/contact elements identical | 🔲 | |
| TC-EDIT-048-02 | Unit | P0 | Open house + Skip → `OPEN HOUSE` and an `assumed` line | 🔲 | |
| TC-EDIT-048-03 | E2E | P0 | Sold → Keep → status element shows SOLD; Listing panel shows a pending status edit; Undo reverts | 🔲 | |
| TC-EDIT-048-04 | Unit | P0 | Price improved without a pending price change → message, no candidate | 🔲 | |
| TC-EDIT-048-05 | Unit | P1 | Price improved with pending price → new price + PRICE IMPROVED | 🔲 | |
| TC-EDIT-048-07 | Unit | P1 | CTA model failure → status preview offered, CTA text unchanged, note shown | 🔲 | |
| TC-EDIT-048-06 | E2E | P1 | Design without a status element → "no status label" card, canvas unchanged | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 + editor E2E · reviewed by Codex · squash-merged
- [ ] EPIC-KIT-01 / US-KIT-004 notes that Open house / Sold / Price improved shipped here

---

*Story hardened: 2026-12-01*

## Implementation Update (log)

- **2026-12-02 — T1 implemented (Wave B′ server-only scope).** Replaced the server stub with Open house's single time question, answered/Skip statuses and assumption, Sold's seller CTA, and Price improved's pending-price proposal or price-first message. CTA text uses `AssistantLlmService.streamText` with the exported shared timeout/child-signal helper; failures keep the status proposal, omit CTA replacement and note "Button wording left as it was". No Property writes or context mutations. Extended shared args; retained optional `kind` and legacy `instruction` so existing router/quick-edit contracts still dispatch, while missing/invalid versions receive an unavailable error. All 14 existing action tests preserved; eight added (22 passing).
- **Verification:** `npm run check` exited 0 (`tsc && npm run check:api`; `tsc --noEmit -p api/tsconfig.json`). `npm run test:unit` exited 0: backend `Test Files 77 passed (77)`, `Tests 1169 passed (1169)`; client `Test Files 82 passed (82)`, `Tests 1010 passed | 1 skipped (1011)` (existing skip unchanged). Focused action run with `--no-cache`: `Test Files 1 passed (1)`, `Tests 22 passed (22)`. An earlier direct focused invocation passed its assertions but exited 1 on a junction cache-write EPERM; a piped gate retry hit npm-path EPERM. The subsequent unpiped required gates above exited 0.
- **Remaining scope:** T2/client previews, Skip/Open Listing/Design ideas controls, Keep/undo integration (AC4), missing-status handling (AC5), E2E and the KIT note remain deferred per TASKS.md's T1-only instruction. AC1/AC2/AC3/AC7 server portions are covered; full ACs and DoD stay unchecked. Gates 2/3 are inapplicable to this server-only change; live API smoke/integration were not run (no DI/schema changes and no environment files, per task constraints). No commits, pushes, PRs or out-of-scope replay files created.

## Orchestrator verification — 2026-12-02

- Four review rounds (Codex 1–3, Claude Opus 4 — Codex out of quota). Round-4 Opus NB1/NB2 fixed with a fail-before/pass-after test.
- Gates: `npm run check` exit 0; assistant client tests **134/134**; API `tests/assistant` **228/228**; E2E `v3-assistant-make-version` **2/2**; CI Gate 1 + Scope **pass**.
- Follow-up (not blocking): when the design has no applied price, the no-change notice keeps the server's wording (Opus NB3).

- 2026-12-07 — Reconciled: merged in PR #103 (milestone branch) and PR #110 (`main`, 2026-12-03).
