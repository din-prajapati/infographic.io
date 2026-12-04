---
title: Tasks — US-EDIT-057
type: tasks
tags: [orion, ai-assistant, quick-edit, preview]
updated: 2026-12-04
---

# Tasks — US-EDIT-057

> **Story:** [US-EDIT-057](./STORY.md) · **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
> **PR scope:** Floating preview bar replaces the Quick edit result box; keys ← → ⏎ Esc B; next action / click away keeps.

## Four-Pillars Pre-flight

- [x] **Brain** — board C2-2.
- [x] **Muscle** — Gate 1 and mocked editor e2e green after US-EDIT-056.
- [x] **Map** — files below.
- [x] **Env** — Node only; no server change.

## Tasks

### T1 — Preview bar
- [x] `quick-edit/PreviewBar.tsx`: bar with running, result, error and notice states.
- [x] `QuickEdit.tsx`: use the bar; keys ← → ⏎ B; keep on next action and click away; Enter in the describe box keeps.
- [x] CSS.
**Effort:** M

### T2 — Tests and gates
- [ ] Unit: new `PreviewBar.spec.tsx`; Quick edit specs read the bar instead of the result card.
- [ ] e2e: quick-edit text / fit / photo, canvas geometry.
- [ ] Gate 1; mocked editor e2e.
**Effort:** M

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `client/src/components/editor/v3/assistant/quick-edit/PreviewBar.tsx` | T1 | new |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T1 | rework |
| `client/src/components/editor/v3/assistant/quick-edit/v3-quick-edit.css` | T1 | extend |
| `client/src/lib/v3ElementEditing.ts` | T1 | `allowUnselected` option for keep-on-click-away |
| `client/src/components/editor/v3/assistant/__tests__/*` | T2 | update / new |
| `e2e/editor/v3-quick-edit-*.spec.ts`, `e2e/editor/v3-canvas-geometry.spec.ts` | T2 | update |

## Test Commands

```bash
npm run check && npm run test:unit
npx vitest run client/src/components/editor/v3
npx playwright test -c e2e/mocked.config.ts e2e/editor --trace off
```
