---
title: Tasks — US-EDIT-074
type: tasks
tags: [orion, ai, assistant, templates, listing]
updated: 2026-12-24
---

# Tasks — US-EDIT-074

> **Story:** [STORY.md](./STORY.md)
> **Branch:** `feat/edit/us-edit-074-design-from-listing-layouts`
> **Base:** `hotfix/edit/backdrop-completion-and-prompt` @ `b565075d`
> **PR:** not opened.

## Four Pillars Pre-flight

- [x] **Brain** — AC1–AC6 and exclusions written from the owner-approved plan (2026-12-24).
- [x] **Muscle** — exact file map and test commands below.
- [x] **Map** — existing [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd); runtime chain in STORY.md.
- [x] **Env** — no new environment variables; mock-based tests only, no provider calls, no dev server.
- [x] **Rules** — frontend + testing rules; no backend change.

## PR Scope Summary

"Design from my listing" picks a proven layout (free), fills it with the listing, and puts the listing photo (free) or three new pictures (10 credits, after an explicit confirmation) in its hero slot.

## Task Breakdown

### T1 — Story and tasks

- [x] Write STORY.md and TASKS.md.
- **Commit:** `docs(edit): T1 story and tasks for design from my listing layouts — US-EDIT-074`.

### T2 — Listing layouts: rank, fill, place pictures

- [ ] Tests first: ranking over the seeded templates, filling, hero placement, request shape, labels, Keep.
- [ ] `listingLayouts.ts`: `rankLayoutTemplates`, `buildListingLayouts`, `layoutCandidate`, `heroRequestShape`, `resolveLayoutResult`.
- [ ] `designIdeas.ts`: export `fitToCanvas` and a shared `keepTemplateDesign` (Keep logic with listing snapshot and template origin), used by design ideas unchanged.
- **ACs:** AC1, AC4, AC5.
- **Commit:** `feat(edit): T2 rank and fill listing layouts with the picture in the hero slot — US-EDIT-074`.

### T3 — Card steps: layout, picture, confirm, result

- [ ] Tests first; contract changes commented.
- [ ] `DesignFromListingCard.tsx`: layouts step, picture step, confirmation step, result with thumbnails; nothing sent before the confirm press.
- [ ] `designFromListing.ts`: `canvasRequestShape` helper and the layout-aware result; strings.
- [ ] CSS for the layout and picture steps.
- **ACs:** AC1–AC6.
- **Commit:** `feat(edit): T3 design from my listing picks a layout, then the picture, and confirms before paying — US-EDIT-074`.

### T4 — Verification record

- [ ] Run gates; record results; tick ACs and test cases.
- **Commit:** `docs(edit): T4 record verification — US-EDIT-074`.

## File → Task Map

| File | Task | ACs | Change |
|------|:----:|-----|--------|
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-074/STORY.md` | T1, T4 | all | story |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-074/TASKS.md` | T1, T4 | all | tasks |
| `client/src/components/editor/v3/assistant/resolvers/listingLayouts.ts` | T2 | 1, 4, 5 | new: ranking, filling, hero placement, result |
| `client/src/components/editor/v3/assistant/resolvers/designIdeas.ts` | T2 | 5 | export `fitToCanvas`, shared `keepTemplateDesign` |
| `client/src/components/editor/v3/assistant/__tests__/listingLayouts.spec.ts` | T2 | 1, 4, 5 | new tests |
| `client/src/components/editor/v3/assistant/DesignFromListingCard.tsx` | T3 | 1–6 | card steps |
| `client/src/components/editor/v3/assistant/resolvers/designFromListing.ts` | T3 | 2–6 | strings, request shape helper |
| `client/src/components/editor/v3/assistant/v3-design-from-listing.css` | T3 | 1, 2 | layout and picture step styles |
| `client/src/components/editor/v3/assistant/__tests__/designFromListing.spec.tsx` | T3 | 1–6 | card tests; contract changes commented |

## Exact Test Commands

```bash
cd client && npx vitest run src/components/editor/v3/assistant/__tests__/listingLayouts.spec.ts src/components/editor/v3/assistant/__tests__/designFromListing.spec.tsx src/components/editor/v3/assistant/__tests__/designIdeas.spec.ts
npm run check
cd client && npx vitest run src/components/editor/v3
node scripts/check-task-scope.mjs --base origin/main --title "US-EDIT-074"
```

Gates 2/3 (browser, visual) and the paid "Your photo in new light" check are not run in this session: no dev server, no paid calls.

## Anti-patterns

- Do not send or charge anything before "Make 3 pictures · 10 credits" (photo) or "Generate · 10 credits" (illustrative).
- Do not mark the hero picture `isAiImport`: a later AI background would remove it as an old background.
- Do not label a photo version; do not drop the illustrative label.
- Do not log listing facts, the note or the prompt.

*Tasks created: 2026-12-24*
