---
title: Story Card — US-EDIT-070
type: story
tags: [orion, story, phase-1.5, ai, imagery, provenance, spike]
updated: 2026-12-15
---

# Story Card — US-EDIT-070 — Spike: provenance metadata (Content Credentials) in exported files

> **Status:** 🟡 Merged to `main` in [PR #125](https://github.com/din-prajapati/infographic.io/pull/125) (2026-12-17) — 3 acceptance criteria not yet ticked; needs a verification pass before Done.
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-15-ai-design-without-photo](../../milestones/M-EDIT-15-ai-design-without-photo.md)
> **Size:** S (time-boxed spike, ≤4h)
> **Depends on:** US-EDIT-066 (`aiLabel` tells the export which images are AI)
> **Author / reviewer:** Claude Opus / Codex
> **Created:** 2026-12-15 | **Closed:** —
> **Source:** [ADR-007](../../../../../decisions/ADR-007-ai-imagery-and-listings.md) §4.3

---

## Story

*As* Buildographic
*I want* exported files that contain AI images to say so in their metadata
*So that* disclosure survives even if the agent crops the image or removes the visible label

---

## Acceptance Criteria

- [ ] **AC1 [findings]:** A short findings note in this folder (`FINDINGS.md`) compares, for PNG and PDF exports:
  (a) unsigned IPTC/XMP metadata with `DigitalSourceType` (`trainedAlgorithmicMedia` /
  `compositeWithTrainedAlgorithmicMedia`) written in the browser; (b) signed Content Credentials (C2PA) written on the
  server, including what a signing certificate costs and where its key would live; (c) whether exports today happen in
  the browser only (`canvasExport.ts`) and what moving signing to the server would change.
- [ ] **AC2 [proof]:** One working proof for option (a) on PNG: an exported PNG with one `aiLabel` image carries the
  metadata, and a public verifier or `exiftool` reads it (command and output in FINDINGS.md). No provider or model
  name in the metadata (ADR-006 rule 9); "Buildographic" as the tool name.
- [ ] **AC3 [decision]:** FINDINGS.md ends with a recommendation and, if positive, a follow-up story stub
  (title, ACs, size) for production use. The spike's code is not merged unless the owner approves.

---

## Out of Scope

- Invisible watermarking
- Production rollout of signing
- Video or animated exports

---

## Engineering / PR

- **Branch:** `spike/c2pa-export-metadata` (spike: never merges; findings committed to the milestone branch)
- **Primary files touched:** `FINDINGS.md` in this folder; proof code on the spike branch only

---

## AI Implementation Prompt

```
Story: US-EDIT-070 — Spike: provenance metadata in exports (M-EDIT-15). Time box 4h.
Read STORY.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-070/.
VERIFIED CONTEXT (2026-12-15, main): exports are rendered in the browser by client/src/lib/canvasExport.ts
(exportCanvasToImage); drawWatermark is the existing post-processing precedent.
Rules: no merge of spike code; findings note with commands and outputs; no provider/model names in metadata.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-070-01 | Manual | P0 | Exported PNG with an AI image → metadata readable by `exiftool` | ✅ | exiftool 12.76 reads DigitalSourceType, CreatorTool, description (FINDINGS §2) |
| TC-EDIT-070-02 | Manual | P1 | Export with no AI image → no AI metadata | ✅ | 0 XMP tags (FINDINGS §2) |

---

## Definition of Done

- [ ] FINDINGS.md with recommendation committed · follow-up story stub if positive · owner decision recorded

---

*Story created: 2026-12-15*
