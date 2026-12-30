---
title: Tasks — US-EDIT-082
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-082

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/m-18-check-before-you-send` (milestone branch, from `main`) · **PR:** [#138](https://github.com/din-prajapati/infographic.io/pull/138) into `main` (merged 2026-12-30)

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope in STORY.md approved by the owner.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR" traced in the code.
- [x] **Env** — no new environment variables; mock-based tests need no credentials.

## Working rules

- **No paid provider calls.** Tests mock Gemini and OpenAI. A live run needs the owner's explicit approval in chat, each time; check the `UsageLedger` row afterwards.
- Tests first; never weaken an existing test.
- Commits: one per task, `{type}(edit): T{n} {summary} — US-EDIT-082`, no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Find the cause
- [x] Record why steps are not drawn while running, and where the second "Reading your request" comes from.
- **Commit:** none (finding goes in T2's commit body and below).

### T2 — Tests first
- [x] TC-EDIT-082-01 to 05 failing.
- **Commit:** `test(edit): T2 live steps, timer, done line, dead ends — US-EDIT-082`

### T3 — Live steps and timer
- [x] AC1, AC2, AC3, AC5.
- **Commit:** `feat(edit): T3 live steps with a Working timer and a Done line — US-EDIT-082`

### T4 — No dead end
- [x] AC4.
- **Commit:** `feat(edit): T4 can't-do-that-yet offers what the Assistant can do — US-EDIT-082`

### T5 — Record
- [x] Gate 1 green; tick ACs and TCs.
- **Commit:** `docs(edit): T5 record verification — US-EDIT-082`

## File → Task Map

Only these paths may change. Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `shared/assistant.ts` | T3 | optional modelCalls on done |
| `api/src/modules/assistant/assistant.service.ts` | T3, T4 | modelCalls on done; unsupported wording; duplicate step |
| `api/src/modules/assistant/assistant.controller.ts` | T3 | only if the SSE writer buffers (TBC) |
| `server/index.ts` | T3 | only if the proxy buffers SSE (TBC) |
| `client/src/components/editor/v3/assistant/assistantAdapter.ts` | T3 | started time, modelCalls |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T3, T4 | StepsPart timer and done line; dead-end chips |
| `client/src/components/editor/v3/assistant/v3-assistant.css` | T3 | timer header |
| `api/tests/assistant/assistant.service.spec.ts` | T2 | cases |
| `client/src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx` | T2 | cases |
| `client/src/components/editor/v3/assistant/__tests__/assistantAdapter.spec.ts` | T2 | cases |
| `e2e/editor/v3-assistant-panel.spec.ts` | T3 | only if an existing assertion names the old wording |
| `api/src/modules/assistant/actions/rewrite-text.action.ts` | T4 | its own unsupported line uses the new wording |
| `api/tests/assistant/assistant-ask-surface.spec.ts` | T2 | contract change: done carries modelCalls |
| `api/tests/assistant/design-ideas.action.spec.ts` | T2 | contract change: done carries modelCalls |
| `api/tests/assistant/check-design.action.spec.ts` | T2 | contract change: done carries modelCalls |
| `client/src/components/editor/v3/assistant/designCheck.ts` | T4 | Check before I send offer starts the check (shared with US-EDIT-081) |

## Test commands

```bash
cd api && npx vitest run --config vitest.config.ts tests/assistant --reporter=verbose
cd client && npx vitest run src/components/editor/v3/assistant --reporter=verbose
npm run check
```

## Anti-patterns

- Faking progress: only show steps the server really sent.
- Changing the error card's wording for failed runs.
- Fixing the symptom in the renderer when the cause is buffering.

## Final closeout — 2026-12-30

- [x] All tasks complete; evidence in STORY.md.
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main`; parent trackers reconciled.
