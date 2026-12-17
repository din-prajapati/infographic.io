---
title: PR Task List — US-TPL-002
type: tasks
tags: [orion, tasks, tpl]
updated: 2026-12-10
---

# PR Task List — US-TPL-002 — MarketProfile in `shared/locale.ts` — IN, US, GB, CA, AE, EU

> **Story:** [STORY.md](./STORY.md)
> **Epic branch:** `feat/tpl/epic-tpl-01-market-templates`
> **PR:** #_____ (milestone PR)
> **Status:** Task list prepared; implementation not started.
> **Run protocol:** T0 fills this file only. Each later "next task" run executes one task below, records its test result, and ticks only that task. No git add, commit, push, branch creation or branch switching; remain at the supplied detached HEAD.

---

## Four Pillars Pre-flight

- [x] **Brain** — STORY.md filled: ACs, out-of-scope, AI Implementation Prompt
- [x] **Muscle** — T1..T12 below, split by AC and file, with exact test commands; execute T12 after T10 and before T11
- [x] **Map** — [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd)
- [x] **Env** — [ENV.yaml](../../ENV.yaml)

---

## Task Breakdown

> Tasks are ordered tests first, then implementation. TASKS.md bookkeeping accompanies each task; T11 also adds the required Implementation Notes. Commit subjects are hand-off text only: `{type}(tpl): T{n} {summary} — US-TPL-002`; this sandbox cannot commit.

### Scope and constraints

- Allowed files: this TASKS.md, STORY.md (Implementation Notes only, in T11), `shared/locale.ts`, and `api/tests/ai-generation/locale.spec.ts`.
- Approved scope addition for T12 only: `api/src/modules/infographics/dto/generate-from-chat.dto.ts`, `client/src/lib/api.ts`, and existing DTO coverage in `api/tests/ai-generation/ideogram.service.spec.ts` (found during T8 planning). No new DTO spec is needed.
- Everything lives in `shared/locale.ts`, which must have no imports. No parallel market module, I/O, ambient-state reads, `designMarket`, new timezone guesses, or resolution precedence/shape changes.
- Leave `shared/listingWorkflow.ts`, `LISTING_COUNTRIES`, and `properties.service.ts` untouched. D3 moves AC6's properties mapping clause to US-TPL-007: AE is not yet a valid listing country, and EU cannot imply a single country.
- Consumers remain unchanged. If an edit is needed to compile, stop and report the file, line and reason; do not edit it.
- Exception: T12 widens only the client API locale type as explicitly approved. Do not edit AIChatBox.tsx, RightSidebar.tsx, PropertyDetailsForm.tsx or usePropertyStore.ts; the manual override cycle stays empty/en-IN/en-US by design. If a check requires such an edit, stop and report the line.
- Keep every existing test assertion except the explicitly authorised exact LOCALES key assertion and the AED-to-SAR unknown-token examples authorised below for T3. No `.skip`, `.todo`, `.only`, or weakening of tests.
- During tests-first tasks, run the full locale spec and record expected failures against unimplemented contracts. A test-writing task is complete when its exact assertions are written and its command has run; this does not mean the story is green. Implementation tasks may still have failures belonging to later tasks; record them explicitly. T11 requires green gates.

### Regression conflict found during T0 — resolved

The brief requires both AED recognition and unchanged existing assertions. In the existing locale spec:

- Lines 182–185 resolve `AED 1,200,000` with `Asia/Dubai`, then require `id === null` and `source === 'none'`.
- Line 218 requires `localeFromCurrencyToken('AED')` to be null.

Resolved by reviewer decision supplied by the owner on 2026-12-10: AC3 makes AED known, so preserve both tests' unknown-token intent using SAR. In T3 only:

- Keep `falls through to passthrough while preserving the typed token` and its three assertions; use `{ rawPriceText: 'SAR 1,200,000', timezone: 'Asia/Riyadh' }`, expecting null id, source `none`, and currencyToken `SAR`.
- In `maps only tokens we have a table entry for`, replace only `localeFromCurrencyToken('AED')` with `localeFromCurrencyToken('SAR')`, still expecting null. Keep the other two lines unchanged.
- Leave `extractCurrencyToken('AED 1,200,000')` → `AED` in `reads alphabetic codes and Rs.` unchanged.

