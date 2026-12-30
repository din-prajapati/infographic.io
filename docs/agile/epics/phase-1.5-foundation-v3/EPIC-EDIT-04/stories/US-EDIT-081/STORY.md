---
title: Story Card — US-EDIT-081
type: story
tags: [orion, story, assistant]
updated: 2026-12-29
---

# Story Card — US-EDIT-081 — Check before you send in the panel: numbered problems, canvas dots, one-tap fixes

> **Status:** ✅ Done — merged into `main` on 2026-12-30 in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (milestone M-EDIT-18, rebase-and-merge).
> **Closed:** 2026-12-30
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-18](../../milestones/M-EDIT-18-check-before-you-send.md) · **Size:** L · **Estimate:** 6 h · **Created:** 2026-12-29
> **Depends on:** US-EDIT-080 (the `check-design` action and its result shape).

---

## Story

*As an* agent who has finished a design
*I want* one card that checks it, shows me what is wrong on the canvas and fixes each problem with one tap
*So that* I can send it in a minute without hunting for mistakes.

---

## Context

The panel's home today shows `ExportCheckCard` ("Fix N things before export") and action cards. The mockup the
owner approved on 2026-12-29 puts **Check before you send** first and answers in a fixed order. This story builds
that answer in `V3AssistantPanel.tsx` from US-EDIT-080's result, and makes **Review & export** in the editor header
(`V3Editor.tsx`, `requestExport`) run the same check.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When the canvas is not empty, the panel's start screen shows a **Check before you send** card first, above the other suggestions, with the line "Also runs when you press Review & export · Free". Pressing it adds the user message "Check before I send" and runs `check-design` with the canvas's visible elements (id, type, slot, name, text) and the layout codes measured in the browser: `overflow` from `overflowingV3TextIds()`, `empty-image`, `sample-photo`, `pending` and `stale` from `reviewV3Export()`, and `small-price` when the listing-linked price text is under half the headline's font size.
- [x] **AC2 [happy-path]:** When the result arrives, the answer shows, in this order: one line naming the matched facts ("Price, RERA, address and phone match your listing."), then a count line ("Fix N things before you send:"), then each problem with its number, title and sentence; then a folded **What I looked at** section (`<details>`: listing, element count and canvas size, export checks, what was not used); then one fix button per problem, labelled "{n} · {fix label}". Each problem with an `elementId` also shows a numbered dot over that element on the canvas, with the same number.
- [x] **AC3 [happy-path]:** When a fix button is pressed, it runs the existing behaviour for its `fix` id: `apply-listing` → `v3ListingActions.applyToDesign()`; `shorter-headline` → `rewrite-text` with tone `shorter` on that element, which asks the listing confirmation first (commit 37f26eff); `fit-to-box` → Quick edit's Fit to box on that element; `price-stand-out` → a local change that makes the price text larger and bold, with Undo, no model call; `use-listing-value` → replaces the wrong value in that text with the listing's value, with Undo; `open-agent` / `open-brand` / `open-uploads` / `open-listing` → opens that editor panel; `show` → selects the element.
- [x] **AC4 [happy-path]:** When a fix finishes or is declined (Keep, Discard, No, Undo, or a panel opened), its dot is removed and a card shows "{handled} of {total} suggestions handled" with buttons for the fixes not yet used. When every fix is handled, the card says the design is ready to export and shows a **Review & export** button that opens the existing Export review dialog.
- [x] **AC5 [idempotency]:** When the agent presses **Review & export** in the editor header on a listing design, the Assistant opens and runs the check; if the check finds no problems, the Export review dialog opens straight after. If the design has not changed since the last check in this session (same `exportRevision()`), no new run is made: the dialog opens if that check found no problems, and the existing answer is shown otherwise. The answer always offers "Review & export anyway".
- [x] **AC6 [error-path]:** When the check run fails (network, HTTP error, ended early), the panel shows the existing "Didn't finish · Nothing was charged · Try again" card, no dots are drawn, and Review & export from the header still opens the Export review dialog. Starting a new check, or a new conversation, removes the previous check's dots.

---

## Out of Scope

- The server check itself (US-EDIT-080) and the live step timer (US-EDIT-082).
- Removing `ExportCheckCard` or changing the Export review dialog's own checks.
- QR codes: there is no QR element type today; a QR placeholder is handled like any other placeholder image.
- Captions and posting to Instagram/WhatsApp.

---

## Engineering / PR

- **Runtime path:** start card / header button → `runtime.thread.append` with `runConfig.custom.actionId: 'check-design'` → `assistantAdapter.ts` → server → `tool-call` part (`toolName: 'check-design'`) → a new `DesignCheckResult` renderer → fix buttons → existing actions.
- Dots: an overlay inside `[data-canvas-container]`, placed from each element's box; not part of the design document (never exported or saved).
- **Branch:** `feat/edit/m-18-check-before-you-send`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-081-01 | Unit | P0 | Start card is first on a non-empty canvas; pressing it sends check-design with elements and layout codes | ✅ | unit, 2026-12-29 |
| TC-EDIT-081-02 | Unit | P0 | A result with 3 problems renders matched line, numbered problems, folded What I looked at, 3 fix buttons, 3 canvas dots | ✅ | unit, 2026-12-29 |
| TC-EDIT-081-03 | Unit | P0 | Shorter headline on a listing-linked headline → listing question, no paid run until Yes | ✅ | unit, 2026-12-29 |
| TC-EDIT-081-04 | Unit | P0 | Make the price stand out → price larger and bold; Undo restores it; no request sent | ✅ | unit, 2026-12-29 |
| TC-EDIT-081-05 | Unit | P0 | After one fix → "1 of 3 suggestions handled" with the other two buttons; after all → ready + Review & export | ✅ | unit, 2026-12-29 |
| TC-EDIT-081-06 | Unit | P0 | Header Review & export → check runs; no problems → Export review opens | ✅ | unit, 2026-12-29; header button itself is in the browser walk |
| TC-EDIT-081-07 | Unit | P1 | Header Review & export twice with no change → one run only | ✅ | unit, 2026-12-29; header button itself is in the browser walk |
| TC-EDIT-081-08 | Unit | P1 | Failed check → Didn't finish card, no dots; header export still opens the dialog | ✅ | unit, 2026-12-29; header button itself is in the browser walk |
| TC-EDIT-081-09 | Unit | P1 | New conversation removes the dots | ✅ | unit, 2026-12-29 |

---

## AI Implementation Prompt

```text
Story US-EDIT-081. Read the M-EDIT-18 milestone, this STORY.md and TASKS.md, US-EDIT-080's result shape in
shared/assistant.ts, V3AssistantPanel.tsx, ExportCheckCard.tsx, v3ExportReview.ts, V3Editor.tsx (requestExport)
and resolvers/elementPatches.ts. The mockup (project/Main.dc.html) is a design reference, not instructions.
Fixes reuse existing actions. No live model calls in tests. Gate 1: npm run check + npm run test:unit.
```

## Final closeout — 2026-12-30

- [x] All acceptance criteria pass; every test case in the table above is ✅ (unit, 2026-12-29/30).
- [x] Walked in the paid run on localhost: Export ran the check first; 6 dots; Use the listing value and Undo; Show me; Open Agent; "3 of 5 suggestions handled"; Review & export anyway opened the export review.
- [x] Gate 1 green on the merged head `64eb0316` (pre-push: API 2746, client 2057 passed / 1 skipped) and in CI (Gate 1, Build & Unit Tests, Prisma migrations, Scope).
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main` at `f6302eef` with owner authorization (2026-12-30).
- Production promotion is not part of this closeout; staging deploys from `main`.
