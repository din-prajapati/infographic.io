---
title: Story Card — US-EDIT-067
type: story
tags: [orion, story, phase-1.5, ai, generation, imagery]
updated: 2026-12-15
revised: 2026-12-15 — unlisted features are left out, not flagged (owner decision)
---

# Story Card — US-EDIT-067 — No-photo generation on the server: text-free image from listing specs and answers

> **Status:** ✅ Done — merged to `main` in [PR #125](https://github.com/din-prajapati/infographic.io/pull/125) (2026-12-17), prompt updates in [PR #127](https://github.com/din-prajapati/infographic.io/pull/127); acceptance criteria verified 2026-12-29: TC-EDIT-067-01 to 19 pass (067-09 waived by the owner 2026-12-15). Paid runs 2026-12-20/26.
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-15-ai-design-without-photo](../../milestones/M-EDIT-15-ai-design-without-photo.md)
> **Size:** M
> **Depends on:** — (calls US-EDIT-065's service when merged; stub the call until then)
> **Author / reviewer:** Claude Opus (paid generation path, ADR-004) / Codex
> **Created:** 2026-12-15 | **Closed:** —
> **Source:** [ADR-007](../../../../../decisions/ADR-007-ai-imagery-and-listings.md) §3, hard line 3 · `buildImagePrompt` finding (2026-12-15)

---

## Story

*As* an agent with no listing photo who chose to generate one
*I want* the image built from my Listing and my answers, with no text in it
*So that* the design shows what I described, and every fact stays editable text

---

## Acceptance Criteria

- [x] **AC1 [request]:** `POST /infographics/generations` accepts an optional `illustrativeProperty` object:
  `{ propertyId, acknowledged: true, answers: { view: 'exterior'|'living-room'|'bedroom'|'balcony-view'|'amenities',
  homeType: 'apartment'|'villa'|'independent-house'|'row-house'|'penthouse'|'studio', style:
  'modern'|'classic'|'traditional-indian'|'minimal', storeys?: number (1–60), floor?: number (0–200),
  features: string[] }, note?: string (≤300) }`. `acknowledged` must be `true` (400 otherwise). It cannot be combined
  with `photoReference` or `backdrop` (400).
- [x] **AC2 [ownership]:** The property must belong to the caller's organization (404 otherwise, no row created).
  `answers.features` must be a subset of the Property's `features` (400 `feature_not_in_listing` otherwise).
- [x] **AC2a [no unlisted features, from the note either]:** A new `shared/property-features.ts` holds a vocabulary of
  common property features with synonyms (e.g. pool: "pool", "swimming pool"; garden: "garden", "lawn"; sea view:
  "sea view", "ocean view"; terrace, rooftop, gym, clubhouse, parking, lift, jacuzzi, fireplace, lake or river view).
  The server matches the note against it (whole words, case-insensitive). A matched feature that the Property does
  not list is removed from the note before the prompt is built, and returned on the row and in `GET /:id/variations`
  as `leftOutFeatures` (canonical names). The run still goes ahead and is charged normally. Known limit: phrasing
  outside the vocabulary is not caught; US-EDIT-069 owns wider refusals.
- [x] **AC3 [text-free prompt]:** The run uses the text-free builder (US-AI-051 path in
  `infographic-prompt.builder.ts`) extended with the answers and the Property's type, beds and features. The prompt
  never contains price, area figures, address, locality name, phone, email, agent or brokerage name, and asks for
  no text, signage or numbers (unit test checks each). The row stores `composition: 'background'` and
  `imageKind: 'illustrative-property'`; `GET /:id/variations` returns `imageKind` and `leftOutFeatures`.
- [x] **AC4 [no silent invention, all callers]:** A request with **no** `photoReference`, `backdrop` or
  `illustrativeProperty` no longer uses the "property photo as full background" poster prompt. It returns 422
  `photo_or_choice_required` ("Add a listing photo, or choose to generate an illustrative image") before any credit
  check or provider call. Regenerating a pre-existing poster row follows the same rule.
- [x] **AC5 [legacy check]:** The legacy editor's AI design (`editor=legacy`, `RightSidebar.tsx`, `AIChatBox.tsx`)
  shows the 422 message as its existing error state (PT-10) and does not crash. Verified by a test or recorded in the
  PR with a screenshot.
- [x] **AC6 [audit]:** On start, the server opens an audit record (`kind: 'generated-property'`, answers, note as the
  agent typed it, `leftOutFeatures`, Terms version) and records `acknowledged`, via US-EDIT-065's service. Price is unchanged: `ai-design` by tier,
  charged on success (ADR-006).

- [x] **AC7 [regenerate needs a new acknowledgement]:** (Owner decision 2026-12-15.) Regenerating an
  illustrative-property row requires `acknowledged: true` in the regenerate request (400 otherwise, before credits).
  The new audit record (with `regeneratedFrom`) records its own `acknowledged` event with the Terms version. Poster
  and real-photo rows keep returning 422 on regenerate (the photo is not stored on the row; BL-75).
- [x] **AC8 [regenerate ownership]:** (Owner decision 2026-12-15; pre-existing bug made worse by the audit record.)
  `POST /infographics/generations/:id/regenerate` takes the caller from the JWT. A generation outside the caller's
  organization returns 404 (the same as a missing id) before any check, credit or audit write. The new row and its
  audit record carry the **caller's** `userId`, not the original creator's, so the `acknowledged` event names the
  person who pressed regenerate. Credits come from the caller's organization (which is the row's organization).