These are the only authorised existing assertion changes besides the LOCALES key assertion. List the SAR edits in T3's final NOTES and record this decision in STORY.md Implementation Notes in T11. No test edits for this resolution are made in T1. Baseline line numbers above will shift as tests are added.

### Tests first

T6 verification: `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` → **85 failed | 52 passed (137)**. Added 24 runtime country cases: five direct market codes, nine EU-member codes, two normalisation cases and eight unsupported/empty inputs. All 24 fail as expected because marketForCountry is not implemented until T10. Added its exact nullable helper type assertion (runtime-passing; actual type verification deferred to T11 as recorded below). The prior 61 expected failures remain. No existing assertions or production files changed.

T5 verification: `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` → **61 failed | 51 passed (112)**. The strengthened static billing scan passes. Before extending it, comment-stripped shared/locale.ts and infographic-prompt.builder.ts had zero matches for whole-word subscription, paymentCurrency, billingCurrency or plan; all four identifiers were added while preserving the original list and both scanned paths. Updated the exact sorted six-locale key assertion and added four price cases with two differing ambient billing contexts and finally-block global restoration. Five additional expected failures reflect the missing locale keys and four new-locale prices; the previous 56 expected failures remain. The other 26 original tests pass, including the authorised SAR cases. No production changes.

T4 verification: `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` → **56 failed | 52 passed (108)**. All 14 new unknown/empty passthrough cases pass without production changes. The previous 56 tests-first failures remain expected. Removed the 999_999 → 1000K assertion and its comment from the four new-locale boundary cases per reviewer direction; 999 / 1_000 / 1_000_000 remain. No existing regression assertions changed in this run.

T3 verification: `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` → **56 failed | 38 passed (94)**. Added 33 cases: 30 expected failures for unimplemented currency/extraction/formatting contracts, and three passing US dollar regressions. The prior 26 expected failures remain. All 27 original tests pass, including the two authorised SAR unknown-token examples; the existing AED extraction assertion is unchanged. The 999999 → 1000K assertion added here was subsequently removed in T4 per reviewer direction; it is not a required contract.

T2 verification: `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` → **26 failed | 35 passed (61)**. T2 adds 20 cases: 19 expected failures for absent MARKETS/helpers and one runtime-passing type-contract case (type assertions require TypeScript checking). The seven T1 failures remain expected; all 27 original tests remain unchanged and passing. Unknown runtime ids also cover `toString` and `__proto__` to ensure inherited object keys cannot invent a market.

T1 verification: `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` → **7 failed | 34 passed (41)**. All 27 existing tests pass unchanged. The seven expected new failures are four absent LOCALES entries, two absent existing-locale symbolSpace fields, and EU area returning `110 SQ FT` instead of `110 m²`; implementation belongs to T7. Four new room cases and three SQ FT cases already pass through current fallback behaviour.

- [x] **T1 — AC1 × `api/tests/ai-generation/locale.spec.ts`: pin new locale conventions.** Estimate: 20 min. Assert GB/AE/EU and D2's CA symbols, symbol position/spacing, western grouping, descending en-US K/M thresholds, uppercase `SQ FT` for GB/AE/CA, and exact EU `m²`. Assert `formatAreaForLocale(110, 'en-EU') === '110 m²'`, `(1200, 'en-GB') === '1,200 SQ FT'`, and western rooms for all four, including `(3, 2, 'en-AE') === '3 BED | 2 BATH'`. Pin old locales' `symbolSpace: false`.
  - Test (from repository root): `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`

- [x] **T2 — AC2 × `api/tests/ai-generation/locale.spec.ts`: pin the full MarketProfile contract (TC-TPL-002-03).** Estimate: 20 min. Use one exact `toEqual` on all of MARKETS with every value in the table below; cover all six locale/market round-trips. Pin `marketForLocale(id: LocaleId | null | undefined): MarketId | null` and `localeForMarket(id: MarketId | null | undefined): LocaleId | null`, including null, undefined and runtime unknown inputs returning null (cast only for invalid runtime-input tests). Verify PhotoSetId permits only `us | in | eu` through the typed contract.
  - Test (from repository root): `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`

