---
title: Tasks — US-EDIT-072
type: tasks
tags: [orion, ai, export, provenance]
updated: 2026-12-15
---

# Tasks — US-EDIT-072

> **Story:** [US-EDIT-072](./STORY.md) · **Branch:** `feat/edit/m-15-ai-design-without-photo` · **PR:** milestone PR
> **PR scope:** unsigned XMP "made with AI" packet in exported PNGs; `provenance` on the exported event.

## Four-Pillars Pre-flight

- [x] **Brain** — US-EDIT-070 FINDINGS §2, §5, §6; STORY.md ACs.
- [x] **Muscle** — editor export e2e runs locally; `exiftool` available for the manual read-back.
- [x] **Map** — `canvasExport.ts` (`exportCanvasToImage`), `V3ExportReview.tsx` / `downloadCanvas`, `AiImageLabel.tsx` (exported event meta), spike patch.
- [x] **Env** — `npm run dev`; no server change.

## Tasks

### T1 — Chunk writer and descriptions
- [x] `exportProvenance.ts` from the spike: CRC-32, `iTXt` insert after `IHDR`, XMP template. One description per label kind:
  - `illustrative-property`: "Contains an illustrative image made with AI. It is not a photo of the actual property."
  - `illustrative`: "Contains an illustrative image made with AI."
  - `digitally-enhanced`: "Contains a photo that was digitally enhanced with AI."
  - `virtually-staged`: "Contains a photo that was virtually staged with AI."
  - Several kinds in one design: join the sentences in the order above.
**Effort:** S
### T2 — Export hook
- [x] After `toDataURL` in `exportCanvasToImage`: write the packet when any visible image has an `aiLabel` (on or off); never for thumbnails.
**Effort:** XS
### T3 — Record
- [x] `exported` event `meta.provenance = 'xmp'` when written.
**Effort:** XS
### T4 — Verify
- [x] TC-EDIT-072-01…06; one manual `exiftool` read-back noted in the PR.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `client/src/lib/exportProvenance.ts` | T1 | new |
| `client/src/lib/canvasExport.ts` | T2 | edit |
| `client/src/components/editor/v3/AiImageLabel.tsx` | T3 | edit (event meta) |
| `client/src/lib/__tests__/exportProvenance.spec.ts` | T4 | new |
| `e2e/editor/v3-ai-image-label.spec.ts` | T4 | edit (read XMP from the download) |

## Test Commands

```bash
npm run check && npm run test:unit
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not skip the packet when the label is off.** Surviving label removal is the point.
- **Do not write ids, names or listing facts** into the file. The audit record holds those.
- **Do not add a dependency** for PNG chunks; the spike's ~100 lines are enough.

*Tasks created: 2026-12-15*
