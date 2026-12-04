---
title: Tasks — US-EDIT-059
type: tasks
tags: [orion, ai-assistant, ask]
updated: 2026-12-04
---

# Tasks — US-EDIT-059

> **Story:** [US-EDIT-059](./STORY.md) · **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
> **PR scope:** `ask` run surface; design delete removes its Asks; Ask entry points; ask card with preview, refine,
> Keep / Discard; markers, Show asks, count; Run N asks with one total confirm.

## Four-Pillars Pre-flight

- [ ] **Brain** — board C2-5, C2-7; ADR-005 rules 3, 5, 9; milestone credit notes.
- [ ] **Muscle** — Gate 1 green after US-EDIT-058.
- [ ] **Map** — files below.
- [ ] **Env** — Node only; no migration (`AssistantRun.surface` is a string; only its comment changes).

## Tasks

### T1 — Server: `ask` run surface, design delete removes Asks
- [ ] `shared/assistant.ts`: `ASSISTANT_SURFACES` += `ask`.
- [ ] `assistant.service.ts`: an `ask` run records its element; typed text forwards the live text like Quick edit;
  whole-design actions and beyond-element wording hand over without a model call.
- [ ] `designs.service.ts`: deleting a design deletes the caller's Asks of that design (messages cascade).
- [ ] Unit tests.
**Effort:** S

### T2 — Ask store and storage
- [ ] `asks/askStore.ts`: asks per design (status, anchor, messages, preview index), Ask mode, Show asks.
- [ ] `asks/askSync.ts`: create on first message, append in order (reuses `createConversationSync` with the Ask's
  create body), PATCH status; load a design's Asks (list `ask` + details).
- [ ] Unit tests.
**Effort:** M

### T3 — Entry points and markers
- [ ] Ctrl / ⌘ J, toolbar **✦ Ask · Ctrl J** (Design mode, text), right-click › Ask Buildographic; Ask mode click.
- [ ] `AskLayer.tsx`: markers (open, written, kept), numbering, click to open.
- [ ] Unit tests.
**Effort:** M

### T4 — Ask card
- [ ] `AskCard.tsx`: header, thread, chips, reply, Keep / Discard / close; run with surface `ask`; preview, ‹ ›,
  hold B; refine; Bolder local; beyond-element suggestion with Only the {name}; paid confirm via `PreviewBar`.
- [ ] Unit tests (stub paid request).
**Effort:** M

### T5 — Count, Show asks, Run N asks, docs, e2e
- [ ] Footer status: "N asks · M open", Show asks, Run N asks (one run per ask, one total confirm, activity group).
- [ ] ADR-005 open questions answered.
- [ ] `e2e/editor/v3-ask.spec.ts` (mocked); Gate 1; assistant + quick-edit + toolbar e2e.
**Effort:** M

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `shared/assistant.ts` | T1 | extend |
| `api/src/modules/assistant/assistant.service.ts` | T1 | extend |
| `api/src/modules/designs/services/designs.service.ts` | T1 | extend |
| `api/prisma/schema.prisma` (comment only) | T1 | extend |
| `client/src/components/editor/v3/assistant/asks/*` | T2–T5 | new |
| `client/src/components/editor/v3/assistant/conversationSync.ts` | T2 | extend |
| `client/src/components/editor/v3/V3ElementToolbar.tsx` | T3 | extend |
| `client/src/components/editor/v3/V3Canvas.tsx`, `V3Editor.tsx` | T3, T5 | extend |
| `docs/agile/decisions/ADR-005-assistant-conversation-storage.md` | T5 | extend |
| `api/tests/**`, `client/src/**/__tests__/*`, `e2e/editor/v3-ask.spec.ts` | T1–T5 | new / extend |

## Test Commands

```bash
npm run check && npm run test:unit
cd client && npx vitest run src/components/editor/v3/assistant
<scratchpad>/e2e.sh e2e/editor/v3-ask.spec.ts e2e/editor/v3-quick-edit-text.spec.ts e2e/editor/v3-element-toolbars.spec.ts
```
