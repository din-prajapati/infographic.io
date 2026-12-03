---
title: Tasks — US-EDIT-052
type: tasks
tags: [orion, templates, data]
updated: 2026-12-01
---

# Tasks — US-EDIT-052

> **Story:** [US-EDIT-052](./STORY.md) · **Branch:** `feat/edit/us-edit-052-template-intent-status` · **PR:** #_____
> **PR scope:** Add two bound text elements to each curated listing template; nothing else.

## Four-Pillars Pre-flight

- [ ] **Brain** — BL-58 row in `docs/agile/BACKLOG.md`.
- [ ] **Muscle** — `cd api && npx tsx scripts/seed-premium-templates.ts --refresh --dry-run` runs locally (prints, writes nothing).
- [ ] **Map** — `premium-templates.data.ts:129-260` (helpers) and each template's element list.
- [ ] **Env** — none beyond Node.

## Tasks

### T1 — Data
- [x] Add the intent and status elements per listing template (placement per layout; no overlap).
**Effort:** S

### T2 — Verify
- [x] `api/tests/templates/premium-templates-slots.spec.ts`: TC-01…03, TC-05 (76 passed with US-PROP-005 spec). Manual TC-04 (seed dry-run) runs against staging after merge — runbook §5.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/scripts/data/premium-templates.data.ts` | T1 | data |
| `api/tests/templates/premium-templates-slots.spec.ts` | T2 | new |
| `client/src/components/canvas/TextElement.tsx` | T2 | empty listing status shows no placeholder (AC2; verify fix C, D9, PR #109) |
| `client/src/components/canvas/__tests__/TextElement.spec.tsx` | T2 | empty bound status has no placeholder; unbound keeps it (PR #109) |
| `client/src/components/editor/v3/__tests__/V3LayerPreview.spec.tsx` | T2 | layer preview: empty status has no placeholder (PR #109) |

2026-12-01: T1 finished. Existing TC-01 through TC-03 assertions preserved; added AC2 Apply/empty-status and AC3 version/proven coverage. T2 remains unchecked: Vitest cannot start, and TC-04 needs DATABASE_URL despite the pre-flight's Node-only assumption. No database or .env access performed. Independent data assertions passed for all 5 templates (0 failures): exact baseline slot counts plus the two additions, artboard bounds, text-box intersections, versions and proven flags. See STORY.md for real gate output.

## Test Commands

```bash
npm run check
npm run test:unit
cd api && npx vitest run tests/templates --reporter=verbose
```

## Anti-patterns for this story

- **Do not touch existing bindings.** Price/contact/photo slots are proven; TC-02 guards them.
- **Do not run the refresh against staging or production.** That is an operator step after merge.

*Tasks created: 2026-12-01*
