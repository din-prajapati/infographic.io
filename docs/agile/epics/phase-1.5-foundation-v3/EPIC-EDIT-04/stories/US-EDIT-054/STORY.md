---
title: Story Card — US-EDIT-054
type: story
tags: [orion, story, phase-1.5, ai-assistant, storage, prisma]
updated: 2026-12-07
---

# Story Card — US-EDIT-054 — Storage: message rows, conversation surfaces, runs history API

> **Status:** ✅ Done — merged to `main` in [PR #114](https://github.com/din-prajapati/infographic.io/pull/114) on 2026-12-05 (finished on the milestone branch 2026-12-04)
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-12-assistant-quick-edit-v2](../../milestones/M-EDIT-12-assistant-quick-edit-v2.md)
> **Size:** M
> **Depends on:** — (builds on the M-EDIT-10 conversation, run and feedback tables)
> **Decision:** [ADR-005](../../../../../decisions/ADR-005-assistant-conversation-storage.md)
> **Created:** 2026-12-04 | **Closed:** 2026-12-04

---

## Story

*As* an agent using the Assistant panel, ✦ Ask and Quick edit
*I want* each message saved as it is written, Ask threads saved with their element, and my quick edits listed per design
*So that* saving is cheap, Ask can hand over to the panel without losing anything, and History can show what I changed

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** `POST /assistant/conversations` creates a conversation with a client-chosen id, `surface`
  `panel` (default) or `ask`, an optional title, and for `ask` a required `designId` and anchor
  (`elementId`, `x`, `y`). A panel conversation with an anchor, or an Ask without one, is 400. Repeating the call with an
  id the caller already owns returns that conversation unchanged (idempotent).
- [x] **AC2 [happy-path]:** `POST /assistant/conversations/:id/messages` appends one message
  (`id`, `parentId`, `role`, `parts`, optional `request`, optional `runId`), sets `currentLeafId` to it and increments
  `messageCount`. Sending the same message id again returns the stored message and writes nothing. A `runId` the caller
  owns is linked to the conversation (`AssistantRun.conversationId`, only when it is empty).
- [x] **AC3 [happy-path]:** `GET /assistant/conversations/:id` returns `messages` in creation order with `currentLeafId`,
  `surface`, `status`, anchor and `continuedInId`. A legacy conversation with no messages also returns its `thread`.
- [x] **AC4 [happy-path]:** `GET /assistant/conversations?designId&surface` lists only that surface (default `panel`),
  newest first, so Asks never appear in the panel's history.
- [x] **AC5 [happy-path]:** `PATCH /assistant/conversations/:id` updates any of `title`, `status`
  (`open` | `kept` | `discarded`), `currentLeafId` (must be a message in the conversation) and, for an Ask, the anchor.
  A title-only body still works (existing rename).
- [x] **AC6 [happy-path]:** `POST /assistant/conversations/:id/continue` with `{ targetId, title? }` copies the Ask's
  current branch into a new or existing panel conversation of the same design, with new message ids and the original id
  in `meta.from`, appended after the target's current leaf. The Ask becomes `status: continued` with `continuedInId`.
  No run is created. Calling it again with the same `targetId` returns the same target without copying twice.
- [x] **AC7 [happy-path]:** `GET /assistant/runs?designId&surface` returns the caller's runs for one design (id,
  surface, actionId, skillId, elementId, outcome, credits, createdAt), newest first, at most 100. A quick-edit run with
  exactly one selected element records that element as `elementId`.
- [x] **AC8 [error-path]:** Another user's or organization's conversation id is 404 on every endpoint and nothing is
  written (BL-55). A design the caller does not own is 404. A `runId` not owned by the caller is 404.
- [x] **AC9 [error-path]:** Bad shapes and extra keys are 400; a `parentId` that is not in the conversation is 400; a
  message over 256 KB is 413; a conversation already at 400 messages is 409. `PATCH status: continued` is 400 (only
  `/continue` sets it), and status changes on a panel conversation are 400. `/continue` on a panel conversation, or on an
  Ask already continued into a different target, is 409.
- [x] **AC10 [regression]:** Legacy `PUT /assistant/conversations/:id` keeps working for conversations without messages
  and is 409 once the conversation has messages. The first append to a legacy conversation converts its `thread` into
  message rows (ids, parents, roles and content kept; `currentLeafId` = `headId`) and clears `thread`, in one
  transaction.
- [x] **AC11 [regression]:** All existing assistant unit and HTTP tests pass; `npm run check` is clean. Two existing
  expectations change with the contract and say so in the test: the list now filters by surface (TC-01), and the
  conversation fixture carries the ADR-005 columns.

---

## Out of Scope

- Client changes (the panel keeps using PUT until US-EDIT-055)
- The backfill script for legacy conversations (US-EDIT-055)
- Deleting a design's Asks with the design (US-EDIT-059, with the Ask UI)
- A run surface for Ask (`ask` runs arrive with US-EDIT-059)
- `studio` surface and `kitId` (reserved in ADR-005 only)
- Search over conversations

---

## Engineering / PR

- **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## Implementation Update

- 2026-12-04 — Card written; implementation started.
- 2026-12-04 — Implemented. Schema + migration `20261204000000_assistant_messages` (matches `prisma migrate diff`),
  contract in `shared/assistant.ts`, service and routes. Runs history lives in `AssistantConversationsService.listRuns`
  (no new provider, so existing DI wiring is unchanged). One client line guards the now-optional legacy `thread` in
  `V3AssistantPanel.restoreConversation`. Tests: 30 new service tests, 1 run-record test, 2 HTTP tests. Gate 1 green:
  `npm run check`; unit 1352 backend + 1366 client passed (1 client test skipped, pre-existing).
- 2026-12-07 — Merged to `main` in PR #114 (2026-12-05), with the milestone; closeout recorded.
