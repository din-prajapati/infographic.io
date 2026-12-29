---
title: Story Card — US-OBS-007
type: story
tags: [orion, story]
updated: 2026-12-29
---

# Story Card — US-OBS-007 — The image request log shows the size actually sent

> **Status:** 🔲 Ready for implementation — written 2026-12-29 as a Codex assignment ([handoff](../../../../../sessions/2026-12-29_codex-handoff.md))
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

- [ ] **AC1 [happy-path]:** When `styleOptions.resolution` is set, `image:api:start` logs `resolution` (e.g. `"896x1120"`) and no `aspectRatio`.
- [ ] **AC2 [regression]:** When it is not set, the log is unchanged (`aspectRatio` as today).
- [ ] **AC3 [regression]:** The request sent to Ideogram is unchanged in both cases (existing tests in `ideogram-style-options.spec.ts` pass untouched).

- [ ] **AC4 [error-path]:** **Failed call:** when the Ideogram call fails, the `image:api:error` log carries the same size field as the start line (`resolution` or `aspectRatio`), so a failed 4:5 request can be told apart from a 9:16 one.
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
| TC-OBS-007-01 | Unit | P1 | 4:5 request logs `resolution: 896x1120`, no `aspectRatio` | 🔲 | |
| TC-OBS-007-02 | Unit | P1 | Plain portrait request logs `aspectRatio: 9x16` as before | 🔲 | |
| TC-OBS-007-03 | Unit | P1 | A failed 4:5 request logs `resolution` on the error line too | 🔲 | |

---

## AI Implementation Prompt

```text
Story US-OBS-007. Read AGENTS.md, STORY.md, TASKS.md. Write TC-OBS-007-01/02 first (spy on the Nest Logger used by logGen), then move or adjust the log call. No paid calls. Gate 1 + scope check; PR into main; do not merge.
```
