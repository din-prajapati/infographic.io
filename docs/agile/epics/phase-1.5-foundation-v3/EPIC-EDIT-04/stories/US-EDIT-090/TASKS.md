---
title: Tasks — US-EDIT-090
type: tasks
updated: 2027-01-01
---

# Tasks — US-EDIT-090

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/m-19-studio-to-editor` (milestone branch, from `main`)

## Working rules

- **No paid provider calls.** Nothing in this story needs one.
- Never weaken an existing test. A test that states the old contract changes only where this story changes it.
- Commits carry no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Previews
- [x] AC1
- **Commit:** `feat(studio): T1 draw a template without the editor — US-EDIT-090`

### T2 — Wall and box
- [x] AC1 to AC5
- **Commit:** `feat(studio): T2 template wall and request box — US-EDIT-090`

## File → Task Map

| File | Task | Change |
|------|------|--------|
| `client/src/lib/canvasExport.ts` | T1 | render a given document |
| `client/src/features/studio/*` | T2 | new |
| `client/src/features/studio/__tests__/*` | T2 | changed with this story |
| `client/src/components/pages/DrawnTemplate.tsx` | T2 | changed with this story |
| `e2e/fixtures/premium-templates.ts` | T2 | changed with this story |
| `e2e/studio/studio-to-editor.spec.ts` | T2 | changed with this story |
| `e2e/mocked.config.ts` | T2 | changed with this story |
