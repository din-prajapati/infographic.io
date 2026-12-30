---
title: Story Card — US-EDIT-084
type: story
tags: [orion, story, listing, assistant]
updated: 2026-12-29
---

# Story Card — US-EDIT-084 — An applied listing leaves no sample text behind

> **Status:** ✅ Done — merged into `main` on 2026-12-30 in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (milestone M-EDIT-18, rebase-and-merge).
> **Closed:** 2026-12-30
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-18](../../milestones/M-EDIT-18-check-before-you-send.md) · **Size:** M · **Estimate:** 4 h · **Created:** 2026-12-29

---

## Story

*As an* agent who applied a listing to a template
*I want* every linked text to show my listing, never a placeholder or the template's sample claim, and to fit its box
*So that* I can export without a buyer seeing "Double click to edit" or "3 & 4 BHK" on my 3 BHK flat.

---

## Context

Browser QA 2026-12-29 on India Tower Story with the listing "Sunrise Residency":
- **QA-02 (P1):** The listing has no headline, so the headline slot resolves to `''`. `TextElement.tsx` then draws its own empty-text fallback "Double click to edit". The US-EDIT-080 check does not catch it: its placeholder patterns do not include that phrase, and the request leaves out empty text.
- **QA-03 (P2):** The template has an unlinked text "3 & 4 BHK SKY RESIDENCES". The US-EDIT-080 fact check compares price, RERA, address and phone, not bedrooms.
- **QA-04 (P2):** A longer real headline wraps to two lines and overlaps the BHK badge below. `fitTextToBox` (`client/src/lib/v3FitText.ts`) already exists for Quick edit's "Fit to box", but Apply listing does not use it.

**Overlap with US-TPL-011:** `api/scripts/data/premium-templates.data.ts` is being changed on `feat/tpl/us-tpl-011-4x5-rental-layouts`. This story changes **no template data**. All fixes are in code that works on any template. Binding the "3 & 4 BHK" text to bedrooms in the seed, and moving the badge, are left to a template story after US-TPL-011.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When a listing with no headline is applied, every text linked to `property.headline` shows a headline built in code from the listing facts. With beds, type and a locality: "3 BHK Apartment in Powai" (India) or "3-bed House in Austin" (other markets). With fewer facts it uses what is there: "Apartment in Powai", then the listing name, then the locality. A listing headline that has been typed is always used as typed. The fallback is never written back to the listing record.
- [x] **AC2 [edge-case]:** When a linked text resolves to empty after Apply (no fallback is possible), the canvas shows the text box empty while editing, and the export renders nothing for it. "Double click to edit" is never drawn into an exported image. The design check reports the box as a placeholder problem ("The headline is empty") with the Open Listing fix.
- [x] **AC3 [happy-path]:** When the design check (US-EDIT-080) runs, it also reports these as placeholders: text that reads "Double click to edit", "Click to edit", "Your text here" or "Add a heading" (any case); and any linked text sent empty.
- [x] **AC4 [happy-path]:** When the listing has a bedroom count and unlinked text on the design states a different count ("3 & 4 BHK", "4 BHK", "2-bed", "4 bedrooms"), the design check reports a wrong fact `beds`: "The design says 3 & 4 BHK, but your listing is a 3 BHK." The fix "Use the listing value" replaces only that phrase with the listing's count ("3 BHK" in India, "3-bed" elsewhere) as one undoable change. Text that matches the listing is counted in the matched line ("Bedrooms").
- [x] **AC5 [happy-path]:** When Apply listing writes a linked text that overflows its box, the text is shrunk with `fitTextToBox`, but never below 60% of its font size before Apply. Apply and the shrink are one undo step. Text still overflowing at 60% keeps its size and stays in the design check's overflow list.
- [x] **AC6 [error-path]:** When the fit measurement fails (`status: 'error'`) or the element is locked, Apply still succeeds, the element keeps its size, and the overflow is reported by the check as before.

