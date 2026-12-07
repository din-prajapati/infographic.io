---
title: M-EDIT-12-assistant-quick-edit-v2 — Quick edit v2, ✦ Ask and message storage
type: milestone
tags: [orion, milestone, phase-1.5, ai-assistant]
updated: 2026-12-07
---

# M-EDIT-12-assistant-quick-edit-v2 — Quick edit v2, ✦ Ask and message storage

> **Epic:** [EPIC-EDIT-04](../EPIC.md)
> **Status:** ✅ Done — merged to `main` in [PR #114](https://github.com/din-prajapati/infographic.io/pull/114) on 2026-12-05 (started 2026-12-04); closed 2026-12-07
> **Milestone branch:** `feat/edit/m-12-assistant-quick-edit-v2` (stacked on `feat/edit/m-11-assistant-mockup-parity`, PR #113)
> **PR:** #114 — merged 2026-12-05, after #113 (M-EDIT-11 assistant mockup parity); Node 22 boot fix merged separately in #115
> **Decision record:** [ADR-005 — Assistant conversation storage](../../../../decisions/ADR-005-assistant-conversation-storage.md)
> **Mockups:** design canvas page "V3 · Assistant", boards C2-1 … C2-7

> **Note on ids.** The assistant branches before this one used M-EDIT-10 and M-EDIT-11 in commit messages, but those
> ids belong to `M-EDIT-10-extraction-review` and `M-EDIT-11-v3-editor-slice`. This milestone takes the first free id.

---

## Goal

Replace the Quick edit popover (screen C) and the AI split button (screen I) with **one element toolbar that switches
between Design and ✦ AI**, preview every AI change on the canvas with Keep / Discard, add **✦ Ask** for free-form
requests on one element with a handoff to the Assistant panel, and move conversation storage from one JSON blob to
**message rows** (ADR-005).

## Stories in this Milestone

| Order | Story | Title | Size | Blocked By | Status |
|:-----:|-------|-------|:----:|------------|:------:|
| 1 | [US-EDIT-054](../stories/US-EDIT-054/STORY.md) | Storage: message rows, conversation surfaces, runs history API (ADR-005) | M | — | ✅ Done (PR #114) |
| 2 | [US-EDIT-055](../stories/US-EDIT-055/STORY.md) | Panel on message storage + History with Quick edits by session (C2-6) and the shared activity group (C2-7) | M | 054 | ✅ Done (PR #114) |
| 3 | [US-EDIT-056](../stories/US-EDIT-056/STORY.md) | Design \| ✦ AI switch in one element toolbar (C2-1) | M | — | ✅ Done (PR #114) |
| 4 | [US-EDIT-057](../stories/US-EDIT-057/STORY.md) | Run on click, preview bar with options, Keep / Discard, hold B (C2-2) | M | 056 | ✅ Done (PR #114) |
| 5 | [US-EDIT-058](../stories/US-EDIT-058/STORY.md) | Paid confirm (generic, stubbed) with the credit cost table, linked fields style-only (C2-3, C2-4), "Creates a copy / Changes this design" on skills | M | 057 | ✅ Done (PR #114) |
| 6 | [US-EDIT-059](../stories/US-EDIT-059/STORY.md) | ✦ Ask on an element: marker, thread, refine, Keep / Discard, Run N asks (C2-5, C2-7) | M | 054, 057 | ✅ Done (PR #114) |
| 7 | [US-EDIT-060](../stories/US-EDIT-060/STORY.md) | Ask → Assistant handoff, "Continued in Assistant" marker (C2-5) | S | 055, 059 | ✅ Done (PR #114) |
| 8 | [US-EDIT-061](../stories/US-EDIT-061/STORY.md) | Ask follow-ups: Ask in ⋯ More and All AI actions, Bolder in the panel, discarded-Ask cleanup, ADR-005 accepted | S | 059, 060 | ✅ Done (PR #114) |

Story cards for 059–061 are written (STORY.md + TASKS.md) when each story starts. US-EDIT-061 was added on 2026-12-05 for the follow-ups agreed after US-EDIT-060.

## Agreed scope additions (2026-12-04)

- ADR-005 reserves a `studio` surface and a nullable `kitId` for AI Studio kits — note only, nothing built (US-EDIT-054).
- Skills say whether they **create a copy** or **change this design** (US-EDIT-058).
- The C2-7 **activity group** is a shared component, reusable by the future kit view (US-EDIT-055).

## Decisions that shape this milestone

- Paid actions: the confirm bar is generic and tested with a stub paid action. Upscale, image generation and related
  operations move to their own milestone.
- Multi-select preview moves to a later milestone; the preview is stored as a list of per-element changes now.
- Quick edits are runs, not conversations, and appear in History grouped by session (ADR-005 rule 2).
- **Settled 2026-12-04:** credits are the only meter (item #2), per "Buildographic — Credits, Pricing & Margin"
  (proposal). Costs live in one shared table (`shared/credits.ts`). Until the billing milestone moves `PLAN_CONFIG` to
  credits, paid confirms show the cost only, never a balance, and allowance texts say "AI designs", which is what the
  server counts.

## Credit notes for US-EDIT-059 (to go into its card)

- An Ask that resolves to a paid action goes through US-EDIT-058's confirm before it runs.
- "Run N asks": when any of them is paid, one confirm shows the total credits before anything runs.
- Free Asks will count toward the daily fair-use cap; enforcement belongs to the billing milestone, so the Ask run only
  needs its surface recorded (`ask`) for now.
- US-EDIT-060 is unchanged: a handoff creates no run and charges nothing.

## Fixes from manual testing (2026-12-05)

- AI toolbar: one-box Describe field; ⋯ and Translate ▾ menus styled like the Design More menu (`b6e0ea0`)
- Typed Describe-a-change requests: GPT-4o action id in `type` and invented tones no longer end in "unsupported" (`96e2a71`)
- ← → after a menu pick switch options instead of nudging the element (`26d1c3f`)
- Platform, Node 22: image uploads pass the magic-byte check on Windows (`3f872fc`); server boot reads the payment
  factory across the BL-39 CommonJS scope (`764d545`, also on `hotfix/plat/node22-payment-factory-import` for `main`)

## Follow-ups recorded for later milestones (2026-12-05)

- **Next milestone:** ADR-005 contract step — drop the legacy full-thread `PUT`, the `thread` column and its read
  fallback, after the message backfill has run in each environment.
- **Image milestone backlog:** "✦ Ask on photos" — reuse the Ask card, markers and paid confirm for photo requests once
  the pixel actions (remove object, sky, stage a room…) exist. Until then Ctrl J on a photo says Asks are for text.
- **Later, on demand:** drag a marker to re-anchor it; choose an existing conversation to continue an Ask into (the API
  already supports it).

## Out of Scope

- Layout-edit action, place-photo action, "Duplicate as format" (next milestone)
- Image generation, upscale, AI crop
- Credits migration of `PLAN_CONFIG`, credit balance, charging, usage ledger, fair-use caps (billing milestone)
- Multi-select preview
- Items deferred from #113: Sold badge styles, single-variant thumbnails, grouped More menu, brand/template/conversation
  mentions, WhatsApp caption skill
- People's comments (collaboration)

## Closeout (2026-12-07)

- PR #114 merged to `main` on 2026-12-05; all eight story cards marked merged.
- On staging with `main`; production promotion follows the EPIC-EDIT-04 release path (BL-57).

## Acceptance

- [x] All eight stories merged to the milestone branch with their ACs ticked
- [x] Gate 1 (`npm run check`, `npm run test:unit`) green on the last commit
- [x] Assistant e2e specs green, updated where C2 replaces screens C and I
- [x] ADR-005 accepted (2026-12-05)
