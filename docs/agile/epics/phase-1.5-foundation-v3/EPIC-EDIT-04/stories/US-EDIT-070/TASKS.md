---
title: Tasks — US-EDIT-070
type: tasks
tags: [orion, ai, provenance, spike]
updated: 2026-12-15
---

# Tasks — US-EDIT-070

> **Story:** [US-EDIT-070](./STORY.md) · **Branch:** `spike/c2pa-export-metadata` · **PR:** none (spike)
> **PR scope:** Findings note + one PNG proof; recommendation and follow-up stub.

## Four-Pillars Pre-flight

- [ ] **Brain** — ADR-007 §4.3; STORY.md ACs.
- [ ] **Muscle** — US-EDIT-066 merged (or a hand-set `aiLabel` in a test design).
- [ ] **Map** — `canvasExport.ts` export pipeline.
- [ ] **Env** — `exiftool` installed locally.

## Tasks

### T1 — Research
- [ ] Options (a) unsigned IPTC/XMP, (b) signed C2PA on the server, (c) browser vs server export.
**Effort:** S
### T2 — Proof
- [ ] PNG export with `DigitalSourceType` metadata; read it back with `exiftool`.
**Effort:** S
### T3 — Findings and decision
- [ ] FINDINGS.md, recommendation, follow-up stub.
**Effort:** XS

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-070/FINDINGS.md` | T1, T3 | new |
| `client/src/lib/canvasExport.ts` (spike branch only) | T2 | edit |

## Test Commands

```bash
exiftool -XMP:all -IPTC:all exported.png
```

## Anti-patterns for this story

- **Do not merge spike code.** Findings only, unless the owner approves.
- **Do not put provider or model names in metadata.**

*Tasks created: 2026-12-15*
