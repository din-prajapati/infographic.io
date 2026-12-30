---
title: Tasks — US-EDIT-086
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-086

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
- Commits: one per task, `{type}(edit): T{n} {summary} — US-EDIT-086`, no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Tests first
- [x] TC-EDIT-086-01 to 05 failing.
- **Commit:** `test(edit): T1 what changed, plain reasons, action lines — US-EDIT-086`

### T2 — What changed and plain reasons
- [x] AC1, AC2, AC5.
- **Commit:** `feat(edit): T2 design ideas say what changes; reasons read as plain sentences — US-EDIT-086`

### T3 — Template sale or rent
- [x] AC3.
- **Commit:** `feat(edit): T3 design ideas use the template's own sale or rent when it has one — US-EDIT-086`

### T4 — Action lines
- [x] AC4.
- **Commit:** `feat(edit): T4 pressed actions show as action lines, not chat bubbles — US-EDIT-086`

### T5 — Record
- [x] Gate 1 green; tick ACs and TCs.
- **Commit:** `docs(edit): T5 record verification — US-EDIT-086`

## File → Task Map

Only these paths may change. Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `client/src/components/editor/v3/assistant/resolvers/designIdeas.ts` | T2 | changed list from the real difference |
| `client/src/components/editor/v3/assistant/ResultCard.tsx` | T2 | reason line without "I assumed" |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T4 | action line for pressed actions; no avatar bubble on their result |
| `client/src/components/editor/v3/assistant/v3-assistant.css` | T4 | action line style |
| `api/src/modules/assistant/actions/design-ideas.action.ts` | T3 | read canvasDesign.transactions |
| `shared/designIdeasFit.ts` | T3 | deal fit from template transactions |
| `api/tests/assistant/design-ideas.action.spec.ts` | T1 | cases |
| `client/src/components/editor/v3/assistant/__tests__/designIdeas.spec.ts` | T1 | cases |
| `client/src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx` | T1 | cases |
| `client/src/components/editor/v3/assistant/resolvers/index.ts` | T2 | an option can carry its own Changed list |
| `client/src/components/editor/v3/__tests__/ResultCard.spec.tsx` | T1 | reason line; contract change for "I assumed" |
| `client/src/components/editor/v3/V3Editor.tsx` | T2 | a design made from a template records `sourceTemplateId` (browser walk 2026-12-30) |
| `client/src/lib/api.ts` | T2 | designs save sends `sourceTemplateId` |
| `client/src/lib/storage.ts` | T2 | `DesignMetadata.sourceTemplateId` |

## Test commands

```bash
npm run check
npm run test:unit
```

## Final closeout — 2026-12-30

- [x] All tasks complete; evidence in STORY.md.
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main`; parent trackers reconciled.
