---
title: Story Card — US-EDIT-083
type: story
tags: [orion, story, assistant, templates]
updated: 2026-12-29
---

# Story Card — US-EDIT-083 — Design ideas that fit the listing, not the first three templates

> **Status:** ✅ Done — merged into `main` on 2026-12-30 in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (milestone M-EDIT-18, rebase-and-merge).
> **Closed:** 2026-12-30
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-18](../../milestones/M-EDIT-18-check-before-you-send.md) · **Size:** S · **Estimate:** 2–3 h · **Created:** 2026-12-29

---

## Story

*As an* agent with a 3 BHK apartment for sale in Mumbai
*I want* design ideas picked for my kind of property, deal and canvas
*So that* I am not shown a villa template, or the template I already have open.

---

## Context

QA-11 (2026-12-29): `design-ideas.action.ts` returns the first 3 proven templates by `createdAt`, preferring the
current canvas size. For a 3 BHK in a tower, the first idea showed a villa and the third was the open template.
QA-12: its reply reads "I assumed Design directions from proven templates, preferring your current canvas size."
Templates carry `markets` and canvas size but no property type or sale/rent, so this story adds a small fit table
in code; no seed or migration.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When design ideas run with an owned listing and design, proven templates are ranked by a score from code: same canvas size, property type fit (apartment/tower, villa/house, plot, commercial), sale or rent fit, and market fit (the listing's market in the template's `markets`). The fit per template comes from a table in `shared/designIdeasFit.ts` keyed by template name; a template not in the table scores neutral on type and deal. Ties keep the existing order. The top 3 are returned.
- [x] **AC2 [happy-path]:** When the result is returned, `assumed` is one plain sentence built in code from what was used, for example "Picked for a 3 BHK apartment for sale in India, at your 1080 × 1920 size." No model call is made (`providerCalled: false` in the ledger) and the action stays free.
- [x] **AC3 [edge-case]:** When the design was made from a template (`canvasDesign.sourceTemplateId` on the owned design, or `args.currentTemplateId` from the panel), that template is never among the ideas.
- [x] **AC4 [null-input]:** When no listing is applied or the canvas size is unknown, ranking uses only what is known and the sentence says what was missing ("No listing applied, so these fit your canvas size only."). When fewer than 3 templates are left, all of them are returned; with none, the existing "No proven templates are available" text is kept.
- [x] **AC5 [error-path]:** When loading templates fails, the action answers with the existing `unavailable` error ("Design ideas could not load templates. Please try again."), logs ids only, makes no model call, and the panel offers Try again.

---

## Out of Scope

- Template metadata in the database or the seed script.
- New templates (US-TPL-011's rental and 4:5 layouts are on another branch).
- Model-ranked ideas.

---

## Engineering / PR

- **Runtime path:** panel card / router → `design-ideas.action.ts` → `prisma.infographic.findMany({ aiModel: 'canvas-template' })` → rank with `shared/designIdeasFit.ts` → `result`. The context needs the design's `sourceTemplateId` (read in `loadContext`, `assistant.service.ts`).
- **Branch:** `feat/edit/m-18-check-before-you-send`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-083-01 | Unit | P0 | Apartment for sale, IN, 1080×1920 → India Tower Story-type templates ranked above the villa template | ✅ | unit, 2026-12-29 |
| TC-EDIT-083-02 | Unit | P0 | Design made from template X → X not returned | ✅ | unit, 2026-12-29 |
| TC-EDIT-083-03 | Unit | P0 | Sentence names type, deal, market and size; no model call | ✅ | unit, 2026-12-29 |
| TC-EDIT-083-04 | Unit | P1 | No listing → size-only ranking, sentence says no listing applied | ✅ | unit, 2026-12-29 |
| TC-EDIT-083-05 | Unit | P1 | Two templates left after excluding the current one → both returned | ✅ | unit, 2026-12-29 |
| TC-EDIT-083-06 | Unit | P1 | Template query throws → unavailable error, no model call | ✅ | unit, 2026-12-29 |

---

## AI Implementation Prompt

```text
Story US-EDIT-083. Read the M-EDIT-18 milestone, this STORY.md and TASKS.md, design-ideas.action.ts and its spec,
assistant.service.ts (loadContext), api/scripts/data/premium-templates.data.ts (names, markets, sizes) and
shared/locale.ts (designMarket). No DB writes. Gate 1: npm run check + npm run test:unit.
```

## Final closeout — 2026-12-30

- [x] All acceptance criteria pass; every test case in the table above is ✅ (unit, 2026-12-29/30).
- [x] Walked on localhost: ideas leave out the source template (needed the `sourceTemplateId` walk fix) and name what changes.
- [x] Gate 1 green on the merged head `64eb0316` (pre-push: API 2746, client 2057 passed / 1 skipped) and in CI (Gate 1, Build & Unit Tests, Prisma migrations, Scope).
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main` at `f6302eef` with owner authorization (2026-12-30).
- Production promotion is not part of this closeout; staging deploys from `main`.
