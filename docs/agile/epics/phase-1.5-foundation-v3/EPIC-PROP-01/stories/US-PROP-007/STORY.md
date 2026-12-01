> **Scope reconciliation — 2026-11-13:** Superseded draft scope for this implementation slice; the historical task list was NOT implemented as written — V3 delivery verified 2026-11-25 (see **V3 acceptance**). Structured pricing transitions move to US-PROP-002; pricing form to US-EDIT-025; pending versus applied price rendering to US-PROP-004 and Template Fields US-EDIT-020. AI generation pricing changes remain deferred. Do not implement the historical task list below independently; use the reconciled owner cards and integration matrix.

---
title: Story Card — US-PROP-007
type: story
tags: [orion, story, phase-1.5]
updated: 2026-11-25
---

# Story Card — US-PROP-007 — Listing intent and price in the editor

> **Status:** ✅ Done — merged in PR #91 (`main` @ `cfd6f7c`, 2026-11-30); on staging; production promotion pending (BL-57). Post-merge acceptance sweep: BL-56.
> **Epic:** [EPIC-PROP-01](../../EPIC.md)
> **Milestone:** [M-PROP-01-property-record](../../milestones/M-PROP-01-property-record.md)
> **Size:** M
> **Depends on:** [US-PROP-002](../US-PROP-002/STORY.md) must be merged first (`parseIndianPrice`, the four `PropertyInfo` fields).
> **Created:** 2026-10-30 | **Closed:** 2026-11-30
> **Source:** Phase 1.5 restructure — [ADR-003](../../../../../decisions/ADR-003-phase-1-close-and-phase-1.5.md)

---

## Story

*As a* real-estate agent who lists both sales and rentals
*I want* to pick For Sale or For Rent and type the price the way I say it
*So that* the canvas shows "FOR RENT" and "₹50,000 / month" (or "FOR SALE" and "₹4.2 Cr") and tells me when an old price can't be read

---

## V3 acceptance (2026-11-25)

> The historical ACs below target the legacy `PropertyDetailsForm` / `listingBindings.ts`. The 2026-11-13 reconciliation moved structured pricing to US-PROP-002, the pricing form to US-EDIT-025 and pending/applied rendering to US-PROP-004 / US-EDIT-020, and **deferred AI generation pricing**. On 2026-11-25 the product owner asked for the poster gap to be closed; V4 records that.

| # | Acceptance (V3 model) | Status | Evidence |
|---|---|---|---|
| V1 | Sale/rent intent, rental period (month / week / year / day) and price are edited in the Listing panel and the property form | ✅ | `shared/listingWorkflow.ts` (`pricingPatch`); `client/src/features/listings/PropertyForm.tsx`; `V3ListingPanel.tsx` |
| V2 | **Apply to design** writes `property.intent` as FOR SALE / FOR RENT and `property.price` with its period (e.g. "₹50,000 / month") | ✅ | `v3ListingWorkflow.ts` slot values; `formatListingPrice` in `shared/listingWorkflow.ts`; `api/tests/listing/listing-workflow.spec.ts`; `listingFormat.spec.ts` |
| V3 | An invalid price is rejected with a message and leaves the saved amount unchanged | ✅ | `pricingPatch` ("enter a valid price with currency"); listing-workflow tests |
| V4 | Generated posters print **FOR RENT** and the price with its period; the extractor returns `rentalPeriod`; sale and sold prompts stay byte-identical to the production-proven format | ✅ | `2e21da3`; `infographic-prompt.builder.spec.ts` (US-PROP-007 block; E3 golden test unchanged); `prompt-extractor.rental-period.spec.ts` |

**Not carried over:** AC4 "Review price format" legacy back-fill warning (legacy editor only); `listingBindings.price.spec.ts` (coverage lives in the listing-workflow and listing-format specs). **Not verified yet:** a real generated rental poster (paid AI call) — check it visually before release.

## Browser verification — 2026-11-30 (local)

