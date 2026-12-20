---
title: Tasks — US-EDIT-051
type: tasks
tags: [orion, ai-assistant, generation, credits]
updated: 2026-12-16
---

# Tasks — US-EDIT-051

> **Story:** [US-EDIT-051](./STORY.md) · **Branch:** `feat/edit/us-edit-051-generate-background-v2` · **PR:** #_____
> **PR scope:** Replace the `generate-background` action and `background` resolver stubs on the US-EDIT-062/063 server contract; show the pill.

## Four-Pillars Pre-flight

- [x] **Brain** — spec §4 calls 13–14; UX spec §7 (Partial/failed, Quota unavailable rows); M-EDIT-13 decisions.
- [x] **Muscle** — US-EDIT-062 and 063 merged into the milestone branch; a backdrop request works locally with image generation mocked.
- [x] **Map** — stubs (`generate-background.action.ts`, `resolvers/background.ts`), `assistantFeatures.ts`, `V3AssistantPanel.tsx` pill, `ResultCard`, `v3AssistantApply`, `client/src/lib/api.ts` generation calls; old commits `503e413 b01d8d8 5dcd476 01a6f1b fd73a6a`.
- [ ] **Env** — `npm run dev`; `IDEOGRAM_API_KEY` set for TC-07 only. *(TC-07 not run: needs the owner's approval for a paid run.)*

## Tasks

### T1 — Server action
- [x] `generate-background.action.ts`: user words → short `mood` (no listing facts); `result{kind:'background', mood, names}`.
**Effort:** S
### T2 — Client resolver
- [x] `resolvers/background.ts`: one `requestId` per press (reused on retry, not re-created on remount); start with `backdrop`; show `stepLabel` from status; build ≤3 candidates swapping only the background layer (+ optional scrim); ResultCard; Keep; receipt line; 402 and failure messages; no-Property notice. Re-apply the old branch's resolver and Codex fixes.
**Effort:** M
### T3 — Pill and API client
- [x] Remove `GENERATE_BACKGROUND_ENABLED`; pill shows the cost from `CREDIT_COSTS`; `api.ts` generation start accepts `backdrop`, status/variations types carry `step`/`stepLabel`/`progress`/`creditsCharged`.
**Effort:** S
### T4 — Verify
- [x] TC-EDIT-051-01…06, 08 (unit + mocked e2e).
- [x] TC-EDIT-051-07 — two owner-approved runs 2026-12-16: charging correct both times; text in run 1 fixed (`5706ebd`), run 2 text-free.
**Effort:** S

### T5 — Illustrative label (owner decision 2026-12-17)
- [x] Use `backdropUsedPhoto`; label photo-based backdrops `illustrative` with the run's `auditId`; no label when decorative; drop the client-side photo guess.
**Effort:** S

## Build notes (2026-12-16)

- On the milestone branch `feat/edit/m-13-generate-background` (no per-story branch), after US-EDIT-062/063.
- The old branch was used as reference only (re-applied, not merged): the resolver shape, Keep guard and remount reuse.
  Its "never auto-retry" rule is replaced by `requestId` reuse.
- **requestId** is made by the server action (UUID v4) and travels in the result, so a retry of the start, a History
  round-trip, a panel remount or a reload of the same result all reuse it; the resolver also keeps one run per
  `requestId` in memory so a remount makes no request at all. A network or 5xx error on the start is retried up to twice
  with the same id; a 4xx (incl. 402) is never retried.
- The action yields **no `cost` event**: the generation start charges (US-EDIT-063), the Assistant run charges nothing.
- **"N left"** comes from `GET /usage/credits` (`remaining`), not `GET /infographics/generations/usage/quota`, which
  reports designs (credits ÷ 10). Same balance.
- **No photo (AC6):** the card says the backdrop was made without a photo when the applied listing has no https photo
  (client-side check; the server's own rule is "an upload in this app's storage").
- **Contrast (AC3):** text keeps its colours; no scrim is added.
- **Out-of-map files** (needed to remove `GENERATE_BACKGROUND_ENABLED`): `assistantCost.ts` (flag check removed),
  `__tests__/assistantCost.spec.ts` (flag mock removed), `__tests__/assistantFeatures.spec.tsx` →
  `__tests__/generateBackgroundPill.spec.tsx` (contract change: it asserted the D8 hidden pill),
  `e2e/editor/v3-assistant-cost.spec.ts` (contract change: TC-008-01/02 asserted the hidden pill).
- **Labels (decided 2026-12-17, T5):** photo-based → "Illustrative image" (not "Digitally enhanced", which is for edits of
  the real photo, M-EDIT-14); decorative → none. The client-side photo guess is gone; the server's `backdropUsedPhoto` decides.
- **TC-EDIT-051-07 (2026-12-16, owner approved one run):** NestJS API on a throwaway local Postgres, real Ideogram call
  (key as a network secret), no R2 locally, so the no-photo (decorative) path ran and images stayed on provider URLs.
  Charging is correct: balance 250 → 245; one `UsageLedger` row (`background-image`, 5, ok, Standard); one `charge`
  entry keyed by the run; status showed step/label/progress; variations carried `creditsCharged: 5`; a repeat with the
  same `requestId` returned the same id and charged nothing; the API log holds no mood or listing words.
  **Finding:** 1 of 3 backdrops rendered the words "Diwali REAL ESTATE". The no-photo backdrop goes to the V3 endpoint
  with `style_type: 'DESIGN'` (set in `ideogram.service.ts`, outside this milestone's map) and the prompt says "for a real
  estate marketing design"; both invite typography. Proposed fix (not made, needs a decision and a second paid run):
  drop "real estate marketing design" from `buildBackdropImagePrompt`, and send backdrops with a non-DESIGN style type
  and/or a negative prompt for text. The photo-remix path was not exercised (needs R2).
- **Fix and re-run (owner approved, 2026-12-16):** `5706ebd` (US-EDIT-062 T3): the no-photo prompt no longer says real
  estate, marketing or design; the V3 call sends `style_type: GENERAL` and `negative_prompt` (`BACKDROP_NEGATIVE_PROMPT`)
  through a new optional `styleOptions` argument on `IdeogramService.generateImage` (`ideogram.service.ts`, outside the
  map, approved by the owner; every other caller unchanged, test-pinned). Second paid run: 250 → 245, one ledger row, one
  charge, repeat free, **all three backdrops text-free**. The photo-remix path (V4 remix) is unchanged and still untested
  for real; its prompt still starts with the US-AI-051 "real estate listing background" line.

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/assistant/actions/generate-background.action.ts` | T1 | replace stub |
| `client/src/components/editor/v3/assistant/resolvers/background.ts` | T2 | replace stub |
| `client/src/components/editor/v3/assistant/resolvers/index.ts` | T2 | edit |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T3 | edit |
| `client/src/components/editor/v3/assistant/assistantFeatures.ts` | T3 | deleted |
| `client/src/lib/api.ts` | T3 | edit |
| `api/tests/assistant/generate-background.action.spec.ts` | T4 | new |
| `client/src/components/editor/v3/assistant/__tests__/background.spec.ts` | T4 | new |
| `client/src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx` | T4 | edit |
| `e2e/editor/v3-assistant-background.spec.ts` | T4 | new |
| `client/src/components/editor/v3/assistant/v3-assistant-result.css`, `client/src/components/editor/v3/assistant/v3-assistant.css` | T2 | edit (2026-12-20: three pictures in view; a long chat title no longer hides the panel buttons) |
| `shared/assistant.ts` | T1 | edit (owner decision 2026-12-19: the unlisted-feature question) |
| `client/src/components/editor/v3/assistant/ResultCard.tsx`, `client/src/components/editor/v3/__tests__/ResultCard.spec.tsx` | T2 | edit (2026-12-20: the kept option stays highlighted) |
| `docs/agile/decisions/ADR-007-ai-imagery-and-listings.md` | T1 | edit (same decision) |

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
