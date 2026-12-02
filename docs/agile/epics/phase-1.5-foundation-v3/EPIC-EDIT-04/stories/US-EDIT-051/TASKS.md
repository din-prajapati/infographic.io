---
title: Tasks — US-EDIT-051
type: tasks
tags: [orion, ai-assistant, generation, quota]
updated: 2026-12-01
---

# Tasks — US-EDIT-051

> **Story:** [US-EDIT-051](./STORY.md) · **Branch:** `feat/edit/us-edit-051-generate-background` · **PR:** #_____
> **PR scope:** Fill the `generate-background` action and `background` resolver; reuse the existing generation endpoints.

> **Wave E (2026-12-02): T1 done by Codex; Claude Opus implements T2** — `resolvers/background.ts` (stub from US-EDIT-023): start the existing generation, follow status/variations, background-only candidates, Keep, quota error mapping, and the result-card "1 credit used · N left" line (moved here from US-EDIT-008 AC3).


- [ ] **Brain** — spec §4 calls 13–14; UX spec §7 (Partial/failed, Quota unavailable rows).
- [ ] **Muscle** — local `POST /infographics/generations` works with `photoReference` on a QA account (mock Ideogram in tests; one real call only with owner approval, TC-07).
- [ ] **Map** — `generations.service.ts` generateFromChat (idempotency today?), `ai-composition.types.ts`, `api.ts:406-416`, `loadAiVariationToCanvas`.
- [ ] **Env** — `npm run dev`; `IDEOGRAM_API_KEY` set for TC-07 only.

## Tasks

### T1 — Server action
- [x] `generate-background.action.ts`: mood from listing photo + user words → text-free prompt; `result{kind:'background', prompt, photoReference?, names}`.
**Effort:** S
### T2 — Client resolver
- [x] `resolvers/background.ts`: start generation (request id reused on retry), stream steps from status, build candidates swapping only the background layer, ResultCard, Keep, quota error mapping.
**Effort:** M
### T3 — Verify
- [ ] TC-01…07.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/assistant/actions/generate-background.action.ts` | T1 | replace stub |
| `client/src/components/editor/v3/assistant/resolvers/background.ts` | T2 | replace stub |
| `api/tests/assistant/generate-background.action.spec.ts` | T3 | new |
| `client/src/components/editor/v3/assistant/__tests__/background.spec.ts` | T3 | new |
| `e2e/editor/v3-assistant-background.spec.ts` | T3 | new |
| `shared/assistant.ts` | T1 | generate-background args: instruction?, photoReference? (approved 2026-12-01; same `instruction` field as US-EDIT-023) |
| `api/tests/assistant/assistant.service.spec.ts` | T3 | retire stub-era `unavailable` assertions now that the handler is real (orchestrator, 2026-12-02) |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2 | render the credit-used line on paid results (approved 2026-12-02) |
| `client/src/components/editor/v3/assistant/resolvers/index.ts` | T2 | new notice action `see-plans` → /pricing (approved 2026-12-02) |
| `client/src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx` | T3 | integration: pill → generation → Keep → Undo; quota error |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/assistant/generate-background.action.spec.ts
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not touch text elements.** AC3 is the whole promise of this feature.
- **Do not add a charge path.** The existing generation endpoint charges; the Assistant only starts it.
- **Do not double-charge on retry.** Reuse the request id; check how generateFromChat de-duplicates before relying on it.

*Tasks created: 2026-12-01*