Local `npm run dev` on `feat/edit/m-v3-default-editor` @ `fe3025e`, Chrome, seeded QA account (`unlimited@test…`), listing **Shela House** and its linked design **Luxury Home Showcase — Shela House**. Front-end served live from the branch; the running API process dated from 2026-11-25 16:21 (predates `2e21da3` and US-PROP-005). The shared listing was never written (no `/properties` request); the test design was autosaved and left back at its original state (0 pending, rent ₹60,000 / month).

| # | Browser result | What was seen |
|---|---|---|
| V1 | ✅ | Edit property → **Listing intent** For sale / For rent; For rent shows **Rent amount** and **Rental period** (Per month / week / year / day); the amount clears on switching, as the hint says. |
| V2 | ✅ | Canvas price tag shows "₹60,000 / month" on the rent design and "₹1.85 Cr" after applying a sale fact. This template has no `property.intent` element, so FOR SALE / FOR RENT text was not visible on the artwork (F2). |
| V3 | ✅ | Letters are blocked by the number field; "-5" shows the alert "property.amount: enter a non-negative decimal amount"; no request sent and nothing saved. |
| V4 | ⏸ Not run | Generated rental poster needs a paid AI call (and the running API predated `2e21da3`). Still to check visually before release. |

**Findings**
- **F1** — the validation message exposed the field key: "property.amount: …". ✅ **Fixed 2026-11-30** (`a5fa958`): the editor shows "Enter a non-negative decimal amount" (Listing panel and Template Fields); unit tests in `listingFormat.spec.ts`.
- **F2** — FOR SALE / FOR RENT only reaches the artwork through an element bound to **Sale / rent** (`property.intent`). **Checked 2026-11-30: none of the 5 curated templates has one** (`api/scripts/data/premium-templates.data.ts`), so no shipped template prints it today. The mechanism works: new E2E `a Sale / rent element shows FOR RENT and the rent with its period after Apply` (`17858f8`) — FOR SALE → FOR RENT with "US$3,500 / month", and Undo restores FOR SALE. **Open:** add a Sale / rent element to the curated templates (content decision).
- **F3** — the Listing intent dropdown's accessible name was "Transaction" while its visible label is "Listing intent" (WCAG 2.5.3). ✅ **Fixed 2026-11-30** (`17858f8`).

**Pending:** F2 (Sale / rent element in curated templates); V4 real rental poster (paid); staging Gate 2 after merge; PR #91 merge.

## Acceptance Criteria (historical — legacy-editor design, superseded 2026-11-13)

> **2026-11-30:** checkboxes below changed to ⏭️ (superseded, not implemented as written). Acceptance for this story is the **V3 acceptance** table above (V1–V4, all ✅).