| id | locale | label | photoSet | compliance.idLabel | compliance.required | listingWords.sale | listingWords.rent | listingWords.rentPeriod |
|---|---|---|---|---|---|---|---|---|
| IN | en-IN | India | in | RERA | true | FOR SALE | FOR RENT | / month |
| US | en-US | United States | us | Lic. # | false | FOR SALE | FOR RENT | / month |
| GB | en-GB | United Kingdom | eu | (empty) | false | FOR SALE | TO LET | pcm |
| CA | en-CA | Canada | us | empty string | false | FOR SALE | FOR RENT | / month |
| AE | en-AE | UAE | us | DLD Permit | true | FOR SALE | FOR RENT | / year |
| EU | en-EU | Europe | eu | empty string | false | FOR SALE | FOR RENT | / month |

- [x] **T3 — AC3 × `api/tests/ai-generation/locale.spec.ts`: pin currency recognition and prices (TC-TPL-002-01/02).** Estimate: 25 min. Assert full resolved objects for `£750,000`, `AED 2,400,000`, `€450,000`, `C$ 899,000`, `EUR 450000`, and `د.إ 2,400,000` (exact token, locale and typed-symbol source). Pin token mappings for £/GBP, AED/د.إ, €/EUR, C$/CAD; bare $ stays en-US. Test `CA$` extraction too, canonicalising it to `C$`. Pin exact prices £750K, AED 2.4M, €450K and C$899K; pin 950 as £950, AED 950, €950 and C$950. Test K/M threshold boundaries for every new locale. Preserve existing extraction outputs. Report the AED regression conflict above if still unresolved; do not rewrite existing assertions without owner direction.
  - Test (from repository root): `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`

- [x] **T4 — AC4 × `api/tests/ai-generation/locale.spec.ts`: pin unknown and empty passthrough (TC-TPL-002-04).** Estimate: 10 min. Exact `resolveLocale({ rawPriceText: 'XYZ 100000' })` result is `{ id: null, currencyToken: 'XYZ', source: 'none' }`; `formatPriceForLocale(100_000, null, 'XYZ') === 'XYZ 100K'`. Pin empty input's full result `{ id: null, currencyToken: null, source: 'none' }`, unknown/empty direct token mappings to null, and no-symbol passthrough `100K`. Preserve existing precedence and timezone assertions; AC4 requires no production change if these already pass.
  - Test (from repository root): `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`

- [x] **T5 — AC5 × `api/tests/ai-generation/locale.spec.ts`: extend billing separation (TC-TPL-002-05).** Estimate: 20 min. In `locale/billing separation — AC8`, change only the existing key assertion to exact sorted `['en-AE', 'en-CA', 'en-EU', 'en-GB', 'en-IN', 'en-US']`. Add explicit deterministic price assertions for every new locale regardless of ambient billing context, following the existing pattern. Keep the scan of `shared/locale.ts` and the prompt builder. Before extending the forbidden identifier regex with `subscription`, `paymentCurrency`, `billingCurrency` and whole-word `plan`, inspect comment-stripped scanned code for legitimate matches. Add terms only if clear; otherwise report matches without weakening the guard. Preserve existing forbidden identifiers.
  - Test (from repository root): `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`

- [x] **T6 — AC7 × `api/tests/ai-generation/locale.spec.ts`: pin country mapping.** Estimate: 15 min. Assert IN→IN, US→US, GB→GB, CA→CA, AE→AE; each of DE, FR, ES, IT, NL, IE, PT, BE, AT→EU. Assert `de`→EU and ` GB `→GB; CH, SA, EU (not a country code), unknown, empty, whitespace, null and undefined→null. CA's complete profile, locale and currency contract is already pinned by T1–T3; do not duplicate a spec file.
  - Test (from repository root): `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`

### Implementation

