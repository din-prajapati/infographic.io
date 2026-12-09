---
title: Story Card — US-TPL-007
type: story
tags: [orion, story, tpl, locale, property]
updated: 2026-12-09
---

# Story Card — US-TPL-007 — The listing's property country sets the design's market

> **Status:** 🔲 Not Started
> **Feature:** F-TPL-02 — Market data layer + saved markets
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-01-market-foundation](../../milestones/M-TPL-01-market-foundation.md)
> **Linear:** LIN-XXX
> **Size:** S
> **Created:** 2026-12-09 | **Closed:** —
> **Blocked by:** US-TPL-002
> **Re-scoped:** 2026-12-09 — no organization market (US-TPL-003 on hold); fallback is the time zone.
> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screen 8 (Listing panel country) — Design canvas page "In scope now": https://claude.ai/artifact/LSq33636qY9L6nS443TgeF.

---

## Story

*As an* agent
*I want* a design to use the conventions of the country my listing's property is in
*So that* I never set a market by hand and a Dubai listing never looks like an Indian one

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `shared/listingWorkflow.ts` `LISTING_COUNTRIES` adds `AE` and the EU countries from US-TPL-002 AC7; `LISTING_CURRENCIES` adds `AED` and `EUR`; `parseListingPrice` and `pricingPatch` accept `AED`/`د.إ` and `€`/`EUR`; `validateListingRecord` accepts them.
- [ ] **AC2 [happy-path]:** A pure `designMarket(listing, fallback?)` in `shared/locale.ts` returns `marketForCountry(listing.property.country)` when it maps, else `fallback` (the caller passes the time-zone market from `resolveLocale`), else `null`. It never reads organization settings. Every binder that formats price/area/rooms/labels (`v3ListingWorkflow.ts`, `listingBindings.ts`) uses it instead of reading locale elsewhere.
- [ ] **AC3 [happy-path]:** The V3 Listing panel's Country select (`client/src/components/editor/v3/V3ListingPanel.tsx`) lists the new countries and shows a helper line under it: "Templates, price format and licence label follow this country." Changing country to AE with no currency typed sets currency to AED (existing default-currency behaviour extended).
- [ ] **AC4 [null-input]:** A country with no market mapping formats the price as the user typed it, shows no registration label and uses the default photo set (never guess).
- [ ] **AC5 [regression]:** Saved Properties and designs from before this story open unchanged (their country is IN/US/GB/CA); `properties.service.ts` country mapping and the existing `listingWorkflow` tests still pass, with new cases for AE and DE.
- [ ] **AC6 [security]:** Market resolution never reads plan, subscription or billing currency (existing guard test extended to `designMarket`).

---

## Out of Scope

- Address geocoding to guess the country (the agent picks it)
- Audience/author axes (EPIC-MKT-01)
- Licence numbers per market (US-TPL-008, on hold)
- A saved organization market (US-TPL-003, on hold)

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
| TC-TPL-007-01 | Unit | P0 | designMarket({country:'AE'}, 'IN') → 'AE' | 🔲 | |
| TC-TPL-007-02 | Unit | P0 | designMarket({country:'ZZ'}, 'IN') → 'IN'; with no fallback → null | 🔲 | |
| TC-TPL-007-03 | Unit | P0 | parseListingPrice('AED 2,400,000','AE') → { amount:'2400000', currency:'AED' } | 🔲 | |
| TC-TPL-007-04 | Manual | P1 | India time zone, new listing, country UAE → price "AED 2.4M", label "DLD Permit" | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · tests recorded · Gates 1, 2 pass
- [ ] PR merged · [TASKS.md](./TASKS.md) checked · status ✅ Done
