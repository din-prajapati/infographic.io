---
title: Tasks — US-EDIT-061
type: tasks
tags: [orion, ai-assistant, ask]
updated: 2026-12-05
---

# Tasks — US-EDIT-061

> **Story:** [US-EDIT-061](./STORY.md) · **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
> **PR scope:** Ask in ⋯ More and All AI actions; Bolder stored as an element change; discarded-Ask cleanup; ADR-005 accepted.

## Four-Pillars Pre-flight

- [ ] **Brain** — follow-ups agreed after US-EDIT-060 (2026-12-05).
- [ ] **Muscle** — Gate 1 green after US-EDIT-060.
- [ ] **Map** — files below.
- [ ] **Env** — Node only; `ScheduleModule` is already registered; no migration.

## Tasks

### T1 — Ask always reachable
- [ ] `V3ElementActionsMenu.tsx`: ✦ Ask Buildographic · Ctrl J for one text.
- [ ] `QuickEdit.tsx`: ✦ Ask about this text in All AI actions.
- [ ] Unit tests; pinned menu lists updated with a contract note.
**Effort:** XS

### T2 — Bolder as an element change
- [ ] `askRunner.ts`: Bolder / Lighter stored as an `element-patches` result with a `fontWeight` patch.
- [ ] `askStore.ts`: options read `fontWeight`; the earlier `ask-style` part still reads.
- [ ] `resolvers/elementPatches.ts`: accept `fontWeight`, validated.
- [ ] Unit tests.
**Effort:** XS

### T3 — Discarded-Ask cleanup
- [ ] `assistant-retention.ts`: `purgeDiscardedAsks(prisma, { apply, now })`.
- [ ] `assistant-retention.service.ts`: daily `@Cron`, registered in `AssistantModule`.
- [ ] `api/scripts/purge-discarded-asks.ts` + root npm script.
- [ ] Unit tests.
**Effort:** S

### T4 — ADR-005 accepted, gates
- [ ] ADR status, retention note, contract follow-up; milestone follow-up list.
- [ ] Gate 1; e2e.
**Effort:** XS

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `client/src/components/editor/v3/V3ElementActionsMenu.tsx` | T1 | extend |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T1 | extend |
| `client/src/components/editor/v3/assistant/asks/askRunner.ts`, `askStore.ts`, `AskCard.tsx` | T2 | extend |
| `client/src/components/editor/v3/assistant/resolvers/elementPatches.ts` | T2 | extend |
| `api/src/modules/assistant/assistant-retention.ts`, `assistant-retention.service.ts`, `assistant.module.ts` | T3 | new / extend |
| `api/scripts/purge-discarded-asks.ts`, `package.json` | T3 | new / extend |
| `docs/agile/decisions/ADR-005-assistant-conversation-storage.md` | T4 | extend |
| `api/tests/**`, `client/src/**/__tests__/*`, `e2e/editor/*` | T1–T4 | extend |

## Test Commands

```bash
npm run check && npm run test:unit
cd client && npx vitest run src/components/editor/v3
<scratchpad>/e2e.sh e2e/editor
```
