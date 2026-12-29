---
title: Story Card — US-EDIT-078
type: story
tags: [orion, story]
updated: 2026-12-29
---

# Story Card — US-EDIT-078 — Build a linked design from a layout plan at any canvas shape

> **Status:** 🔲 Ready for implementation — written 2026-12-29 as a Codex assignment ([handoff](../../../../../sessions/2026-12-29_codex-handoff.md))
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-17](../../milestones/M-EDIT-17-ai-layout-planner.md) · **Size:** M · **Estimate:** 4–6 h · **Created:** 2026-12-29

---

## Story

*As an* agent
*I want* a layout plan turned into a real design with my listing's facts
*So that* the text stays linked to my listing and the design fits my canvas.

---

## Context

`layoutDesign()` and `connectLayout.ts` place the headline, price, address and contact for three styles, but they target the old editor's composed-design shape. This story turns a `PlannerIntent` into V3 canvas elements, in the same candidate shape as `buildListingLayouts`, linked to listing slots.

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** **Build:** `buildPlannedLayout(intent, record, { canvas, photo, brand })` returns a `ListingLayout`-compatible object: the photo full-bleed as `property.heroImage`, plus text elements bound to listing slots (`property.headline`, `property.price`, `property.location`, `property.facts`, `agent.name`, `agent.phone`) with a V3 listing snapshot, so Keep links them (reuse `keepTemplateDesign`).
- [ ] **AC2 [edge-case]:** **Shapes:** Works at 1080×1080, 1080×1350, 1080×1920 and 1920×1080: every element inside the canvas and no text box overlapping another (reuse the engine's own overlap checks).
- [ ] **AC3 [edge-case]:** **Colours:** The listing's brand accent, when set, replaces the planner's accent. Text on the scrim must reach WCAG 4.5:1 contrast; otherwise the default palette (`DEFAULT_PALETTE`) is used.
- [ ] **AC4 [null-input]:** **Empty fields:** Empty listing fields are hidden (as `tidyText` does for curated layouts) and long text is shrunk with `fitTextToBox`.
- [ ] **AC5 [contract]:** **Scrim side:** `left` and `right` put the text panel on that side; the photo is never covered beyond the scrim region of the chosen style.

- [ ] **AC6 [error-path]:** **Bad plan:** an unknown `templateId`, an invalid palette colour or a canvas of zero size makes `buildPlannedLayout` return `null` (never throw), so the card falls back to curated layouts.
---

## Out of Scope

- The server endpoint (077) and the card (079).
- New layout styles.

---

## Engineering / PR

- Reuse: `client/src/lib/layout/layoutEngine.ts`, `templates.ts`, `connectLayout.ts`, and `listingLayouts.ts` (`tidyText`, `fillCanvas`, `keepTemplateDesign`).
- **Branch:** `feat/edit/us-edit-078-planned-layout-builder` → PR into the milestone branch.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-078-01 | Unit | P0 | Plan → elements linked to listing slots; Keep links them | 🔲 | |
| TC-EDIT-078-02 | Unit | P0 | 4 canvas shapes × 3 styles: in bounds, no text overlap | 🔲 | |
| TC-EDIT-078-03 | Unit | P1 | Brand accent wins; a low-contrast palette → default palette | 🔲 | |
| TC-EDIT-078-04 | Unit | P1 | Empty fields hidden; long text shrunk | 🔲 | |
| TC-EDIT-078-05 | Unit | P1 | Unknown template, bad colour or zero canvas → `null`, no throw | 🔲 | |

---

## AI Implementation Prompt

```text
Story US-EDIT-078. Read AGENTS.md, the M-EDIT-17 milestone, STORY.md, TASKS.md, layoutEngine.ts, connectLayout.ts and listingLayouts.ts.
Pure client code with unit tests; no network. Gate 1 + scope check. PR into feat/edit/m-17-ai-layout-planner; do not merge.
```
