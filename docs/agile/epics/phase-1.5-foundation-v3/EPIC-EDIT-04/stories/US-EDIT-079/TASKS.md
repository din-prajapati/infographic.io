---
title: Tasks — US-EDIT-079
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-079

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/us-edit-079-made-for-your-photo` (from `main`) · **PR:** into `feat/edit/m-17-ai-layout-planner`

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope written in STORY.md.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR".
- [x] **Env** — no new environment variables unless a task says so; mock-based tests need no credentials.

## Working rules

- Read `AGENTS.md` first, especially **Working rules for AI agents**.
- **No paid provider calls.** Tests mock Ideogram, OpenAI and Gemini. A live call needs the owner's explicit approval in chat.
- Tests first; never weaken an existing test. A changed contract gets a comment: "Contract change (owner decision YYYY-MM-DD): ...".
- Commits: one per task, `{type}({scope}): T{n} {summary} — US-EDIT-079`, no AI or tool attribution. `git add` by exact path.
- Gate 1 before the PR: `npm run check`, `npm run test:unit`, `node scripts/check-task-scope.mjs --base origin/main --title "US-EDIT-079"`.
- Branch from `main` as named below; open the PR as named below; do not merge.

## Task Breakdown

### T1 — Tests first
- [ ] TC-EDIT-079-01 to 03 failing.
- **Commit:** `test(edit): T1 made-for-your-photo layouts contract — US-EDIT-079`

### T2 — Card wiring
- [ ] AC1–AC3.
- **Commit:** `feat(edit): T2 show layouts made for the listing photo — US-EDIT-079`

### T3 — E2E and record
- [ ] AC4 (TC-EDIT-079-04); tick ACs and TCs.
- **Commit:** `test(edit): T3 mocked flow and verification — US-EDIT-079`

## File → Task Map

Only these paths may change (the CI scope check reads this table). Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `client/src/components/editor/v3/assistant/DesignFromListingCard.tsx` | T2 | wiring |
| `client/src/lib/api.ts` | T2 | `layoutsApi.plan` |
| `client/src/components/editor/v3/assistant/__tests__/designFromListing.spec.tsx` | T1 | add cases |
| `e2e/editor/v3-design-from-listing.spec.ts` | T3 | add a test |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-079/STORY.md` | last | evidence |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-079/TASKS.md` | last | status |

## Exact Test Commands

```bash
npm run check
cd client && npx vitest run src/components/editor/v3/assistant/__tests__/designFromListing.spec.tsx
# with npm run dev running:
CI=true PLAYWRIGHT_BASE_URL=http://localhost:5000 npx playwright test e2e/editor/v3-design-from-listing.spec.ts
npm run test:unit
node scripts/check-task-scope.mjs --base origin/main --title "US-EDIT-079"
```

## Anti-patterns

- Don't block the layout step on the planner.
- Don't run Playwright without `PLAYWRIGHT_BASE_URL` (it defaults to staging).
