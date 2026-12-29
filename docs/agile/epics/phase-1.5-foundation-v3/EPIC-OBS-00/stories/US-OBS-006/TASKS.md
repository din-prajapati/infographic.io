---
title: Tasks — US-OBS-006
type: tasks
updated: 2026-12-29
---

# Tasks — US-OBS-006

> **Story:** [STORY.md](./STORY.md) · **Branch:** `hotfix/obs/generation-log-privacy` (from `main`) · **PR:** [#134](https://github.com/din-prajapati/infographic.io/pull/134) into `main` (merged 2026-12-29)

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope written in STORY.md.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR".
- [x] **Env** — no new environment variables unless a task says so; mock-based tests need no credentials.

## Working rules

- Read `AGENTS.md` first, especially **Working rules for AI agents**.
- **No paid provider calls.** Tests mock Ideogram, OpenAI and Gemini. A live call needs the owner's explicit approval in chat.
- Tests first; never weaken an existing test. A changed contract gets a comment: "Contract change (owner decision YYYY-MM-DD): ...".
- Commits: one per task, `{type}({scope}): T{n} {summary} — US-OBS-006`, no AI or tool attribution. `git add` by exact path.
- Gate 1 before the PR: `npm run check`, `npm run test:unit`, `node scripts/check-task-scope.mjs --base origin/main --title "US-OBS-006"`.
- Branch from `main` as named below; open the PR as named below; do not merge.

## Task Breakdown

### T1 — Tests that catch leaking log lines
- [x] TC-OBS-006-01 to 05 written and failing for the right reason.
- **Commit:** `test(obs): T1 generation logs carry no listing text — US-OBS-006`

### T2 — Fix the log calls
- [x] AC1–AC4: change the fields; audit the three modules and list every changed line.
- **Commit:** `fix(obs): T2 log counts and hosts instead of text and links — US-OBS-006`

### T3 — Verify and record
- [x] Gate 1 green; tick ACs and TCs in STORY.md with evidence.
- **Commit:** `docs(obs): T3 record verification — US-OBS-006`

## File → Task Map

Only these paths may change (the CI scope check reads this table). Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` | T2 | log fields |
| `api/src/modules/ai-generation/services/layer-extraction.service.ts` | T2 | log fields |
| `api/src/modules/ai-generation/services/ideogram.service.ts` | T2 | error log fields only |
| `api/src/modules/ai-generation/services/openai.service.ts` | T2 | error log fields only |
| `api/src/modules/infographics/services/generations.service.ts` | T2 | error log fields only |
| `api/src/modules/assistant/assistant.service.ts` | T2 | error log fields only |
| `api/src/common/utils/log-privacy.ts` | T2 | shared error metadata and safe image host fields |
| `api/src/modules/ai-generation/services/generated-image-rescue.service.ts` | T2 | error log fields only (AC4 audit) |
| `api/src/modules/ai-generation/services/infographic.processor.ts` | T2 | error and image host log fields (AC3/AC4 audit) |
| `api/src/modules/ai-generation/services/layout-planner.service.ts` | T2 | replace raw provider output and errors in logs (AC4 audit) |
| `api/src/modules/infographics/services/usage-alert.service.ts` | T2 | error log fields only (AC4 audit) |
| `api/src/modules/infographics/services/prompt-extractor.service.ts` | T2 | error log fields only (AC4 audit) |
| `api/src/modules/infographics/controllers/extractions.controller.ts` | T2 | error log fields only (AC4 audit) |
| `api/src/modules/infographics/controllers/generations.controller.ts` | T2 | error log fields only (AC4 audit) |
| `api/src/modules/infographics/controllers/infographics.controller.ts` | T2 | error log fields only (AC4 audit) |
| `api/src/modules/assistant/assistant-llm.service.ts` | T2 | include status in existing safe error logs (AC4 audit) |
| `api/src/modules/assistant/assistant-retention.service.ts` | T2 | include status in existing safe error logs (AC4 audit) |
| `api/src/modules/assistant/actions/design-ideas.action.ts` | T2 | include error name/status (AC4 audit) |
| `api/src/modules/assistant/actions/make-version.action.ts` | T2 | include error name/status (AC4 audit) |
| `api/tests/ai-generation/log-privacy.spec.ts` | T1 | new |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-OBS-00/EPIC.md` | T3 | implementation update; keep story awaiting merge |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-OBS-00/stories/US-OBS-006/STORY.md` | T3 | evidence |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-OBS-00/stories/US-OBS-006/TASKS.md` | T3 | status |

## Exact Test Commands

```bash
npm run check
cd api && npx vitest run --config vitest.config.ts tests/ai-generation/log-privacy.spec.ts
npm run test:unit
node scripts/check-task-scope.mjs --base origin/main --title "US-OBS-006"
```

## Anti-patterns

- Don't delete useful log events; change their fields.
- Don't only mask text at the logger level; fix the call sites (a logger-level guard may be added in addition).
- Don't log `imageUrl` in any new code.

## Final closeout — 2026-12-29

- [x] All implementation tasks complete; verification evidence is retained in STORY.md.
- [x] PR #134 merged into `main`; final documentation and parent trackers reconciled.
