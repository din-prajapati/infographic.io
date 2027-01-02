---
title: Tasks — US-EDIT-091
type: tasks
updated: 2027-01-01
---

# Tasks — US-EDIT-091

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/m-19-studio-to-editor` (milestone branch, from `main`)

## Working rules

- **No paid provider calls.** Nothing in this story needs one.
- Never weaken an existing test. A test that states the old contract changes only where this story changes it.
- Commits carry no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Adapting rules
- [x] AC1 to AC3, AC5
- **Commit:** `feat(studio): T1 adapt a template to a listing — US-EDIT-091`

### T2 — Chat and steps
- [x] AC2, AC4 to AC7
- **Commit:** `feat(studio): T2 the request runs as visible steps — US-EDIT-091`

## File → Task Map

| File | Task | Change |
|------|------|--------|
| `client/src/features/studio/*` | T1, T2 | new |