- [x] **AC9 [read ownership]:** (Owner decision 2026-12-17.) `GET /infographics/generations/:id/status`,
  `GET /:id/variations` and `POST /:id/compose` take the JWT caller and load the row with
  `findFirst { id, organizationId: caller's organization }`, the same as AC8. Outside the caller's organization → 404,
  the same as a missing id, before any tier, credit, audit or compose work. Same organization → unchanged.
- [x] **AC10 [no text in illustrative images]:** (Owner decision 2026-12-17, ADR-007 §3.) An illustrative-property run
  calls `IdeogramService.generateImage` with `styleOptions` `{ styleType: 'REALISTIC', negativePrompt }` (text,
  letters, numbers, signage, watermarks and similar), and its prompt carries no "real estate", "marketing" or "design"
  framing. `styleOptions` is ported unchanged from M-EDIT-13 commit `5706ebd` (`ideogram.service.ts` and
  `ideogram-style-options.spec.ts`, owner-approved outside the map). Every other caller is unchanged.
  - **Open note (TC-EDIT-068-09 attempt 3, 2026-12-17):** all 6 car number plates in the three images show small,
    blurry, letter-like marks; no readable text. Strictly read, AC10 holds for readable text but not for these marks.
    Follow-up options: number plates in the negative prompt, or no vehicles.
    **Closed (owner decision 2026-12-17):** a parking feature is shown as an empty parking area with no vehicles, and
    "number plates, license plates, vehicle registration" are in the illustrative negative prompt (TC-EDIT-067-17/18).
    To be verified in the next paid run (the M-EDIT-13 listing-photo test). No new paid run made.
- **Accepted test change (owner decision 2026-12-15):** existing fixtures that generated or regenerated with no photo
  and no choice now carry a photo or an illustrative choice, marked "Contract change (US-EDIT-067 AC4)".

---

## Out of Scope

- The V3 screens and question card (US-EDIT-068)
- The label component (US-EDIT-066)
- Generate a background (US-EDIT-062) and Restyle photo (M-EDIT-14)
- A `propertyType` field on Property (the card asks it)
- Idempotency for this path beyond what the generation start already has (BL-63)

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-067-no-photo-generation` · **PR:** #_____
- **Primary files touched:** see [TASKS.md](./TASKS.md)
- **Coordination:** US-EDIT-062 (M-EDIT-13) adds `backdrop` to the same DTO and service. Whichever merges second
  rebases onto the other; keep the three options mutually exclusive.

---

## AI Implementation Prompt

```
Story: US-EDIT-067 — No-photo generation on the server (M-EDIT-15). Read ADR-007 §3 first.
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-067/.
VERIFIED CONTEXT (2026-12-15, main):
- buildImagePrompt (infographic-prompt.builder.ts ~177) is the no-photo poster prompt: "property photo as full
  background" with headline, address, price and agent baked in. The text-free builder is ~407 (US-AI-051).
