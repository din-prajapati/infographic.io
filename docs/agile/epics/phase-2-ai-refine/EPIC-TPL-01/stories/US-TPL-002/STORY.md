---
title: Story Card — US-TPL-002
type: story
tags: [orion, story, tpl, locale]
updated: 2026-12-08
---

# Story Card — US-TPL-002 — MarketProfile in `shared/locale.ts` — IN, US, GB, AE, EU

> **Status:** 🔲 Not Started
> **Feature:** F-TPL-02 — Market data layer + saved default market
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-01-market-foundation](../../milestones/M-TPL-01-market-foundation.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** —
> **Supersedes:** US-MKT-001 (EPIC-MKT-01, moved 2026-12-08). Read EPIC-MKT-01's "Shape of `MarketProfile`" and "Design constraints" sections first.

---

## Story

*As an* agent outside the US and India
*I want* the product to know my market's currency, area unit, room wording and compliance label
*So that* templates and listings read as if a local agent wrote them

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `shared/locale.ts` `LocaleId` adds `en-GB`, `en-AE` and `en-EU` (Euro formatting, western grouping, `m²`); each has a `LOCALES` entry: GB `£`/sq ft/"3 BED", AE `AED` (symbol before, space)/sq ft/"3 BED", EU `€`/m²/"3 BED".
- [ ] **AC2 [happy-path]:** `shared/locale.ts` exports `MarketId = 'IN' | 'US' | 'GB' | 'AE' | 'EU'`, `MARKETS: Record<MarketId, MarketProfile>` and `marketForLocale(id)` / `localeForMarket(id)`. `MarketProfile` holds `{ id, locale, label, photoSet, compliance: { idLabel, required } , listingWords: { sale, rent, rentPeriod } }` with idLabel IN `RERA`, US `MLS#`, GB `EPC`, AE `DLD Permit`, EU and CA empty; `required` true for IN and AE only (owner to confirm before merge — recorded in Implementation Notes).
- [ ] **AC3 [currency-edge]:** `localeFromCurrencyToken` maps `£`/`GBP` → en-GB, `AED`/`د.إ` → en-AE, `€`/`EUR` → en-EU; `formatPriceForLocale` renders 750000 GB → "£750K", 2400000 AE → "AED 2.4M", 450000 EU → "€450K" (abbreviation thresholds as en-US).
- [ ] **AC4 [null-input]:** An unknown or empty token still resolves to `{ id: null, source: 'none' }` and price passthrough is unchanged (rule: never invent a market).
- [ ] **AC5 [security]:** The existing "never read billing" guard test is extended to cover the new locales: no `shared/locale.ts` export reads plan, subscription or payment currency.
- [ ] **AC7 [edge-case]:** `CA` (already in `LISTING_COUNTRIES`) is a `MarketId` too: `C$`/CAD, sq ft, "3 BED", no registration label (`required: false`), `us` photo set. `marketForCountry(country)` maps listing countries to markets: IN→IN, US→US, GB→GB, CA→CA, AE→AE, and EU member countries (`DE, FR, ES, IT, NL, IE, PT, BE, AT`)→EU; anything else → `null` (never guess).
- [ ] **AC6 [regression]:** All existing `shared/locale` tests and every consumer (`listingBindings.ts`, `PropertyDetailsForm.tsx`, `AIChatBox.tsx`, `infographic-prompt.builder.ts`) compile and pass unchanged; `properties.service.ts` country mapping recognises `en-AE`/AED and `en-EU`/EUR.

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
| TC-TPL-002-01 | Unit | P0 | resolveLocale({rawPriceText:'£750,000'}) → en-GB, source typed-symbol | 🔲 | |
| TC-TPL-002-02 | Unit | P0 | formatPriceForLocale(2400000,'en-AE') → "AED 2.4M" | 🔲 | |
| TC-TPL-002-03 | Unit | P0 | MARKETS.IN.compliance.idLabel === 'RERA'; MARKETS.EU.compliance.required === false | 🔲 | |
| TC-TPL-002-04 | Unit | P1 | Unknown token 'XYZ' → id null, passthrough unchanged | 🔲 | |
| TC-TPL-002-05 | Unit | P0 | Billing guard covers new locales | 🔲 | |

---

## Definition of Done

- [ ] All ACs checked ✅ · test cases recorded · Gate 1 passes
- [ ] PR merged · [TASKS.md](./TASKS.md) checked · status ✅ Done
- [ ] EPIC-MKT-01 row for US-MKT-001 points here (done at epic creation)
