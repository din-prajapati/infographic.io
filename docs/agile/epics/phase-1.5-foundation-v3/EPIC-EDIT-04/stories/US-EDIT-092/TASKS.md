---
title: Tasks — US-EDIT-092
type: tasks
updated: 2027-01-01
---

# Tasks — US-EDIT-092

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/m-19-studio-to-editor` (milestone branch, from `main`)

## Working rules

- **No paid provider calls.** Nothing in this story needs one.
- Never weaken an existing test. A test that states the old contract changes only where this story changes it.
- Commits carry no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Popup
- [x] AC1 to AC4
- **Commit:** `feat(edit): T1 create a design popup with search and recents — US-EDIT-092`

## File → Task Map

| File | Task | Change |
|------|------|--------|
| `client/src/components/pages/FormatPickerDialog.tsx` | T1 | layout, search, recents |
| `client/src/lib/formatTaxonomy.ts` | T1 | search |
| `client/src/lib/storage.ts` | T1 | recent formats |
| `client/src/lib/v3EditorUrl.ts` | T1 | limit 10,000 |
| `e2e/templates/us-ai-039-format-picker-reorg.spec.ts` | T1 | changed with this story |
