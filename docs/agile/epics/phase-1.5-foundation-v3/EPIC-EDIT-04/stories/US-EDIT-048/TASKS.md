---
title: Tasks — US-EDIT-048
type: tasks
tags: [orion, ai-assistant, lifecycle]
updated: 2026-12-01
---

# Tasks — US-EDIT-048

> **Story:** [US-EDIT-048](./STORY.md) · **Branch:** `feat/edit/us-edit-048-make-a-version` · **PR:** #_____
> **PR scope:** Fill the `make-version` action and resolver stubs.

> **Wave B′ scope (2026-12-01, engine swap): Codex implements T1 ONLY** — `make-version.action.ts` + `api/tests/assistant/make-version.action.spec.ts`. Do NOT create or edit `resolvers/makeVersion.ts` (US-EDIT-023 creates it); Claude does T2 after 023 merges. Use the shared timeout/child-signal helper for the CTA model call (runbook note).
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
- [ ] `resolvers/makeVersion.ts`: build preview via `applyListingSnapshot` on a copied snapshot; Keep → `setPending` + `applyToDesign`; no-status-element and price-first paths.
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
