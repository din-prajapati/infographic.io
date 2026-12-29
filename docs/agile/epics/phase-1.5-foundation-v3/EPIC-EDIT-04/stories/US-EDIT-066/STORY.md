---
title: Story Card — US-EDIT-066
type: story
tags: [orion, story, phase-1.5, ai, imagery, labels, export]
updated: 2026-12-15
---

# Story Card — US-EDIT-066 — Shared AI image label: default on, removable with a recorded confirm, listed in Review & export

> **Status:** ✅ Done — merged to `main` in [PR #125](https://github.com/din-prajapati/infographic.io/pull/125) (2026-12-17); acceptance criteria verified 2026-12-29: TC-EDIT-066-01 to 07 pass, TC-EDIT-066-03/04/05 also in the browser test. Label, confirm, Review & export and PNG metadata also seen live 2026-12-20.
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-15-ai-design-without-photo](../../milestones/M-EDIT-15-ai-design-without-photo.md)
> **Size:** M
> **Depends on:** US-EDIT-065 (audit service)
> **Author / reviewer:** Claude Opus / Codex
> **Created:** 2026-12-15 | **Closed:** —
> **Source:** [ADR-007](../../../../../decisions/ADR-007-ai-imagery-and-listings.md) §1 tier 2, §4.2 · mockup screens 2, 3 and 5

---

## Story

*As* an agent using AI images in a listing design
*I want* a small disclosure label added for me, which I can remove only on purpose
*So that* disclosure is the default, and the design shows what was generated or altered when I review it before export

---

## Acceptance Criteria

- [x] **AC1 [contract]:** An image element can carry `aiLabel: { kind: 'illustrative' | 'illustrative-property' |
  'digitally-enhanced' | 'virtually-staged', on: boolean, auditId: string, note?: string }` in the V3 document. It
  saves, reloads and survives autosave. The visible text per kind is: "Illustrative image",
  "Illustrative image — not the actual property", "Digitally enhanced", "Virtually staged".
- [x] **AC2 [happy-path]:** When `on`, the label renders as a small chip at the image's lower-left corner, inside the
  image bounds, readable on light and dark images (contrast ≥ 4.5:1), in the editor, the preview and every export
  (PNG, PDF).
- [x] **AC3 [remove with confirm]:** The chip's × opens one confirm: "I'll disclose this elsewhere where required."
  Confirm sets `on: false` and records `label-removed` through `AiImageAuditService` with user and time; Cancel changes
  nothing. Restoring records `label-restored`. Both are one undo step.
- [x] **AC4 [Review & export]:** `V3ExportReview` lists every image with an `aiLabel` under "AI in this design" with its
  kind and label state. A removed label shows one reminder ("Many listing rules ask you to disclose edited or
  generated images") and a **Turn label on** button. Nothing blocks export.
- [x] **AC5 [export record]:** Each export records one `exported` event per labelled image with `labelOn` at that
  moment and the export format.
- [x] **AC6 [market lock hook]:** The label reads a `labelLocked` flag (default false; set by US-EDIT-069). When true,
  the × is hidden and the chip cannot be removed.

---

## Out of Scope

- Creating labels from features (each feature story sets `aiLabel` on its result)
- Provenance metadata in files (US-EDIT-070)
- The market setting itself (US-EDIT-069)
- Labels on designs made before this story

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-066-ai-image-label` · **PR:** #_____
- **Primary files touched:** see [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-066 — Shared AI image label (M-EDIT-15). Requires US-EDIT-065 merged into the milestone branch.
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-066/.
VERIFIED CONTEXT (2026-12-15, main):
- V3 export review: client/src/components/editor/v3/V3ExportReview.tsx (+ v3-export-review.css).
- Export rendering: client/src/lib/canvasExport.ts exportCanvasToImage (drawWatermark is a precedent for drawing
  over the export).
- Image element types: client/src/lib/canvasTypes.ts.
- Mockup: canvas artifact 320179fd-c97f-4189-89de-151b2ddc4927, screens Result, Photo-Action, Review-Export.
Rules: tests first; touch only mapped files; the chip must render identically in editor and export; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-066-01 | Unit | P0 | `aiLabel` round-trips through save, reload and autosave | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-066-02 | Unit | P0 | Export draws the chip when `on`, not when off | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-066-03 | Unit | P0 | Remove → confirm → `label-removed` recorded; Cancel records nothing | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-066-04 | E2E | P0 | Review & export lists labelled images; Turn label on restores it | ✅ | Passes (verified 2026-12-29, Playwright headless on local, all API calls mocked) |
| TC-EDIT-066-05 | Unit | P1 | Each export records `exported` with `labelOn` | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-066-06 | Unit | P1 | `labelLocked` hides × | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-066-07 | Unit | P1 | Chip contrast ≥ 4.5:1 on a white and a black image | ✅ | Passes (verified 2026-12-29, unit) |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 · editor e2e
- [ ] Reviewed by Codex; squash-merged into `feat/edit/m-15-ai-design-without-photo`

---

*Story created: 2026-12-15*