- Composition: resolveAiComposition in ai-generation/types/ai-composition.types.ts; chosen in
  ai-orchestrator.service.ts ~286.
- Start: generations.controller.ts → generations.service.ts generateFromChat (credit check, tier access).
- Property model: type defaults to "residential" (no apartment/villa field); features String[]; beds, baths.
- Legacy callers: client/src/components/editor/legacy/RightSidebar.tsx:531, client/src/components/ai-chat/AIChatBox.tsx:782.
Rules: tests first; touch only mapped files; never log prompt text or listing facts; /security-review required
(ownership check). Report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-067-01 | Unit | P0 | Valid `illustrativeProperty` → text-free prompt with answers; `imageKind` stored | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-067-02 | Unit | P0 | Prompt contains none of price, address, locality, phone, email, agent, brokerage | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-067-03 | Unit | P0 | No photo and no choice → 422 before credit check and provider call | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-067-04 | Unit | P0 | `acknowledged` missing or false → 400 | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-067-05 | Unit | P0 | Other organization's property → 404, no row | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-067-06 | Unit | P0 | Note "with a swimming pool", Property has no pool → "pool" not in prompt; `leftOutFeatures: ['pool']`; run charged normally | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-067-06b | Unit | P0 | `answers.features` with a feature the Property lacks → 400 `feature_not_in_listing`, before credits | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-067-06c | Unit | P1 | Note names a feature the Property has → kept in the prompt; `leftOutFeatures` empty | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-067-07 | Unit | P1 | Audit opened with answers and `acknowledged` event | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-067-08 | Unit | P1 | Requests with `photoReference` unchanged (regression) | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-067-09 | Manual | P1 | Legacy editor shows the 422 message cleanly | ⏭️ Waived | Owner decision 2026-12-15: the legacy editor will be retired. AC5's code trace stands. |
| TC-EDIT-067-10 | Unit | P0 | Regenerate an illustrative row without `acknowledged: true` → 400 before credits; with it → new audit has its own `acknowledged` event | ✅ | 7e75e19 / 7a1082a |
| TC-EDIT-067-11 | Unit | P0 | Regenerate another organization's generation → 404; no credit check, row or audit | ✅ | 404 via findFirst {id, caller org}; nothing touched |
| TC-EDIT-067-12 | Unit | P0 | Regenerate by a second member of the same organization → new row and audit carry the caller's userId | ✅ | row + audit userId = caller; credits org-1 |
| TC-EDIT-067-13 | Unit | P0 | Status, variations and compose for another organization's generation → 404; nothing else runs | ✅ | 11e33da9 / bc43d10e |
| TC-EDIT-067-14 | Unit | P0 | Same organization → status, variations and compose unchanged | ✅ | 11e33da9 / bc43d10e |
| TC-EDIT-067-15 | Unit | P0 | Illustrative run → REALISTIC style + negative prompt against text; no real estate/marketing/design framing | ✅ | 08f4ef9d / f7646e63 |
| TC-EDIT-067-16 | Unit | P1 | Other generateImage callers send no style options (unchanged) | ✅ | 08f4ef9d |
| TC-EDIT-067-17 | Unit | P0 | A parking feature (covered parking, parking, garage, car park) → "an empty … parking area with no vehicles" | ✅ | a3a265da / ce0933be |
| TC-EDIT-067-18 | Unit | P0 | The illustrative negative prompt names number plates, license plates and vehicle registration | ✅ | a3a265da / ce0933be |
| TC-EDIT-067-19 | Unit | P0 | Scene prompt from country, home, style, listed features and note; three named options per view; a feature word in the headline, name or address no longer drops it; unlisted pool in the negative prompt; 4:5 | ✅ | Owner decision 2026-12-20; the owner tried the exterior prompt on Ideogram's site. Interior, balcony and amenities scenes not yet seen. Replaces the "No text of any kind" line of AC3/AC10 with the negative prompt |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 · `/security-review`
- [ ] Reviewed by Codex; squash-merged into `feat/edit/m-15-ai-design-without-photo`

---

*Story created: 2026-12-15*
