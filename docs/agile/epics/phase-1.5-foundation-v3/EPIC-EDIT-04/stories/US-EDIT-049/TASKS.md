---
title: Tasks — US-EDIT-049
type: tasks
tags: [orion, quick-edit]
updated: 2026-12-01
---

# Tasks — US-EDIT-049

> **Story:** [US-EDIT-049](./STORY.md) · **Branch:** `feat/edit/us-edit-049-fit-to-box` · **PR:** #_____
> **PR scope:** Fill the Fit menu stub with a pure fit function.

> **Wave B scope (2026-12-01): implement the pure `client/src/lib/v3FitText.ts` (+ `v3FitText.spec.ts`) ONLY.** Do NOT create `quick-edit/menus/fit.ts`: that stub is created by US-AI-015; the menu resumes after 015 merges.


- [ ] **Brain** — spec §4 call 3.
- [ ] **Muscle** — US-AI-015 merged; Quick edit opens on a text element.
- [ ] **Map** — locate the renderer's wrap/measure function in `canvasUtils.ts` / `shapeRenderers.ts`.
- [ ] **Env** — Vite only.

## Tasks

### T1 — Fit function + menu
- [ ] `v3FitText.ts` (binary search over integer sizes using the renderer's measure); `menus/fit.ts` entry.
**Effort:** S
### T2 — Verify
- [ ] TC-01…04.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `client/src/lib/v3FitText.ts` | T1 | new |
| `client/src/components/editor/v3/assistant/quick-edit/menus/fit.ts` | T1 | replace stub |
| `client/src/lib/__tests__/v3FitText.spec.ts` | T2 | new |
| `e2e/editor/v3-quick-edit-fit.spec.ts` | T2 | new |
| `client/src/lib/canvasExport.ts` | T1 | extract + export the renderer's text-height measure for reuse (AC4, approved 2026-12-01) |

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
