---
title: Story Card — US-EDIT-076
type: story
tags: [orion, story, phase-1.5, ai, generation, prompt]
updated: 2026-12-24
---

# Story Card — US-EDIT-076 — Stronger exterior prompt for "Design from my listing" without a photo

> **Status:** ✅ Done — merged to `main` in [PR #127](https://github.com/din-prajapati/infographic.io/pull/127) via #128 (2026-12-28); confirmed by an approved paid run 2026-12-26 (home fills the frame, greenery).
> **Feature:** N/A — follow-up to US-EDIT-067 / M-EDIT-15
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** follow-up to [M-EDIT-15-ai-design-without-photo](../../milestones/M-EDIT-15-ai-design-without-photo.md)
> **Linear:** N/A
> **Size:** S
> **Depends on:** US-EDIT-067 (scene prompt, AC10 no-vehicles rule), TC-EDIT-067-19 (owner-tested prompt of 2026-12-20)
> **Created:** 2026-12-24 | **Closed:** —
> **Source:** owner decision 2026-12-24 after a paid test run

---

## Story

*As a* real estate agent using "Design from my listing" without a listing photo
*I want* the generated home to fill the picture, surrounded by greenery, with only a calm strip of sky
*So that* the three options look like a high-end photo of a home, not a small house in an empty lot.

## Background

A paid test (Indian three-bedroom villa, features Balcony and Parking, note "evening light") gave clean but weak images:
the house small in the frame, a huge empty sky, bare boundary walls, a large empty tarmac/parking foreground and
run-down neighbouring buildings. Causes in our prompt: "The upper third is plain, open sky", "with plain, unmarked
walls" and "There is an empty parking area with no vehicles" for exterior views.

The proposed better exterior prompt was written for the owner to try on Ideogram's site. **The owner has not yet
confirmed it there.** This story makes the code produce that prompt; a confirmation run is a separate, owner-run step.

---

## Acceptance Criteria

- [x] **AC1 [exterior framing]:** For `view: 'exterior'`, every option (Front view / Poolside / Garden view / Side view /
  Entrance) asks for the home large in the frame and filling most of the width, with greenery along the front
  ("small palms" and "tropical" only for warm-climate countries, IN and AE, as now). Non-entrance options end with "a
  calm strip of … sky above it". No prompt contains "upper third", "plain, open sky", "plain, unmarked walls",
  "boundary" or "wall" as a scene element other than "details on the walls". The three options stay three different
  prompts with their existing names.
- [x] **AC2 [parking, contract change of US-EDIT-067 AC10]:** A listed parking feature is mentioned only briefly as "a
  clean stone-paved driveway" (with "a covered carport" when the feature is covered), never as "an empty parking area",
  and never in the feature list. Without a listed parking feature, no prompt mentions parking, a driveway or
  vehicles. The no-vehicles guarantee stays: the negative prompt still contains `cars`, `number plates`,
  `license plates` and `vehicle registration`.
- [x] **AC3 [negative prompt]:** The illustrative negative prompt keeps every current term (text, letters, numbers,
  signage, watermarks, number plates, license plates, vehicle registration, people/crowd unless the note asks for
  people, cars, blurry, distorted architecture, an unlisted pool and every left-out feature) and adds `boundary wall`,
  `empty road` and `run-down buildings`.
- [x] **AC4 [other views]:** Balcony-view and amenities scenes drop "plain, unmarked walls" and "upper third is plain,
  open sky" in favour of the scene filling most of the frame with a calm strip of sky. Living-room and bedroom scenes
  are unchanged (not tested by the owner; the calm upper area is kept). Every view still gives three distinct prompts
  with three names and no digits.
- [x] **AC5 [no listing facts, text-free]:** No feature the Listing lacks is added; no price, address, size, name or
  contact reaches the prompt; counts are words. What must not appear (text, cars, plates, boundary wall…) is named in
  the negative prompt only (ADR-007 hard line 3), never in the prompt.
- [x] **AC6 [contract]:** The sample listing (IN villa, three bedrooms, two storeys, Balcony + Parking, note "evening
  light") renders the proposed exterior prompt for the Front view, pinned in a test with a dated contract-change
  comment. TC-EDIT-067-19's pinned prompt is updated the same way.

---

## Out of Scope

- The with-photo prompt (`buildPhotoLightPrompt`) and the background prompt (`backdrop-scene.ts`).
- `ideogram.service.ts`, `ai-orchestrator.service.ts`, `api/src/config/**` (US-EDIT-075), `client/**` and
  `api/src/modules/assistant/**` (US-EDIT-074).
- Any call to Ideogram or another paid provider, including "dry runs"; the owner's confirmation run on Ideogram's site.
- Word-order changes to the home phrase ("three-bedroom two-storey villa" stays; the owner draft's "two-storey,
  three-bedroom" and "wide balcony" are not adopted, so no adjective the Listing lacks is added).
- Push, PR, merge, deploy.

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-076-no-photo-prompt`, from local `hotfix/edit/backdrop-completion-and-prompt` @ `b565075d`.
- **PR:** none yet (owner decides packaging).
- **Primary files touched:** the exact allowlist is in [TASKS.md](./TASKS.md).
- **Runtime path:** `GenerationsService.generateFromChat` → `AiOrchestrator.generateInfographic` →
  `buildIllustrativePropertyPrompt` (`typicalHomeOf` → `buildTypicalHomePrompt`) + `illustrativeStyleOptions` →
  `IdeogramService.generateImage` (V3, magic prompt off).

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-076-01 | Unit | P0 | Sample listing (Balcony + Parking, "evening light") renders the proposed exterior Front-view prompt exactly | ✅ | Pinned exact Front-view prompt |
| TC-EDIT-076-02 | Unit | P0 | Every exterior option: fills the width, calm strip of sky (non-entrance), no "upper third", "plain, unmarked walls", "boundary"; three distinct prompts, existing names | ✅ | 4 feature variants × 3 options; names kept |
| TC-EDIT-076-03 | Unit | P0 | Parking → brief driveway (covered → carport), never "empty parking area"; no parking → no driveway; negative prompt keeps cars + plates | ✅ | Driveway/carport; none without parking; negative has cars + plates |
| TC-EDIT-076-04 | Unit | P0 | Negative prompt keeps all current terms and adds boundary wall, empty road, run-down buildings | ✅ | All 27 terms checked; none named in the prompt |
| TC-EDIT-076-05 | Unit | P1 | Palms/tropical only for warm-climate countries | ✅ | IN/AE palms + tropical; GB/US/none neither; no unlisted feature or listing fact |
| TC-EDIT-076-06 | Unit | P1 | Balcony and amenities: no plain walls/plain sky; interiors unchanged; all views three distinct, no digits | ✅ | Balcony/amenities reframed; interiors byte-identical sentence |
| TC-EDIT-067-17 | Unit | P0 | Contract change (owner decision 2026-12-24): parking as a brief driveway, not an empty parking area | ✅ | Dated contract-change comment in spec |
| TC-EDIT-067-19 | Unit | P0 | Contract change (owner decision 2026-12-24): pinned exterior prompt updated | ✅ | Dated contract-change comment in spec; TC-EDIT-067-01 updated the same way |

**Status key:** 🔲 Not run · ✅ Pass · ⚠️ Pass with finding · ❌ Fail · ⏸ Blocked

---

## Definition of Done

- [x] All ACs verified by unit tests; no test weakened.
- [x] `npm run check` (exit 0), full API unit suite (123 files, 2470 tests passed) and the scope check against the branch base `b565075d` (PASS, 6 files) pass. Against `origin/main` the check lists files of earlier, unmerged stories already in the base branch, none from this story.
- [ ] Owner tries the rendered prompts on Ideogram's site and confirms (not part of this implementation).
- [ ] Reviewed and merged by the owner.

---

*Story created: 2026-12-24*
