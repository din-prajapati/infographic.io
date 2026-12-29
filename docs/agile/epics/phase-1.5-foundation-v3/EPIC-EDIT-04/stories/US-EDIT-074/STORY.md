---
title: Story Card — US-EDIT-074
type: story
tags: [orion, story, phase-1.5, ai, assistant, templates, listing]
updated: 2026-12-24
---

# Story Card — US-EDIT-074 — Design from my listing makes finished layouts

> **Status:** ✅ Done — merged to `main` in [PR #127](https://github.com/din-prajapati/infographic.io/pull/127) via #128 (2026-12-28); browser check and one approved paid run 2026-12-26. Follow-up: layouts made for rentals and 4:5 layouts (content).
> **Feature:** N/A — "Design from my listing" (Assistant panel card)
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** M-EDIT-15 follow-up (owner-approved plan 2026-12-24)
> **Linear:** N/A
> **Size:** M
> **Depends on:** US-EDIT-068 (card, photo path, illustrative path), US-EDIT-067 (named photo options), US-EDIT-023 (preview/Keep), design-ideas templates
> **Created:** 2026-12-24 | **Closed:** —
> **Source:** owner-approved plan, 2026-12-24. Parallel stories: US-EDIT-075 (server photo remix), US-EDIT-076 (no-photo prompt text) — their files are out of scope here.

---

## Story

*As a* solo real estate agent with a saved listing
*I want* "Design from my listing" to give me finished designs — a proven layout filled with my headline, price, address and contact, with a picture in its main photo area
*So that* I get something I can post, instead of a full-canvas picture behind my old elements, and I only pay when I ask for new pictures.

---

## Acceptance Criteria

- [x] **AC1 [layouts, free]:** With a saved listing, the card first shows up to three proven curated layouts (`aiModel: 'canvas-template'`, `proven: true`, with an image element in slot `property.heroImage`) filled with the listing's facts through `createDesignFromTemplate`, scaled to the current canvas as design-ideas does. They are ranked by fixed rules, no AI: a layout showing the price scores higher when the listing has a price (twice as much for rentals); a layout with a status field scores higher when the listing has a status; an open-house layout scores higher only when the status says "open house" and lower otherwise; ties go to the layout whose shape is closest to the canvas (log aspect-ratio distance), then to the original order. Choosing a layout previews it on the canvas instantly with the listing's first durable (`https://`) photo in the hero slot, or a neutral grey placeholder when there is none. Nothing is sent to the generation endpoint and nothing is charged in this step. When no layout can be loaded the card says so and continues with the current design (the US-EDIT-068 behaviour).
- [x] **AC2 [picture choice]:** After "Use this layout": with a listing photo the card offers "Your photo as it is · Free", which finishes at once with the chosen layout and the photo in its hero slot, and "Your photo in new light · 10 credits". Without a photo the card shows the existing photo-first choice and three-question illustrative card (US-EDIT-068, unchanged).
- [x] **AC3 [confirm before paying]:** "Your photo in new light" opens a confirmation step with the button "Make 3 pictures · 10 credits" and a Back button. The listing photo is uploaded and the run is requested only when that button is pressed; opening the card, choosing a layout or the picture option sends nothing (contract change from US-EDIT-068 TC-01, where the photo path started on card click). The illustrative path keeps its "Generate · 10 credits" press as the confirmation. Price stays 10 credits.
- [x] **AC4 [picture shape]:** The run asks for the picture in the shape of the layout's hero slot, using only what the server already accepts: `orientation = deriveOrientationFromCanvas(slotWidth, slotHeight)` and `shape: '4x5'` when `canvasShape(slotWidth, slotHeight)` returns it. Without a layout the canvas shape is used as before. No server change.
- [x] **AC5 [result]:** The result is up to three candidates: the same chosen layout with each returned picture placed in its hero slot (same geometry, corner radius and layer order; `objectFit: 'cover'`). ResultCard variants carry the picture as `thumbnail` and the server's `optionName` (Golden hour / Blue dusk / Clear morning) or "Option n". Illustrative pictures carry the "Illustrative image — not the actual property" label (`aiLabel` kind `illustrative-property` with the audit id); photo versions carry no label (owner decision 2026-12-20, ADR-007 §2a). Keep is one undo step, links the layout's text to the listing (listing snapshot and template origin, as design-ideas Keep) and Undo restores the previous design; Discard leaves the design unchanged.
- [x] **AC6 [errors, privacy]:** Out of credits and failed runs show the existing messages, end the preview and leave the design unchanged. No log line contains listing facts or prompt text.

---

## Out of Scope

- Any server change: `api/src/modules/ai-generation/**`, `api/src/config/**` (US-EDIT-075/076), the design-ideas action and the generation request schema.
- 4:5 layouts (none of the 8 proven templates is 4:5; the nearest is used and fitted, as design-ideas does).
- Price changes, new credit rules, new provider options, a changed illustrative label or acknowledgement wording.
- New curated templates, template seed data, ranking by AI.
- Running a real paid generation; deploying; merging.

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-074-design-from-listing-layouts`, from `hotfix/edit/backdrop-completion-and-prompt` @ `b565075d`.
- **PR:** not opened (owner reviews first).
- **Primary files touched:** the exact allowlist is in [TASKS.md](./TASKS.md).
- **Runtime path:** `V3AssistantPanel` → `DesignFromListingCard` → `propertiesApi.get` → `canvasTemplatesApi.getAdminCurated(market)` → `buildListingLayouts` (rank, `createDesignFromTemplate`, `fitToCanvas`) → `startPreview` → (paid only after confirm) `uploadListingPhoto` → `runAiDesign` (`generationsApi.generate` with `photoReference` or `illustrativeProperty`) → `resolveLayoutResult` → `startPreview` → ResultCard Keep → `keepTemplateDesign` (one history step, listing snapshot, template origin).

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-074-01 | Unit | P0 | Ranking: price, rent, status, open-house and shape rules over the 8 seeded templates; the email header (no hero) is never offered; at most 3 | ✅ | `listingLayouts.spec.ts` |
| TC-EDIT-074-02 | Unit | P0 | Layouts are filled with the listing facts, fitted to the canvas, hero slot shows the listing photo or the grey placeholder | ✅ | `listingLayouts.spec.ts` |
| TC-EDIT-074-03 | Unit | P0 | Card: layouts preview on open; picking one previews it; nothing sent, nothing uploaded | ✅ | `designFromListing.spec.tsx` |
| TC-EDIT-074-04 | Unit | P0 | "Your photo as it is" finishes free with one candidate; Keep is one undo step and links the listing | ✅ | `designFromListing.spec.tsx` |
| TC-EDIT-074-05 | Unit | P0 | "Your photo in new light" → confirmation; upload + run only on "Make 3 pictures · 10 credits"; Back sends nothing | ✅ | `designFromListing.spec.tsx` |
| TC-EDIT-074-06 | Unit | P1 | The run asks for the hero slot's orientation / 4:5 shape | ✅ | `designFromListing.spec.tsx`, `listingLayouts.spec.ts` |
| TC-EDIT-074-07 | Unit | P0 | Result: 3 candidates of the chosen layout, pictures in the hero slot, thumbnails and option names; photo unlabelled, illustrative labelled | ✅ | `designFromListing.spec.tsx`, `listingLayouts.spec.ts` |
| TC-EDIT-074-08 | Unit | P1 | No photo → layout, then the existing illustrative card; the illustrative picture lands in the hero slot | ✅ | `designFromListing.spec.tsx` |
| TC-EDIT-074-09 | Unit | P1 | Failure / out of credits ends the layout preview; design unchanged | ✅ | `designFromListing.spec.tsx` |
| TC-EDIT-074-10 | Unit | P1 | Design ideas Keep still links the listing and records the template origin (shared keep helper) | ✅ | existing `designIdeas.spec.ts` |
| TC-EDIT-074-11 | Unit | P0 | A layout of another shape fills the canvas: parts touching the template's edges stretch to the canvas edges; text keeps its place | ✅ | Owner browser check 2026-12-26: a square layout left empty bands on a 4:5 canvas |
| TC-EDIT-074-12 | Unit | P1 | Between layouts of about the same shape, the one the listing fills more completely comes first; shape stays ahead | ✅ | Owner browser check 2026-12-26: every listing got the same three. A rental vs sale difference needs layouts made for rentals (content, not code) |
| TC-EDIT-074-13 | Unit | P0 | Empty listing fields are hidden (no "Double click to edit"); text too long for its box is shrunk with Fit to box's measure; unmeasurable text is left alone | ✅ | Owner browser check 2026-12-26: placeholder text and an overlapping contact name |

**Status key:** 🔲 Not run · ✅ Pass · ⚠️ Pass with finding · ❌ Fail · ⏸ Blocked

## Verification (2026-12-24)

- `listingLayouts.spec.ts` 12/12, `designFromListing.spec.tsx` 27/27 (17 existing, 10 new), `designIdeas.spec.ts` 13/13 — pass.
- `npm run check` — pass (client + api).
- `cd client && npx vitest run src/components/editor/v3` — 792 passed, 1 failed: the known unrelated `QuickEditPaid.spec.tsx` TC-PAY-129-02 (expired hard-coded date).
- `node scripts/check-task-scope.mjs --base b565075d --title "US-EDIT-074"` — PASS (9 files). Against `origin/main` it lists the base branch's own unmerged files (`hotfix/edit/backdrop-completion-and-prompt`), none of them changed here.
- Not run: browser/visual checks and the paid "Your photo in new light" run (no dev server, no paid calls in this session).

---

## Definition of Done

- [x] All ACs have passing tests; changed contracts are commented "Contract change (owner decision 2026-12-24)".
- [x] `npm run check` and the V3 client suite pass (known unrelated QuickEditPaid TC-PAY-129-02 excepted).
- [ ] Owner review; paid browser check of "Your photo in new light" (not run: no paid calls allowed in this session).
- [ ] Merged.

---

*Story created: 2026-12-24*
