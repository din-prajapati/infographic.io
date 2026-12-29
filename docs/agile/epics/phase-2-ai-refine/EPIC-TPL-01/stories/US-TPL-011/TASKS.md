---
title: Tasks — US-TPL-011
type: tasks
updated: 2026-12-29
---

# Tasks — US-TPL-011

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/tpl/us-tpl-011-4x5-rental-layouts` (from `main`) · **PR:** into `main`

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope written in STORY.md.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR".
- [x] **Env** — no new environment variables unless a task says so; mock-based tests need no credentials.

## Working rules

- Read `AGENTS.md` first, especially **Working rules for AI agents**.
- **No paid provider calls.** Tests mock Ideogram, OpenAI and Gemini. A live call needs the owner's explicit approval in chat.
- Tests first; never weaken an existing test. A changed contract gets a comment: "Contract change (owner decision YYYY-MM-DD): ...".
- Commits: one per task, `{type}({scope}): T{n} {summary} — US-TPL-011`, no AI or tool attribution. `git add` by exact path.
- Gate 1 before the PR: `npm run check`, `npm run test:unit`, `node scripts/check-task-scope.mjs --base origin/main --title "US-TPL-011"`.
- Branch from `main` as named below; open the PR as named below; do not merge.

## Task Breakdown

### T1 — Data model and ranking
- [ ] AC2, AC4 with TC-TPL-011-02/03 (tests first).
- **Commit:** `feat(tpl): T1 templates say whether they suit sale or rent — US-TPL-011`

### T2 — 4:5 and rental layouts
- [ ] AC1, AC3, AC6 with TC-TPL-011-01/04; AC5 seed run locally.
- **Commit:** `feat(tpl): T2 add 4:5 and rental curated layouts — US-TPL-011`

### T3 — Visual check and record
- [ ] AC7 screenshots; Gate 1; tick ACs and TCs.
- **Commit:** `docs(tpl): T3 record verification — US-TPL-011`

## File → Task Map

Only these paths may change (the CI scope check reads this table). Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `api/scripts/data/premium-templates.data.ts` | T1, T2 | type + new templates |
| `api/scripts/seed-premium-templates.ts` | T2 | only if needed for new ids |
| `api/src/modules/designs/services/designs.service.ts` | T1 | pass `transactions` through |
| `api/src/modules/designs/services/template-market.ts` | T1 | type only, if needed |
| `client/src/lib/api.ts` | T1 | type only |
| `client/src/components/editor/v3/assistant/resolvers/listingLayouts.ts` | T1 | ranking |
| `client/src/components/editor/v3/assistant/__tests__/listingLayouts.spec.ts` | T1, T2 | tests |
| `api/tests/designs/curated-templates-market.spec.ts` | T1 | add cases only |
| `docs/agile/epics/phase-2-ai-refine/EPIC-TPL-01/stories/US-TPL-011/STORY.md` | T3 | evidence |
| `docs/agile/epics/phase-2-ai-refine/EPIC-TPL-01/stories/US-TPL-011/TASKS.md` | T3 | status |

## Exact Test Commands

```bash
npm run check
cd client && npx vitest run src/components/editor/v3/assistant/__tests__/listingLayouts.spec.ts
cd api && npx vitest run --config vitest.config.ts tests/designs
npm run test:unit
node scripts/check-task-scope.mjs --base origin/main --title "US-TPL-011"
```

## Anti-patterns

- Don't scale a square layout to 4:5 and call it a new layout.
- Don't run the seed unless `DATABASE_URL` points at a local Postgres.
- Don't change the existing templates' ids or geometry.