T10 verification: `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` → **137 passed (137)**. All 24 country cases now pass: five direct mappings, nine EU-member codes, trimmed/case-insensitive normalisation and null for unsupported/empty inputs. No remaining runtime failures in the locale spec. LISTING_COUNTRIES and properties.service.ts remain untouched. Next is T12 (DTO/client compatibility), then T11 (gates, actual type verification and Implementation Notes).

T9 verification: `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` → **24 failed | 113 passed (137)**. All 22 currency/extraction/AE-spacing failures from T8 now pass, including full resolved objects, Canadian prefix canonicalisation, Arabic AED extraction, exact prices, thresholds and all four ambient-state cases. All 27 original tests and the static billing guard pass. Remaining runtime failures: **T10: 24**, all due to the unimplemented marketForCountry helper. Type checking remains T11; the approved DTO/client widening remains T12 after T10. Symbol spacing is driven by the explicit field for either symbol position; no locale-specific formatting branch. Resolution precedence, timezone logic and null passthrough are unchanged.

T8 verification: `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` → **46 failed | 91 passed (137)**. All 19 previously failing market/profile/helper cases now pass, including exact D6 values, all round-trips and null/unknown/inherited-key inputs. Remaining failures: **T9: 22** (seven typed resolutions, eight token mappings, three extractions, two AE price examples, one AE threshold case, one AE ambient-state case); **T10: 24** (country mapping cases). Static billing guard and all original tests pass; type checking remains T11. Helpers search only explicit profile values, avoiding inherited-key lookups. Added approved T12 planning only; no DTO/client/spec edits for T12 yet.

T7 verification: `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` → **65 failed | 72 passed (137)**. All 14 AC1 convention/area/room cases now pass, as do all 27 original tests (including the exact updated locale-key assertion) and the static billing guard. Twenty previously failing cases now pass. Remaining failures by owner: **T8: 19** (MARKETS object, six market/locale round-trips, twelve null/unknown helper cases); **T9: 22** (seven typed resolutions, eight currency-token mappings, three token extractions, two AE price examples, one AE threshold case, one AE ambient-state case); **T10: 24** (country mapping cases). AE currently renders AED2.4M/AED950 because wiring symbolSpace belongs to T9. Type assertions remain deferred to T11. Runtime trace confirmed the five named consumers directly import shared locale helpers/table; the shared module has no imports. No consumer, resolution, extraction, timezone or formatter code was edited.

- [x] **T7 — AC1 × `shared/locale.ts`: add locale conventions.** Estimate: 20 min. After the regression conflict is resolved, extend LocaleId/LOCALES with en-GB, en-CA, en-AE, en-EU. Add an explicit `symbolSpace: boolean` field, false on existing locales and GB/CA/EU, true on AE; use western rooms/grouping and en-US thresholds. Keep existing IN/US outputs unchanged. EU uses exact `m²`; other area labels stay `SQ FT`. No formatting special case by locale id. T9 wires the spacing field into symbol rendering.
  - Test (from repository root): `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`

- [x] **T8 — AC2 × `shared/locale.ts`: export market data and locale helpers.** Estimate: 20 min. Export `MarketId = 'IN' | 'US' | 'GB' | 'CA' | 'AE' | 'EU'`, `PhotoSetId = 'us' | 'in' | 'eu'`, the exact MarketProfile shape and `MARKETS: Record<MarketId, MarketProfile>` from T2's table. Implement D7's marketForLocale/localeForMarket signatures with null/undefined/unknown→null. Comment that GB→eu and AE/CA→us are photo fallbacks until appropriate folders exist (gb/ae belong to US-TPL-004 AC10). No imports, I/O or ambient state.
  - Test (from repository root): `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`

- [x] **T9 — AC3 × `shared/locale.ts`: recognise currency tokens and apply symbol spacing.** Estimate: 25 min. Extend mappings for £/GBP, AED/د.إ, €/EUR, C$/CAD. Minimally extend extraction for C$/CA$→C$ and د.إ; preserve tested old extraction and bare $→en-US. Drive rendering from symbolSpace so AE yields exact `AED 2.4M` and `AED 950`. Preserve IN/US strings, null passthrough, resolveLocale precedence/ResolvedLocale shape and localeFromTimezone unchanged. No billing reads.
  - Test (from repository root): `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`

