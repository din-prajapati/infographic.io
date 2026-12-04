---
title: Tasks — US-EDIT-056
type: tasks
tags: [orion, ai-assistant, quick-edit, toolbar]
updated: 2026-12-04
---

# Tasks — US-EDIT-056

> **Story:** [US-EDIT-056](./STORY.md) · **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
> **PR scope:** Toolbar mode switch; AI bar with top actions, Again, describe box and ⋯ list; popover and split button removed.

## Four-Pillars Pre-flight

- [x] **Brain** — board C2-1; decisions of 2026-12-04 (one toolbar, last-used mode, `/` and Esc).
- [x] **Muscle** — Gate 1 green after US-EDIT-055.
- [x] **Map** — files below.
- [x] **Env** — Node only; no server change.

## Tasks

### T1 — Toolbar mode and AI bar
- [x] `toolbarMode.ts`: last-used mode, persisted best effort.
- [x] `quick-edit/aiActions.ts`: top actions per element (pure).
- [x] `QuickEdit.tsx`: `view="bar"` (chips, Again, describe, ⋯) and `view="headless"`; the result box shows results only; split button and caret menu removed.
- [x] `V3ElementToolbar.tsx`: radiogroup, AI bar in place of the formatting groups, `/` and Esc.
- [x] CSS.
**Effort:** M

### T2 — Tests and gates
- [ ] Unit: toolbar mode, top actions, keyboard; Quick edit specs' helpers moved to AI mode.
- [ ] e2e: quick-edit text / fit / photo, element toolbars, canvas geometry.
- [ ] Gate 1.
**Effort:** M

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `client/src/components/editor/v3/assistant/quick-edit/toolbarMode.ts` | T1 | new |
| `client/src/components/editor/v3/assistant/quick-edit/aiActions.ts` | T1 | new |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T1 | rework |
| `client/src/components/editor/v3/assistant/quick-edit/v3-quick-edit.css` | T1 | extend |
| `client/src/components/editor/v3/V3ElementToolbar.tsx` | T1 | extend |
| `client/src/components/editor/v3/assistant/__tests__/QuickEdit*.spec.tsx`, new `ToolbarMode.spec.tsx` | T2 | update / new |
| `e2e/editor/v3-quick-edit-*.spec.ts`, `e2e/editor/v3-canvas-geometry.spec.ts`, `e2e/editor/v3-element-toolbars.spec.ts` | T2 | update |

## Test Commands

```bash
npm run check && npm run test:unit
npx vitest run client/src/components/editor/v3
npx playwright test -c <local chromium config> e2e/editor/v3-quick-edit-text.spec.ts e2e/editor/v3-quick-edit-fit.spec.ts e2e/editor/v3-quick-edit-photo.spec.ts e2e/editor/v3-element-toolbars.spec.ts e2e/editor/v3-canvas-geometry.spec.ts --workers=2 --trace off
```
