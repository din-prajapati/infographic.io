---
title: Tasks — US-EDIT-053
type: tasks
tags: [orion, templates, data, design]
updated: 2026-12-01
---

# Tasks — US-EDIT-053

> **Story:** [US-EDIT-053](./STORY.md) · **Branch:** `feat/edit/us-edit-053-badge-polish` · **PR:** #_____
> **PR scope:** Widen/move status boxes, darken badge colours to ≥ 4.5:1, drop the flyer's duplicate status element.

## Four-Pillars Pre-flight

- [ ] **Brain** — Opus review of PR #96, non-blocking items 2–4.
- [ ] **Muscle** — `cd api && npx vitest run tests/templates` green on the milestone branch before starting.
- [ ] **Map** — the eight badge elements listed in STORY.md and the shapes beneath them.
- [ ] **Env** — Node only.

## Tasks

### T1 — Data
- [x] Fit (AC1/AC5), contrast (AC2), flyer status removal (AC3) in `premium-templates.data.ts`.
**Effort:** S
### T2 — Verify
- [ ] Extend `premium-templates-slots.spec.ts` with TC-01…04 (tests written first by unit-test-agent).
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/scripts/data/premium-templates.data.ts` | T1 | data |
| `api/tests/templates/premium-templates-slots.spec.ts` | T2 | extend |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/templates tests/canvas/template-version-proven.spec.ts --reporter=verbose
```

## Anti-patterns for this story

- **Do not bump `version` in the data file.** The refresh bumps stored rows (US-PROP-005).
- **Do not introduce a new colour family.** Darken the template's own accent.

*Tasks created: 2026-12-01*
