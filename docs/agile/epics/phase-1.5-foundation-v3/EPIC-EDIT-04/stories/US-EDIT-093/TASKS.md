---
title: Tasks — US-EDIT-093
type: tasks
updated: 2027-01-01
---

# Tasks — US-EDIT-093

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/m-19-studio-to-editor` (milestone branch, from `main`)

## Working rules

- **No paid provider calls.** Nothing in this story needs one.
- Never weaken an existing test. A test that states the old contract changes only where this story changes it.
- Commits carry no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Link and header
- [x] AC1, AC4
- **Commit:** `feat(edit): T1 back to studio — US-EDIT-093`

### T2 — Blank page and Assistant
- [x] AC2, AC3
- **Commit:** `feat(edit): T2 blank page help in the assistant — US-EDIT-093`

## File → Task Map

| File | Task | Change |
|------|------|--------|
| `client/src/lib/v3EditorUrl.ts` | T1 | `studio` and `format` values |
| `client/src/components/editor/v3/V3Editor.tsx` | T1, T2 | header, blank page, export |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2 | name, blank page, photo suggestion |
| `e2e/editor/v3-assistant-panel.spec.ts` | T2 | changed with this story |
