---
title: Tasks — US-EDIT-047
type: tasks
tags: [orion, ai-assistant]
updated: 2026-12-01
---

# Tasks — US-EDIT-047

> **Story:** [US-EDIT-047](./STORY.md) · **Branch:** `feat/edit/us-edit-047-design-ideas` · **PR:** #_____
> **PR scope:** Fill the `design-ideas` action and resolver stubs.

> **Wave B scope (2026-12-01): implement T1 ONLY** — `design-ideas.action.ts` + its server test. Do NOT create or edit `resolvers/designIdeas.ts`: that stub is created by US-EDIT-023; T2 resumes after 023 merges.


- [ ] **Brain** — spec §4 call 12; runbook D4 (proven templates in v1).
- [ ] **Muscle** — local DB has ≥3 proven curated templates (`seed-premium-templates.ts` ran).
- [ ] **Map** — `designs.service.ts:176-215`, `v3TemplateWorkflow.ts:36-60`, US-EDIT-046 `v3AssistantApply.ts`.
- [ ] **Env** — `npm run dev` for the action; Vite + mocked SSE for E2E.

## Tasks

### T1 — Server action
- [ ] `design-ideas.action.ts`: proven templates for the caller, size match, `assumed` line, `result{kind:'design-ideas'}`.
**Effort:** S
### T2 — Client resolver
- [ ] `resolvers/designIdeas.ts`: load, build candidates, ResultCard, Keep → apply + `setCanvasOrigin`.
**Effort:** M
### T3 — Verify
- [ ] TC-01…05.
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

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/assistant/design-ideas.action.spec.ts
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not use pending (unapplied) listing edits.** Candidates use the applied record, like Apply to design does.
- **Do not call the image pipeline.** This action is free by contract.

*Tasks created: 2026-12-01*
