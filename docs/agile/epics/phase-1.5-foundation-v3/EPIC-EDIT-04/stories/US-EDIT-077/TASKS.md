---
title: Tasks — US-EDIT-077
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-077

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/us-edit-077-layout-plan-endpoint` (from `main`) · **PR:** into `feat/edit/m-17-ai-layout-planner`

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope written in STORY.md.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR".
- [x] **Env** — no new environment variables unless a task says so; mock-based tests need no credentials.

## Working rules

- Read `AGENTS.md` first, especially **Working rules for AI agents**.
- **No paid provider calls.** Tests mock Ideogram, OpenAI and Gemini. A live call needs the owner's explicit approval in chat.
- Tests first; never weaken an existing test. A changed contract gets a comment: "Contract change (owner decision YYYY-MM-DD): ...".
- Commits: one per task, `{type}({scope}): T{n} {summary} — US-EDIT-077`, no AI or tool attribution. `git add` by exact path.
- Gate 1 before the PR: `npm run check`, `npm run test:unit`, `node scripts/check-task-scope.mjs --base origin/main --title "US-EDIT-077"`.
- Branch from `main` as named below; open the PR as named below; do not merge.

## Task Breakdown

### T1 — Tests first
- [ ] TC-EDIT-077-01 to 06 failing.
- **Commit:** `test(edit): T1 layout plan endpoint contract — US-EDIT-077`

### T2 — Endpoint, ownership, cache
- [ ] AC1–AC3, AC5, AC6.
- **Commit:** `feat(edit): T2 plan layouts for a listing photo — US-EDIT-077`

### T3 — Metering and fair use
- [ ] AC4.
- **Commit:** `feat(edit): T3 meter layout planning — US-EDIT-077`

### T4 — Record
- [ ] Gate 1 green; tick ACs and TCs.
- **Commit:** `docs(edit): T4 record verification — US-EDIT-077`

## File → Task Map

Only these paths may change (the CI scope check reads this table). Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `api/src/modules/ai-generation/services/layout-planner.service.ts` | T2 | ranked list of up to 3 |
| `api/src/modules/ai-generation/types/planner-intent.types.ts` | T2 | list validation |
| `api/src/modules/ai-generation/ai-generation.module.ts` | T2 | wiring |
| `api/src/modules/assistant/layout-plan.controller.ts` | T2 | new (if placed elsewhere, update this row first) |
| `api/src/modules/assistant/layout-plan.service.ts` | T2, T3 | new |
| `api/src/modules/assistant/assistant.module.ts` | T2 | wiring |
| `api/prisma/schema.prisma` | T2 | only if a cache model is added |
| `api/prisma/migrations/` | T2 | only with the schema change |
| `api/tests/assistant/layout-plan.spec.ts` | T1 | new |
| `api/tests/ai-generation/layout-planner.service.spec.ts` | T2 | add cases |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-077/STORY.md` | last | evidence |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-077/TASKS.md` | last | status |

## Exact Test Commands

```bash
npm run check
cd api && npx vitest run --config vitest.config.ts tests/assistant/layout-plan.spec.ts tests/ai-generation/layout-planner.service.spec.ts
npm run test:unit
node scripts/check-task-scope.mjs --base origin/main --title "US-EDIT-077"
```

## Anti-patterns

- Don't accept a photo URL from the client.
- Don't call OpenAI in tests.
- Don't `prisma db push`; use a migration.
