---
title: Story Card — US-EDIT-068
type: story
tags: [orion, story, phase-1.5, ai, assistant, imagery]
updated: 2026-12-15
revised: 2026-12-15 — unlisted features are left out, not flagged (owner decision)
---

# Story Card — US-EDIT-068 — "Design from my listing" in V3: photo first, three-question card, acknowledgement, labelled results

> **Status:** ✅ Done — merged to `main` in [PR #125](https://github.com/din-prajapati/infographic.io/pull/125) (2026-12-17), changes in [PR #127](https://github.com/din-prajapati/infographic.io/pull/127); acceptance criteria verified 2026-12-29: unit TCs pass, TC-EDIT-068-05/08 pass in the browser test; paid runs 2026-12-17/20/26.
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-15-ai-design-without-photo](../../milestones/M-EDIT-15-ai-design-without-photo.md)
> **Size:** M
> **Depends on:** US-EDIT-066 (label), US-EDIT-067 (server path)
> **Author / reviewer:** Claude Opus (spends credits) / Codex
> **Created:** 2026-12-15 | **Closed:** —
> **Source:** [ADR-007](../../../../../decisions/ADR-007-ai-imagery-and-listings.md) §3 · spec 2026-11-15 §3.3 (empty-canvas pill "Design from my listing") · mockup canvas (screen to be added)

---

## Story

*As* an agent in the V3 editor who wants an AI design for a listing
*I want* to be asked for a photo first, and if I have none, to describe the home in three quick taps
*So that* I get a design that matches what I have in mind, and I knowingly choose to use an illustrative image

---

## Acceptance Criteria

- [x] **AC1 [entry]:** The Assistant panel home shows **Design from my listing** (with "10 credits" from
  `CREDIT_COSTS['ai-design']`) when the design has a saved Property. Without a saved Property it asks the agent to
  save the listing first and starts nothing.