- ⏭️ **AC1 [happy-path]:** `PropertyDetailsForm.tsx` has a **Listing intent** select (For Sale / For Rent) above the price. The price label reads "Sale price" for sale (or unset) and "Rent per {period}" for rent, when a rental-period select (month / week / year / day) appears. Changing intent clears `amount`, `currency` and `price` and clears the canvas `property.price` slot as **one** undo step (`writeFieldToCanvas('price', '')` is the single history entry); one Undo restores the previous price on the canvas and `amount` in the store. Changing only the rental period keeps `amount` and adds no history entry.
- ⏭️ **AC6 [happy-path]:** Typing a valid price in the Property tab (e.g. "4.2 Cr", "₹50,000 / month") sets `amount` and `currency` from `parseIndianPrice` (and `rentalPeriod` from its period hint when the intent is rent) and writes the `property.price` slot with `formatListingPrice(property)` — one function, exported from `listingBindings.ts`, that returns `formatPriceForLocale(amount, locale, currencyToken)` for a sale and the same plus `" / " + rentalPeriod` for a rent. Every writer of the price slot (this form, the canvas binding, US-PROP-003's Auto-Fill) uses it; the input keeps the typed text as the buffer.
- ⏭️ **AC2 [happy-path]:** `'property.intent'` is added to `SLOT_IDS` (`client/src/lib/slotIds.ts`) and `listingIntent` to `BoundField` / `FIELD_TO_SLOTS` in `listingBindings.ts`, with `patchFor('listingIntent', 'FOR RENT')` → `{ transaction: 'rent' }` (and `'FOR SALE'` → `'sale'`). An element tagged `property.intent` shows "FOR SALE" or "FOR RENT". For a rental of 50,000 per month the `property.price` slot shows "₹50,000 / month". `PrintedListing` gains `intent`.
- ⏭️ **AC3 [error-path]:** Typing an unparseable price (e.g. `"abc"`) and leaving the field shows "Enter a valid price (e.g. ₹50 Lakh or 4.2 Cr)" under the input; `amount` and the canvas slot are unchanged. A canvas edit with an invalid price (`writeCanvasToField('property.price', 'abc')`) leaves `amount` unchanged too (`patchFor('price', …)` sets `amount` only when `parseIndianPrice` succeeds).
- ⏭️ **AC4 [rollback]:** A design saved earlier with only a `price` string opens without errors: `applySavedListing` parses it, and if `parseIndianPrice` succeeds, `amount` and `currency` are filled and no warning shows; if it fails, `amount` stays undefined, the raw text stays in the input, and a `data-testid="price-legacy-warning"` note "Review price format" shows under the field. No saved data is modified or discarded.
- ⏭️ **AC5 [happy-path]:** Unit tests in `client/src/lib/__tests__/listingBindings.price.spec.ts` (new) cover: `patchFor('listingIntent', …)` both ways; a valid canvas price sets `amount`; an invalid one leaves it; `applySavedListing` back-fill for "₹85,00,000" (→ 8,500,000) and "abc xyz" (→ `amount` undefined). The existing `listingBindings.spec.ts` stays green.

---

## Out of Scope

- The parser, schema, DTOs and the generation path (US-PROP-002)
- Adding `property.intent` to the TemplateSlotSection catalogue or tagging curated templates with it (M-PROP-03)
- An export warning for a missing `amount` — US-EDIT-021 reads the `price-legacy-warning` state
- Markets other than India · deposits · a "SOLD" intent

---

## Engineering / PR

- **Branch:** `feat/prop/m-01-property-record`
- **PR:** #_____
- **Primary files touched:**
  - `client/src/components/editor/PropertyDetailsForm.tsx` — intent and period selects, label, blur validation, legacy warning
  - `client/src/lib/slotIds.ts` — `property.intent`
  - `client/src/lib/listingBindings.ts` — `listingIntent` binding, price parsing in `patchFor`, `PrintedListing.intent`, `applySavedListing` back-fill
  - `client/src/lib/__tests__/listingBindings.price.spec.ts` — new

> **Shared file:** US-PROP-003 and US-PROP-004 also edit `listingBindings.ts`. Order in the milestone: US-PROP-007 → US-PROP-003; US-PROP-004 (M-PROP-03) rebases on whichever merged first.

---

## AI Implementation Prompt

> Paste this block into Claude Code to implement the story.

```
Context: Buildographic (code name InfographicAI) — React client; Zustand stores; canvas bindings in listingBindings.ts. See CLAUDE.md.
Depends on: US-PROP-002 merged — parseIndianPrice in shared/locale.ts; PropertyInfo has amount/currency/transaction/rentalPeriod.

Story: US-PROP-007 — Listing intent and price in the editor

Acceptance Criteria:
AC1: Intent select; label "Sale price" / "Rent per {period}"; period select for rent. Intent change clears price + canvas slot in
     ONE undo step (writeFieldToCanvas('price','') is the only history entry). Period change keeps amount, no history.
AC6: valid typed price → amount/currency (+ rentalPeriod hint) via parseIndianPrice; slot text from formatListingPrice(property) — the ONE
     formatter for sale and rent ("₹4.2 Cr" / "₹50,000 / month"), exported from listingBindings.ts and reused by US-PROP-003.
AC2: property.intent slot + listingIntent binding (patchFor → transaction); rent price slot "₹50,000 / month"; PrintedListing.intent.
AC3: Invalid price → inline error on blur; amount and canvas unchanged; canvas-edit path also leaves amount unchanged.
AC4: Old price strings on load: parseable → amount filled, no warning; unparseable → data-testid="price-legacy-warning".
AC5: listingBindings.price.spec.ts covers the binding, both canvas-price paths and both back-fill cases.

Constraints:
- Extend BoundField, FIELD_TO_SLOTS, patchFor, PrintedListing, applySavedListing — do not add parallel maps.
- Do not call pushToHistory in the intent handler; writeFieldToCanvas already records the entry.
- Keep price: string — saved designs carry it and applySavedListing/hydrateStoresFromCanvas read it.

Out of Scope: parser/schema/DTO/generation (US-PROP-002) · slot catalogue + template tagging · export warning · non-India · SOLD.

Primary files (do NOT touch others): client/src/components/editor/PropertyDetailsForm.tsx · client/src/lib/slotIds.ts ·
client/src/lib/listingBindings.ts · client/src/lib/__tests__/listingBindings.price.spec.ts (new)

Rules: touch only these files; run `npm run check` and `npm run test:unit`; report files changed, ACs checked, test output.
```

---

## Test Cases

> **2026-11-30:** the test cases below belong to the superseded legacy-editor ACs and are marked ⏭️. V3 evidence is listed per row in the **V3 acceptance** table.

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PROP-007-01 | Manual | P0 | Given a sale at 42,000,000, when the Property tab is open, then the canvas `property.price` slot shows "₹4.2 Cr", never "42000000" | ⏭️ | |
| TC-PROP-007-02 | Manual | P0 | Given the canvas shows "₹4.2 Cr", when intent changes to For Rent, then the slot clears; one Ctrl+Z restores "₹4.2 Cr" and `amount` = 42,000,000 | ⏭️ | |
| TC-PROP-007-03 | Manual | P0 | Given rent, month, 50,000, then a `property.intent` element shows "FOR RENT" and the price slot "₹50,000 / month" | ⏭️ | |
| TC-PROP-007-04 | Manual | P1 | Typing "abc" in price and tabbing out shows the AC3 error; the canvas price is unchanged | ⏭️ | |
| TC-PROP-007-05 | Manual | P1 | A design saved with price "₹85,00,000" opens with `amount` 8,500,000 and no warning; one saved with "abc xyz" shows `price-legacy-warning` | ⏭️ | |
| TC-PROP-007-06 | Unit | P1 | The AC5 cases — `listingBindings.price.spec.ts` | ⏭️ | |

**Status key:** 🔲 Not run · ✅ Pass · ⚠️ Pass with finding · ❌ Fail · ⏸ Blocked · ⏭️ Superseded

---

## Definition of Done

- [x] All ACs checked ✅ · all test cases run and recorded — V3 acceptance V1–V4 (2026-11-25) with evidence per row; historical ACs/TCs superseded (⏭️)
- [x] `npm run check` · `npm run test:unit` pass — Gate 1 re-run 2026-11-30 on the V3 branch tip `6d44584`: `npm run check` clean; backend 937 and client 976 unit tests pass (1 existing skip)
- [x] Gate 2 — browser checks (local, then staging) — local 2026-11-30; staging ✅ 2026-12-01 (BL-56): listing created → design from template → Apply → "₹45,000 / month · For rent" on staging `ae6d9ed`
- [x] PR merged (PR #91) — merged in PR #91 (`main` @ `cfd6f7c`, 2026-11-30)
- [x] [TASKS.md](./TASKS.md) fully checked ✅ · STORY.md status `✅ Done`

---

## Implementation Update (log)

> Appended by code-agent during/after implementation. Newest entries on top.

### 2026-10-30 — created by splitting US-PROP-002
- The Opus review of PR #83 found US-PROP-002 needed ~14 files once the generation path was added. The editor half (old AC3, the slot part of AC4, AC5, AC6) moved here.

---

*Story created: 2026-10-30*
