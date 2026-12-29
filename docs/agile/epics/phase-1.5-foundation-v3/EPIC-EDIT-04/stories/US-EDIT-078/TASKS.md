---
title: Tasks — US-EDIT-078
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-078

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/us-edit-078-planned-layout-builder` (from `main`) · **PR:** into `feat/edit/m-17-ai-layout-planner`

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope written in STORY.md.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR".
- [x] **Env** — no new environment variables unless a task says so; mock-based tests need no credentials.

## Working rules

- Read `AGENTS.md` first, especially **Working rules for AI agents**.
- **No paid provider calls.** Tests mock Ideogram, OpenAI and Gemini. A live call needs the owner's explicit approval in chat.
- Tests first; never weaken an existing test. A changed contract gets a comment: "Contract change (owner decision YYYY-MM-DD): ...".
- Commits: one per task, `{type}({scope}): T{n} {summary} — US-EDIT-078`, no AI or tool attribution. `git add` by exact path.
- Gate 1 before the PR: `npm run check`, `npm run test:unit`, `node scripts/check-task-scope.mjs --base origin/main --title "US-EDIT-078"`.
- Branch from `main` as named below; open the PR as named below; do not merge.

## Task Breakdown

### T1 — Tests first
- [ ] TC-EDIT-078-01 to 04 failing.
- **Commit:** `test(edit): T1 planned layout builder contract — US-EDIT-078`

### T2 — Builder
- [ ] AC1–AC5.
- **Commit:** `feat(edit): T2 build a linked design from a layout plan — US-EDIT-078`

### T3 — Record
- [ ] Gate 1 green; tick ACs and TCs.
- **Commit:** `docs(edit): T3 record verification — US-EDIT-078`

## File → Task Map

Only these paths may change (the CI scope check reads this table). Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `client/src/components/editor/v3/assistant/resolvers/plannedLayout.ts` | T2 | new |
| `client/src/components/editor/v3/assistant/resolvers/listingLayouts.ts` | T2 | export helpers only |
| `client/src/lib/layout/connectLayout.ts` | T2 | only if a helper must be exported |
| `client/src/components/editor/v3/assistant/__tests__/plannedLayout.spec.ts` | T1 | new |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-078/STORY.md` | last | evidence |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-078/TASKS.md` | last | status |

## Exact Test Commands

```bash
npm run check
cd client && npx vitest run src/components/editor/v3/assistant/__tests__/plannedLayout.spec.ts src/components/editor/v3/assistant/__tests__/listingLayouts.spec.ts
npm run test:unit
node scripts/check-task-scope.mjs --base origin/main --title "US-EDIT-078"
```

## Anti-patterns

- Don't bake text into images; every fact is a linked text element.
- Don't change curated layout behaviour.
