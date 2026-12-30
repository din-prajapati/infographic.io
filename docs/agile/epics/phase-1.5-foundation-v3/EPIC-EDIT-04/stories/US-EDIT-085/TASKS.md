---
title: Tasks — US-EDIT-085
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-085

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
- Commits: one per task, `{type}(edit): T{n} {summary} — US-EDIT-085`, no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Tests first
- [x] TC-EDIT-085-01 to 05 failing.
- **Commit:** `test(edit): T1 linked text edits show at once and undo cleanly — US-EDIT-085`

### T2 — Optimistic linked edit
- [x] AC1 to AC5.
- **Commit:** `feat(edit): T2 a linked text edit shows on the canvas at once and names the Listing field — US-EDIT-085`

### T3 — Record
- [x] Gate 1 green; tick ACs and TCs.
- **Commit:** `docs(edit): T3 record verification — US-EDIT-085`

## File → Task Map

Only these paths may change. Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `client/src/components/canvas/TextElement.tsx` | T2 | commitEdit writes the canvas too; toast wording |
| `client/src/hooks/useV3ListingWorkflow.ts` | T2 | stageV3LinkedTextEdit, undo of the staged change |
| `client/src/hooks/useCanvasStore.ts` | T2 | only if undo needs a hook for the listing change (TBC) |
| `client/src/components/canvas/__tests__/TextElement.spec.tsx` | T1 | cases (TBC: file name) |
| `client/src/hooks/__tests__/useV3ListingWorkflow.spec.ts` | T1 | cases (TBC: file name) |

## Test commands

```bash
npm run check
npm run test:unit
```

## Final closeout — 2026-12-30

- [x] All tasks complete; evidence in STORY.md.
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main`; parent trackers reconciled.
