---
title: M-EDIT-16-design-from-listing-complete — "Design from my listing" makes finished designs
type: milestone
tags: [orion, milestone, phase-1.5, ai, imagery, templates]
updated: 2026-12-24
---

# M-EDIT-16-design-from-listing-complete — "Design from my listing" makes finished designs

> **Epic:** [EPIC-EDIT-04](../EPIC.md)
> **Status:** ✅ Done — merged to `main` in [PR #127](https://github.com/din-prajapati/infographic.io/pull/127) via #128 (rebase, 2026-12-28). Open follow-ups: 4.6 price and paid run (US-EDIT-075), rental and 4:5 layouts.
> **Milestone branch:** `feat/edit/m-16-design-from-listing`, from `hotfix/edit/backdrop-completion-and-prompt` @ `b565075d` (not yet merged to `main`)
> **Decision record:** [ADR-007 — AI imagery and listings](../../../../decisions/ADR-007-ai-imagery-and-listings.md)

## Goal

One press of **Design from my listing** gives three finished designs: a curated layout filled with the listing facts
and a picture in its main picture area. Before this, the action (10 credits) only put a picture behind the design.

## Owner decisions (2026-12-24)

Plan approved and built in parallel. Defaults used where the owner had not answered: price stays 10 credits; a confirm
step before paying; Ideogram 4.6 for photo designs behind a switch that stays off until its price with a photo is
confirmed; no "Digitally enhanced" label on photo versions (2026-12-20 decision); no new 4:5 layouts.

## Stories

| # | Story | Title | Size | Status |
|---|---|---|---|---|
| 1 | [US-EDIT-074](../stories/US-EDIT-074/STORY.md) | Pick a layout, then the picture; confirm before paying; picture in the hero slot | M | 🟡 In Review |
| 2 | [US-EDIT-075](../stories/US-EDIT-075/STORY.md) | Ideogram 4.6 Remix for photo designs, behind `IDEOGRAM_PHOTO_REMIX_MODEL` (off) | S | 🟡 In Review |
| 3 | [US-EDIT-076](../stories/US-EDIT-076/STORY.md) | No-photo prompt: the home fills the frame, greenery, no bare walls or empty parking | S | 🟡 In Review |

## Acceptance (milestone)

- [x] Each story's ACs met with tests (see each STORY.md)
- [x] Merged branch: `npm run check` clean; backend 2509/2509; client 1972 passed, 1 skipped, 4 failed — the known
      expired-date test (`QuickEditPaid.spec.tsx` TC-PAY-129-02) and three `QualityPicker.spec.tsx` tests that time out
      only under full-suite load on this machine and pass alone (3/3)
- [x] Scope check against `b565075d`: PASS (26 files)
- [ ] Browser check of the whole flow (no paid run)
- [ ] One approved paid run each: photo "new light" on 4.6 (after its price is confirmed), no-photo prompt
- [ ] Base branch `hotfix/edit/backdrop-completion-and-prompt` reviewed and merged first

## Known limits

- Only 8 proven curated layouts, none 4:5; the nearest is fitted.
- Ideogram 4.6 price with a source image is not published; recorded as $0.06 per image, unverified.
- Blue dusk and Clear morning on 4.6 are untested by the owner; the new no-photo prompt is untested on Ideogram.
