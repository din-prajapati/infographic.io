---
title: Story Card — US-EDIT-072
type: story
tags: [orion, story, phase-1.5, ai, imagery, export, provenance]
updated: 2026-12-15
---

# Story Card — US-EDIT-072 — "Made with AI" metadata in exported PNGs (unsigned)

> **Status:** ✅ Done — merged to `main` in [PR #125](https://github.com/din-prajapati/infographic.io/pull/125) (2026-12-17); PNG export XMP verified live 2026-12-20.
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-15-ai-design-without-photo](../../milestones/M-EDIT-15-ai-design-without-photo.md)
> **Size:** S
> **Depends on:** US-EDIT-066 (`aiLabel`, `exported` events)
> **Author / reviewer:** Claude Opus / Codex
> **Created:** 2026-12-15 | **Closed:** —
> **Source:** [US-EDIT-070 FINDINGS](../US-EDIT-070/FINDINGS.md) §5–6 · [ADR-007](../../../../../decisions/ADR-007-ai-imagery-and-listings.md) §4.3 · owner decision 2026-12-15: ship unsigned metadata now; signed Content Credentials (C2PA) only when a portal or regulator asks

---

## Story

*As* Buildographic
*I want* every exported file that contains an AI image to say so in its metadata
*So that* the disclosure stays in the file even if the agent removes the visible label

---

## Acceptance Criteria

- [x] **AC1 [metadata written]:** A PNG export (Review & export and the plain Export button) of a design with any
  visible image that has an `aiLabel`, **label on or off**, carries one XMP packet (`iTXt` chunk
  `XML:com.adobe.xmp`, right after `IHDR`) with:
  `Iptc4xmpExt:DigitalSourceType` = `http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia`,
  `xmp:CreatorTool` = `Buildographic`, and a plain-language `dc:description` per label kind (exact strings in
  TASKS.md T1; the illustrative-property one is "Contains an illustrative image made with AI. It is not a photo of the
  actual property."). `exiftool -G1 -XMP:all` reads all three.
- [x] **AC2 [nothing private, nothing extra]:** No provider or model name, user, organization, audit id, listing value,
  address or price is written. A design with no AI image gets no XMP packet. Thumbnails never get one.
- [x] **AC3 [file still works]:** The PNG still decodes in Chromium and with an image library; the packet adds less
  than 2 KB; the existing export e2e checks stay green.
- [x] **AC4 [recorded]:** The `exported` audit event (US-EDIT-066) records `provenance: 'xmp'` in `meta` when the packet
  was written.

---

## Out of Scope

- Signed Content Credentials (C2PA), signing keys, server-side export (FINDINGS §3; revisit only on a portal or
  regulator requirement)
- JPEG and PDF metadata (PDF export does not exist; BL-76)
- Invisible watermarking
- Any change to the visible label

---

## Engineering / PR

- **Branch:** `feat/edit/m-15-ai-design-without-photo` (single-agent milestone branch)
- **Starting point:** the spike's `spike-provenance.patch` (US-EDIT-070 folder) / local `spike/c2pa-export-metadata`
  (766bb2b). Reuse the chunk writer; add tests first.
- **Primary files touched:** see [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-072 — "Made with AI" metadata in exported PNGs (M-EDIT-15). Read US-EDIT-070/FINDINGS.md first.
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-072/.
VERIFIED CONTEXT (2026-12-15, milestone branch):
- All V3 exports render in the browser: client/src/lib/canvasExport.ts exportCanvasToImage → canvas.toDataURL().
  Review & export (V3ExportReview.tsx, prepareReviewedPng) and plain Export (downloadCanvas) both use it; thumbnails
  pass { thumbnail: true }.
- The spike patch adds client/src/lib/exportProvenance.ts (~100 lines, CRC-32 + iTXt insert) and a two-line hook.
Rules: tests first; touch only mapped files; no provider/model/user/listing data in the file; Gate 1; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-072-01 | Unit | P0 | Chunk writer inserts one valid `iTXt` after `IHDR`; CRC correct; PNG decodes | ✅ | IHDR·iTXt·IDAT·IEND, all CRCs ok, +<2 KB |
| TC-EDIT-072-02 | Unit | P0 | Design with an AI image, label **off** → packet still written | ✅ | label off → packet written |
| TC-EDIT-072-03 | Unit | P0 | Design with no AI image, and any thumbnail → no packet | ✅ | no AI / hidden / thumbnail / JPG → unchanged |
| TC-EDIT-072-04 | Unit | P0 | Packet text contains no provider/model names and no ids, address or price | ✅ | no provider, ids, address, price |
| TC-EDIT-072-05 | E2E | P1 | Review & export download → XMP read back with the three fields | ✅ | e2e reads XMP from the download; exiftool 12.76 reads all three |
| TC-EDIT-072-06 | Unit | P1 | `exported` event carries `provenance: 'xmp'` | ✅ | meta.provenance='xmp' (server accepts only 'xmp') |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1
- [ ] Reviewed by Codex; part of the M-EDIT-15 milestone PR

---

*Story created: 2026-12-15*
