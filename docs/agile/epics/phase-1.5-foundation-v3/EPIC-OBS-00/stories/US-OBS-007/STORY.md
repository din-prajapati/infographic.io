---
title: Story Card — US-OBS-007
type: story
tags: [orion, story]
updated: 2026-12-29
---

# Story Card — US-OBS-007 — The image request log shows the size actually sent

> **Status:** ✅ Done — merged into `main` on 2026-12-29.
> **PR:** [#135](https://github.com/din-prajapati/infographic.io/pull/135) — merged into `main`.
> **Closed:** 2026-12-29
> **Epic:** [EPIC-OBS-00](../../EPIC.md) · **Size:** XS · **Estimate:** 1 h · **Created:** 2026-12-29

---

## Story

*As the* person reading generation logs to debug a picture's shape
*I want* the log to show the exact size sent to Ideogram
*So that* a 4:5 request isn't recorded as 9:16.

---

## Context

Since 2026-12-20 a 4:5 canvas sends Ideogram 3 an exact `resolution: 896x1120` instead of an `aspect_ratio`
(`IdeogramService.generateImage`, `styleOptions.resolution`). The `image:api:start` log line is written before that choice and
still logs `aspectRatio: "9x16"` for those requests, which misled a debugging session on 2026-12-26.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When `styleOptions.resolution` is set, `image:api:start` logs `resolution` (e.g. `"896x1120"`) and no `aspectRatio`.
- [x] **AC2 [regression]:** When it is not set, the log is unchanged (`aspectRatio` as today).
- [x] **AC3 [regression]:** The request sent to Ideogram is unchanged in both cases (existing tests in `ideogram-style-options.spec.ts` pass untouched).

- [x] **AC4 [error-path]:** **Failed call:** when the Ideogram call fails, the `image:api:error` log carries the same size field as the start line (`resolution` or `aspectRatio`), so a failed 4:5 request can be told apart from a 9:16 one.
---

## Out of Scope

- Any change to what is sent to Ideogram.
- Other log events (US-OBS-006 covers privacy).

---

## Engineering / PR

- **Runtime path:** `AiOrchestrator` backdrop and illustrative branches → `IdeogramService.generateImage(..., styleOptions)` → `logGen('image:api:start')`.
- **Branch:** `hotfix/obs/image-size-log`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-OBS-007-01 | Unit | P1 | 4:5 request logs `resolution: 896x1120`, no `aspectRatio` | PASS | Exact resolution with no aspectRatio; unchanged multipart form. |
| TC-OBS-007-02 | Unit | P1 | Plain portrait request logs `aspectRatio: 9x16` as before | PASS | Portrait 9x16 unchanged; legacy V2 and empty-resolution cases also covered. |
| TC-OBS-007-03 | Unit | P1 | A failed 4:5 request logs `resolution` on the error line too | PASS | Start/error size parity, including failed portrait and V2 calls. |

---

## AI Implementation Prompt

```text
Story US-OBS-007. Read AGENTS.md, STORY.md, TASKS.md. Write TC-OBS-007-01/02 first (spy on the Nest Logger used by logGen), then move or adjust the log call. No paid calls. Gate 1 + scope check; PR into main; do not merge.
```

## Verification - 2026-12-29

- Harden lock checked before implementation: Locked true, SHA match true, coverage complete true. Work used the main repository folder and the assigned branch from main.
- Tests first: targeted suite initially had four expected failures and six passes. Incorrect 4:5 start size and missing error-size fields were reproduced before the log-only fix.
- Targeted command: `cd api && npx vitest run --config vitest.config.ts tests/ai-generation/ideogram-style-options.spec.ts` - **10 passed**. All three existing request assertions remain untouched; seven cases added.
- Gate 1: `npm run check` passed; `npm run test:unit` passed: **124 backend files / 2,516 tests**, **128 client files / 1,982 passed and one pre-existing skip**. Worker limits 4 max / 1 min for threads and forks avoided the prior full-suite resource timeout; no test timeout or assertion changes.
- Scope: `node scripts/check-task-scope.mjs --base origin/main --title "US-OBS-007"` passed. `git diff --check` passed.
- Start and error use the same size selection: truthy V3 resolution, otherwise the actual V2/V3 aspect ratio. V2 ignores styleOptions.resolution in its unchanged request; its logs now truthfully retain aspectRatio too. No provider payload changes.
- Gates 2/3 not applicable (no UI change). Optional local API smoke was not run: no local API server; the affected service is exercised with mocked transports.
- PR #134 (US-OBS-006) remains separate. This branch contains only US-OBS-007's size changes from main; review/merge #134 first and rebase if needed to retain its privacy fixes.
- No paid provider calls, remote database writes, deployments or merges.

## Final closeout — 2026-12-29

- [x] All acceptance criteria and task checklists verified against the recorded implementation evidence.
- [x] Gate 1 passed on the merged implementation PR; existing verification details and limitations above are retained.
- [x] PR #135 merged into `main` with owner authorization.
- [x] ORION typed-AC audit complete; harden lock refreshed and verified matching before closeout.
- [x] Story, task record, parent trackers and team/index/roadmap entries reconciled.
- OBS audit warning retained: no domain-specific coverage entry exists; the default happy-path/error-path requirements pass. No coverage settings changed.
- Earlier verification entries describe the pre-merge state; this dated closeout supersedes their awaiting-merge statements. No paid provider calls or remote database writes.
