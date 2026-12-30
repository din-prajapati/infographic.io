---
title: Story Card — US-EDIT-085
type: story
tags: [orion, story, listing]
updated: 2026-12-29
---

# Story Card — US-EDIT-085 — Typing in a listing-linked text shows at once

> **Status:** ✅ Done — merged into `main` on 2026-12-30 in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (milestone M-EDIT-18, rebase-and-merge).
> **Closed:** 2026-12-30
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-18](../../milestones/M-EDIT-18-check-before-you-send.md) · **Size:** S · **Estimate:** 3 h · **Created:** 2026-12-29

---

## Story

*As an* agent editing a headline on the canvas
*I want* what I type to stay on the canvas, and to be told it also changes my listing
*So that* my edit never looks lost.

---

## Context

**QA-01 (P1):** On a linked text (headline linked to Listing → Headline), typing "Lake-view living in Powai" and clicking away puts the canvas back to the old text. `commitEdit` (`components/canvas/TextElement.tsx`) calls `stageV3LinkedTextEdit`, which only stages a pending listing change, then shows a toast "Listing change is pending. Apply listing updates to update artwork." The text appears only after **Apply to design**. Static texts update at once, so the two kinds behave differently.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When a linked text's edit is committed (blur or Enter), the canvas shows the typed text at once, and the listing field it is linked to is staged as a pending change, as today. The element stays linked, and is not counted as an override or detached.
- [x] **AC2 [happy-path]:** When that edit is committed, a toast reads "Also changed in Listing → Headline. Apply listing updates to use it on other designs.", naming the linked field. The old toast text "Listing change is pending. Apply listing updates to update artwork." no longer appears.
- [x] **AC3 [idempotency]:** When Apply listing runs after such an edit, the text keeps the typed value (the pending value is now applied), and the design check does not report it as "listing-updates" pending for that field.
- [x] **AC4 [rollback]:** When the user presses Undo after the edit, the canvas text returns to the earlier value, and the pending listing change made by that edit is cleared. Redo restores both.
- [x] **AC5 [error-path]:** When staging fails (a price that does not parse, or specs/facts/area/intent slots that are edited in Listing only), the canvas keeps the earlier text, the existing error toast is shown, and nothing is staged.

---

## Out of Scope

- Unlinking a text from its field from the canvas (the Listing panel's Detach stays the only way).
- Writing the listing record to the server on each keystroke.
- Changing how Apply listing works for other designs.

---

## Engineering / PR

- **Runtime path:** `TextElement.tsx` `commitEdit` → `stageV3LinkedTextEdit` (`useV3ListingWorkflow.ts:145`) → `v3ListingActions.setPending`. Undo: `useCanvasStore` history plus the listing store. Check how `useCanvasStore.subscribe` in `useV3ListingWorkflow.ts:172` reacts to a canvas edit on a linked element before choosing where the optimistic write happens.
- **Branch:** `feat/edit/m-18-check-before-you-send`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-085-01 | Unit | P0 | Commit "Lake-view living in Powai" on the linked headline → canvas shows it at once; pending headline equals it; still linked | ✅ | unit, 2026-12-29 |
| TC-EDIT-085-02 | Unit | P0 | Toast names Listing → Headline; old toast text never shown | ✅ | unit, 2026-12-29 |
| TC-EDIT-085-03 | Unit | P1 | Apply after the edit → text unchanged; check sends no `pending` code for it | ✅ | unit, 2026-12-29 |
| TC-EDIT-085-04 | Unit | P1 | Undo → old text and pending cleared; Redo → both back | ✅ | unit, 2026-12-29 |
| TC-EDIT-085-05 | Unit | P1 | "abc" on a linked price → canvas unchanged, error toast, nothing staged | ✅ | unit, 2026-12-29 |

---

## AI Implementation Prompt

```text
Story US-EDIT-085. Read the M-EDIT-18 milestone, this STORY.md and TASKS.md, TextElement.tsx (commitEdit),
useV3ListingWorkflow.ts (stageV3LinkedTextEdit, the canvas subscription, undo of listing changes). Gate 1:
npm run check + npm run test:unit.
```

## Final closeout — 2026-12-30

- [x] All acceptance criteria pass; every test case in the table above is ✅ (unit, 2026-12-29/30).
- [x] Walked on localhost: a linked edit shows at once, the toast names the Listing field, Undo/Redo restores pending.
- [x] Gate 1 green on the merged head `64eb0316` (pre-push: API 2746, client 2057 passed / 1 skipped) and in CI (Gate 1, Build & Unit Tests, Prisma migrations, Scope).
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main` at `f6302eef` with owner authorization (2026-12-30).
- Production promotion is not part of this closeout; staging deploys from `main`.
