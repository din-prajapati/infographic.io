---
title: Tasks — US-EDIT-083
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-083

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/m-18-check-before-you-send` (milestone branch, from `main`) · **PR:** [#138](https://github.com/din-prajapati/infographic.io/pull/138) into `main` (merged 2026-12-30)

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope in STORY.md approved by the owner.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR" traced in the code.
- [x] **Env** — no new environment variables; mock-based tests need no credentials.

## Working rules

- **No paid provider calls.** Tests mock Gemini and OpenAI. A live run needs the owner's explicit approval in chat, each time; check the `UsageLedger` row afterwards.
- Tests first; never weaken an existing test.
- Commits: one per task, `{type}(edit): T{n} {summary} — US-EDIT-083`, no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Tests first
- [x] TC-EDIT-083-01 to 06 failing.
- **Commit:** `test(edit): T1 design ideas ranking contract — US-EDIT-083`

### T2 — Fit table and ranking
- [x] AC1, AC3, AC4, AC5.
- **Commit:** `feat(edit): T2 rank design ideas by listing and canvas, skip the current template — US-EDIT-083`

### T3 — Plain sentence
- [x] AC2.
- **Commit:** `feat(edit): T3 say why these design ideas were picked — US-EDIT-083`

### T4 — Record
- [x] Gate 1 green; tick ACs and TCs.
- **Commit:** `docs(edit): T4 record verification — US-EDIT-083`

## File → Task Map

Only these paths may change. Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `shared/designIdeasFit.ts` | T2 | new: fit per template name |
| `api/src/modules/assistant/actions/design-ideas.action.ts` | T2, T3 | ranking, exclusion, sentence |
| `api/src/modules/assistant/actions/registry.ts` | T2 | sourceTemplateId on the design context |
| `api/src/modules/assistant/assistant.service.ts` | T2 | read sourceTemplateId in loadContext |
| `shared/assistant.ts` | T2 | optional currentTemplateId arg |
| `api/tests/assistant/design-ideas.action.spec.ts` | T1 | cases (TBC: file name) |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2 | send currentTemplateId |
| `client/src/components/editor/v3/assistant/__tests__/designIdeas.spec.ts` | T2 | only if the sentence is asserted |

## Test commands

```bash
cd api && npx vitest run --config vitest.config.ts tests/assistant --reporter=verbose
cd client && npx vitest run src/components/editor/v3/assistant --reporter=verbose
npm run check
```

## Anti-patterns

- A model call to rank templates.
- Writing template metadata to the database.
- Returning the template the agent already has open.

## Final closeout — 2026-12-30

- [x] All tasks complete; evidence in STORY.md.
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main`; parent trackers reconciled.
