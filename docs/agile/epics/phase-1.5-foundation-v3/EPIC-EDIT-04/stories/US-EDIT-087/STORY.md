---
title: Story Card — US-EDIT-087
type: story
tags: [orion, story, editor]
updated: 2026-12-29
---

# Story Card — US-EDIT-087 — The text toolbar keeps clear of nearby text, and opening the Assistant keeps the zoom

> **Status:** ✅ Done — merged into `main` on 2026-12-30 in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (milestone M-EDIT-18, rebase-and-merge).
> **Closed:** 2026-12-30
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-18](../../milestones/M-EDIT-18-check-before-you-send.md) · **Size:** S · **Estimate:** 2 h · **Created:** 2026-12-29

---

## Story

*As an* agent editing a design
*I want* the floating toolbar not to cover the text next to the one I edit, and my zoom to stay when I open the Assistant
*So that* I can see what I am working on.

---

## Context

- **QA-05 (P3):** While the headline is edited at 36%, the floating toolbar (Design / AI / Fit to box / Describe a change) covers the project name above it. `V3ElementToolbar.tsx:338` always places it above the element when there is room, without looking at other elements.
- **QA-06 (P3):** Opening the Assistant resets the zoom from 36% to 16%. `V3Canvas.tsx:68–71` calls `fitCanvasZoomToViewport` on every viewport resize, and opening the Assistant narrows the viewport.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When the toolbar is placed for a selected element, it picks above or below the element, whichever covers fewer other visible elements on screen. When both are equal, it keeps above. It still stays inside the canvas viewport as today.
- [x] **AC2 [edge-case]:** When both places cover other elements by the same amount, it goes above as today. The toolbar never covers the selected element itself.
- [x] **AC3 [happy-path]:** When the user has changed the zoom (buttons, menu, keyboard or pinch) and then opens or closes the Assistant, the Fields panel or a side panel, the zoom stays at the user's value.
- [x] **AC4 [edge-case]:** When the user has not changed the zoom since the last fit, a viewport resize fits the canvas again as today. Fit to Screen, Shift+1, a new canvas size and leaving Preview always fit, and they clear the user's zoom.
- [x] **AC5 [error-path]:** When the viewport or an element cannot be measured (zero size, hidden or detached), the zoom is left as it is and the toolbar goes above as today. Nothing throws.

---

## Out of Scope

- A new toolbar layout or docking the toolbar in a fixed bar.
- Remembering zoom between sessions.

---

## Engineering / PR

- **Files:** `client/src/components/editor/v3/V3ElementToolbar.tsx`, `client/src/components/editor/v3/V3Canvas.tsx`, `client/src/lib/canvasState.ts` (fit), `client/src/hooks/useCanvasStore.ts` (where `setZoom` lives, TBC), `client/src/hooks/useV3EditorShortcuts.ts`.
- **Branch:** `feat/edit/m-18-check-before-you-send`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-087-01 | Unit | P1 | A text right above the selected headline → toolbar placed below | ✅ | unit, 2026-12-29 |
| TC-EDIT-087-02 | Unit | P1 | Nothing above → toolbar above as today; both sides equal → above | ✅ | unit, 2026-12-29 |
| TC-EDIT-087-03 | Unit | P1 | Zoom set to 36%, viewport narrows → zoom stays 36% | ✅ | unit, 2026-12-29 |
| TC-EDIT-087-04 | Unit | P1 | No manual zoom, viewport narrows → fits again; Fit to Screen after manual zoom → fits and later resizes fit | ✅ | unit, 2026-12-29 |
| TC-EDIT-087-05 | Unit | P1 | Viewport of zero size, or an element with no box → zoom unchanged, toolbar above, no error | ✅ | unit, 2026-12-29 |

---

## AI Implementation Prompt

```text
Story US-EDIT-087. Read the M-EDIT-18 milestone, this STORY.md and TASKS.md, V3ElementToolbar.tsx (position effect
near line 338), V3Canvas.tsx (fit effect near line 68), canvasState.ts (fitCanvasZoomToViewport) and the zoom setters.
Gate 1: npm run check + npm run test:unit.
```

## Final closeout — 2026-12-30

- [x] All acceptance criteria pass; every test case in the table above is ✅ (unit, 2026-12-29/30).
- [x] Walked on localhost: toolbar goes below; a set zoom (45%) survives the Assistant closing and reopening (walk fix in #138); Fit still clears it.
- [x] Gate 1 green on the merged head `64eb0316` (pre-push: API 2746, client 2057 passed / 1 skipped) and in CI (Gate 1, Build & Unit Tests, Prisma migrations, Scope).
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main` at `f6302eef` with owner authorization (2026-12-30).
- Production promotion is not part of this closeout; staging deploys from `main`.
