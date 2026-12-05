---
title: Tasks — US-EDIT-055
type: tasks
tags: [orion, ai-assistant, history, storage]
updated: 2026-12-04
---

# Tasks — US-EDIT-055

> **Story:** [US-EDIT-055](./STORY.md) · **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
> **PR scope:** Panel saves message by message; History tabs with Quick edits by session; shared ActivityGroup; quick-edit decisions; backfill script.

## Four-Pillars Pre-flight

- [x] **Brain** — ADR-005 rules 2 and 4; boards C2-6, C2-7.
- [x] **Muscle** — Gate 1 green after US-EDIT-054.
- [x] **Map** — files below.
- [x] **Env** — Node only; one more additive migration.

## Tasks

### T1 — Server: presets, decisions, local runs, message meta, backfill
- [x] Migration `20261204010000_assistant_run_decisions` (`AssistantRun.variant`, `decision`).
- [x] `shared/assistant.ts`: quick-edit presets, decision and local-run schemas, message `meta`.
- [x] Record `variant` on quick-edit runs; `PATCH /assistant/runs/:id`; `POST /assistant/runs/local`.
- [x] `assistant-backfill.ts` + `api/scripts/backfill-assistant-messages.ts` + npm script.
- [x] Tests.
**Effort:** S

### T2 — Panel saves message by message
- [x] `assistantApi.ts`: create, append, patch, runs, decision, local run.
- [x] `conversationSync.ts`: diff an exported thread against what was sent; queue creates, appends and leaf changes.
- [x] `V3AssistantPanel.tsx`: use the sync instead of PUT; restore from messages (legacy thread still works).
**Effort:** M

### T3 — ActivityGroup and quick-edit sessions
- [x] `ActivityGroup.tsx` + CSS (shared, C2-7).
- [x] `quickEditHistory.ts`: session grouping, summaries, labels (pure).
**Effort:** S

### T4 — History tabs and quick-edit decisions
- [x] History: All · Chats · Quick edits; Locate, Again, Chat.
- [x] `QuickEdit.tsx`: report kept / discarded for server runs and local presets.
**Effort:** M

### T5 — Tests and gates
- [x] Unit tests for sync, sessions, ActivityGroup, History tabs, QuickEdit decisions.
- [x] Gate 1; Assistant panel e2e.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/prisma/schema.prisma`, migration | T1 | extend / new |
| `shared/assistant.ts` | T1 | extend |
| `api/src/modules/assistant/assistant.service.ts` | T1 | extend |
| `api/src/modules/assistant/assistant-conversations.service.ts` | T1 | extend |
| `api/src/modules/assistant/assistant.controller.ts` | T1 | extend |
| `api/src/modules/assistant/assistant-backfill.ts` | T1 | new |
| `api/scripts/backfill-assistant-messages.ts`, `package.json` | T1 | new / extend |
| `client/src/lib/assistantApi.ts` | T2 | extend |
| `client/src/components/editor/v3/assistant/conversationSync.ts` | T2 | new |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2, T4 | extend |
| `client/src/components/editor/v3/assistant/ActivityGroup.tsx`, `v3-activity-group.css` | T3 | new |
| `client/src/components/editor/v3/assistant/quickEditHistory.ts` | T3 | new |
| `client/src/components/editor/v3/assistant/QuickEditsHistory.tsx` | T4 | new |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T4 | extend |
| `client/src/components/editor/v3/assistant/v3-assistant.css` | T4 | extend |
| `e2e/editor/v3-assistant-panel.spec.ts` | T5 | TC-12 mock speaks the append protocol |
| `api/tests/assistant/*` | T1 | extend / new |
| `client/src/components/editor/v3/assistant/__tests__/*` | T5 | extend / new |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/assistant
npx vitest run client/src/components/editor/v3/assistant
npx playwright test -c e2e/.local-claude.config.ts e2e/editor/v3-assistant-panel.spec.ts --workers=2 --trace off
```
