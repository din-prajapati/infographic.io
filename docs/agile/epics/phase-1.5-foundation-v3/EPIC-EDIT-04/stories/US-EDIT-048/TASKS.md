---
title: Tasks — US-EDIT-048
type: tasks
tags: [orion, ai-assistant, lifecycle]
updated: 2026-12-01
---

# Tasks — US-EDIT-048

> **Story:** [US-EDIT-048](./STORY.md) · **Branch:** `feat/edit/us-edit-048-make-a-version` · **PR:** #_____
> **PR scope:** Fill the `make-version` action and resolver stubs.

> **Wave C (2026-12-02): T1 done by Codex; Claude implements T2 now** — client resolver `resolvers/makeVersion.ts` (stub from US-EDIT-023), notice results via the panel (shape lands with US-EDIT-047; if absent, render a ResultCard error/notice).


- [ ] **Brain** — spec §4 call 15, §7 (one question at most); mockup v4 scene 5.
- [ ] **Muscle** — US-EDIT-052 merged; a curated template on the canvas shows a status element.
- [ ] **Map** — `useV3ListingWorkflow.ts:68-210`, `v3ListingWorkflow.ts:62-100`.
- [ ] **Env** — `npm run dev` (text model for CTA); Vite + mocked SSE for E2E.

## Tasks

### T1 — Server action
- [x] `make-version.action.ts`: kind `open-house | sold | price-improved`; one `question` for open house; CTA rewording via `assistant-llm.service`; `result{kind:'make-version', status, ctaText?, assumed?}` or the price-first message.
  - Verified 2026-12-02: 22 action tests pass, including the 14 existing tests plus validation, zero-credit, cancellation and timeout coverage. Shared args extended and existing timeout helper exported as approved. T2 and full-story T3 remain deferred under Wave B′ scope.
**Effort:** M
### T2 — Client resolver
- [x] `resolvers/makeVersion.ts`: build preview via `applyListingSnapshot` on a copied snapshot; Keep → `setPending` + `applyToDesign`; no-status-element and price-first paths.
**Effort:** M
### T3 — Verify
- [ ] TC-01…06.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/assistant/actions/make-version.action.ts` | T1 | replace stub |
| `client/src/components/editor/v3/assistant/resolvers/makeVersion.ts` | T2 | replace stub |
| `api/tests/assistant/make-version.action.spec.ts` | T3 | new |
| `client/src/components/editor/v3/assistant/__tests__/makeVersion.spec.ts` | T3 | new |
| `e2e/editor/v3-assistant-make-version.spec.ts` | T3 | new |
| `docs/agile/epics/phase-2-ai-refine/EPIC-KIT-01/EPIC.md` | T3 | note on US-KIT-004 |
| `shared/assistant.ts` | T1 | make-version args: kind, time?, skip?, pendingPrice? (approved 2026-12-01) |
| `api/src/modules/assistant/assistant.service.ts` | T1 | export the existing `withTimeout` helper for handler model calls — no behaviour change (approved 2026-12-01) |
| `client/src/components/editor/v3/assistant/resolvers/index.ts` | T2 | extend notice actions / ResultActionsContext if a new action is needed (approved 2026-12-02) |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2 | call the resolver's `commit()` for make-version Keep (approved 2026-12-02) |
| `api/src/modules/assistant/assistant-llm.service.ts` | T1 | router prompt advertises make-version args (review round 1, 2026-12-02) |
| `shared/assistant.ts`, `assistant.service.ts`, `assistantAdapter.ts`, `assistantContext.ts` | T1/T2 | question source + typed pendingPrice plumbing (review round 3, 2026-12-02) |
| `client/src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx` | T3 | integration: open-house answer/Skip as actions; Price improved carries pendingPrice (2026-12-02) |
| `client/src/components/editor/v3/assistant/assistantContext.ts` | T2 | pass question source / pendingPrice through the context (round 3, 2026-12-02) |
| `client/src/components/editor/v3/assistant/assistantAdapter.ts` | T2 | carry question source through the stream adapter (round 3, 2026-12-02) |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/assistant/make-version.action.spec.ts
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not write the Property.** The version is a pending listing edit; saving stays the user's choice.
- **Do not ask more than one question.** Owner decision 2026-11-15.
- **Do not touch price/contact text.** Only status and the free-text CTA change (except the Price improved apply).

*Tasks created: 2026-12-01*
