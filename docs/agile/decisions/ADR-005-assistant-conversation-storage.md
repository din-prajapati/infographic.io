---
title: "ADR-005: Assistant conversation storage — messages as rows, quick edits as runs"
type: decision
tags: [orion, adr, assistant, storage, prisma, privacy]
updated: 2026-12-05
---

# ADR-005: Assistant conversation storage

> **Status:** ✅ Accepted — 2026-12-05 (product owner), after M-EDIT-12 built and tested every rule below
> **Date:** 2026-12-04
> **Deciders:** Dinesh (product owner)
> **Scope:** how the V3 editor's AI features store conversations, messages and runs from M-EDIT-12 on.
> Mockups: design canvas "V3 · Assistant", boards C2-1 … C2-7.

## Context

The editor has three AI surfaces, and each keeps a different amount of history:

| Surface | What a person does | How long it lives |
|---|---|---|
| Toolbar **AI mode** (C2-1 … C2-4) | One click or one typed change on the selected element | One run |
| **✦ Ask** on an element (C2-5) | A short thread anchored to an element by a ✦ marker | Until kept or discarded; the marker stays |
| **Assistant panel** | A conversation about the whole design | Until deleted |

An Ask can continue in the panel. People's comments (multi-user collaboration) are a separate, later feature and never
share this storage.

Today (M-EDIT-10): `AssistantConversation` stores the whole message tree as one `thread` JSON blob that
`PUT /assistant/conversations/:id` rewrites on every save. `AssistantRun` (outcome, credits, latency, idempotency) and
`AssistantFeedback` (thumbs) already exist.

**Industry pattern (public information only).** A conversation row, with messages as a tree linked by `parentId`
(an edited message is a sibling branch; the visible chat is the path from the root to the current leaf; ChatGPT's data
export shows `mapping` + `current_node`). Message content is typed parts in JSON. Usage lives in its own ledger. Files
live in object storage. Search and memory are derived indexes. The core is relational (PostgreSQL) with JSON documents;
only very large products add a document store. Anthropic has not published its design.

## Decision

Stay on **PostgreSQL via Prisma**. Message parts are **JSONB**. No NoSQL store.

### Schema

- **`AssistantConversation`** gains `surface` (`panel` | `ask`, default `panel`), `status` (`open` | `kept` |
  `discarded` | `continued`, default `open`), `currentLeafId`, the Ask anchor (`elementId`, `anchorX`, `anchorY`) and
  `continuedInId`. `thread` becomes nullable and legacy (read-only once the conversation has messages). New index
  `[userId, designId, surface, status]`.
- **New `AssistantMessage`**: `id` (chosen by the client), `conversationId` (cascade delete), `parentId`, `role`,
  `parts` (Json), `request` (Json?), `runId` (String?), `meta` (Json?), `createdAt`. Primary key
  `[conversationId, id]`, so one person's ids can never collide with another's. Indexes `[conversationId, createdAt]`
  and `[conversationId, parentId]`.
- **`AssistantRun`** gains `conversationId` (String?) and `elementId` (String?).

### Rules

1. **Results are stored as the design operations themselves**, inside the result part. Keep, Discard and Undo replay or
   revert them. No images in the database; optional thumbnails go to object storage later.
2. **Toolbar AI-mode actions write only an `AssistantRun`** (surface `quick-edit`, with `elementId`), never a
   conversation. History lists them as **Quick edits, grouped by session** (edits on the design with less than 10 minutes
   between them), with a template summary and no AI call (board C2-6). "Chat ↗" on a row starts a panel conversation
   only when asked.
3. **Ask → panel handoff** (`POST /:id/continue`): create or reuse a panel conversation, copy the Ask's current branch
   with new ids (the original ids go in `meta.from`), set the Ask to `status=continued` and `continuedInId`. The open
   preview moves on the client. No new run and no second charge.
4. **Append-only message writes.** The full-thread `PUT` stays for one release for old clients and is refused (409) on a
   conversation that already has messages. The first append to a legacy conversation converts its `thread` into
   message rows in the same transaction.
