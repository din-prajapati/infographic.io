---
title: Story Card — US-TPL-007
type: story
tags: [orion, story, tpl, locale, property]
updated: 2026-12-09
---

# Story Card — US-TPL-007 — The Property's country sets the design's market

> **Status:** 🔲 Not Started
> **Feature:** F-TPL-02 — Market data layer + saved markets
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-01-market-foundation](../../milestones/M-TPL-01-market-foundation.md)
> **Linear:** LIN-XXX
> **Size:** S
> **Created:** 2026-12-09 | **Closed:** —
> **Blocked by:** US-TPL-002
> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screen 8 (Listing panel country).

---

## Story

*As an* Indian agency that also sells Dubai flats
*I want* a Dubai listing to use UAE conventions automatically
*So that* I never have to remember to switch markets, and an Indian setting never leaks onto a Dubai poster

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `shared/listingWorkflow.ts` `LISTING_COUNTRIES` adds `AE` and the EU countries from US-TPL-002 AC7; `LISTING_CURRENCIES` adds `AED` and `EUR`; `parseListingPrice` and `pricingPatch` accept `AED`/`د.إ` and `€`/`EUR`; `validateListingRecord` accepts them.
- [ ] **AC2 [happy-path]:** A pure `designMarket(listing, org)` in `shared/locale.ts` (or `client/src/lib/v3ListingWorkflow.ts` if it must read client state) returns `marketForCountry(listing.property.country)` when it maps, else `org.primaryMarket`, else `null`. Every binder that formats price/area/rooms/labels (`v3ListingWorkflow.ts`, `listingBindings.ts`) uses it instead of reading locale elsewhere.
- [ ] **AC3 [happy-path]:** The V3 Listing panel's Country select (`client/src/components/editor/v3/V3ListingPanel.tsx`) lists the new countries and shows a helper line under it: "Templates, price format and licence label follow this country." Changing country to AE with no currency typed sets currency to AED (existing default-currency behaviour extended).
- [ ] **AC4 [null-input]:** A country with no market mapping formats the price as the user typed it, shows no registration label and uses the default photo set (never guess).
- [ ] **AC5 [regression]:** Saved Properties and designs from before this story open unchanged (their country is IN/US/GB/CA); `properties.service.ts` country mapping and the existing `listingWorkflow` tests still pass, with new cases for AE and DE.
- [ ] **AC6 [security]:** Market resolution never reads plan, subscription or billing currency (existing guard test extended to `designMarket`).

---

## Out of Scope

- Address geocoding to guess the country (the agent picks it)
- Audience/author axes (EPIC-MKT-01)
- Licence numbers per market (US-TPL-008)

---

## Engineering / PR

- **Branch:** `feat/tpl/epic-tpl-01-market-templates`
- **PR:** #_____ (M-TPL-01 PR)
- **Primary files touched:**
  - `shared/listingWorkflow.ts` (+ its tests)
  - `shared/locale.ts` — `designMarket`
  - `client/src/lib/v3ListingWorkflow.ts`, `client/src/lib/listingBindings.ts`
  - `client/src/components/editor/v3/V3ListingPanel.tsx`
  - `api/src/modules/properties/properties.service.ts` — AE/EU country mapping

---

## AI Implementation Prompt

```
Story: US-TPL-007 — The Property's country sets the design's market.
listing.property.country already exists (IN, US, GB, CA). Extend it; do not add a second "market" field to the
listing. One pure designMarket() decides; binders call it. Unknown → null → passthrough. Touch only listed files.
Gates 1, 2.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-TPL-007-01 | Unit | P0 | designMarket({country:'AE'}, {primaryMarket:'IN'}) → 'AE' | 🔲 | |
| TC-TPL-007-02 | Unit | P0 | designMarket({country:'ZZ'}, {primaryMarket:'IN'}) → 'IN'; with primary null → null | 🔲 | |
| TC-TPL-007-03 | Unit | P0 | parseListingPrice('AED 2,400,000','AE') → { amount:'2400000', currency:'AED' } | 🔲 | |
| TC-TPL-007-04 | Manual | P1 | IN org, new listing, country UAE → price "AED 2.4M", label "DLD Permit" | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · tests recorded · Gates 1, 2 pass
- [ ] PR merged · [TASKS.md](./TASKS.md) checked · status ✅ Done