---

## Out of Scope

- Any change to `api/scripts/data/premium-templates.data.ts` (binding the BHK text in the seed, moving the badge). This waits for a template story after US-TPL-011.
- AI-written headlines on Apply (a paid call). The fallback is built in code only.
- Moving or re-flowing other elements when a text grows.

---

## Engineering / PR

- **Runtime path:** Listing panel Apply → `v3ListingActions.applyToDesign()` (`useV3ListingWorkflow.ts`) → `applyListingSnapshot` → `resolveSlot` (`client/src/lib/v3ListingWorkflow.ts`) → `writeCanvas`. Empty-text drawing: `components/canvas/TextElement.tsx:227`. Export text: `client/src/lib/canvasExport.ts` (TBC).
- **Check:** `api/src/modules/assistant/design-check.ts` (placeholders, beds) and `client/src/components/editor/v3/assistant/designCheck.ts` (sends linked empty text).
- **Branch:** `feat/edit/m-18-check-before-you-send`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-084-01 | Unit | P0 | No headline, 3 beds, Apartment, Powai, IN → headline reads "3 BHK Apartment in Powai"; listing record unchanged | ✅ | unit, 2026-12-29 |
| TC-EDIT-084-02 | Unit | P0 | Typed headline → used as typed; US listing without beds → "House in Austin" | ✅ | unit, 2026-12-29 |
| TC-EDIT-084-03 | Unit | P0 | Empty linked text → export draws nothing; check reports "The headline is empty" with Open Listing | ✅ | unit, 2026-12-29; export draws stored content (canvasExport.ts:256), so empty text exports as nothing — not separately tested |
| TC-EDIT-084-04 | Unit | P0 | "Double click to edit" on the design → placeholder problem | ✅ | unit, 2026-12-29 |
| TC-EDIT-084-05 | Unit | P0 | "3 & 4 BHK SKY RESIDENCES" with a 3 BHK listing → wrong fact beds; fix gives "3 BHK SKY RESIDENCES"; Undo restores | ✅ | unit, 2026-12-29 |
| TC-EDIT-084-06 | Unit | P1 | "3 BHK" on a 3 BHK listing → no problem; Bedrooms in the matched line | ✅ | unit, 2026-12-29 |
| TC-EDIT-084-07 | Unit | P0 | Long headline overflows on Apply → shrunk to fit, not below 60%; one Undo restores the pre-Apply design | ✅ | unit, 2026-12-29 |
| TC-EDIT-084-08 | Unit | P1 | Fit measurement error or locked element → Apply succeeds, size kept, overflow still reported | ✅ | unit, 2026-12-29; overflow reporting is the existing layout check, not retested here |

---

## AI Implementation Prompt

```text
Story US-EDIT-084. Read the M-EDIT-18 milestone, this STORY.md and TASKS.md, v3ListingWorkflow.ts (resolveSlot,
applyListingSnapshot), useV3ListingWorkflow.ts (applyToDesign), TextElement.tsx, v3FitText.ts, design-check.ts and
designCheck.ts. Do not edit api/scripts/data/premium-templates.data.ts. Gate 1: npm run check + npm run test:unit.
```

## Final closeout — 2026-12-30

- [x] All acceptance criteria pass; every test case in the table above is ✅ (unit, 2026-12-29/30).
- [x] Walked on localhost: headline "3 BHK APARTMENT IN POWAI" built from facts; no "Double click to edit"; the bedroom fix in the paid run; the export review agrees on a built headline (fix in #138).
- [x] Gate 1 green on the merged head `64eb0316` (pre-push: API 2746, client 2057 passed / 1 skipped) and in CI (Gate 1, Build & Unit Tests, Prisma migrations, Scope).
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main` at `f6302eef` with owner authorization (2026-12-30).
- Production promotion is not part of this closeout; staging deploys from `main`.
