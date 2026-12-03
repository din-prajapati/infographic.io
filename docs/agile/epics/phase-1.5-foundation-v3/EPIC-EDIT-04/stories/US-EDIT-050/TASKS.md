---
title: Tasks — US-EDIT-050
type: tasks
tags: [orion, quick-edit, photo]
updated: 2026-12-01
---

# Tasks — US-EDIT-050

> **Story:** [US-EDIT-050](./STORY.md) · **Branch:** `feat/edit/us-edit-050-quick-edit-photo` · **PR:** #_____
> **PR scope:** Fill the photo menu and `photo-adjust` action stubs.

> **Wave E (2026-12-02): the pure half is done; implement the rest now** — US-AI-015 merged, so replace the `quick-edit/menus/photo.ts` stub and finish the remaining ACs + E2E.


- [x] **Brain** — spec §6 "Corrections" tier (free, no label); mockup v4 scene 10.
- [x] **Muscle** — US-AI-015 merged; a placed listing photo has an `https` src or `aiSourceUrl` locally.
- [x] **Map** — `canvasTypes.ts:106-150`, `v3ElementEditing.ts`, crop handling in the V3 image editor.
- [x] **Env** — `npm run dev` with `GEMINI_API_KEY` for a manual check; tests mock the model.

> **Resolved (2026-12-02, orchestrator): TC-05.** Root cause (Codex): cropped/plain `<img>` shared a DOM node. Fix: distinct keys in ImageElement.tsx. Original note: `e2e/editor/v3-quick-edit-photo.spec.ts` — after Framing › Re-centre on the home → Keep, one **Undo** does not return the artwork to its exact pre-edit state (`innerHTML` differs at line 47). Make Keep a single history step that captures the full prior crop/position (object-position, focal point, any derived style) so Undo restores it exactly. Do not edit the E2E. Unit tests and the other E2E pass. Re-run: `timeout 420 npx playwright test e2e/editor/v3-quick-edit-photo.spec.ts --config e2e/editor/playwright.config.ts --workers=1 --reporter=line`.

## Tasks

### T1 — Server action
- [x] `photo-adjust.action.ts`: subject `home | face`; vision call returns `{x,y}` in 0–1; refusals for fabrication requests.
**Effort:** S
### T2 — Client
- [x] `v3PhotoAdjust.ts` (light patches, focal-point → crop); `menus/photo.ts` (Framing, Light, guard copy).
**Effort:** M
### T3 — Verify
- [x] TC-01…05.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/assistant/actions/photo-adjust.action.ts` | T1 | replace stub |
| `client/src/lib/v3PhotoAdjust.ts` | T2 | new |
| `client/src/components/editor/v3/assistant/quick-edit/menus/photo.ts` | T2 | replace stub |
| `api/tests/assistant/photo-adjust.action.spec.ts` | T3 | new |
| `client/src/lib/__tests__/v3PhotoAdjust.spec.ts` | T3 | new |
| `e2e/editor/v3-quick-edit-photo.spec.ts` | T3 | new |
| `shared/assistant.ts` | T1 | photo-adjust args: subject, imageUrl (approved 2026-12-01) |
| `api/src/modules/assistant/assistant-llm.service.ts` | T1 | add a vision call (image URL + prompt → JSON) with the same tier routing, 8k prompt budget, output cap and timeout signal (approved 2026-12-01) |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T2 | show Light/Framing for linked images; listing-photo guard copy (approved 2026-12-02) |
| `client/src/components/editor/v3/assistant/__tests__/QuickEditPhoto.spec.tsx` | T3 | new (menu half + integration) |
| `client/src/components/editor/v3/assistant/__tests__/QuickEdit.spec.tsx` | T3 | retire the stub-era empty Photo menu assertion (orchestrator, 2026-12-02) |
| `client/src/components/canvas/ImageElement.tsx` | T2 | distinct keys on cropped/plain `<img>` so Undo restores identical DOM (TC-05, approved 2026-12-02) |
| `client/src/components/editor/v3/V3LayerPreview.tsx` | T2 | layer preview sizes a cropped photo from its natural size, no max-width cap (manual-test fix, PR #107, 2026-12-02) |
| `e2e/editor/v3-canvas-geometry.spec.ts` | T2 | real-browser regressions: element position (US-EDIT-046 wrapper) and Re-centre crop fills and centres its frame (PR #107, 2026-12-02) |
| `client/src/hooks/useV3ListingWorkflow.ts` | T2 | replacing an image source clears its Re-centre crop and AI source (Codex verify, PR #108, 2026-12-03) |
| `client/src/hooks/__tests__/useV3ListingWorkflow.spec.ts` | T2 | photo-replace clears crop/AI source; useLinked restores the linked source (PR #108) |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/assistant/photo-adjust.action.spec.ts
npx vitest run client/src/lib/__tests__/v3PhotoAdjust.spec.ts
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not generate or alter pixels.** Corrections are filters and crops; image models are Wave 3.
- **Do not send data: URLs to the API.** The JSON body limit is 100 kB.

*Tasks created: 2026-12-01*

## Wave B completion — 2026-12-01

- [x] T1: server action, shared subject/imageUrl arguments and capped, cancellable vision call.
- [x] T2 (pure helper portion): `v3PhotoAdjust.ts` light patches and focal-point crop conversion.
- [x] T3 (unit portion): existing action/helper contracts plus provider routing, budget, timeout/cancellation and icon tests.
- [x] T2 menu integration / preview / Keep: completed 2026-12-02 after US-AI-015 merged.
- [x] T3 TC-01 Keep/Undo and TC-04 menu assertions, TC-05 E2E: deferred with the menu.

Verification evidence and cache-permission gate failures are recorded in STORY.md Implementation Update (log). Parent T2/T3 remain unchecked because their UI/E2E portions are deferred.
## Wave E implementation ? 2026-12-02

- T2 complete: Light/Framing menus, linked-image guard, local Light preview, HTTPS vision framing, crop preview and single-step Keep/Undo.
- T3 remains unchecked: focused photo unit contracts pass (38 tests), but the full unit suite conflicts with the out-of-scope empty-menu assertion in `QuickEdit.spec.tsx:379`; TC-05 could not start because Vite cannot write linked node_modules/.vite-temp (EPERM).
- Pre-flight Env/manual verification remains unchecked: no environment files read or created; no live provider calls.
