---
title: Tasks — US-EDIT-049
type: tasks
tags: [orion, quick-edit]
updated: 2026-12-01
---

# Tasks — US-EDIT-049

> **Story:** [US-EDIT-049](./STORY.md) · **Branch:** `feat/edit/us-edit-049-fit-to-box` · **PR:** #_____
> **PR scope:** Fill the Fit menu stub with a pure fit function.

> **Wave E (2026-12-02): the pure half is done; implement the rest now** — US-AI-015 merged, so replace the `quick-edit/menus/fit.ts` stub and finish the remaining ACs + E2E.


- [x] **Brain** — spec §4 call 3.
- [x] **Muscle** — US-AI-015 merged; Quick edit opens on a text element.
- [x] **Map** — locate the renderer's wrap/measure function in `canvasUtils.ts` / `shapeRenderers.ts`.
- [x] **Env** — Vite only.

## Tasks

### T1 — Fit function + menu
- [x] `v3FitText.ts`: binary search over integer sizes using the shared renderer measurement (Wave B).
- [x] `menus/fit.ts` entry: implemented Wave E with local preview/Keep, linked text and renderer-measured variant overflow notes. Full gate blocked by the conflicting out-of-map legacy registry test (see STORY.md log).
**Effort:** S
### T2 — Verify
- [x] Pure-function verification: TC-01, TC-02, TC-03, TC-05 and linked-fact size-only behavior; 25 tests pass.
- [x] TC-04 menu / Keep / Undo E2E: deferred until US-AI-015 merges, per Wave B scope.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `client/src/lib/v3FitText.ts` | T1 | new |
| `client/src/components/editor/v3/assistant/quick-edit/menus/fit.ts` | T1 | replace stub |
| `client/src/lib/__tests__/v3FitText.spec.ts` | T2 | new |
| `e2e/editor/v3-quick-edit-fit.spec.ts` | T2 | new |
| `client/src/lib/canvasExport.ts` | T1 | extract + export the renderer's text-height measure for reuse (AC4, approved 2026-12-01) |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T1 | overflow note on variants using the shared measure (AC7, after US-AI-015 merges) |
| `client/src/components/editor/v3/assistant/__tests__/QuickEditFit.spec.tsx` | T2 | new (menu half + integration) |
| `client/src/components/editor/v3/assistant/__tests__/QuickEdit.spec.tsx` | T2 | retire the stub-era empty Fit menu assertion (orchestrator, 2026-12-02) |

## Test Commands

```bash
npm run check && npm run test:unit
npx vitest run client/src/lib/__tests__/v3FitText.spec.ts
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not write a second text-wrapping algorithm.** Preview and export would disagree.
- **Do not call the server.** This is a free, instant, rule-based action.

*Tasks created: 2026-12-01*
