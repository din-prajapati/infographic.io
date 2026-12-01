---
title: Tasks — US-AI-015
type: tasks
tags: [orion, ai-assistant, quick-edit]
updated: 2026-12-01
---

# Tasks — US-AI-015

> **Story:** [US-AI-015](./STORY.md) · **Branch:** `feat/edit/us-ai-015-quick-edit-text` · **PR:** #_____
> **PR scope:** Quick edit box + menu registry (with stubs for Fit and Photo), free text wording/language, linked-fact guard, hand-over.

## Four-Pillars Pre-flight

- [ ] **Brain** — spec §3.1–3.2; mockup v4 scenes 7, 8, 9, 13.
- [ ] **Muscle** — US-EDIT-023 and US-EDIT-046 merged into the milestone branch; panel opens locally.
- [ ] **Map** — `V3ElementToolbar.tsx` groups + overflow; `useV3ElementPreview.ts`; `useV3Assistant.ts`.
- [ ] **Env** — `npm run dev` for the action; Vite + mocked SSE for E2E.

## Tasks

### T1 — Server action
- [ ] `rewrite-text.action.ts`: target must be a free text element from the selection summary; modes shorter / premium / warmer / translate(lang) / free prompt; 3 variants via `assistant-llm.service`.
**Effort:** S
### T2 — Quick edit surface
- [ ] `QuickEdit.tsx` (box, input, Run + cost, menus, guard, inline ResultCard, hand-over), `v3-quick-edit.css`.
- [ ] `menus/index.ts` registry; `menus/text.ts`; stubs `menus/fit.ts` and `menus/photo.ts` exporting empty menus (owned later by US-EDIT-049 / 050).
- [ ] `V3ElementToolbar.tsx`: one new group with the Quick edit button.
**Effort:** M
### T3 — Verify
- [ ] TC-01…07.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/assistant/actions/rewrite-text.action.ts` | T1 | replace stub |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T2 | new |
| `client/src/components/editor/v3/assistant/quick-edit/v3-quick-edit.css` | T2 | new |
| `client/src/components/editor/v3/assistant/quick-edit/menus/index.ts` | T2 | new |
| `client/src/components/editor/v3/assistant/quick-edit/menus/text.ts` | T2 | new |
| `client/src/components/editor/v3/assistant/quick-edit/menus/fit.ts` | T2 | new stub |
| `client/src/components/editor/v3/assistant/quick-edit/menus/photo.ts` | T2 | new stub |
| `client/src/components/editor/v3/V3ElementToolbar.tsx` | T2 | add button group |
| `api/tests/assistant/rewrite-text.action.spec.ts` | T3 | new |
| `api/src/modules/assistant/assistant.service.ts` | T1 | narrow the listing-fact guard: styling-word exception (AC9) |
| `api/tests/assistant/assistant.service.spec.ts` | T3 | AC9 cases |
| `client/src/components/editor/v3/assistant/__tests__/QuickEdit.spec.tsx` | T3 | new |
| `e2e/editor/v3-quick-edit-text.spec.ts` | T3 | new |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/assistant/rewrite-text.action.spec.ts
npx vitest run client/src/components/editor/v3/__tests__/V3ElementToolbar.spec.tsx
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not offer wording on linked facts.** The listing is the source of truth.
- **Do not auto-run a hand-over.** The user presses Enter in the panel.
- **Do not reorder existing toolbar groups.** US-EDIT-033/039 tests pin their order and overflow.

*Tasks created: 2026-04-28 · re-scoped: 2026-12-01*
