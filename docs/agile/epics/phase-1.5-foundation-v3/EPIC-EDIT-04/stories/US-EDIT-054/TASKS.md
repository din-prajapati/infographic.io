---
title: Tasks — US-EDIT-054
type: tasks
tags: [orion, ai-assistant, storage, prisma]
updated: 2026-12-04
---

# Tasks — US-EDIT-054

> **Story:** [US-EDIT-054](./STORY.md) · **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
> **PR scope:** Message rows, conversation surfaces and status, Ask anchor, handoff endpoint, runs history endpoint.

## Four-Pillars Pre-flight

- [x] **Brain** — ADR-005; mockups C2-5, C2-6.
- [x] **Muscle** — `npm run test:unit` green on the branch before starting.
- [x] **Map** — files below.
- [x] **Env** — Node only; the migration is additive (expand step).

## Tasks

### T1 — Schema and contract
- [x] Prisma: `AssistantMessage`; new `AssistantConversation` columns; `AssistantRun.conversationId` / `elementId`; migration `20261204000000_assistant_messages`.
- [x] `shared/assistant.ts`: conversation surfaces and statuses, message / create / patch / continue schemas, detail and summary types, size limits.
**Effort:** S

### T2 — Service and endpoints
- [x] `assistant-conversations.service.ts`: create, append (idempotent, legacy conversion), get with messages, list by surface, patch, continue, PUT guard.
- [x] Runs history: `listRuns` in `assistant-conversations.service.ts` (no new provider).
- [x] `assistant.service.ts`: record `elementId` on quick-edit runs.
- [x] `assistant.controller.ts`: new routes.
**Effort:** M
> T1 and T2 land in one commit: the contract change does not type-check without the service.

### T3 — Tests and Gate 1
- [x] New `assistant-conversation-messages.spec.ts`; fixture + TC-01 update in `assistant-conversations.spec.ts`; run-record test for `elementId`; HTTP auth tests for the new routes.
- [x] `npm run check && npm run test:unit`.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/prisma/schema.prisma` | T1 | extend |
| `api/prisma/migrations/20261204000000_assistant_messages/migration.sql` | T1 | new |
| `shared/assistant.ts` | T1 | extend |
| `api/src/modules/assistant/assistant-conversations.service.ts` | T2 | extend |
| `api/src/modules/assistant/assistant.service.ts` | T2 | extend |
| `api/src/modules/assistant/assistant.controller.ts` | T2 | extend |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2 | guard (legacy `thread` now optional) |
| `api/tests/assistant/assistant-conversations.spec.ts` | T3 | extend |
| `api/tests/assistant/assistant-conversation-messages.spec.ts` | T3 | new |
| `api/tests/assistant/assistant.http.spec.ts` | T3 | extend |
| `api/tests/assistant/assistant-runs.spec.ts` | T3 | extend |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/assistant --reporter=verbose
```
