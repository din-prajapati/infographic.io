---
title: Tasks — US-EDIT-051
type: tasks
tags: [orion, ai-assistant, generation, credits]
updated: 2026-12-14
---

# Tasks — US-EDIT-051

> **Story:** [US-EDIT-051](./STORY.md) · **Branch:** `feat/edit/us-edit-051-generate-background-v2` · **PR:** #_____
> **PR scope:** Replace the `generate-background` action and `background` resolver stubs on the US-EDIT-062/063 server contract; show the pill.

## Four-Pillars Pre-flight

- [ ] **Brain** — spec §4 calls 13–14; UX spec §7 (Partial/failed, Quota unavailable rows); M-EDIT-13 decisions.
- [ ] **Muscle** — US-EDIT-062 and 063 merged into the milestone branch; a backdrop request works locally with image generation mocked.
- [ ] **Map** — stubs (`generate-background.action.ts`, `resolvers/background.ts`), `assistantFeatures.ts`, `V3AssistantPanel.tsx` pill, `ResultCard`, `v3AssistantApply`, `client/src/lib/api.ts` generation calls; old commits `503e413 b01d8d8 5dcd476 01a6f1b fd73a6a`.
- [ ] **Env** — `npm run dev`; `IDEOGRAM_API_KEY` set for TC-07 only.

## Tasks

### T1 — Server action
- [ ] `generate-background.action.ts`: user words → short `mood` (no listing facts); `result{kind:'background', mood, names}`.
**Effort:** S
### T2 — Client resolver
- [ ] `resolvers/background.ts`: one `requestId` per press (reused on retry, not re-created on remount); start with `backdrop`; show `stepLabel` from status; build ≤3 candidates swapping only the background layer (+ optional scrim); ResultCard; Keep; receipt line; 402 and failure messages; no-Property notice. Re-apply the old branch's resolver and Codex fixes.
**Effort:** M
### T3 — Pill and API client
- [ ] Remove `GENERATE_BACKGROUND_ENABLED`; pill shows the cost from `CREDIT_COSTS`; `api.ts` generation start accepts `backdrop`, status/variations types carry `step`/`stepLabel`/`progress`/`creditsCharged`.
**Effort:** S
### T4 — Verify
- [ ] TC-EDIT-051-01…08.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/assistant/actions/generate-background.action.ts` | T1 | replace stub |
| `client/src/components/editor/v3/assistant/resolvers/background.ts` | T2 | replace stub |
| `client/src/components/editor/v3/assistant/resolvers/index.ts` | T2 | edit |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T3 | edit |
| `client/src/components/editor/v3/assistant/assistantFeatures.ts` | T3 | edit / delete flag |
| `client/src/lib/api.ts` | T3 | edit |
| `api/tests/assistant/generate-background.action.spec.ts` | T4 | new |
| `client/src/components/editor/v3/assistant/__tests__/background.spec.ts` | T4 | new |
| `client/src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx` | T4 | edit |
| `e2e/editor/v3-assistant-background.spec.ts` | T4 | new |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/assistant/generate-background.action.spec.ts
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not touch text elements.** AC3 is the whole promise of this feature.
- **Do not add a charge path on the client.** The server charges; the client only starts and reads the receipt.
- **Do not create a new `requestId` on retry or remount.** That is what would charge twice.
- **Do not merge the old branch.** It has no common history with `main`.

*Tasks created: 2026-12-01 · re-scoped: 2026-12-14*
