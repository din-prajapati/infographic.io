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
- [ ] Add the intent and status elements per listing template (placement per layout; no overlap).
**Effort:** S

### T2 — Verify
- [ ] `api/tests/templates/premium-templates-slots.spec.ts`: TC-01…03. Manual TC-04.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/scripts/data/premium-templates.data.ts` | T1 | data |
| `api/tests/templates/premium-templates-slots.spec.ts` | T2 | new |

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
