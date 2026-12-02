---
title: Tasks — US-EDIT-047
type: tasks
tags: [orion, ai-assistant]
updated: 2026-12-02
---

# Tasks — US-EDIT-047

> **Story:** [US-EDIT-047](./STORY.md) · **Branch:** `feat/edit/us-edit-047-design-ideas` · **PR:** #_____
> **PR scope:** Fill the `design-ideas` action and resolver stubs.

> **Wave C (2026-12-02): T1 is done; implement T2 now** — the client resolver `resolvers/designIdeas.ts` (023 merged, its stub is here) plus the async-resolver + notice support approved below. T1 files stay as they are.


- [ ] **Brain** — spec §4 call 12; runbook D4 (proven templates in v1).
- [ ] **Muscle** — local DB has ≥3 proven curated templates (`seed-premium-templates.ts` ran).
- [ ] **Map** — `designs.service.ts:176-215`, `v3TemplateWorkflow.ts:36-60`, US-EDIT-046 `v3AssistantApply.ts`.
- [ ] **Env** — `npm run dev` for the action; Vite + mocked SSE for E2E.

## Tasks

### T1 — Server action
- [x] `design-ideas.action.ts`: proven templates for the caller, size match, `assumed` line, `result{kind:'design-ideas'}`.
**Effort:** S
### T2 — Client resolver
- [x] `resolvers/designIdeas.ts`: load, build candidates, ResultCard, Keep → apply + `setCanvasOrigin`.
**Effort:** M
### T3 — Verify
- [x] TC-01…05.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/assistant/actions/design-ideas.action.ts` | T1 | replace stub |
| `client/src/components/editor/v3/assistant/resolvers/designIdeas.ts` | T2 | replace stub |
| `api/tests/assistant/design-ideas.action.spec.ts` | T3 | new |
| `client/src/components/editor/v3/assistant/__tests__/designIdeas.spec.ts` | T3 | new |
| `e2e/editor/v3-assistant-design-ideas.spec.ts` | T3 | new |
| `api/src/modules/assistant/assistant.service.ts` | T1 | add design canvas size to the action context (approved 2026-12-01) |
| `api/src/modules/assistant/actions/registry.ts` | T1 | context type: design canvas size |
| `client/src/components/editor/v3/assistant/resolvers/index.ts` | T2 | make resolvers awaitable; add the `notice` result kind (approved 2026-12-02) |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2 | await resolvers; render notice results with their actions (Open Listing / Pick a template) (approved 2026-12-02) |
| `client/src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx` | T3 | review cases: single zero-template message, no loading flash for sync results, resolve-once guard (2026-12-02) |

## Test Commands

### Wave C implementation (2026-12-02)

- [x] Review follow-up: restore template origin on Undo/Redo; resolve equal result payloads once; avoid synchronous loading flashes; show one empty-template notice. Existing review tests pass unchanged.
- [x] Final gate rerun (2026-12-02): `npm run check` exit 0; `npm run test:unit` exit 0 (backend 1170 passed; client 1085 passed, 1 existing skipped; zero failures).
- [x] T2: async template resolver, ResultCard Keep with listing links and template origin, notice actions, and panel integration.
- [x] TC-EDIT-047-01 through 05: existing server coverage, 10 client resolver tests, and three mocked story E2E scenarios (Keep/Undo, Open Listing, Pick a template).
- Gate evidence and environment limitations are recorded in STORY.md. Review/merge and the full editor-module E2E remain pending.

### Wave B implementation (2026-12-01)

- [x] T1 context: load canvas dimensions from the caller-owned saved design and extend the registry context type.
- [x] TC-EDIT-047-01 server coverage: proven-only selection, size priority/fallback, three-template limit, free execution, empty/error results, cancellation, and service context.
- T2 and TC-EDIT-047-02 through 05 remain deferred per the Wave B scope above. No client or E2E files changed.


```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/assistant/design-ideas.action.spec.ts
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not use pending (unapplied) listing edits.** Candidates use the applied record, like Apply to design does.
- **Do not call the image pipeline.** This action is free by contract.

*Tasks created: 2026-12-01*
