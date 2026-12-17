---
title: Story Card — US-TPL-007
type: story
tags: [orion, story, tpl, locale, property]
updated: 2026-12-09
---

# Story Card — US-TPL-007 — The listing's property country sets the design's market

> **Status:** ✅ Done (2026-12-11) — Gate 1 green; Gate 2 visual and TC-TPL-007-04 at the M-TPL-01 milestone review
> **Feature:** F-TPL-02 — Market data layer + saved markets
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-01-market-foundation](../../milestones/M-TPL-01-market-foundation.md)
> **Linear:** LIN-XXX
> **Size:** S
> **Created:** 2026-12-09 | **Closed:** 2026-12-11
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

- [x] **AC1 [happy-path]:** `shared/listingWorkflow.ts` `LISTING_COUNTRIES` adds `AE` and the EU countries from US-TPL-002 AC7; `LISTING_CURRENCIES` adds `AED` and `EUR`; `parseListingPrice` and `pricingPatch` accept `AED`/`د.إ` and `€`/`EUR`; `validateListingRecord` accepts them.
- [x] **AC2 [happy-path]:** A pure `designMarket(listing, fallback?)` in `shared/locale.ts` returns `marketForCountry(listing.property.country)` when it maps, else `fallback` (the caller passes the time-zone market from `resolveLocale`), else `null`. It never reads organization settings. Every binder that formats price/area/rooms/labels (`v3ListingWorkflow.ts`, `listingBindings.ts`) uses it instead of reading locale elsewhere.
- [x] **AC3 [happy-path]:** The V3 Listing panel's Country select (`client/src/components/editor/v3/V3ListingPanel.tsx`) lists the new countries and shows a helper line under it: "Templates, price format and licence label follow this country." Changing country to AE with no currency typed sets currency to AED (existing default-currency behaviour extended).
- [x] **AC4 [null-input]:** A country with no market mapping formats the price as the user typed it, shows no registration label and uses the default photo set (never guess).
- [x] **AC5 [regression]:** Saved Properties and designs from before this story open unchanged (their country is IN/US/GB/CA); `properties.service.ts` country mapping and the existing `listingWorkflow` tests still pass, with new cases for AE and DE.
- [x] **AC6 [security]:** Market resolution never reads plan, subscription or billing currency (existing guard test extended to `designMarket`).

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
| TC-TPL-007-01 | Unit | P0 | designMarket({country:'AE'}, 'IN') → 'AE' | ✅ | `locale.spec.ts` US-TPL-007 AC2 block — AE→AE, de / ' FR '→EU, GB→GB over an IN fallback |
| TC-TPL-007-02 | Unit | P0 | designMarket({country:'ZZ'}, 'IN') → 'IN'; with no fallback → null | ✅ | `locale.spec.ts` AC4 block — 8 unresolved shapes × 4 fallback forms; `v3ListingWorkflow.spec.ts` time-zone cases |
| TC-TPL-007-03 | Unit | P0 | parseListingPrice('AED 2,400,000','AE') → { amount:'2400000', currency:'AED' } | ✅ | `listing-workflow.spec.ts` US-TPL-007 AC1 block — plus د.إ, €, EUR, bare amounts, bare $ → null |
| TC-TPL-007-04 | Manual | P1 | India time zone, new listing, country UAE → price "AED 2.4M", label "DLD Permit" | ⏸ Milestone | Price part covered by unit test (`AED 2.4M`); the "DLD Permit" label is US-TPL-005 AC1/AC7. Manual browser check runs with Gate 2 at the M-TPL-01 review. |

---

## Definition of Done

- [x] All ACs ✅ · tests recorded · Gate 1 passes · [ ] Gate 2 at the M-TPL-01 review
- [ ] PR merged · [x] [TASKS.md](./TASKS.md) checked · [x] status ✅ Done

## Implementation Notes

