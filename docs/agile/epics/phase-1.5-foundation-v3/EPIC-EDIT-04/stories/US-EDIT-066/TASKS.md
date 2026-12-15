---
title: Tasks — US-EDIT-066
type: tasks
tags: [orion, ai, labels]
updated: 2026-12-15
---

# Tasks — US-EDIT-066

> **Story:** [US-EDIT-066](./STORY.md) · **Branch:** `feat/edit/us-edit-066-ai-image-label` · **PR:** #_____
> **PR scope:** `aiLabel` on image elements, chip in editor and export, remove/restore with recorded confirm, Review & export rows, export events.

## Four-Pillars Pre-flight

- [ ] **Brain** — ADR-007 §1, §4.2; STORY.md ACs; mockup screens Result, Photo-Action, Review-Export.
- [ ] **Muscle** — US-EDIT-065 merged; V3 editor runs locally.
- [ ] **Map** — `canvasTypes.ts`, V3 document save path, `canvasExport.ts`, `V3ExportReview.tsx`, audit service API.
- [ ] **Env** — `npm run dev`.

## Tasks

### T1 — Type and persistence
- [ ] `aiLabel` on image elements; save, reload, autosave.
**Effort:** S
### T2 — Chip in editor and export
- [ ] Shared `AiImageLabel` chip; same drawing in `exportCanvasToImage`.
**Effort:** M
### T3 — Remove / restore with confirm
- [ ] Confirm dialog; audit events via a small client API + server endpoint (or the 065 service through an existing route).
**Effort:** S
### T4 — Review & export
- [ ] "AI in this design" section, reminder, Turn label on; `exported` events.
**Effort:** S
### T5 — Verify
- [ ] TC-EDIT-066-01…07.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `client/src/lib/canvasTypes.ts` | T1 | edit |
| `client/src/components/editor/v3/AiImageLabel.tsx` | T2, T3 | new |
| `client/src/lib/canvasExport.ts` | T2 | edit |
| `client/src/components/editor/v3/V3Canvas.tsx` | T2 | edit |
| `client/src/components/editor/v3/V3ExportReview.tsx` | T4 | edit |
| `client/src/lib/api.ts` | T3, T4 | edit |
| `api/src/modules/ai-image-audit/ai-image-audit.controller.ts` | T3, T4 | edit (event endpoint) |
| `client/src/components/editor/v3/__tests__/AiImageLabel.spec.tsx` | T5 | new |
| `e2e/editor/v3-ai-image-label.spec.ts` | T5 | new |

## Test Commands

```bash
npm run check && npm run test:unit
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not block export** when a label is off. Remind once; the agent decides.
- **Do not draw the chip differently in export and editor.** One component, one drawing rule.
- **Do not let the chip leave the image bounds** — cropping the image must not orphan it.

*Tasks created: 2026-12-15*