- [x] **AC2 [photo first]:** If the Property has a durable listing photo, the run uses it (the existing real-photo
  path) and no question card appears. If it has none, the Assistant shows "Add a listing photo for the best result"
  with **Upload photo** (opens the Listing panel's photo upload) and **Generate an image instead**. Nothing is
  generated until the agent picks one.
- [x] **AC3 [question card]:** **Generate an image instead** opens one card with three questions, each answered in one
  tap, pre-filled where the Listing knows (beds; features), with **Skip** (uses defaults: exterior, home type asked as
  apartment, modern):
  1. *What should buyers see?* Exterior · Living room · Bedroom · Balcony or view · Amenities
  2. *What does the home look like?* Home type (apartment, villa, independent house, row house, penthouse, studio) ·
     style (modern, classic, traditional Indian, minimal) · storeys or floor
  3. *What should stand out?* Chips for the Listing's features only, plus an optional note (≤300 characters) for
     mood and look. As the agent types, the card checks the note with `shared/property-features.ts` (US-EDIT-067):
     a feature the Listing doesn't have shows under the note as "Your listing doesn't have a pool, so it won't be in
     the image." with **Add pool to Listing** (saves it to the Property, then the chip appears). Generate stays
     enabled; nothing is blocked.
- [x] **AC4 [acknowledgement and cost]:** The card's Generate button shows "10 credits" and, directly above it, the line
  "This creates an illustrative image, not a photo of the property. I'll disclose it where required." Pressing
  Generate sends `illustrativeProperty` with `acknowledged: true` (US-EDIT-067). There is no separate checkbox; the
  button is the act.
- [x] **AC5 [results]:** Three options preview through `ResultCard`; each image carries
  `aiLabel: { kind: 'illustrative-property', on: true }` (US-EDIT-066). If `leftOutFeatures` is not empty, the
  result says "I left out the pool: it isn't in your listing." with **Add pool to Listing**. Keep = one undo step.
  All text elements stay linked to Listing.
- [x] **AC6 [replace later]:** After Keep (never during the preview), selecting a generated property image shows
  **Replace with real photo** in its toolbar;
  replacing it removes the `aiLabel` and records nothing further.
- [x] **AC7 [errors]:** 402 → "Not enough credits · See plans"; 422 `photo_or_choice_required` cannot occur from this
  flow (guard test); a failed run → "The designs didn't finish. Your design is unchanged. No credits were used."

---

## Out of Scope

- Deception refusals and market switch (US-EDIT-069)
- Background generation (M-EDIT-13) and Restyle photo (M-EDIT-14)
- Changing Design ideas (US-EDIT-047), which uses proven templates, not generation
- The legacy editor's AI design UI

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-068-design-from-listing` · **PR:** #_____
- **Primary files touched:** see [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-068 — "Design from my listing" in V3 (M-EDIT-15). Requires US-EDIT-066 and US-EDIT-067 merged.
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-068/.
VERIFIED CONTEXT (2026-12-15, main):
- V3 has no AI design entry: only legacy RightSidebar.tsx and AIChatBox.tsx call generationsApi.generate
  (client/src/lib/api.ts ~425).
- Assistant panel: client/src/components/editor/v3/assistant/V3AssistantPanel.tsx (home pills ~1057),
  ResultCard.tsx, resolvers/, paid gate in hooks/useAssistantQuota.ts, costs in shared/credits.ts.
- Listing panel and photos: V3ListingPanel.tsx.
- Placement: loadAiVariationToCanvas with composition 'background' keeps template elements (US-EDIT-011).
Rules: tests first; touch only mapped files; the acknowledgement line text is exact (legal wording); report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-068-01 | Unit | P0 | Property with photo → real-photo path, no card | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-068-02 | Unit | P0 | No photo → Upload / Generate choice; nothing sent before a choice | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-068-03 | Unit | P0 | Generate sends `illustrativeProperty` with answers and `acknowledged: true` | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-068-04 | Unit | P0 | Feature chips come only from the Listing | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-068-04b | Unit | P0 | Note names an unlisted feature → inline message + Add to Listing; Generate still enabled | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-068-04c | Unit | P1 | `leftOutFeatures` in the result → "I left out …" line with Add to Listing | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-068-05 | E2E | P0 | Pill → Generate instead → 3 taps → 10 credits → 3 labelled options → Keep → Undo | ✅ | Passes (verified 2026-12-29, Playwright headless on local, all API calls mocked) |
| TC-EDIT-068-06 | Unit | P1 | Skip sends defaults | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-068-07 | Unit | P1 | Replace with real photo removes the label | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-068-08 | E2E | P1 | 402 → See plans, no preview | ✅ | Passes (verified 2026-12-29, Playwright headless on local, all API calls mocked) |
| TC-EDIT-068-09 | Manual | P1 | One real paid run on local dev (owner approves the spend) | ✅ PASS (attempt 3, 2026-12-17) | 3 labelled options in 9.4 s; 10 credits once, ledger + provider cost $0.184; audit + acknowledged + Terms 2026-07-08; Keep/Undo/Redo; export XMP; no text in logs. Finding: letter-like marks on car number plates (see 067 AC10 note). [Evidence](../../../../../../testing/reports/2026-12-tc-edit-068-09/ATTEMPT-3.md). Earlier: attempt 1 ([socket hang up](../../../../../../testing/reports/2026-12-tc-edit-068-09/REPORT.md)) and attempt 2 ([stall before preview](../../../../../../testing/reports/2026-12-tc-edit-068-09/ATTEMPT-2.md), fixed by US-EDIT-073) failed 2026-12-16. |
| TC-EDIT-068-10 | Unit | P0 | Photo prompt: same building, one light per option, no brand colours, typography or feature names; the type becomes a fixed word | ✅ | Owner decision 2026-12-20; label deferred (ADR-007 §2a) |
| TC-EDIT-068-11 | Unit | P1 | Three photo options get three prompts and names; a 4:5 canvas crops the photo to 4:5 | ✅ | |
| TC-EDIT-068-12 | Component | P1 | The card sends the canvas shape and listing type, and shows option names ("Option n" on older runs) | ✅ | |
| TC-EDIT-068-13 | Unit | P0 | Any listing photo is sent as a JPEG, at most 2560 px | ✅ | Found in the 2026-12-20 browser test: an AVIF listing photo named .png was refused every time |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 · Assistant e2e · TC-09 with owner approval
- [ ] Reviewed by Codex; squash-merged into `feat/edit/m-15-ai-design-without-photo`

---

*Story created: 2026-12-15*
