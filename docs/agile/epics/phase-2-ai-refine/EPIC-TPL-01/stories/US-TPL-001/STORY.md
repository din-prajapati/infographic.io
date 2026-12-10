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

## Implementation Notes

- Owner decision (2026-12-10), T9/T10: include the client-side sample-image side effects in US-TPL-001. A template sample is an SVG data URL (`data:image/svg...`, retained for designs saved before this story) or a source beginning with `/template-assets/`; hosted URLs containing that path and other user-upload sources are not samples. The shared pure predicate makes BL-43 drop an unfilled sample hero on background placement and makes the slot panel show its placeholder icon for sample images. Other image slots and user-filled images retain their existing behavior. Staging and production already exhibited these side effects after `update-template-images.ts` ran there.
- T10 verification (2026-12-10): the slot-panel suite passed (1 file, 19 tests), rendering the placeholder icon without an img for `/template-assets/agent-1.jpg` and legacy SVG data URLs, and rendering the exact uploaded JPEG src in an img. Gate 1: `npm run test:unit` exited 0 on the direct rerun; backend `Test Files 93 passed (93)`, `Tests 1437 passed (1437)`; client `Test Files 113 passed (113)`, `Tests 1514 passed | 1 skipped (1515)` (the same pre-existing skip). `npm run check` exited 0 after the first unit run reported those same passing summaries; that run's temporary-log wrapper did not close, prompting the direct unit rerun. No code changed between these gate runs. Browser visual verification for the client follow-up remains unperformed; no CSS/token or API changes were made.
- Approved AC1 deviation: the template data lives in the statically imported, import-free `api/scripts/data/premium-templates.data.ts`, so the 13 image sources and five thumbnails were updated there rather than embedded in the seed script. US and shared assets only; layout, copy, slots, version and proven values are unchanged.
- Approved validator-module deviation: `api/scripts/lib/template-images.ts` exports validation and `templateImageFields` without Prisma or import side effects, because the seed constructs Prisma and calls `main()` at module load. The seed validates all templates at the start of `main()`, before the DATABASE_URL check and database operations, including under `--dry-run`.
- Market Report thumbnail: `/template-assets/us/professional-market-square.jpg`.
- Reviewer-approved directory-src fix: validation uses `statSync(..., { throwIfNoEntry: false })?.isFile()` so directories report `missing-file`; the temporary-root test asserts the exact problem for `/template-assets/us/`.
- Approved test scope addition: `api/tests/canvas/template-version-proven.spec.ts` passes through real fs operations via `importOriginal`, while `existsSync` returns false for paths ending in `.env`. Vitest shares this mock with `node:fs`, so validation uses real `statSync` without reading a real `.env`. The existing non-dry-run refresh test additionally asserts row `imageUrl` and canvas `thumbnail` equal the matching template's exact image path; all other assertions remain unchanged.
- Create and refresh use the same image-field projection; existing version increments, curated-row selection, proven logic and user-design provenance behavior are preserved. The obsolete image-update script is deleted and production-promotion step 6 now lists only refresh preview and refresh.
- Verification (2026-12-10): the focused templates/canvas suite passed (9 files, 210 tests). Gate 1: `npm run test:unit` exited 0; backend `Test Files 93 passed (93)`, `Tests 1437 passed (1437)`; client `Test Files 112 passed (112)`, `Tests 1498 passed | 1 skipped (1499)` (the pre-existing skip in `client/src/lib/layout/__tests__/loadVariation.spec.ts`). Then `npm run check` (root TypeScript followed by API TypeScript) exited 0. No seed was run against a database; the manual gallery/database flow and visual Gate 2 remain unverified under the authorized scope. Gates 3/4 are not triggered by these script/data/documentation changes.

---

## Definition of Done

- [ ] All ACs checked ✅
- [ ] All test cases run and recorded
- [ ] Gate 1 passes · Gate 2 (gallery visual) passes
- [ ] Manual flow verified on dev DB
- [ ] PR merged
- [ ] [TASKS.md](./TASKS.md) fully checked
- [ ] STORY.md status updated to ✅ Done
