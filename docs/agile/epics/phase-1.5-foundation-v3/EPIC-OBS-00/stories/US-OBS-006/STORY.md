---
title: Story Card — US-OBS-006
type: story
tags: [orion, story]
updated: 2026-12-29
---

# Story Card — US-OBS-006 — Generation logs carry no listing text, prompts or signed links

> **Status:** ✅ Done — merged into `main` on 2026-12-29.
> **PR:** [#134](https://github.com/din-prajapati/infographic.io/pull/134) — merged into `main`.
> **Closed:** 2026-12-29
> **Epic:** [EPIC-OBS-00](../../EPIC.md) · **Size:** S · **Estimate:** 2–3 h · **Created:** 2026-12-29

---

## Story

*As the* owner of a product that handles agents' listings and contact details
*I want* every server log line about AI generation to carry ids, counts, sizes and durations only
*So that* listing facts, headlines and signed image links never end up in Railway logs or Sentry.

---

## Context

Our observability rule says logs carry ids, counts, sizes and durations only. A review on 2026-12-29 found lines that break it:

- `ai-orchestrator.service.ts` → `gen:headline:user-provided` logs `value: headline` (the agent's own headline text).
- `ai-orchestrator.service.ts` → `v4:jsonprompt:repaired` logs `repairs`, a `string[]` built in `verifyAndRepairV4JsonPrompt`
  (`infographic-prompt.builder.ts`) that can contain listing facts (price, address, agent name).
- `ai-orchestrator.service.ts` → `edit:extract:start` logs `imageUrl`, and `layer-extraction.service.ts` → `extract:start` too:
  provider links carry `exp`/`sig` query parameters (signed, short-lived).
- Several error events log `error: err?.message` from providers or Prisma, which can echo request text.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** **Headline:** `gen:headline:user-provided` logs `headlineChars` (the length) and never the text.
- [x] **AC2 [happy-path]:** **Repairs:** `v4:jsonprompt:repaired` logs `repairCount` and never the repair strings; `invented-text-removed` keeps logging only its count.
- [x] **AC3 [security]:** **Links:** `edit:extract:start` and `extract:start` log the image host only (e.g. `imageHost: "ideogram.ai"`), never the path or query string.
- [x] **AC4 [error-path]:** **Errors:** In `api/src/modules/ai-generation/**`, `api/src/modules/infographics/**` and `api/src/modules/assistant/**`, error events log the error name and HTTP status (when present), not the free-text message, unless the message is a fixed string written by us. Every changed line is listed in the PR with its old and new fields.
- [x] **AC5 [regression]:** **Regression test:** A test runs a generation (providers mocked) with unique marker strings in the headline, address, agent name, mood and note, captures every Nest `Logger` and `console` call, and asserts no marker appears. It also covers a repaired V4 prompt and an extraction start.
- [x] **AC6 [regression]:** **No behaviour change:** Apart from log fields, behaviour is unchanged: all existing tests pass without changes to their assertions.

---

## Out of Scope

- Sentry or telemetry pipeline changes, log format, log levels.
- Client-side (browser) logging.
- Logs outside the three modules named in AC4 (record any found in the PR for a follow-up).

---

## Engineering / PR

- **Runtime path:** `GenerationsService.generateFromChat` → `AiOrchestrator.generateInfographic` → `logGen()` (`api/src/common/utils/ai-gen-logger.ts`) → Nest `Logger`.
- Existing pattern to copy: `api/tests/infographics/backdrop-generation.spec.ts`, test "logs ids and sizes only — never the mood".
- **Branch:** `hotfix/obs/generation-log-privacy`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-OBS-006-01 | Unit | P0 | User-provided headline → `headlineChars`, no text | ✅ | Exact count; unchanged provider headline. |
| TC-OBS-006-02 | Unit | P0 | Repaired V4 prompt → `repairCount`, no repair strings | ✅ | Actual V4 repair/removal counts; unchanged repaired provider input. |
| TC-OBS-006-03 | Unit | P0 | Extraction start → host only, no path or `sig` | ✅ | Both start events; signed and malformed URLs; fallback preserved. |
| TC-OBS-006-04 | Unit | P0 | Marker strings in every listing field never appear in any log call | ✅ | Nest/console capture across poster, backdrop, illustrative and edit paths. |
| TC-OBS-006-05 | Unit | P1 | A provider error with a text message logs its name and status only | ✅ | Name/status only; extraction fallback and generation exception preserved. |

---

## AI Implementation Prompt

```text
Story US-OBS-006. Read AGENTS.md (Working rules for AI agents), this STORY.md and TASKS.md.
Write the failing tests first (TC-OBS-006-01 to 05), then change only the log calls. No paid calls; providers are mocked.
List every changed log line in the PR body (event, old fields, new fields). Run Gate 1 and the scope check. PR into main; do not merge.
```

## Verification — 2026-12-29

- Harden prerequisite verified before implementation with `orion.cmd lock-status US-OBS-006`: Locked true, SHA match true, coverage complete true. Work remains in the main repository folder on the assigned hotfix branch.
- Tests first: the initial seven behavioral cases failed against the original code for the expected headline, repair, URL and error-message leaks. T1 committed the regression tests before source changes. Existing assertions were not edited.
- `cd api && npx vitest run --config vitest.config.ts tests/ai-generation/log-privacy.spec.ts`: **30 passed** (seven runtime privacy/behavior cases and 23 metadata/URL contract cases).
- Gate 1: `npm run check` passed; `npm run test:unit` passed with **125 backend files / 2,539 tests** and **128 client files / 1,982 passed, one existing skipped test**.
- Initial unrestricted unit run hit the quality-picker file's 5-second timeout and two subsequent failures. That unchanged file passed 3/3 in isolation; the full unchanged suite passed with `VITEST_MAX_THREADS=4`, `VITEST_MIN_THREADS=1`, `VITEST_MAX_FORKS=4`, `VITEST_MIN_FORKS=1`. No assertions, timeouts or skip settings changed.
- Scope: `node scripts/check-task-scope.mjs --base origin/main --title "US-OBS-006"` passed. The AC4 audit's extra files were added to TASKS.md before editing.
- An AST comparison of the old and new source log calls inventories all **65 changed calls** for the PR and confirms no events were removed. Changes affect log arguments and imports only, plus the shared log-field utility.
- Gates 2 and 3: not applicable to backend log fields; no frontend/CSS change. Optional Gate 4 health: **not verified** — GET `http://localhost:3001/api/v1/health` could not connect because no local API was running. Changed modules are exercised by mock-based unit tests. No schema changes or database integration run.
- ORION warning on deterministic lock refresh: OBS has no `ac_coverage.per_domain` entry, so certification checks the default happy-path/error-path types. The story also retains typed security and regression criteria; no coverage configuration was changed.
- No paid provider calls, staging writes, deployments or merges. Story remains awaiting owner review/merge.

### Audit follow-ups outside this story's modules

The PR records existing raw-error logging in `api/src/modules/storage/controllers/media.controller.ts` (`media:r2-upload-failed`), `api/src/modules/storage/magic-bytes-file-type.validator.ts` (`file_type_detection_failed`) and the uncaught-exception/unhandled-rejection handlers in `server/index.ts`. These are outside AC4's three modules and remain follow-up work.

## Final closeout — 2026-12-29

- [x] All acceptance criteria and task checklists verified against the recorded implementation evidence.
- [x] Gate 1 passed on the merged implementation PR; existing verification details and limitations above are retained.
- [x] PR #134 merged into `main` with owner authorization.
- [x] ORION typed-AC audit complete; harden lock refreshed and verified matching before closeout.
- [x] Story, task record, parent trackers and team/index/roadmap entries reconciled.
- OBS audit warning retained: no domain-specific coverage entry exists; the default happy-path/error-path requirements pass. No coverage settings changed.
- Earlier verification entries describe the pre-merge state; this dated closeout supersedes their awaiting-merge statements. No paid provider calls or remote database writes.