5. **Privacy.** Rows are private to their user and organization (BL-55); another user's id reads as not found. Org
   admins see usage (runs, credits), never content. Deleting a design deletes its Asks. Deleting a user cascades.
   No message content in logs.
6. **People's comments** get their own model and endpoints later (round avatar pins), never these tables
   (✦ diamond markers).
7. **History search** starts with `ILIKE` on titles plus a `tsvector` over text parts; no search service.
8. **The model sees only the current branch**, trimmed to a budget; an optional stored summary can come later.
9. **Batch "Run 3 asks"** is one run per ask, shown together as one activity group (board C2-7), so each ask is charged
   and fails on its own.
10. **Reserved, not built:** a `studio` surface and a nullable `kitId` for AI Studio kit conversations (a conversation
    that belongs to a kit, not one design). Adding them later is an additive migration; nothing in M-EDIT-12 depends on
    them.

### API (shapes in `shared/assistant.ts`, zod)

| Method | Path | Purpose |
|---|---|---|
| GET | `/assistant/conversations?designId&surface` | List (surface defaults to `panel`) |
| GET | `/assistant/conversations/:id` | Detail with `messages`, or the legacy `thread` |
| POST | `/assistant/conversations` | Create a panel conversation or an Ask with its anchor (idempotent on id) |
| POST | `/assistant/conversations/:id/messages` | Append one message (idempotent on message id) |
| PATCH | `/assistant/conversations/:id` | Title, status, current leaf, anchor |
| POST | `/assistant/conversations/:id/continue` | Ask → panel handoff |
| DELETE | `/assistant/conversations/:id` | Delete with its messages |
| PUT | `/assistant/conversations/:id` | Legacy full-thread save, one release only |
| GET | `/assistant/runs?designId&surface` | The caller's runs for a design, for Quick edits in history |

### Migration (expand → backfill → contract)

1. **Expand:** add nullable columns and the new table (`20261204000000_assistant_messages`).
2. Readers prefer messages and fall back to `thread`; writers append messages; legacy conversations convert on first
   append; an optional backfill script converts the rest.
3. **Contract** (one release later): drop `PUT` and the `thread` column.

## Consequences

- Saving a message costs one small insert instead of rewriting the whole thread.
- Branches, Ask threads and the handoff share one model, so the panel and Ask render with the same code.
- Quick edits stay out of the conversation list, so real chats are not buried.
- Two write paths exist for one release (PUT and append); the 409 guard stops them diverging.

## Open questions — settled in US-EDIT-059 (2026-12-04)

- **Kept Ask markers** sit behind a **Show asks** toggle in the canvas footer, off by default (the choice is remembered
  in the browser only). Open and written-not-run Asks always show; discarded Asks never do.
- **Discarded Asks are retained 30 days**, then deleted: `surface = 'ask' AND status = 'discarded' AND updatedAt <
  now() - 30 days` (messages cascade; discarding stamps `updatedAt`). US-EDIT-061 runs this daily at 03:17 UTC
  (`AssistantRetentionService`) and by hand with `npm run assistant:purge-discarded-asks` (dry run unless `--apply`).
  Until deleted they are hidden from every list the editor shows.
- **"Run 3 asks"** stays as rule 9: one run per Ask, one after another, each charged and failing on its own. When any of
  them is paid, one confirm shows the total before anything runs.

## Follow-up

- **Contract step** (migration step 3), one release after M-EDIT-12 ships: drop the legacy full-thread
  `PUT /assistant/conversations/:id`, the `thread` column and the read fallback, after running
  `npm run backfill:assistant-messages -- --apply` in each environment. Recorded for the next milestone.

## Notes from implementation

- US-EDIT-059: runs started from an Ask record `surface = 'ask'` (a string column; no migration) with the Ask's element.
  An Ask about the whole poster is handed over without a model call. Deleting a design deletes the caller's Asks on it
  (rule 5), in the same transaction as the design.
- US-EDIT-061: an Ask's local Bolder / Lighter step is stored as the same `element-patches` result a wording run returns
  (a `fontWeight` patch), so a handed-over Ask previews it in the panel.
