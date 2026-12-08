---
title: Story Card — US-TPL-001
type: story
tags: [orion, story, tpl]
updated: 2026-12-08
---

# Story Card — US-TPL-001 — Seed curated templates with real photos in one step

> **Status:** 🔲 Not Started
> **Feature:** F-TPL-01 — Real sample images, one-step seed
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-01-market-foundation](../../milestones/M-TPL-01-market-foundation.md)
> **Linear:** LIN-XXX
> **Size:** S
> **Created:** 2026-12-08 | **Closed:** —

> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screen 3 (before / after). Match its layout and copy; colours come from the existing theme tokens, not the mockup's literals.
---

## Story

*As an* agent browsing templates
*I want* every curated template to show a real property photo in its thumbnail and image slots
*So that* I can judge the design the way I would a Canva template, instead of looking at grey placeholder shapes

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** The template data inside `api/scripts/seed-premium-templates.ts` uses the real asset paths now held in `api/scripts/update-template-images.ts` (`ELEMENT_SRC`, `THUMBNAIL_BY_NAME`) for every image element `src`, `canvasDesign.thumbnail` and row `imageUrl`, so a fresh seed (create) and `--refresh` both produce real photos with no second script.
- [ ] **AC2 [happy-path]:** "Market Report — Email Header" gets a real thumbnail (an existing `template-assets` photo, e.g. `us/professional-market-square.jpg`), so all 5 curated rows have a non-SVG thumbnail.
- [ ] **AC3 [error-path]:** Before writing, the seed validates every template: if any image `src` or thumbnail is a `data:image/svg` URL (except the agreed brand-logo placeholder `/template-assets/logo-placeholder.svg`) or points at a file missing under `client/public/template-assets/`, the script exits non-zero, lists the template name + element id, and writes nothing (`--dry-run` reports the same).
- [ ] **AC4 [idempotency]:** Running `--refresh` twice leaves identical image data; `version` still increments per US-PROP-005 rules; user designs keep their `sourceTemplateVersion`.
- [ ] **AC5 [regression]:** `api/scripts/update-template-images.ts` is deleted (or reduced to a no-op that prints "merged into seed-premium-templates.ts") and `docs/agile/runbooks/production-promotion.md` step 6 no longer lists it.

---

## Out of Scope

- Regional photo sets and market tags (US-TPL-004)
- New templates or formats (US-TPL-006)
- Real agent logos — the logo placeholder stays until the Brand profile (EPIC-PROP-01 M-PROP-02)

---

## Engineering / PR

- **Branch:** `feat/tpl/epic-tpl-01-market-templates`
- **PR:** #_____ (M-TPL-01 PR)
- **Primary files touched:**
  - `api/scripts/seed-premium-templates.ts` — real asset paths in template data; pre-write validator
  - `api/scripts/update-template-images.ts` — removed / no-op
  - `api/tests/templates/seed-template-images.spec.ts` (new) — validator unit test (pure function, no DB)
  - `docs/agile/runbooks/production-promotion.md` — drop the second step

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root.
Story: US-TPL-001 — Seed curated templates with real photos in one step.
Read: docs/agile/epics/phase-2-ai-refine/EPIC-TPL-01/{EPIC.md,HANDOFF.md} and this STORY.md.
Move the ELEMENT_SRC / THUMBNAIL_BY_NAME mapping from api/scripts/update-template-images.ts into the
template data in api/scripts/seed-premium-templates.ts; export a pure validateTemplateImages(templates, assetRoot)
and unit-test it. Touch ONLY the files listed in Primary files touched. Run npm run check && npm run test:unit.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-TPL-001-01 | Unit | P0 | Given template data with one SVG hero src, When validateTemplateImages runs, Then it returns that template name + element id | 🔲 | |
| TC-TPL-001-02 | Unit | P0 | Given a src pointing at a missing file, Then it is reported | 🔲 | |
| TC-TPL-001-03 | Unit | P1 | Given the shipped template data, Then validation passes (logo placeholder allowed) | 🔲 | |
| TC-TPL-001-04 | Manual | P0 | Given an empty dev DB, When only the seed runs, Then the gallery shows 5 real photo thumbnails | 🔲 | |

---

## Definition of Done

- [ ] All ACs checked ✅
- [ ] All test cases run and recorded
- [ ] Gate 1 passes · Gate 2 (gallery visual) passes
- [ ] Manual flow verified on dev DB
- [ ] PR merged
- [ ] [TASKS.md](./TASKS.md) fully checked
- [ ] STORY.md status updated to ✅ Done
