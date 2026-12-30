---
title: Tasks — US-EDIT-080
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-080

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/m-18-check-before-you-send` (milestone branch, from `main`) · **PR:** [#138](https://github.com/din-prajapati/infographic.io/pull/138) into `main` (merged 2026-12-30)

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope in STORY.md approved by the owner.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR" traced in the code.
- [x] **Env** — no new environment variables; mock-based tests need no credentials.

## Working rules

- **No paid provider calls.** Tests mock Gemini and OpenAI. A live run needs the owner's explicit approval in chat, each time; check the `UsageLedger` row afterwards.
- Tests first; never weaken an existing test.
- Commits: one per task, `{type}(edit): T{n} {summary} — US-EDIT-080`, no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Tests first
- [x] TC-EDIT-080-01 to 10 failing.
- **Commit:** `test(edit): T1 design check contract — US-EDIT-080`

### T2 — Deterministic check
- [x] AC1, AC2, AC5, AC6: contract in `shared/assistant.ts`, pure `design-check.ts`, action registered.
- **Commit:** `feat(edit): T2 check listing facts, placeholders and layout in code — US-EDIT-080`

### T3 — Wording in one model call
- [x] AC3, AC4: one call, validation, fixed-wording fallback, ledger.
- **Commit:** `feat(edit): T3 word the check in one AI request with a fixed fallback — US-EDIT-080`

### T4 — Record
- [x] Gate 1 green; tick ACs and TCs.
- **Commit:** `docs(edit): T4 record verification — US-EDIT-080`

## File → Task Map

Only these paths may change. Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `shared/assistant.ts` | T2 | check-design id, credits 0, args and result schema |
| `api/src/modules/assistant/design-check.ts` | T2 | new: pure fact, placeholder and layout check |
| `api/src/modules/assistant/actions/check-design.action.ts` | T2, T3 | new |
| `api/src/modules/assistant/actions/registry.ts` | T2 | register handler |
| `api/src/modules/assistant/assistant.service.ts` | T2 | agent licence in propertyFacts, if missing |
| `api/src/modules/assistant/assistant-llm.service.ts` | T3 | only if streamText needs a JSON option |
| `api/tests/assistant/design-check.spec.ts` | T1 | new |
| `api/tests/assistant/check-design.action.spec.ts` | T1 | new |
| `client/src/components/editor/v3/assistant/resolvers/index.ts` | T2 | check-design entry (the panel draws its own answer, US-EDIT-081) |
| `api/tests/assistant/assistant.service.spec.ts` | T1 | contract change: six action ids |
| `PROJECT_CONTEXT.yaml` | T0 | EDIT story counter for US-EDIT-080 to 083 |

## Test commands

```bash
cd api && npx vitest run --config vitest.config.ts tests/assistant --reporter=verbose
cd client && npx vitest run src/components/editor/v3/assistant --reporter=verbose
npm run check
```

## Anti-patterns

- Letting the model decide what is wrong: it words problems; code finds them.
- Putting element text or listing facts in logs.
- Making a model call when there is nothing to word.

## Final closeout — 2026-12-30

- [x] All tasks complete; evidence in STORY.md.
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main`; parent trackers reconciled.
