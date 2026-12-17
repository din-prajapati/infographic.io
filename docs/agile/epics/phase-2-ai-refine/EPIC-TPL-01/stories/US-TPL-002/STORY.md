---
title: Story Card — US-TPL-002
type: story
tags: [orion, story, tpl, locale]
updated: 2026-12-08
---

# Story Card — US-TPL-002 — MarketProfile in `shared/locale.ts` — IN, US, GB, AE, EU

> **Status:** ✅ Done (2026-12-10) — Gate 1 green; IN/AE `required: true` defaults await owner confirmation before the M-TPL-01 merge
> **Feature:** F-TPL-02 — Market data layer + saved default market
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-01-market-foundation](../../milestones/M-TPL-01-market-foundation.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** 2026-12-10
> **Supersedes:** US-MKT-001 (EPIC-MKT-01, moved 2026-12-08). Read EPIC-MKT-01's "Shape of `MarketProfile`" and "Design constraints" sections first.

---

## Story

*As an* agent outside the US and India
*I want* the product to know my market's currency, area unit, room wording and compliance label
*So that* templates and listings read as if a local agent wrote them

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** `shared/locale.ts` `LocaleId` adds `en-GB`, `en-AE` and `en-EU` (Euro formatting, western grouping, `m²`); each has a `LOCALES` entry: GB `£`/sq ft/"3 BED", AE `AED` (symbol before, space)/sq ft/"3 BED", EU `€`/m²/"3 BED".
- [x] **AC2 [happy-path]:** `shared/locale.ts` exports `MarketId = 'IN' | 'US' | 'GB' | 'AE' | 'EU'`, `MARKETS: Record<MarketId, MarketProfile>` and `marketForLocale(id)` / `localeForMarket(id)`. `MarketProfile` holds `{ id, locale, label, photoSet, compliance: { idLabel, required } , listingWords: { sale, rent, rentPeriod } }` with idLabel IN `RERA`, US `Lic. #`, GB empty, AE `DLD Permit`, EU and CA empty; `required` true for IN and AE only (owner to confirm before merge — recorded in Implementation Notes).
- [x] **AC3 [currency-edge]:** `localeFromCurrencyToken` maps `£`/`GBP` → en-GB, `AED`/`د.إ` → en-AE, `€`/`EUR` → en-EU; `formatPriceForLocale` renders 750000 GB → "£750K", 2400000 AE → "AED 2.4M", 450000 EU → "€450K" (abbreviation thresholds as en-US).
- [x] **AC4 [null-input]:** An unknown or empty token still resolves to `{ id: null, source: 'none' }` and price passthrough is unchanged (rule: never invent a market).
- [x] **AC5 [security]:** The existing "never read billing" guard test is extended to cover the new locales: no `shared/locale.ts` export reads plan, subscription or payment currency.
- [x] **AC7 [edge-case]:** `CA` (already in `LISTING_COUNTRIES`) is a `MarketId` too: `C$`/CAD, sq ft, "3 BED", no registration label (`required: false`), `us` photo set. `marketForCountry(country)` maps listing countries to markets: IN→IN, US→US, GB→GB, CA→CA, AE→AE, and EU member countries (`DE, FR, ES, IT, NL, IE, PT, BE, AT`)→EU; anything else → `null` (never guess).
- [x] **AC6 [regression]:** All existing `shared/locale` tests and every consumer (`listingBindings.ts`, `PropertyDetailsForm.tsx`, `AIChatBox.tsx`, `infographic-prompt.builder.ts`) compile and pass unchanged; `properties.service.ts` country mapping recognises `en-AE`/AED and `en-EU`/EUR.

---

## Out of Scope

- Persisting a default market (US-TPL-003)
- Area basis (carpet / built-up), tenure, vocabulary lists and extraction changes (US-MKT-003/004, still in EPIC-MKT-01)
- Translation of any text

---

## Engineering / PR

- **Branch:** `feat/tpl/epic-tpl-01-market-templates`
- **PR:** #_____ (M-TPL-01 PR)
- **Primary files touched:**
  - `shared/locale.ts` — new locales, `MarketId`, `MARKETS`, helpers
  - `shared/__tests__/locale*.spec.ts` (or the existing locale spec location — find it, do not duplicate) — new cases
  - `api/src/modules/properties/properties.service.ts` — country mapping for AE/EU

---

## AI Implementation Prompt

```
Story: US-TPL-002 — MarketProfile in shared/locale.ts (IN, US, GB, AE, EU). Supersedes US-MKT-001.
Read EPIC-TPL-01/EPIC.md constraints 1–4 and EPIC-MKT-01 "Shape of MarketProfile". Extend shared/locale.ts;
do NOT create a parallel module. Find the existing locale tests (grep "groupDigitsIndian" in tests) and extend them,
including the never-read-billing guard. Touch only the listed files. Gate 1: npm run check && npm run test:unit.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-TPL-002-01 | Unit | P0 | resolveLocale({rawPriceText:'£750,000'}) → en-GB, source typed-symbol | ✅ | `locale.spec.ts:154` — exact objects for £, AED, €, C$, CA$, EUR, د.إ |
| TC-TPL-002-02 | Unit | P0 | formatPriceForLocale(2400000,'en-AE') → "AED 2.4M" | ✅ | `locale.spec.ts:192` — £750K, AED 2.4M, €450K, C$899K + sub-threshold and K/M boundaries |
| TC-TPL-002-03 | Unit | P0 | MARKETS.IN.compliance.idLabel === 'RERA'; MARKETS.EU.compliance.required === false | ✅ | `locale.spec.ts:37` — one `toEqual` over all six profiles |
| TC-TPL-002-04 | Unit | P1 | Unknown token 'XYZ' → id null, passthrough unchanged | ✅ | `locale.spec.ts:218` — `{ id: null, currencyToken: 'XYZ', source: 'none' }`, 'XYZ 100K' |
| TC-TPL-002-05 | Unit | P0 | Billing guard covers new locales | ✅ | `locale.spec.ts:520` (static scan, extended identifiers), `:536` (four new locales under stubbed billing globals) |
**AC coverage (reviewer, 2026-12-10, epic branch @ `847296d`):**

| AC | Code | Test |
|---|---|---|
| AC1 | `shared/locale.ts:21` (`LocaleId`), `:192` region (`LOCALES` en-GB/en-CA/en-AE/en-EU, `symbolSpace`) | `api/tests/ai-generation/locale.spec.ts:252` (exact `LOCALES` entries, area, rooms) |
| AC2 | `shared/locale.ts:23` (`MarketId`, `PhotoSetId`), `:37` (`MARKETS`), `:71` (`marketForLocale` / `localeForMarket`) | `locale.spec.ts:37` (whole-object `toEqual`, round-trips, null cases); type contracts verified by spec-only `tsc` (see Implementation Notes) |
| AC3 | `shared/locale.ts:193` (token table), `extractCurrencyToken` (C$/CA$/د.إ), `:348` (`applySymbol` + `symbolSpace`) | `locale.spec.ts:154`, `:192` |
| AC4 | unchanged passthrough in `resolveLocale` / `formatPriceForLocale` | `locale.spec.ts:218`; SAR swap keeps the two original unknown-token tests |
| AC5 | no imports or billing reads in `shared/locale.ts` | `locale.spec.ts:520`, `:536` |
| AC6 | consumers compile unchanged except the approved T12 widening: `api/src/modules/infographics/dto/generate-from-chat.dto.ts:132`, `client/src/lib/api.ts` | `ideogram.service.spec.ts:225` (six locales accepted, `xx-XX` still rejected); Gate 1. **The `properties.service.ts` clause moved to US-TPL-007** (decision D3) |
| AC7 | `shared/locale.ts:81` (`marketForCountry`); CA profile in `MARKETS` | `locale.spec.ts:120` region (24 country cases) and the CA rows of AC1–AC3 tests |

**Reviewer Gate 1 (2026-12-10, combined epic branch @ `847296d`, with US-TPL-001):** backend `Test Files 93 passed (93)`, `Tests 1554 passed (1554)`; client `Test Files 113 passed (113)`, `Tests 1514 passed | 1 skipped (1515)` (pre-existing skip); `npm run check` exit 0.

---

## Definition of Done

- [x] All ACs checked ✅ · test cases recorded · Gate 1 passes
- [ ] PR merged · [x] [TASKS.md](./TASKS.md) checked · [x] status ✅ Done
- [ ] EPIC-MKT-01 row for US-MKT-001 points here (done at epic creation)

## Implementation Notes

- **D1:** MarketId includes IN, US, GB, CA, AE and EU; AC7 adds CA to AC2's original list.
- **D2:** LocaleId also includes en-CA. Canadian prices use C$/CAD, western K/M abbreviations and grouping, SQ FT and BED wording. Extraction canonicalises C$ and CA$ to C$; bare $ remains en-US.
- **D3:** properties.service.ts and shared/listingWorkflow.ts remain untouched. US-TPL-007 owns listing-country expansion and legacy property mapping: AE is not yet a valid listing country and EU has no single country to infer.
- **D4:** Existing uppercase SQ FT is retained for IN/US/GB/CA/AE; EU uses exact m².
- **D5:** LocaleConventions.symbolSpace explicitly controls currency spacing, true only for AE. Thus 2400000 formats as AED 2.4M; IN/US output remains unchanged.
- **D6:** MARKETS pins all six profiles' exact labels, photo sets, compliance and listing words in TC-TPL-002-03. Labels are India, United States, United Kingdom, Canada, UAE and Europe. Compliance labels are RERA, Lic. #, empty, empty, DLD Permit and empty, respectively. IN/AE required defaults are true and **await owner confirmation before merge**; all other defaults are false. All use FOR SALE; GB uses TO LET/pcm, AE uses FOR RENT with / year, and the others use FOR RENT with / month. PhotoSetId allows only us/in/eu folders: IN uses in, GB/EU use eu, and US/CA/AE use us. GB→eu and AE/CA→us are documented fallbacks; gb/ae assets are tracked by US-TPL-004 AC10.
- **D7:** Pure nullable helpers implement the requested signatures: marketForLocale(LocaleId | null | undefined), localeForMarket(MarketId | null | undefined), and marketForCountry(string | null | undefined), returning the matching id or null. Country codes trim and normalise case; IN/US/GB/CA/AE map directly, DE/FR/ES/IT/NL/IE/PT/BE/AT map to EU, and other countries remain unresolved.
- **D8:** resolveLocale precedence and ResolvedLocale shape are unchanged; localeFromTimezone has no new guesses. No designMarket was added.
- **D9:** All market data and helpers extend shared/locale.ts; it has no imports, I/O or ambient-state reads. The billing guard retains both scanned files, adds subscription/paymentCurrency/billingCurrency/whole-word plan after finding no legitimate matches, and checks all four new locales under differing ambient contexts.
- **Authorised SAR swap:** AC3 makes AED known. The two original unknown-token examples now use SAR: passthrough uses SAR 1,200,000 with Asia/Riyadh and retains null id/source none/token SAR; the direct unknown-token mapping checks SAR→null. Test names and intent remain intact. The original AED extraction assertion remains unchanged. Besides these, only the exact LOCALES key assertion changed among existing assertions.
- **Rounding observation only:** formatPriceForLocale(999_999, 'en-US') renders "$1000K" today. This is pre-existing and unchanged; the new-locale assertion that would lock in this quirk was removed as requested.
- **Symbol-after spacing observation:** applySymbol now adds a space for position "after" only when symbolSpace is true; before T9 it always did. No supported locale uses "after", so no current locale output changes.
- **T12 refusal-path fix:** AIChatBox.tsx and legacy/RightSidebar.tsx send resolveLocale's id to generate-from-chat. The old DTO enum would reject the four newly resolved locales with HTTP 400. DTO validation and Swagger enums now derive from Object.keys(LOCALES), and DTO/client API fields use LocaleId. class-validator tests accept all six locales and still reject xx-XX. infographic-prompt.builder.ts already accepts any LOCALES key. The UI consumers and usePropertyStore manual override cycle remain unchanged.
- **Type verification:** Plain Vitest does not check expectTypeOf, and api/tsconfig.json includes src only. The requested Vitest --typecheck command returned exit 0 even after temporarily adding gb to the expected PhotoSetId union, so its no-errors message does not verify this spec. A temporary TypeScript config targeting this exact spec was used with npx tsc --noEmit: correct types exited 0, the same deliberate mismatch failed with TS2344/exit 2, and the restored spec exited 0. The spec comment and TASKS.md Verification name this actual check. No deliberate mismatch remains.
- **Consumer review:** The five named consumers directly use the shared table/helpers and have no exhaustive LocaleId record or switch requiring changes. The client API type widening in T12 is the sole approved consumer change. Gate 1 passed; results follow below.
- **Other gates:** Gates 2/3 are not triggered: no UI components, CSS or visual tokens changed. Gate 4 smoke/integration was not run: the only backend boundary change is DTO enum widening, covered by real class-validator validation and the ai-generation suite; no module, controller, service, provider, schema or middleware changed.

Gate 1 (2026-12-10), executed sequentially:

- `npm run test:unit`: backend **93 files passed; 1554 passed (1554)**; client **112 files passed; 1498 passed | 1 skipped (1499)**; exit 0. No new failures or skips.
- `npm run check`: root TypeScript check and API TypeScript check both passed; **exit 0**. The unchanged UI consumers compile without edits.
- Spec-only type verification: `npx tsc --noEmit --project "$env:TEMP/us-tpl-002-locale-types.json"` **exit 0**, using the exact-spec configuration documented in TASKS.md. Temporary wrong PhotoSetId expectation: **TS2344, exit 2**; restored expectation: **exit 0**. Requested Vitest --typecheck runtime summary: **137 passed**, but it did not detect the mutation and is not counted as type verification.
D20 correction (owner decision 2026-12-14): current agent licence labels above are US Lic. # and no GB label (tokenized line hidden). Required flags and closed status are unchanged.
