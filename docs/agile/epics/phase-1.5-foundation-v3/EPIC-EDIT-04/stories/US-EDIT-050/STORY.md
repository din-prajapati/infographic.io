---
title: Story Card — US-EDIT-050
type: story
tags: [orion, story, phase-1.5, quick-edit, photo]
updated: 2026-12-07
---

# Story Card — US-EDIT-050 — Quick edit for photos: re-centre, brighten, warmer tone (free)

> **Status:** ✅ Done — merged to the milestone in [PR #105](https://github.com/din-prajapati/infographic.io/pull/105), to `main` in [PR #110](https://github.com/din-prajapati/infographic.io/pull/110) on 2026-12-03 (reconciled 2026-12-07).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** M
> **Depends on:** US-EDIT-045 (stub `photo-adjust.action.ts`), US-AI-015 (stub `menus/photo.ts`)
> **Author / reviewer:** Codex / Claude Opus
> **Created:** 2026-12-01 | **Closed:** —
> **Source:** [Spec 2026-11-15 §3.2, §4 calls 5–6, §6 tier "Corrections"](../../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) · mockup v4 scene 10

---

## Story

*As* an agent whose listing photo is off-centre or dull
*I want* Quick edit to re-frame it on the home and lift the light
*So that* the poster looks professional without a photo editor, and the property still looks exactly as it is

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** **Light** — On an image element, Quick edit shows **Light › Brighten** and **Light › Warmer tone** (Free, instant, no server call). Brighten previews `filters.brightness` +18 and `filters.saturation` +8 (clamped to existing limits); Warmer previews a warm `colorOverlay` at low opacity. Keep = one undo step.
- [x] **AC2 [happy-path]:** **Framing** — **Framing › Re-centre on the home** (photo) / **Re-centre on the face** (`agent.photo`) calls `photo-adjust`; a vision model returns a focal point as fractions (0–1) of the image. The client converts it to the element's existing `crop` so the subject is centred at the current aspect ratio; preview, then Keep.
- [x] **AC3 [guard]:** The box for a listing photo states "Listing photo. I can re-frame it and adjust the light. I won't add, remove or re-angle anything." Typed requests to add/remove objects, change angle or stage furniture get the refusal, never an image-model call.
- [x] **AC4 [edge-case]:** The image goes to the vision model by URL (`aiSourceUrl` or an uploaded `https` src). A `data:` source is not sent (100 kB body limit); the menu explains "Re-centre needs the photo uploaded" and Light still works.
- [x] **AC5 [error-path]:** A focal point outside 0–1, or a model failure → "Couldn't find the subject"; nothing previews.

---

## Out of Scope

- Paid photo actions: Upscale, Remove background, Day-to-dusk, Clearer sky (Wave 3: needs a vendor and owner decisions)
- Straighten / rotate; new uploads; icon (SVG) elements

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-050-quick-edit-photo` · **PR:** #_____
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-050 — Quick edit photo: Light (client filters) + Framing (vision focal point → crop)
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-050/.
VERIFIED CONTEXT (2026-12-01):
- ImageElement (client/src/lib/canvasTypes.ts:106-150): filters {brightness, contrast, saturation},
  colorOverlay {color, opacity} | null, crop (original-image pixel coords), aiSourceUrl, objectFit, icon.
- Helpers: client/src/lib/v3ElementEditing.ts; patch limits: isValidElementPatch in useV3ElementPreview.ts.
- Vision: Gemini 2.5 Flash accepts image input; route via assistant-llm.service (tier routing).
Rules: touch only mapped files; skip icon elements; gates; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-050-01 | Unit | P0 | Brighten/Warmer patches valid and clamped; Keep → Undo restores | 🔲 | |
| TC-EDIT-050-02 | Unit | P0 | Focal point (0.7, 0.4) → crop centres it at element aspect, inside image bounds | 🔲 | |
| TC-EDIT-050-03 | Unit | P0 | "remove the car" → refusal; no model call | 🔲 | |
| TC-EDIT-050-04 | Unit | P1 | data: src → Re-centre explains upload needed; Light still offered | 🔲 | |
| TC-EDIT-050-05 | E2E | P1 | Photo → Quick edit → Re-centre (mocked focal point) → Keep | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 + editor E2E · reviewed by Claude Opus · squash-merged

---

*Story hardened: 2026-12-01*

## Implementation Update (log)

- **2026-12-02 — Opus review fixes:** `focalPointToCrop` now keeps at least 60% of the maximum crop (no extreme zoom, no edge discontinuity); a failed Re-centre shows "Try again" and photo ResultCard Retry re-runs without closing Quick edit.
- **2026-12-02 — Undo investigation (scope blocked):** Traced QuickEdit -> previewElementPatch -> V3Canvas -> ImageElement, and Keep -> commitElementPatch -> updateElement -> history. Keep already saves the complete prior element in one history step. The cropped/uncropped `<img>` branches in `client/src/components/canvas/ImageElement.tsx:200-225` remove and re-add `class`; a React DOM/JSDOM transition reproduction restored identical styles but moved the class attribute after draggable, making `innerHTML` unequal. A renderer fix requires that file, which is outside the File -> Task Map. Stopped without changing implementation or tests; request approval to include that file. T3 remains incomplete.
- Verification for this investigation (NODE_OPTIONS=`--preserve-symlinks --preserve-symlinks-main`): `npm run check` exited 1 with `TS5033` / `EPERM` writing linked `node_modules/typescript/tsbuildinfo`; API type check was not reached. `npm run test:unit` reported `Test Files 79 passed (79)` / `Tests 1241 passed (1241)` for backend, then an unhandled `EPERM` writing `api/node_modules/.vite/vitest/results.json`; the process remained open and client phase did not start. This is not a passing full gate. Focused cache-free client photo verification exited 0: `Test Files 2 passed (2)` / `Tests 38 passed (38)`.
- Exact requested photo Playwright command (without the Unix timeout wrapper on Windows) exited 1 before tests: Vite could not write linked `node_modules/.vite-temp/vite.config.ts.timestamp-*.mjs` (`EPERM`); zero E2E tests ran. Gate 2 visual verification remains pending because startup failed; Gate 3 CSS-token and Gate 4 backend checks are not applicable to this investigation (no CSS or backend changes). No environment files read/created, commits, pushes, PRs, or out-of-scope source edits.

- **2026-12-01 — Wave B:** Implemented T1 and the pure T2 helpers only, per the Wave B scope. `photo-adjust` validates home/face and HTTPS URLs, refuses fabrication before provider calls, returns validated fractional focal points, and reports "Couldn't find the subject" without a result on model/validation failure. Vision uses existing tier routing, an 8k prompt budget, 300-token JSON output, cancellation and a 30-second timeout. Pure helpers implement relative/clamped Brighten, low-opacity Warmer, SVG-icon exclusion and bounded focal-centred crops.
- Existing story tests were preserved; added provider-boundary routing/budget/cancellation/timeout tests and icon exclusion coverage. Backend output: `Test Files 77 passed (77)` / `Tests 1176 passed (1176)` with `npm run test:unit:backend -- --no-cache`. Client output: `Test Files 83 passed (83)` / `Tests 1029 passed | 1 skipped (1030)` with `npm run test:unit:client -- --no-cache`; the skipped test is pre-existing.
- Required gates: the first `npm run check` exited 0; the final rerun failed with `TS5033` / `EPERM` writing linked `node_modules/typescript/tsbuildinfo`. `npm run test:unit` reported all 1176 backend tests passed, then hit `EPERM` writing linked `api/node_modules/.vite/vitest/results.json`, preventing its client phase. Cache-free verification is recorded separately; the exact final gate commands are not claimed green. Node symlink-preservation options were needed to launch the installed npm under this sandbox.
- AC5 is covered. AC1–AC4 remain partially implemented until US-AI-015 menu integration: no menu, preview/Keep/Undo integration or E2E was changed. Gate 2/3 and TC-05 are deferred with that UI scope; live API smoke/integration was not run because no environment files are permitted. No commits, pushes or PR were made.
- Cache-free type verification: `node --preserve-symlinks --preserve-symlinks-main node_modules/typescript/bin/tsc --incremental false` and the same compiler with `--noEmit -p api/tsconfig.json --incremental false` both exited 0: `Non-incremental type checks: client=0 api=0`. `git diff --check` exited 0.

- **2026-12-02 ? Wave E:** Completed the photo menu and QuickEdit integration within the approved file map. Linked photos retain Light/Framing and the exact listing guard; agent.photo targets the face. Brighten/Warmer preview locally with no request, Keep commits one undo step, Escape discards. Re-centre uses a credential-free HTTPS aiSourceUrl/src, reads original dimensions, converts validated focal points to crop, and handles model/image/timeout failures without a preview. Typed photo requests stay in the correction flow; scene fabrication is refused locally before any model call. Icon images get no photo menus.
- Runtime trace: V3ElementToolbar imports QuickEdit, which consumes menus/index ? menus/photo; photo SSE results use assistantAdapter, previewElementPatch and commitElementPatch. Existing server action/shared schema accept elementId, subject and imageUrl. Existing photo tests were preserved unchanged.
- Required gates: `npm run check` exited **0** (`tsc && npm run check:api`, then `tsc --noEmit -p api/tsconfig.json`; no diagnostics). `npm run test:unit` exited **1**: client `Test Files 1 failed | 92 passed (93)` / `Tests 1 failed | 1197 passed | 1 skipped (1199)`. The sole failure is `client/src/components/editor/v3/assistant/__tests__/QuickEdit.spec.tsx:379`, which asserts PHOTO_MENUS must equal an empty array, conflicting with this story's required Light/Framing menu. This file is outside the permitted map; stopped without editing or weakening the test. Backend phase completed sufficiently to launch the client phase; its summary was truncated, so no backend count is claimed.
- Focused cache-free verification: `node ../node_modules/vitest/vitest.mjs run src/components/editor/v3/assistant/__tests__/QuickEditPhoto.spec.tsx src/lib/__tests__/v3PhotoAdjust.spec.ts --no-cache --reporter=dot` (client cwd; NODE_OPTIONS preserves symlinks) exited **0**: `Test Files 2 passed (2)` / `Tests 38 passed (38)` (19 component and 19 helper contracts).
- TC-05 attempted with `npx playwright test -c e2e/mocked.config.ts editor/v3-quick-edit-photo.spec.ts`: startup failed with EPERM resolving the installed CLI. Direct CLI retry with symlink-preservation reached Vite, then failed with EPERM writing `node_modules/.vite-temp/vite.config.ts.timestamp-*.mjs`; **no E2E tests ran**. Gate 2 manual visual QA remains pending for the same startup limitation; Gate 3 CSS-token checks are not applicable (no CSS/token changes); Gate 4 live API/integration is not applicable (backend unchanged). No .env files read/created, commits, pushes, PRs, replay records or out-of-scope edits. Story DoD and T3 remain incomplete pending resolution of the conflicting legacy test and E2E verification.

## Orchestrator verification — 2026-12-02

- TC-05 root cause (Codex investigation): cropped and plain `<img>` branches shared one DOM node, so Undo restored the element but reordered attributes. Fix: distinct `key`s in `ImageElement.tsx` (approved map row).
- Gates (orchestrator, outside the Codex sandbox, which hit EPERM on linked node_modules): `npm run check` exit 0; client unit **1197 passed / 1 skipped**; backend 1241 (Codex run); E2E `v3-quick-edit-photo` **2/2**.

- 2026-12-07 — Reconciled: merged in PR #105 (milestone branch) and PR #110 (`main`, 2026-12-03).