- [x] **T10 — AC7 × `shared/locale.ts`: implement pure country mapping.** Estimate: 10 min. Export `marketForCountry(country: string | null | undefined): MarketId | null`, trim and normalise case, implement exactly T6's mappings and return null otherwise. Do not extend LISTING_COUNTRIES or edit properties.service.ts; no guess for EU's individual country.
  - Test (from repository root): `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`

### Final verification and notes

T11 verification (2026-12-10): **Gate 1 passed**, in the required order. `npm run test:unit` → backend `Test Files 93 passed (93)`, `Tests 1554 passed (1554)`; client `Test Files 112 passed (112)`, `Tests 1498 passed | 1 skipped (1499)`; unit command exit 0. Then `npm run check` → root tsc and API tsc both passed, exit 0. No new failures, skips or consumer compilation edits. The locale suite has 137 passing runtime cases. Requested Vitest --typecheck failed to detect a deliberate type mismatch (exit 0); the verified tsc --noEmit fallback passed, rejected the temporary mismatch with TS2344/exit 2, and passed after restoration (exit 0). See reproducible configuration under Verification below. Implementation Notes record D1–D9, owner confirmation pending for IN/AE required defaults, authorised SAR replacements, both rounding/spacing observations, T12 boundary fix and gate decisions. Only the spec verification comment and these two documentation files changed in T11. STORY.md status/ACs/DoD remain untouched; no git add/commit was run.


T12 verification: tests were added before the DTO/client change. Focused command `cd api && npx vitest run tests/ai-generation/ideogram.service.spec.ts tests/ai-generation/locale.spec.ts --reporter=verbose` initially produced **4 failed | 160 passed (164)**, with exactly en-GB/en-CA/en-AE/en-EU rejected on locale. After implementation: **164 passed (164)**. Additional required command `cd api && npx vitest run tests/ai-generation --reporter=verbose` → **16 files passed; 362 passed (362)**. All six locale validation cases pass and xx-XX still yields an isEnum error on locale. DTO validation/Swagger derive enums from Object.keys(LOCALES); DTO/client locale fields use LocaleId. No prohibited consumers changed. Full type/gate checks and Implementation Notes remain T11.

T11 Implementation Notes reminder (reviewer observation): applySymbol now adds a space for position "after" only when symbolSpace is true; before T9 it always added that space. No current locale uses "after", so this causes no output changes for supported locales.

- [x] **T12 — AC3/AC6 × `generate-from-chat.dto.ts` + `client/src/lib/api.ts` + existing DTO spec. Execute after T10, before T11.** Estimate: 25 min. Reviewer finding: AIChatBox.tsx:802 and legacy/RightSidebar.tsx:541 send resolveLocale's id to chat generation; after T9, known symbols yield new locales that the DTO's old en-US/en-IN enum rejects with HTTP 400, violating degrade-never-block. First extend `api/tests/ai-generation/ideogram.service.spec.ts` (existing GenerateFromChatDto validation tests found at baseline line 225) using class-validator `validate()`: each of six LocaleIds has no locale error; xx-XX still has a locale error. Then derive DTO validation and Swagger enum values from `Object.keys(LOCALES)` and type its field as LocaleId. In client/src/lib/api.ts, import LocaleId from @shared/locale and type locale?: LocaleId. Preserve unknown-string rejection and all other validation. No edits to the four prohibited consumers above. Record the finding in T11 Implementation Notes and that infographic-prompt.builder.ts already accepts any LOCALES key. Required subject: `fix(tpl): T12 chat generation accepts every market locale — US-TPL-002`.
  - Test (from repository root, run before and after implementation): `cd api && npx vitest run tests/ai-generation/ideogram.service.spec.ts tests/ai-generation/locale.spec.ts --reporter=verbose`

T11 Implementation Notes reminder: record as an observation only that formatPriceForLocale(999_999, en-US) renders "$1000K" today. This is pre-existing behaviour, unchanged in this story; do not add a regression assertion that locks it in for the new locales.

