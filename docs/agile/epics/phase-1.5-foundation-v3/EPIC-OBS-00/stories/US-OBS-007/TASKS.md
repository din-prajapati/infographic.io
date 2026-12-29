---
title: Tasks — US-OBS-007
type: tasks
updated: 2026-12-29
---

# Tasks — US-OBS-007

> **Story:** [STORY.md](./STORY.md) · **Branch:** `hotfix/obs/image-size-log` (from `main`) · **PR:** [#135](https://github.com/din-prajapati/infographic.io/pull/135) into `main` (merged 2026-12-29)

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope written in STORY.md.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR".
- [x] **Env** — no new environment variables unless a task says so; mock-based tests need no credentials.

## Working rules

- Read `AGENTS.md` first, especially **Working rules for AI agents**.
- **No paid provider calls.** Tests mock Ideogram, OpenAI and Gemini. A live call needs the owner's explicit approval in chat.
- Tests first; never weaken an existing test. A changed contract gets a comment: "Contract change (owner decision YYYY-MM-DD): ...".
- Commits: one per task, `{type}({scope}): T{n} {summary} — US-OBS-007`, no AI or tool attribution. `git add` by exact path.
- Gate 1 before the PR: `npm run check`, `npm run test:unit`, `node scripts/check-task-scope.mjs --base origin/main --title "US-OBS-007"`.
- Branch from `main` as named below; open the PR as named below; do not merge.

## Task Breakdown

### T1 — Test and fix
- [x] TC-OBS-007-01/02 failing first, then the log change; AC3 checked by the existing tests.
- **Commit:** `fix(obs): T1 the image request log shows the size sent — US-OBS-007`

### T2 — Record
- [x] Gate 1 green; tick ACs and TCs.
- **Commit:** `docs(obs): T2 record verification — US-OBS-007`

## File → Task Map

Only these paths may change (the CI scope check reads this table). Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `api/src/modules/ai-generation/services/ideogram.service.ts` | T1 | log field |
| `api/tests/ai-generation/ideogram-style-options.spec.ts` | T1 | add cases only |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-OBS-00/EPIC.md` | T2 | implementation update and final closure |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-OBS-00/stories/US-OBS-007/STORY.md` | T2 | evidence |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-OBS-00/stories/US-OBS-007/TASKS.md` | T2 | status |

## Exact Test Commands

```bash
npm run check
cd api && npx vitest run --config vitest.config.ts tests/ai-generation/ideogram-style-options.spec.ts
npm run test:unit
node scripts/check-task-scope.mjs --base origin/main --title "US-OBS-007"
```

## Anti-patterns

- Don't change the multipart form sent to Ideogram.

## Final closeout — 2026-12-29

- [x] All implementation tasks complete; verification evidence is retained in STORY.md.
- [x] PR #135 merged into `main`; final documentation and parent trackers reconciled.
