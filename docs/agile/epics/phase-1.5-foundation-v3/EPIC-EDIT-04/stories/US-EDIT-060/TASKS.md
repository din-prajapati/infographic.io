---
title: Tasks — US-EDIT-060
type: tasks
tags: [orion, ai-assistant, ask]
updated: 2026-12-04
---

# Tasks — US-EDIT-060

> **Story:** [US-EDIT-060](./STORY.md) · **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
> **PR scope:** Ask → Assistant handoff (Open / Continue in Assistant), continued marker, panel opens the copied thread.

## Four-Pillars Pre-flight

- [ ] **Brain** — board C2-5 (Ask → Assistant panel); ADR-005 rule 3.
- [ ] **Muscle** — Gate 1 green after US-EDIT-059.
- [ ] **Map** — files below.
- [ ] **Env** — Node only; server route exists (US-EDIT-054), no migration.

## Tasks

### T1 — Handoff
- [ ] `asks/askHandoff.ts`: store the Ask, `continueInPanel` with a new panel id (or open the one it continued in),
  mark it continued, ask the panel to open it.
- [ ] `useV3Assistant.ts`: a handoff request (conversation, element chip, option, draft) the panel consumes.
- [ ] `V3AssistantPanel.tsx`: open the conversation from the server, add the @element chip, draft, pick the option.
- [ ] `V3Editor.tsx`: the dock shows the Assistant tab on a handoff.
- [ ] `AskCard.tsx`, `AskLayer.tsx`: Open in Assistant ↗, Continue in Assistant ↗, continued marker.
- [ ] Unit tests.
**Effort:** S

### T2 — e2e, gates
- [ ] `e2e/editor/v3-ask.spec.ts`: handoff opens the panel with the thread and chip; no run; marker; idempotent.
- [ ] Gate 1; assistant + Ask + quick-edit e2e; full `e2e/editor`.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `client/src/components/editor/v3/assistant/asks/askHandoff.ts` | T1 | new |
| `client/src/components/editor/v3/assistant/asks/AskCard.tsx`, `AskLayer.tsx`, `askStore.ts`, `v3-ask.css` | T1 | extend |
| `client/src/hooks/useV3Assistant.ts` | T1 | extend |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T1 | extend |
| `client/src/components/editor/v3/V3Editor.tsx` | T1 | extend |
| `client/src/**/__tests__/*`, `e2e/editor/v3-ask.spec.ts` | T1, T2 | extend |

## Test Commands

```bash
npm run check && npm run test:unit
cd client && npx vitest run src/components/editor/v3/assistant
<scratchpad>/e2e.sh e2e/editor/v3-ask.spec.ts e2e/editor/v3-assistant-panel.spec.ts
```