T11 review follow-up (deferred; do not execute before T11): `npm run check` does not check this spec because api/tsconfig.json includes only src/**/*, and plain Vitest does not evaluate expectTypeOf. Run `cd api && npx vitest run tests/ai-generation/locale.spec.ts --typecheck`; temporarily break a type to prove it fails, then restore it. If effective, update the type-test comment to name that exact command and add it to Verification. If ineffective/unavailable, report that in NOTES and actually run `npx tsc --noEmit` on the spec with the necessary options, then make the comment accurately describe that check. Do not retain the current claim without evidence.

- [x] **T11 — AC6 × verification; `STORY.md` Implementation Notes and locale spec type-check comment.** Estimate: 30 min, including the approximately 10-minute type check. Recheck unchanged consumers: `api/src/modules/ai-generation/services/infographic-prompt.builder.ts`, `client/src/components/ai-chat/AIChatBox.tsx`, `client/src/components/editor/PropertyDetailsForm.tsx`, `client/src/components/editor/legacy/RightSidebar.tsx`, and `client/src/lib/listingBindings.ts`. Inspect LocaleId-indexed records/switches and relevant call paths; stop with exact file/line/reason if an edit is required. Confirm old behaviour via existing assertions and all new exact contracts via the locale suite. Run Gate 1 in the order below and wait for completion; compare failures against baseline 1498 passed / 1 skipped, not totals. Add Implementation Notes covering D1–D9: six markets including CA; en-CA/extraction; D3 deferral; SQ FT/m²; generic symbol spacing; exact profile values/photo fallbacks and IN/AE required defaults awaiting owner confirmation before merge; pure nullable helper signatures; unchanged resolution/timezone and no designMarket; one import-free module. Record gate evidence and any owner resolution of the AED regression conflict. Do not tick STORY.md ACs, change status, or close/cascade the story.
  - Focused test (from repository root): `cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`
  - Gate 1, from repository root, sequentially: `npm run test:unit`, then `npm run check`.

---

## Verification

```bash
npm run test:unit
npm run check
```

Run the focused command from the repository root for each task; return to the root before Gate 1 commands. Tests-first failures must be recorded, never skipped or disguised. Gate 1 is mandatory in T11. Gates 2/3 are not triggered (no UI component/CSS/token changes). Gate 4 smoke/integration was not run: T12 widens DTO validation only, verified with class-validator and ai-generation tests; no module/controller/service/provider/schema/middleware changed.

### Spec type verification (T11)

The requested `cd api && npx vitest run tests/ai-generation/locale.spec.ts --typecheck` runs the 137 tests but does not check these expectTypeOf assertions: temporarily adding gb to the expected PhotoSetId union still exited 0. Restored immediately. Do not treat the reported no-type-errors line as proof.

Verified fallback, run from the repository root in PowerShell (temporary config targets only this spec and its imports):

```powershell
$localeTypeRoot = (Get-Location).Path
$localeTypeConfig = Join-Path $env:TEMP 'us-tpl-002-locale-types.json'
$localeTypeOptions = @{
  compilerOptions = @{
    noEmit = $true
    strict = $true
    skipLibCheck = $true
    esModuleInterop = $true
    target = 'ES2021'
    module = 'ESNext'
    moduleResolution = 'bundler'
    baseUrl = $localeTypeRoot
    paths = @{ '@shared/*' = @('shared/*') }
  }
  files = @((Join-Path $localeTypeRoot 'api/tests/ai-generation/locale.spec.ts'))
}
[System.IO.File]::WriteAllText($localeTypeConfig, ($localeTypeOptions | ConvertTo-Json -Depth 8), [System.Text.UTF8Encoding]::new($false))
npx tsc --noEmit --project "$env:TEMP/us-tpl-002-locale-types.json"
```

Proof: original types exit 0; temporarily adding gb to the expected PhotoSetId union fails TS2344 at the exact assertion (exit 2); restoring the original spec returns exit 0. No mutation remains. This checks both expectTypeOf cases, including all market/helper/profile/PhotoSetId contracts; npm run check alone does not include this spec.
D20 correction (owner decision 2026-12-14): label-column pins now use US Lic. # and empty GB; other historical profile fields remain as originally recorded.
