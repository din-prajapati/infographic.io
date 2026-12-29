---
title: M-EDIT-13-generate-background — Generate a background
type: milestone
tags: [orion, milestone, phase-1.5, ai-assistant, generation, credits]
updated: 2026-12-29
---

# M-EDIT-13-generate-background — Generate a background

> **Epic:** [EPIC-EDIT-04](../EPIC.md)
> **Status:** ✅ Done — US-EDIT-051, 058, 062, 063 merged to `main` ([PR #126](https://github.com/din-prajapati/infographic.io/pull/126) 2026-12-17, [PR #127](https://github.com/din-prajapati/infographic.io/pull/127) 2026-12-28).
> **Milestone branch:** `feat/edit/m-13-generate-background` (cut from `feat/edit/m-15-ai-design-without-photo` @ `7d15d6d` because M-EDIT-15 changed the same generation start; M-EDIT-15 merged first, PR #125, 2026-12-17)
> **Closes:** [BL-66](../../../../BACKLOG.md) (server-backed backdrop path) and, for the backdrop path, [BL-63](../../../../BACKLOG.md) (generation start has no idempotency)
> **Next milestone:** M-EDIT-14 — paid photo actions (remove background, upscale, day-to-dusk, sky, remove object, stage a room). Not planned in detail yet.
> **Target date:** TBD — estimate ~4 working days (062 → 063 → 051, sequential: all three touch the generation start)

---

## Goal

The hidden **Generate a background** pill in the Assistant panel goes live. One press (or a typed request such as
"a Diwali backdrop") makes **three text-free backdrops** from the listing's main photo and the user's words. Each one
previews on the canvas, nothing changes until **Keep**, one **Undo** reverses it, and **every text element is
byte-identical** before and after. It costs **5 credits** (`background-image` in `shared/credits.ts`), charged only
when the backdrops arrive, and never twice for one request.

---

## Why it was moved out of M-EDIT-08 (D8, 2026-12-02)

The client work was done, but the server could not support it:

1. The generation request accepts only an uploaded-photo UUID (`photoReference`), never a URL, so a saved listing photo
   could not be used.
2. A mood or style the user asked for was dropped during extraction and never reached image generation.
3. `GET /infographics/generations/:id/status` returns only `status` and `errorMessage`; progress steps go out on the
   socket only.
4. The generation start charges `ai-design` (10 credits at Standard), not the 5-credit backdrop price.
5. The start has no idempotency: the only key is the infographic id the server creates, so a client retry starts and
   charges a second generation (BL-63).

US-EDIT-062 fixes 1–3 and 5, US-EDIT-063 fixes 4, and US-EDIT-051 brings back the client work on top.

---

## Stories in this Milestone

| Order | Story | Title | Size | Blocked By | Status | PR |
|:-----:|-------|-------|:----:|------------|:------:|:--:|
| 1 | [US-EDIT-062](../stories/US-EDIT-062/STORY.md) | Backdrop generation path on the server: listing photo, mood, idempotent start, progress on status | M | — | ✅ | [#126](https://github.com/din-prajapati/infographic.io/pull/126), [#127](https://github.com/din-prajapati/infographic.io/pull/127) |
| 2 | [US-EDIT-063](../stories/US-EDIT-063/STORY.md) | Backdrop pricing and charge: 5 credits, charged on success, once per request | S | 062 | ✅ | [#126](https://github.com/din-prajapati/infographic.io/pull/126) |
| 3 | [US-EDIT-051](../stories/US-EDIT-051/STORY.md) | Generate a background in the Assistant: three text-free backdrops, text untouched (re-scoped) | M | 062, 063 | ✅ | [#126](https://github.com/din-prajapati/infographic.io/pull/126), [#127](https://github.com/din-prajapati/infographic.io/pull/127) |

Lanes: one lane. 062 and 063 both change `generations.service.ts`; 051 needs both contracts.

---

## Acceptance (Milestone Done When…)

- [x] The **Generate a background** pill is visible (`GENERATE_BACKGROUND_ENABLED` removed) and a typed request routes to `generate-background`
- [x] Three backdrops preview on the canvas; Keep changes only the background layer; one Undo reverses it
- [x] Every text element (linked and free) is byte-identical before and after Keep (TC-EDIT-051-03)
- [x] The backdrop uses the listing's saved photo with no URL or `data:` URL sent from the browser
- [x] The confirm bar shows **5 credits** before the run; the result card shows "5 credits used · N left" after it
- [x] A failed run charges nothing; a retried request with the same request id starts one generation and charges once
- [x] Requests without the new backdrop fields behave exactly as before (poster path regression tests green)
- [x] All stories merged to the milestone branch · Gate 1 (`npm run check`, `npm run test:unit`) green · Assistant e2e green (merged to `main` in PR #126)
- [x] TC-EDIT-051-07: one real paid backdrop run on local dev, approved by the owner (no-photo runs 2026-12-16; photo-path runs 2026-12-19/20, report on `test/edit/m-13-paid-run`; fixes in PR #127)
- [ ] Whole-milestone review by Codex; owner demo on staging: listing → Generate a background → Keep → Undo → Keep *(not recorded in the repo as of 2026-12-29)*

---

## Decisions that shape this milestone

- **Price:** 5 credits per request (three backdrops), Standard quality only. The proposal figure of 1 credit in the
  2026-11-15 spec and in BL-66 is superseded by `shared/credits.ts` (US-EDIT-058, 2026-12-04).
- **Charging rules:** ADR-006 — charge on success only, one ledger row per request, provider and model names never reach
  the customer.
- **Reuse, not a new pipeline:** backdrops go through `POST /infographics/generations` with a backdrop purpose, not a
  new image service. The text-free prompt (`composition: 'background'`, US-AI-051) is the base.
- **Client work:** the old branch `feat/edit/us-edit-051-generate-background` (`a08db76`) shares no history with the
  current `main`. Cherry-pick or re-apply its resolver, tests and Codex round-1 fixes; do not merge the branch.

---

## Out of Scope

- Paid photo actions: remove background, upscale, day-to-dusk, sky, remove object, stage a room (M-EDIT-14)
- ✦ Ask on photos (M-EDIT-14)
- HD or Ultra backdrops (`hd-photo-action` pricing)
- Full AI posters with baked-in text (the "AI design" path is unchanged)
- Making the whole generation endpoint idempotent for the poster path (BL-63 stays open for that path)
- BL-71 Assistant edge cases (stale Design ideas completion, collapsed panel during preview, Warmer overlay)

---

## Notes / Blockers

- `IDEOGRAM_API_KEY` is needed only for TC-EDIT-051-07; every automated test mocks image generation.
- Production still serves pre-V3 code (BL-57). This milestone merges to `main` → staging only.

---

*Milestone created: 2026-12-14*
