---
title: Tasks — US-EDIT-008
type: tasks
tags: [orion, edit, quota, billing-ux, ai-assistant]
updated: 2026-12-01
---

# Tasks — US-EDIT-008

> **Story:** [US-EDIT-008](./STORY.md) · **Branch:** `feat/edit/us-edit-008-assistant-cost-quota` · **PR:** #_____
> **PR scope:** Cost labels from the shared table, the monthly allowance in the panel header, paid controls gated on an explicit press.

## Four-Pillars Pre-flight

- [x] **Brain** — spec §3.1 Cost row and §4 dividing rule; UX spec §8.4.
- [x] **Muscle** — `GET /infographics/generations/usage/quota` returns for a logged-in FREE account locally.
- [x] **Map** — `api.ts:385-420`, `V3AssistantPanel.tsx`, `quick-edit/QuickEdit.tsx` Run label.
- [x] **Env** — Vite + mocked quota for E2E.

## Tasks

### T1 — Quota hook + labels
- [x] `useAssistantQuota.ts` (React Query, absent on error); `assistantCost.ts` (label from `ASSISTANT_CREDITS`; typed-text cost detection mirrors the server's paid-action list).
**Effort:** S
### T2 — Panel + Quick edit wiring
- [x] Header count, pill/button labels and 0-left disabled state in `V3AssistantPanel.tsx`; Run label in `QuickEdit.tsx`.
**Effort:** M
### T3 — Backlog + verify
- [x] Add BL-60 (compose charge signal for the legacy badge) to `BACKLOG.md`; TC-01…05.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `client/src/hooks/useAssistantQuota.ts` | T1 | new |
| `client/src/components/editor/v3/assistant/assistantCost.ts` | T1 | new |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2 | wire labels + count |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T2 | Run label |
| `client/src/components/editor/v3/assistant/__tests__/assistantCost.spec.ts` | T3 | new |
| `e2e/editor/v3-assistant-cost.spec.ts` | T3 | new |
| `client/src/hooks/__tests__/useAssistantQuota.spec.tsx` | T3 | new |
| `client/src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx` | T3 | extended (quota count, 0-left, typed cost) + QueryClientProvider harness |
| `client/src/components/editor/v3/assistant/__tests__/QuickEditFit.spec.tsx` | T3 | menuItem helper ignores the `.v3-cost` span (orchestrator, 2026-12-02) |
| `client/src/components/editor/v3/assistant/__tests__/QuickEditPhoto.spec.tsx` | T3 | menuItem helper ignores the `.v3-cost` span (orchestrator, 2026-12-02) |
| `client/src/components/editor/v3/assistant/__tests__/QuickEdit.spec.tsx` | T3 | per-option cost labels; menuItem ignores `.v3-cost` (review round 1, 2026-12-02) |
| `client/src/components/editor/v3/assistant/assistantFeatures.ts` | T2 | new — `GENERATE_BACKGROUND_ENABLED = false` hides the paid pill until US-EDIT-051 ships (D8, owner 2026-12-02) |
| `client/src/components/editor/v3/assistant/__tests__/assistantFeatures.spec.tsx` | T3 | new — pill hidden + typed backdrop Free while the flag is off |
| `e2e/editor/v3-assistant-panel.spec.ts` | T3 | assert the D8 shipped behaviour — Generate a background pill hidden (orchestrator, 2026-12-02) |

## Test Commands

```bash
npm run check && npm run test:unit
npx vitest run client/src/components/editor/v3/assistant/__tests__/assistantCost.spec.ts
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not decide charges on the client.** The server enforces quota; the client only displays it.
- **Do not show a guessed count.** On error, show nothing.
- **Do not hard-code "1 credit".** Read the shared table.

*Tasks created: 2026-08-26 · re-scoped: 2026-12-01*
