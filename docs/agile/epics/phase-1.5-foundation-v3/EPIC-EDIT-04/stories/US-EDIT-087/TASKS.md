---
title: Tasks — US-EDIT-087
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-087

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/m-18-check-before-you-send` (milestone branch, from `main`) · **PR:** [#138](https://github.com/din-prajapati/infographic.io/pull/138) into `main` (merged 2026-12-30)

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope in STORY.md approved by the owner.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR" traced in the code.
- [x] **Env** — no new environment variables; mock-based tests need no credentials.

## Working rules

- **No paid provider calls.** Tests mock Gemini and OpenAI. A live run needs the owner's explicit approval in chat, each time; check the `UsageLedger` row afterwards.
- **No template data changes.** `api/scripts/data/premium-templates.data.ts` is being changed on `feat/tpl/us-tpl-011-4x5-rental-layouts`; flag anything that needs it instead of editing it.
- Tests first; never weaken an existing test.
- Commits: one per task, `{type}(edit): T{n} {summary} — US-EDIT-087`, no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Tests first
- [x] TC-EDIT-087-01 to 05 failing.
- **Commit:** `test(edit): T1 toolbar placement and kept zoom — US-EDIT-087`

### T2 — Toolbar placement
- [x] AC1, AC2.
- **Commit:** `feat(edit): T2 the text toolbar goes where it covers less — US-EDIT-087`

### T3 — Kept zoom
- [x] AC3, AC4, AC5.
- **Commit:** `feat(edit): T3 opening a panel keeps a zoom the user chose — US-EDIT-087`

### T4 — Record
- [x] Gate 1 green; tick ACs and TCs.
- **Commit:** `docs(edit): T4 record verification — US-EDIT-087`

## File → Task Map

Only these paths may change. Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `client/src/components/editor/v3/V3ElementToolbar.tsx` | T2 | above or below by overlap |
| `client/src/components/editor/v3/V3Canvas.tsx` | T3 | refit on resize only while the zoom is the fitted one |
| `client/src/lib/canvasState.ts` | T3 | mark the fitted zoom |
| `client/src/hooks/useCanvasStore.ts` | T3 | not changed: the fitted zoom is kept in canvasState.ts |
| `client/src/hooks/useV3EditorShortcuts.ts` | T3 | not changed: any zoom other than the fitted one counts as the user's |
| `client/src/components/editor/v3/__tests__/V3ElementToolbar.spec.tsx` | T1 | cases |
| `client/src/lib/__tests__/canvasState.zoom.spec.ts` | T1 | cases (new file; there is no V3Canvas.spec.tsx) |
| `client/src/components/editor/v3/V3Editor.tsx` | T3 | a panel opening or closing keeps a user zoom (browser walk 2026-12-30) |
| `client/src/components/editor/v3/assistant/DockResizer.tsx` | T3 | resizing the dock keeps a user zoom (browser walk 2026-12-30) |

## Test commands

```bash
npm run check
npm run test:unit
```

## Final closeout — 2026-12-30

- [x] All tasks complete; evidence in STORY.md.
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main`; parent trackers reconciled.
