---
title: Tasks — US-EDIT-046
type: tasks
tags: [orion, ai-assistant, frontend, canvas]
updated: 2026-12-01
---

# Tasks — US-EDIT-046

> **Story:** [US-EDIT-046](./STORY.md) — Result card and canvas preview
> **Branch:** `feat/edit/us-edit-046-result-preview` · **PR:** #_____
> **PR scope:** A design-level preview store, a Keep/Discard transaction, the shared ResultCard, and the canvas overlay.

---

## Four-Pillars Pre-flight

- [ ] **Brain** — UX spec §5.10 (review and acceptance transaction) and §7 rows Preview / Stale / Applying / Applied.
- [ ] **Muscle** — run `npm run test:module -- editor` once to know the baseline (1 known flaky responsive case).
- [ ] **Map** — read `useV3ElementPreview.ts`, `useCanvasStore.ts:162-270`, `V3Canvas.tsx:15-90`.
- [ ] **Env** — Vite only; no backend needed.

---

## Tasks

### T1 — Preview store + transaction
- [ ] `useV3DesignPreview.ts`: `{candidate, variantIndex, baseRevision, stale}`; `startPreview`, `pickVariant`, `discard`, mark stale on any committed-store change after start.
- [ ] `v3AssistantApply.ts`: `keepCandidate()` → `pushToHistory()` + one write; full-design and patch shapes; skipped-patch report.
**Effort:** M

### T2 — Canvas overlay
- [ ] `V3Canvas.tsx`: when a design preview is active, render the candidate instead of committed elements, block editing gestures, show the caption.
**Effort:** S

### T3 — ResultCard
- [ ] `ResultCard.tsx` + `v3-assistant-result.css` (tokens only). Props are plain data: `{title, variants:{name, thumbnail?}[], changed, notTouched, assumed?, costLabel?, steps, stale, onPick, onKeep, onDiscard, onRetry}`.
**Effort:** M

### T4 — Verify
- [ ] Unit + component specs TC-01…07.
**Effort:** S

---

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `client/src/hooks/useV3DesignPreview.ts` | T1 | new |
| `client/src/lib/v3AssistantApply.ts` | T1 | new |
| `client/src/components/editor/v3/V3Canvas.tsx` | T2 | render preview |
| `client/src/components/editor/v3/assistant/ResultCard.tsx` | T3 | new |
| `client/src/components/editor/v3/assistant/v3-assistant-result.css` | T3 | new |
| `client/src/lib/__tests__/v3AssistantApply.spec.ts` | T4 | new |
| `client/src/components/editor/v3/__tests__/ResultCard.spec.tsx` | T4 | new |

---

## Test Commands

```bash
npm run check
npm run test:unit
npx vitest run client/src/lib/__tests__/v3AssistantApply.spec.ts client/src/components/editor/v3/__tests__/ResultCard.spec.tsx
npm run test:module -- editor --e2e
```

---

## Anti-patterns for this story

- **Do not write to `useCanvasStore` during preview.** Autosave reads it; a preview that touches it is a silent save.
- **Do not push history per variant switch.** Only Keep creates a history entry.
- **Do not hard-code colours.** Every colour is a `--v3-*` token, or dark mode breaks.

---

*Tasks created: 2026-12-01*