- **D1 — Countries and defaults:** `LISTING_COUNTRIES` is exactly IN, US, GB, CA, AE, DE, FR, ES, IT, NL, IE, PT, BE, AT; the original four retain their order. `LISTING_CURRENCIES` is INR, USD, GBP, CAD, AED, EUR. The one exported `LISTING_DEFAULT_CURRENCY` map supplies both `parseListingPrice` and the panel: original defaults unchanged, AE→AED, all nine EU countries→EUR. No second market field is added.
- **D2 — Price tokens:** Parsing, `pricingPatch` token detection, free-text review and the unlabeled Indian-scale negative lookbehind accept AED/د.إ and €/EUR, with case-insensitive letter codes. د.إ maps to AED. Bare `$` still means USD only for US and CAD only for CA; AE/EU reject it. Labeled and unlabeled text tests pin one amount/currency fact and prevent an extra INR fact for explicitly denominated Indian-scale amounts. Existing price inputs and assertions remain intact.
- **D3 — Display:** Only AED/EUR call `formatPriceForLocale(Number(amount), 'en-AE' | 'en-EU')`, followed by the existing rent suffix once: AED 2.4M, €450K, AED 950 and AED 120K / year are pinned. INR/USD/GBP/CAD output is unchanged. **Known inconsistency for US-TPL-005:** AED/EUR are compact while GBP/USD/CAD remain full-grouped. Dependency direction is listingWorkflow→locale; locale remains import-free.
- **D4 — Pure resolver:** `designMarket(listing: { property: { country?: string | null } } | null | undefined, fallback?: MarketId | null): MarketId | null` delegates to `marketForCountry(listing?.property.country)`, then explicit fallback, then null. It reads only the property country and fallback; no Intl, ambient globals, imports or I/O. Country normalization comes from the existing country mapper.
- **D5 — Client fallback:** `listingDesignMarket(record: ListingRecord, timezone?: string): MarketId | null` is the single V3 market entry point. It delegates to `designMarket(record, marketForLocale(resolveLocale({ timezone }).id))`. Only an undefined timezone argument reads `Intl.DateTimeFormat().resolvedOptions().timeZone`; a failed read delegates without fallback. No orgDefault, raw price, plan or billing input is supplied. Explicit Kolkata resolves to IN; Antarctica/Troll remains unresolved with the existing timezone mapping.
- **D6 — Binder audit:** No V3 binder reads locale/country for formatting. `resolveSlot` retains price/specs delegates, stored area/unit and room values, fixed FOR SALE/FOR RENT and raw agent licence; existing IN/US/GB/CA slot output stays unchanged. Its shared price formatter retains the existing IN grouping branch as required by D3. Snapshot/apply helpers do not resolve market-dependent wording. `listingBindings.ts:formatStatsLine` reads legacy `PropertyInfo.locale` (no country field), so it remains unchanged; its other field/store helpers have no locale/country formatting reads. The detailed pre-change audit table is in TASKS.md. Market wording/licence labels and photo selection remain US-TPL-005/004 work; those stories can consume `listingDesignMarket`.
- **D7 — Panel:** Both Country selects share the 14-country list and one label map: India, United States, United Kingdom, Canada, United Arab Emirates, Germany, France, Spain, Italy, Netherlands, Ireland, Portugal, Belgium, Austria. Each shows exactly “Templates, price format and licence label follow this country.” below the select using existing `v3-lp-help`; no CSS was added. Find-listing preserves its unconditional amount reset and now uses the shared currency map. The property form previously only patched country: it now sets the default currency whenever amount is empty (`null`), **for the original four countries too (e.g. IN→US gives USD), as AC3's extended behaviour**. Non-null amounts, including zero, retain currency/amount. The numeric hint still uses en-IN for IN and en-US otherwise; State RERA/MLS source wording is unchanged.
- **D8 — Saved Properties:** Legacy en-AE or AED resolves to AE; AED/EUR are allowed in currency passthrough. Existing recognized en-US/en-GB/en-CA locale precedence over currency remains intact. en-EU/EUR identifies no individual country: it retains the existing fallback (IN for those rows), keeping EUR. Old locale/currency mappings, including historical en-IN/USD→US, are pinned. A DE/EUR ListingRecord passes the service create/get path with the actual persisted payload captured at the mocked Prisma boundary, reopens unchanged and validates. No schema or migration changes.
- **D9 — Unresolved and billing guards:** ZZ without fallback returns null; explicit IN fallback returns IN. Missing/null/empty country and null/undefined listing are covered. ZZ cannot reach price formatting through valid ListingRecord input, so AC4 is proved at the resolver/helper level: no null market is used to index photoSet/idLabel, and this story introduces no such consumers. The static billing guard retains both scanned modules and requires designMarket inside the scanned locale module. Its existing global-stub cases also check AE→AE, ZZ→null and explicit fallback→IN under differing FREE/INR and TEAM/USD contexts, restoring globals afterward. No organization settings, plan, subscription or billing-currency reads, localStorage, legacy editor edits or TemplatesPanel edits were introduced.

Verification (T16 continuation, 2026-12-11):

- Unchanged consumer specs re-run sequentially in this continuation: backend `make-version.action.spec.ts` **33 passed**; client `V3AssistantPanel.spec.tsx`, `designIdeas.spec.ts`, `makeVersion.spec.ts` **3 files / 128 passed**; both commands exited 0. No edits to these specs.
- **Gate 1: run by reviewer.** Per the owner scope update, this continuation does not run `npm run test:unit` or `npm run check` because of machine memory. Full Gate 1 results are reserved for the reviewer; prior partial-run claims are superseded.
- Exact locale-spec type verification in T12 used TypeScript's compiler API with strict/noEmit over the spec and its imports: **0 diagnostics, exit 0**, including the D4 `expectTypeOf` contract. Reproduction is recorded in TASKS.md; plain Vitest does not verify type assertions.
- Gate 2 visual verification **not run**: DOM tests prove option order, helper placement/copy and state changes, but no browser comparison in light/dark was performed. Manual visual verification remains before merge. The manual test's DLD Permit label is deferred by D6 to US-TPL-005; this story does not add that binder wording.
- Gate 3 token E2E not run: no CSS or theme-token change. Gate 4 live API smoke not run: the service change is legacy field mapping, covered by the real service with mocked Prisma; no module/DI/provider/schema/controller changes. Live API behavior remains unverified; no schema integration test was required.
- `git diff --check` passed. Story status, ACs, test-case status cells and DoD checkboxes are intentionally unchanged; no commit, push, branch switch or PR was performed.

**Reviewer Gate 1 (2026-12-11, epic branch @ `05a6152`):** backend `Test Files 93 passed (93)`, `Tests 1678 passed (1678)`; client `Test Files 113 passed (113)`, `Tests 1543 passed | 1 skipped (1544)` (pre-existing skip); `npm run check` exit 0; spec-only `tsc` over `locale.spec.ts` (`designMarket` type contract) exit 0.
