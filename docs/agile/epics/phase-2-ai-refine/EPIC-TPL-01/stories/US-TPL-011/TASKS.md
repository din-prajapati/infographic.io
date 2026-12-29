---
title: Tasks — US-TPL-011
type: tasks
updated: 2026-12-29
---

# Tasks — US-TPL-011

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/tpl/us-tpl-011-4x5-rental-layouts` (from `main`) · **PR:** [#136](https://github.com/din-prajapati/infographic.io/pull/136) into `main` (merged 2026-12-29)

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
- [x] AC2, AC4 with TC-TPL-011-02/03 (tests first).
- **Commit:** `feat(tpl): T1 templates say whether they suit sale or rent — US-TPL-011`

### T2 — 4:5 and rental layouts
- [x] AC1, AC3, AC6 with TC-TPL-011-01/04; AC5 seed run locally.
- **Commit:** `feat(tpl): T2 add 4:5 and rental curated layouts — US-TPL-011`

### T3 — Visual check and record
- [x] AC7 screenshots; Gate 1; tick ACs and TCs.
- **Commit:** `docs(tpl): T3 record verification — US-TPL-011`

### T4 — Owner design review: use text invitations
- [x] Replace button-style viewing invitations with understated text near the agent contact in the four new layouts; test the design contract and refresh screenshots.
- **Commit:** `fix(tpl): T4 use text invitations in portrait layouts — US-TPL-011`

## File → Task Map

Only these paths may change (the CI scope check reads this table). Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `api/scripts/data/premium-templates.data.ts` | T1, T2, T4 | type + new templates |
| `shared/templateTransactions.ts` | T1 | shared validation for optional transaction metadata |
| `api/scripts/lib/template-seed-policy.ts` | T2 | local database guard and invalid metadata warning |
| `api/tests/templates/premium-template-seed.spec.ts` | T2 | tests-first seed safety and idempotency |
| `api/tests/canvas/template-version-proven.spec.ts` | T2 | explicit safe seed entry point in test harness; preserve provenance assertions |
| `api/tests/canvas/premium-templates-seed-data.spec.ts` | T2 | extend shipped template count/names; preserve global element-id uniqueness |
| `api/tests/templates/seed-template-images.spec.ts` | T2 | extend exact shipped template contract; retain existing asset checks |
| `api/tests/templates/premium-templates-slots.spec.ts` | T2, T4 | extend slot/geometry contracts for new layouts |
| `api/scripts/seed-premium-templates.ts` | T2 | only if needed for new ids |
| `api/src/modules/designs/services/designs.service.ts` | T1 | pass `transactions` through |
| `api/src/modules/designs/services/template-market.ts` | T1 | type only, if needed |
| `client/src/lib/api.ts` | T1 | type only |
| `client/src/components/editor/v3/assistant/resolvers/listingLayouts.ts` | T1 | ranking |
| `client/src/components/editor/v3/assistant/v3-design-from-listing.css` | T2 | contain thumbnail cards and wrap new layout names so every choice remains clickable |
| `client/src/components/editor/v3/assistant/__tests__/listingLayouts.spec.ts` | T1, T2 | tests |
| `client/src/components/editor/v3/assistant/__tests__/designFromListing.spec.tsx` | T2 | extend seeded layout ranking expectation for the new portrait layouts |
| `api/tests/designs/curated-templates-market.spec.ts` | T1 | add cases only |
| `e2e/editor/v3-portrait-rental-layouts.spec.ts` | T3 | mocked local browser ranking, free layout previews and review screenshots |
| `docs/agile/epics/phase-2-ai-refine/EPIC-TPL-01/stories/US-TPL-011/STORY.md` | T3 | evidence |
| `docs/agile/epics/phase-2-ai-refine/EPIC-TPL-01/stories/US-TPL-011/TASKS.md` | T3 | status |
| `docs/agile/epics/phase-2-ai-refine/EPIC-TPL-01/EPIC.md` | T3 | implementation update and final closure |
| `docs/agile/epics/phase-2-ai-refine/EPIC-TPL-01/stories/US-TPL-011/screenshots/luxury-portrait.png` | T3, T4 | local browser screenshot filled with sample sale listing |
| `docs/agile/epics/phase-2-ai-refine/EPIC-TPL-01/stories/US-TPL-011/screenshots/whatsapp-portrait.png` | T3, T4 | local browser screenshot filled with sample sale listing |
| `docs/agile/epics/phase-2-ai-refine/EPIC-TPL-01/stories/US-TPL-011/screenshots/luxury-rental.png` | T3, T4 | local browser screenshot filled with sample rental |
| `docs/agile/epics/phase-2-ai-refine/EPIC-TPL-01/stories/US-TPL-011/screenshots/whatsapp-rental.png` | T3, T4 | local browser screenshot filled with sample rental |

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

## Final closeout — 2026-12-29

- [x] All implementation tasks complete; verification evidence is retained in STORY.md.
- [x] PR #136 merged into `main`; final documentation and parent trackers reconciled.
