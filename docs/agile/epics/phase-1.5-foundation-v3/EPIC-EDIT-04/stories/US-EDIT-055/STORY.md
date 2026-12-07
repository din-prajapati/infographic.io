---
title: Story Card — US-EDIT-055
type: story
tags: [orion, story, phase-1.5, ai-assistant, history, storage]
updated: 2026-12-07
---

# Story Card — US-EDIT-055 — Panel on message storage, History with Quick edits by session

> **Status:** ✅ Done — merged to `main` in [PR #114](https://github.com/din-prajapati/infographic.io/pull/114) on 2026-12-05 (finished on the milestone branch 2026-12-04)
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-12-assistant-quick-edit-v2](../../milestones/M-EDIT-12-assistant-quick-edit-v2.md)
> **Size:** M
> **Depends on:** US-EDIT-054
> **Decision:** [ADR-005](../../../../../decisions/ADR-005-assistant-conversation-storage.md) · Mockups C2-6, C2-7
> **Created:** 2026-12-04 | **Closed:** 2026-12-04

---

## Story

*As* an agent editing a saved design
*I want* my Assistant chats saved message by message, and History to show my quick edits grouped by session
*So that* saving never rewrites a whole chat, and I can see, find and repeat what I changed

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** On a saved design, the panel creates the conversation on the server before its first
  message, then appends each settled message once (`POST …/messages`), parents before children, including edited and
  regenerated branches. Switching branch saves the new current leaf (`PATCH currentLeafId`). The full-thread `PUT` is no
  longer called.
- [x] **AC2 [happy-path]:** Reopening a conversation from History rebuilds it from its messages, on the branch that was
  current. A legacy conversation (thread only) still opens, and new messages then append to it.
- [x] **AC3 [error-path]:** A failed append is retried on the next settled turn and never sends a message twice; an
  unsaved design keeps conversations in the browser only, as today.
- [x] **AC4 [happy-path]:** History has tabs **All · Chats · Quick edits**. Chats lists panel conversations as today.
  Quick edits lists this design's quick-edit runs grouped by **session** (runs less than 10 minutes apart), newest first.
- [x] **AC5 [happy-path]:** Each session shows a template summary with no AI call — one edit: “Action · Element”; more:
  “Edited the A and B” — and its time, then a folded line “Made N quick edits” that always shows problems on the same
  line: discarded, didn't finish (nothing charged), credits used. Rows show ✓ kept, ✕ discarded or ! didn't finish.
- [x] **AC6 [happy-path]:** A row has **Locate** (selects the element), **↻ Again** (runs the same preset on it) and
  **Chat ↗** (opens a new chat with the element selected and the action in the box). Locate and Again are disabled when
  the element no longer exists; a typed change has no Again.
- [x] **AC7 [happy-path]:** Quick edit records what happened to each previewed result: a server run is marked `kept` or
  `discarded`; a local preset (Fit to box, Brighten, Warmer tone) is recorded as a quick-edit run with its decision.
  Runs store a preset id from a fixed list (`variant`), never typed text.
- [x] **AC8 [happy-path]:** The folded group is one shared `ActivityGroup` component (C2-7): status line, folded line
  with count and problems, rows with actions, problems open by default, keyboard and screen-reader friendly.
- [x] **AC9 [ops]:** `npm run backfill:assistant-messages` converts legacy conversations to message rows; dry run by
  default, `--apply` to write; idempotent.
- [x] **AC10 [regression]:** Existing panel unit tests and the Assistant panel e2e pass; Gate 1 green.

---

## Out of Scope

- The C2 toolbar, the preview bar and Ask (US-EDIT-056 … 060)
- Search across quick edits (Chats search stays as today)
- Showing a quick edit's new wording (the words live in the design; Undo covers them)

---

## Engineering / PR

- **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## Implementation Update

- 2026-12-04 — Card written; implementation started.
- 2026-12-04 — Implemented. Server: migration `20261204010000_assistant_run_decisions` (`variant`, `decision`; matches
  `prisma migrate diff`), `PATCH /assistant/runs/:id`, `POST /assistant/runs/local`, message `meta`, backfill script.
  Client: `conversationSync.ts` sends only what the server lacks (800 ms after a turn settles, as before); History tabs;
  shared `ActivityGroup`; Quick edit records kept / discarded (a rewrite carried into Fit to box stays one run).
  Two test changes follow the new contract and say so: panel TC-01 asserts the append protocol, and e2e TC-12's mock
  server implements create / append instead of PUT. Gates: `npm run check`; unit 1360 backend + 1397 client passed
  (1 client skip, pre-existing); e2e `v3-assistant-panel` 16/16 and the quick-edit / cost / ideas / version specs 17/17,
  on the bundled Chromium via a local, uncommitted copy of `mocked.config.ts` (the Chrome channel is not installed here).
- 2026-12-07 — Merged to `main` in PR #114 (2026-12-05), with the milestone; closeout recorded.
