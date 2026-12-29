---
title: Story Card — US-OBS-006
type: story
tags: [orion, story]
updated: 2026-12-29
---

# Story Card — US-OBS-006 — Generation logs carry no listing text, prompts or signed links

> **Status:** 🔲 Ready for implementation — written 2026-12-29 as a Codex assignment ([handoff](../../../../../sessions/2026-12-29_codex-handoff.md))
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

- [ ] **AC1 [happy-path]:** **Headline:** `gen:headline:user-provided` logs `headlineChars` (the length) and never the text.
- [ ] **AC2 [happy-path]:** **Repairs:** `v4:jsonprompt:repaired` logs `repairCount` and never the repair strings; `invented-text-removed` keeps logging only its count.
- [ ] **AC3 [security]:** **Links:** `edit:extract:start` and `extract:start` log the image host only (e.g. `imageHost: "ideogram.ai"`), never the path or query string.
- [ ] **AC4 [error-path]:** **Errors:** In `api/src/modules/ai-generation/**`, `api/src/modules/infographics/**` and `api/src/modules/assistant/**`, error events log the error name and HTTP status (when present), not the free-text message, unless the message is a fixed string written by us. Every changed line is listed in the PR with its old and new fields.
- [ ] **AC5 [regression]:** **Regression test:** A test runs a generation (providers mocked) with unique marker strings in the headline, address, agent name, mood and note, captures every Nest `Logger` and `console` call, and asserts no marker appears. It also covers a repaired V4 prompt and an extraction start.
- [ ] **AC6 [regression]:** **No behaviour change:** Apart from log fields, behaviour is unchanged: all existing tests pass without changes to their assertions.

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
| TC-OBS-006-01 | Unit | P0 | User-provided headline → `headlineChars`, no text | 🔲 | |
| TC-OBS-006-02 | Unit | P0 | Repaired V4 prompt → `repairCount`, no repair strings | 🔲 | |
| TC-OBS-006-03 | Unit | P0 | Extraction start → host only, no path or `sig` | 🔲 | |
| TC-OBS-006-04 | Unit | P0 | Marker strings in every listing field never appear in any log call | 🔲 | |
| TC-OBS-006-05 | Unit | P1 | A provider error with a text message logs its name and status only | 🔲 | |

---

## AI Implementation Prompt

```text
Story US-OBS-006. Read AGENTS.md (Working rules for AI agents), this STORY.md and TASKS.md.
Write the failing tests first (TC-OBS-006-01 to 05), then change only the log calls. No paid calls; providers are mocked.
List every changed log line in the PR body (event, old fields, new fields). Run Gate 1 and the scope check. PR into main; do not merge.
```
