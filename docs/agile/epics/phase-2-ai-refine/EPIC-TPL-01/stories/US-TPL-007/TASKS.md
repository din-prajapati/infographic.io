---
title: PR Task List — US-TPL-007
type: tasks
tags: [orion, tasks, tpl]
updated: 2026-12-11
---

# PR Task List — US-TPL-007 — The Property's country sets the design's market

> **Story:** [STORY.md](./STORY.md)
> **Epic branch:** `feat/tpl/epic-tpl-01-market-templates`
> **PR:** #_____ (milestone PR)
> **Execution:** T1–T16 executed under the owner's one-task-per-run brief. Gate 1: run by reviewer; story status and ACs remain unchanged. Gate 2 visual verification remains unrun.

---

## Four Pillars Pre-flight

- [x] **Brain** — STORY.md filled: ACs, out-of-scope, AI Implementation Prompt
- [x] **Muscle** — T1..Tn below (one per AC × file) + exact test commands
- [x] **Map** — [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd)
- [x] **Env** — [ENV.yaml](../../ENV.yaml)

---

## Task Breakdown

One task per later run, in order; update this checklist and record the actual test result for that task. Each implementation task changes only its named source file; each test task changes only its named existing spec. TASKS.md is the progress record. Final task additionally writes STORY.md Implementation Notes only. Subject format: `{type}(tpl): T{n} {summary} — US-TPL-007`.

Do not add/commit, push, create/switch branches, tick STORY.md ACs, or change story status. Worktree verified clean on `feat/tpl/epic-tpl-01-market-templates`, HEAD `98ee459`, before T0. No replay files or other out-of-scope files are written. Tests precede source changes: new contract failures are expected during test-only tasks; record them explicitly, without weakening assertions. Stop if a named unchanged consumer spec breaks, or if a V3 binder is found reading locale/country for formatting.

### Contract tests first

- [x] **T1 — AC1 × `api/tests/listing/listing-workflow.spec.ts`: country, currency, parsing and review contracts (25 min).** Pin the exact ordered 14-country and six-currency arrays from D1 and all country defaults in the single exported map. Assert AED/`د.إ`, €/EUR, case-insensitive codes, bare amounts for AE/IT, bare `$` rejection for AE/EU and retained US/CA meanings. Pin `AED 12,000 / month` to amount `12000`, AED, rent/month. Assert AE bare-price and DE euro `pricingPatch` results. Validate AE/AED and DE/EUR; reject ZZ/SAR with exact `property.country: choose ...` / `property.currency: choose ...` messages containing the new ordered lists. For `Price: AED 2,400,000`, assert amount values exactly `['2400000']` and currency values exactly `['AED']`. Also exercise unlabeled prose and scale-token exclusion for all new tokens so extraction does not double-count.
  - Test (cwd `api`): `npx vitest run tests/listing/listing-workflow.spec.ts --reporter=verbose`
- [x] **T2 — AC5 × `api/tests/listing/listing-workflow.spec.ts`: exact display regression contracts (15 min).** Assert AE sale `2400000` AED → `AED 2.4M`, DE sale `450000` EUR → `€450K`, AE rent `120000` AED/year → `AED 120K / year`, and AED `950` → `AED 950`. Re-assert current IN `8500000` INR → `₹85 Lakh`, US `500000` USD → `US$500,000`, GB `750000` GBP → `£750,000`, CA `500000` CAD → `CA$500,000`; preserve every existing assertion.
  - Test (cwd `api`): `npx vitest run tests/listing/listing-workflow.spec.ts --reporter=verbose`
- [x] **T3 — AC2 × `api/tests/ai-generation/locale.spec.ts`: country precedence contracts (10 min).** Add TC-TPL-007-01: `designMarket({property:{country:'AE'}}, 'IN')` → `AE`, `de` / ` FR ` → `EU`, GB → GB. Assert exact D4 signature/type and country wins over a differing fallback. Extend this spec, never a parallel spec.
  - Test (cwd `api`): `npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`
- [x] **T4 — AC4 × `api/tests/ai-generation/locale.spec.ts`: null resolution contracts (10 min).** Add TC-TPL-007-02: ZZ with IN fallback → IN; ZZ without fallback → null; null/undefined listing, undefined/null/empty country → supplied fallback or null. Explicit null fallback remains null. No MARKETS lookup receives null; no new label/photo lookup or invalid-country formatting path is introduced (D9).
  - Test (cwd `api`): `npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`
- [x] **T5 — AC6 × `api/tests/ai-generation/locale.spec.ts`: billing guard (15 min).** Extend the existing static guard and stubbed-billing-globals test to cover `designMarket`; retain all scanned files and assertions. Pin mapped AE → AE and unmapped ZZ → null (or explicit IN fallback → IN) under differing billing globals. Do not read organization, plan, subscription or payment/billing currency in resolution.
  - Test (cwd `api`): `npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`
- [x] **T6 — AC2 × `client/src/lib/__tests__/v3ListingWorkflow.spec.ts`: timezone helper and saved-design contracts (15 min).** Pin `listingDesignMarket(DE, 'Asia/Kolkata')` → EU, country priority for IN/US/GB/CA, and unchanged `resolveSlot` price/specs/room/intent/licence outputs for those four countries. Test the omitted-timezone path using a stubbed `Intl.DateTimeFormat` result, restored after the test, so only the helper reads browser timezone.
  - Test (cwd `client`): `npx vitest run src/lib/__tests__/v3ListingWorkflow.spec.ts --reporter=verbose`
- [x] **T7 — AC4 × `client/src/lib/__tests__/v3ListingWorkflow.spec.ts`: unresolved timezone contracts (10 min).** With an unmapped ZZ record via cast, Kolkata → IN; `Antarctica/Troll` → null (confirmed: current `localeFromTimezone` recognises only Kolkata/Calcutta and America/*). Explicit unsupported timezone must not read browser timezone. A throwing browser timezone read with omitted argument → no fallback/null; known country still wins. Assert no market is invented.
  - Test (cwd `client`): `npx vitest run src/lib/__tests__/v3ListingWorkflow.spec.ts --reporter=verbose`
- [x] **T8 — AC3 × `client/src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx`: both Country controls (25 min).** In each relevant panel screen, assert the exact 14 option values/labels in D7 order and the exact helper text under that control. Find-listing select AE → pending country AE, currency AED, amount null; DE → EUR, amount null. Form select with amount null sets AE/AED and DE/EUR; with a non-null amount retains amount and currency. Preserve numeric hint and Listing source text assertions.
  - Test (cwd `client`): `npx vitest run src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx --reporter=verbose`
- [x] **T9 — AC5 × `api/tests/properties/properties.service.spec.ts`: legacy and saved-record contracts (20 min).** Mock Prisma only. An en-AE/AED legacy row → country AE/currency AED; independently exercise locale en-AE and currency AED mapping. en-EU/EUR and currency-only EUR rows keep existing country fallback IN and currency EUR (no DE inference). Preserve exact existing IN/US/GB/CA mapping, including recognized-locale precedence. A valid DE/EUR ListingRecord goes through create then get, deep-equals the saved record and validates with `[]`.
  - Test (cwd `api`): `npx vitest run tests/properties/properties.service.spec.ts --reporter=verbose`

### Source changes after contracts

- [x] **T10 — AC1 × `shared/listingWorkflow.ts`: supported inputs (25 min).** D1 arrays: `['IN','US','GB','CA','AE','DE','FR','ES','IT','NL','IE','PT','BE','AT']` and `['INR','USD','GBP','CAD','AED','EUR']`. Export ONE `LISTING_DEFAULT_CURRENCY` map, old four unchanged, AE→AED, all nine EU countries→EUR. Use it in `parseListingPrice`. Add AED/د.إ/€/EUR to parsing, `pricingPatch` token detection, free-text review pattern and unlabeled Indian-scale negative lookbehind. Preserve bare-$ rules and all existing parsing. Validation derives from the extended arrays. Do not change display yet; T2 display failures remain expected until T11.
  - Test (cwd `api`): `npx vitest run tests/listing/listing-workflow.spec.ts --reporter=verbose`
- [x] **T11 — AC5 × `shared/listingWorkflow.ts`: compact new-currency display (15 min).** For AED/EUR only, call imported `formatPriceForLocale(Number(amount), 'en-AE' | 'en-EU')`, then append the existing rent suffix once. Keep INR/USD/GBP/CAD output byte-for-byte, including grouping, precision and zero handling. Shared dependency direction remains listingWorkflow→locale; locale imports nothing. Record compact AED/EUR versus full-grouped GBP/USD/CAD as an inconsistency for US-TPL-005 in T16.
  - Test (cwd `api`): `npx vitest run tests/listing/listing-workflow.spec.ts --reporter=verbose`
- [x] **T12 — AC2 × `shared/locale.ts`: pure designMarket (10 min).** Add exactly `designMarket(listing: { property: { country?: string | null } } | null | undefined, fallback?: MarketId | null): MarketId | null`. Use mapped property country, else fallback, else null; this also fulfils T4/AC4 and T5/AC6. Read only country/fallback; no imports, Intl, globals or I/O. No unrelated locale edits.
  - Test (cwd `api`): `npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose`
- [x] **T13 — AC2 × `client/src/lib/v3ListingWorkflow.ts`: one client market entry point (15 min).** Add `listingDesignMarket(record: ListingRecord, timezone?: string): MarketId | null`, routing through `designMarket(record, marketForLocale(resolveLocale({ timezone }).id))`. Read `Intl.DateTimeFormat().resolvedOptions().timeZone` only for undefined argument; catch failure and use no fallback. No orgDefault or rawPriceText is supplied. Implements AC4 fallback tests too. Preserve every existing binder output; audit below permits no binder rewiring. No change to listingBindings.ts.
  - Test (cwd `client`): `npx vitest run src/lib/__tests__/v3ListingWorkflow.spec.ts --reporter=verbose`
- [x] **T14 — AC3 × `client/src/components/editor/v3/V3ListingPanel.tsx`: countries and defaults (25 min).** Extend the one `countries` label map in D7 order: India, United States, United Kingdom, Canada, United Arab Emirates, Germany, France, Spain, Italy, Netherlands, Ireland, Portugal, Belgium, Austria. Both selects use the 14-country list and show `Templates, price format and licence label follow this country.` below the select using existing `v3-lp-help`, no CSS. Replace find-listing's inline default map with imported `LISTING_DEFAULT_CURRENCY`; preserve its unconditional amount reset. Form `changeProperty` currently has no country/currency behavior: set default only when country changes and `amount === null`; otherwise retain currency/amount. Keep numeric hint en-IN/en-US and State RERA/MLS option wording unchanged.
  - Test (cwd `client`): `npx vitest run src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx --reporter=verbose`
- [x] **T15 — AC5 × `api/src/modules/properties/properties.service.ts`: legacy row mapping (15 min).** Extend existing country precedence with en-AE or AED→AE; allow AED/EUR currency passthrough. Preserve recognized existing locale precedence and old rows exactly. en-EU/EUR does not identify a country: retain existing fallback, not DE or a synthetic EU country. No schema, auth, storage or other service changes.
  - Test (cwd `api`): `npx vitest run tests/properties/properties.service.spec.ts --reporter=verbose`
- [x] **T16 — AC1–AC6 verification × `STORY.md` Implementation Notes only, plus TASKS.md evidence (45 min + check runtime).** Run targeted unchanged consumer specs below; if any fail, stop and report without editing them. Gate 1: run by reviewer. Owner scope update (2026-12-11): do not run `npm run test:unit` or `npm run check` in this task because of machine memory; the reviewer runs Gate 1 afterward. Add D1–D9 with all reviewer decisions and the D6 audit result to Implementation Notes; include the AED/EUR compact-display inconsistency reserved for US-TPL-005 and D9 null-market scope. Under D7, also record the owner clarification from the T15 run: the property-form Country select sets the default currency whenever amount is empty (null), for the original four countries too (e.g. IN→US gives USD), as the AC3 extended behaviour. Do not tick ACs or change story status. Document Gate 2 visual result if performed, or explicitly record that it remains unrun; unit DOM tests alone do not establish visual verification. No unrelated fixes, new skips, todos, only markers, branches, commits or pushes.
  - Unchanged consumer test (cwd `api`): `npx vitest run tests/assistant/make-version.action.spec.ts --reporter=verbose`
  - Unchanged consumer tests (cwd `client`): `npx vitest run src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx src/components/editor/v3/assistant/__tests__/designIdeas.spec.ts src/components/editor/v3/assistant/__tests__/makeVersion.spec.ts --reporter=verbose`
  - Gate 1: run by reviewer

## D6 binder audit (T0, HEAD 98ee459)

Read both complete modules and searched `locale`, `country` and formatting call sites. No V3 binder directly reads locale/country for formatting. Therefore D6's stop condition is not triggered. Lines below refer to the pre-change files.

| File / location | Read or formatting path | Disposition and reason |
|---|---|---|
| `v3ListingWorkflow.ts:24–35`, `resolveSlot` | No locale/country reads. Price delegates to `formatListingPrice(p)`; specs/facts to `formatSpecifications(p)`; area uses stored area/unit; beds/baths pass through. | Unchanged binder output. Existing shared price formatting has an IN grouping country check; D3 expressly preserves it. No new market-dependent wording is wired here. |
| `v3ListingWorkflow.ts:27,31`, `resolveSlot` intent/licence | Fixed FOR RENT/FOR SALE; raw `a.license`; no locale/country read. | Unchanged under D6; market wording/licence label belongs to US-TPL-005. |
| `v3ListingWorkflow.ts`, remaining snapshot/apply helpers | Validation, binding and stored snapshot operations; no locale/country formatting reads. | Unchanged. New `listingDesignMarket` in T13 routes through designMarket as the sole V3 market entry point for US-TPL-004/005. |
| `listingBindings.ts:123–128`, `formatStatsLine` | `property.locale || null` feeds `formatRoomsForLocale` and `formatAreaForLocale`. Its type is `Pick<PropertyInfo, 'beds' \| 'baths' \| 'sqft' \| 'locale'>`, with no country. | **Not a listing record — unchanged:** legacy PropertyInfo contract, explicitly exempted by D6; do not infer a country or change legacy rendering. |
| `listingBindings.ts`, remaining field/slot/store helpers | No other locale/country formatting reads; slotFormat processing substitutes strings. V3-active store writes are guarded. | **Not a listing record — unchanged:** legacy field/store bindings, not a ListingRecord market consumer. No edit to this file. |

D7 audit: find-listing countrySelect already clears amount and resets currency using an inline map. Form `changeProperty` currently only patches country and does not set currency. T14 adds the amount-null default behavior there; numeric hint and Listing source wording stay unchanged.

---

## Verification

Client commands above run from `client`, matching package.json `test:unit:client` and its `client/vitest.config.ts` (`src/**/*.spec.ts[x]` includes). Backend commands run from `api` and use its existing default config. PowerShell: use the stated working directory; no bash `&&` is required.

Fast backend loop (cwd `api`): `npx vitest run tests/listing/listing-workflow.spec.ts tests/ai-generation/locale.spec.ts tests/properties/properties.service.spec.ts --reporter=verbose`

Fast client loop (cwd `client`): `npx vitest run src/lib/__tests__/v3ListingWorkflow.spec.ts src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx --reporter=verbose`

T0: documentation only; tests not run. T1–T16 results are recorded below. Story status and ACs remain unchanged; no commit or push was performed.

T1: added AC1 contract tests to the existing listing-workflow spec; existing assertions and source files unchanged. `npx vitest run tests/listing/listing-workflow.spec.ts --reporter=verbose` (cwd `api`) → exit 1; **41 failed | 34 passed (75)**. All failures are in the new US-TPL-007 AC1 describe block and are expected before T10: missing country/currency expansion and default-map export, AED/EUR parsing/patching/validation/extraction. The namespace assertion checks the not-yet-exported default map without preventing the existing suite from executing. No tests skipped or weakened. `git diff --check` passed.

T2: added eight exact `formatListingPrice` display contracts, retaining all existing assertions. `npx vitest run tests/listing/listing-workflow.spec.ts --reporter=verbose` (cwd `api`) → exit 1; **44 failed | 39 passed (83)**. T2 results: **3 expected failures, 5 passed**. Pending T11: AE sale currently `AED 2,400,000` instead of `AED 2.4M`; DE sale currently `EUR 450,000` instead of `€450K`; AE annual rent currently `AED 120,000 / year` instead of `AED 120K / year`. AED 950 and all four IN/US/GB/CA exact regression strings pass. The other 41 failures are the unchanged T1 contract failures pending T10. Source files unchanged. `git diff --check` passed.

T3: added TC-TPL-007-01 country-precedence cases (AE→AE, de→EU, spaced FR→EU, GB→GB, each overriding IN) and an exact D4 `expectTypeOf` signature contract in the existing locale spec. `npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` (cwd `api`) → exit 1; **5 failed | 137 passed (142)**. All five new runtime cases fail as expected because designMarket is not exported until T12; all existing locale tests pass. Plain Vitest does not check the type assertion; separate spec-level TypeScript verification remains required after T12, since the API tsconfig includes src only. Existing assertions and source files unchanged. `git diff --check` passed.

T4: added 32 TC-TPL-007-02 contracts: ZZ, null/undefined listing, missing/undefined/null/empty/whitespace country, each with IN, omitted, explicit undefined and explicit null fallback. Exact results are IN for the supplied fallback and null otherwise. D9 is documented beside these tests: no invalid-country price formatting or nullable MARKETS label/photo lookup is introduced. `npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` (cwd `api`) → exit 1; **37 failed | 137 passed (174)**. The 32 T4 failures and five existing T3 failures are expected until designMarket is exported in T12; all pre-story locale tests pass. Source files and existing assertions unchanged. `git diff --check` passed.

T5: extended the existing billing guard without removing scanned files, banned identifiers, formatting assertions or global cleanup. The static guard now also requires the designMarket declaration inside the already-scanned shared locale module. Each of the four existing stubbed-billing-context cases now asserts AE with IN fallback→AE, ZZ without fallback→null and ZZ with IN fallback→IN under both FREE/INR and TEAM/USD globals. `npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` (cwd `api`) → exit 1; **42 failed | 132 passed (174)**. Five guard cases now fail only on the newly added missing-designMarket assertions; the other 37 failures remain the T3/T4 contracts. These failures are expected until T12. Original formatting assertions still pass before each new assertion; source files unchanged. `git diff --check` passed.

T6: added five explicit-timezone country-priority contracts (DE→EU and existing IN/US/GB/CA) plus the omitted-timezone Kolkata→IN fallback contract for unmapped ZZ. The browser resolvedOptions spy is restored in finally. Added exact existing-country resolveSlot regressions for price, specs/facts, beds/baths, area, sale/rent intent and raw licence. `npx vitest run src/lib/__tests__/v3ListingWorkflow.spec.ts --reporter=verbose` (cwd `client`) → exit 1; **6 failed | 12 passed (18)**. All six helper contracts fail as expected because listingDesignMarket is not exported until T13 (also needs T12). All four new slot regression cases and eight existing tests pass. Source files and existing assertions unchanged. `git diff --check` passed.

T7: added seven unresolved-timezone contracts using a deliberately invalid ZZ ListingRecord fixture. Explicit Kolkata→IN and Antarctica/Troll→null must not consult the browser; omitted browser Antarctica/Troll→null. Browser DateTimeFormat constructor and resolvedOptions failures each yield ZZ→null and known DE→EU. All spies restore in finally. Exact Troll result follows the existing localeFromTimezone mapping (Kolkata/Calcutta and America/* only). `npx vitest run src/lib/__tests__/v3ListingWorkflow.spec.ts --reporter=verbose` (cwd `client`) → exit 1; **13 failed | 12 passed (25)**. Seven T7 failures plus six T6 failures are expected until T13 exports listingDesignMarket; the four slot regressions and eight pre-story tests still pass. Existing assertions and source files unchanged. `git diff --check` passed.

T8: added 12 panel contracts. Both Country selects pin all 14 option values/labels in order and exact helper copy positioned below the control using v3-lp-help. Find-listing AE/DE selections must stage AED/EUR with null amount. Form selections with null amount must default currency; non-null 500000 and zero must preserve INR/amount and remain draft-only. Selection tests require real rendered options; they never inject missing options. `npx vitest run src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx --reporter=verbose` (cwd `client`) → exit 1; **12 failed | 29 passed (41)**. All new cases fail as expected on the missing countries/helper, pending T10/T14. All existing panel tests pass; numeric-hint and Listing source assertions were retained. Source files and existing assertions unchanged. `git diff --check` passed.

T9: added 22 mock-Prisma service contracts: en-AE/AED and independent locale/currency cases; en-EU/EUR and currency-only EUR retain IN fallback; recognized old locales retain country precedence with new currencies; exact historical IN/US/GB/CA mappings remain pinned, including en-IN/USD→US. Legacy reads assert complete records without migration writes or row mutation. DE/EUR create/get captures the actual create payload at the Prisma mock boundary, checks returned record equality and validates the reopened record. `npx vitest run tests/properties/properties.service.spec.ts --reporter=verbose` (cwd `api`) → exit 1; **10 failed | 26 passed (36)**. Nine new mapping/passthrough cases fail pending T15; DE/EUR create fails current validation pending T10. Twelve new historical cases and all 14 existing cases pass. Existing assertions and source files unchanged. `git diff --check` passed.

T10: expanded the ordered country/currency arrays, exported the shared LISTING_DEFAULT_CURRENCY map and made parseListingPrice use it. Added AED/د.إ/€/EUR to parsing, pricingPatch token detection, free-text extraction and the Indian-scale negative lookbehind; bare-dollar rules and formatting are unchanged. Runtime trace confirmed the shared module is imported by the V3 panel, V3 slot binder, properties service and existing spec; validation uses the exported arrays. `npx vitest run tests/listing/listing-workflow.spec.ts --reporter=verbose` (cwd `api`) → exit 1; **3 failed | 80 passed (83)**. All 57 T1 input contracts and all pre-story cases pass; only the three T2 compact-display cases remain red as planned until T11. No tests changed. `git diff --check` passed.

T11: formatListingPrice now delegates only AED/EUR to formatPriceForLocale(Number(amount), en-AE/en-EU) and appends the existing rent suffix once. The prior INR/USD/GBP/CAD path is unchanged. Import direction is listingWorkflow→locale; locale remains import-free. `npx vitest run tests/listing/listing-workflow.spec.ts --reporter=verbose` (cwd `api`) → exit 0; **83 passed (83)**, including all T1/T2 contracts and existing cases. Known inconsistency to carry into T16 Implementation Notes: AED/EUR are compact while GBP/USD/CAD remain full-grouped; US-TPL-005 will revisit it. No tests changed. `git diff --check` passed.

T12: added the exact D4 designMarket signature and pure country→explicit fallback→null resolution using marketForCountry. No imports, Intl, globals, organization settings or I/O were introduced. `npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` (cwd `api`) → exit 0; **174 passed (174)**, including all T3/T4 contracts and extended T5 billing guards. Separate in-memory TypeScript compiler check of the exact locale spec and its imports (strict, noEmit) → exit 0, **0 diagnostics**; this verifies the expectTypeOf signature that plain Vitest does not check. No temporary files or test edits. `git diff --check` passed.

Reproduce the T12 spec type check from the repo root in PowerShell (Node stdin; no emitted files):

```powershell
@'
const ts = require('typescript');
const path = require('path');
const root = process.cwd();
const program = ts.createProgram([path.resolve(root, 'api/tests/ai-generation/locale.spec.ts')], {
  noEmit: true, strict: true, skipLibCheck: true, esModuleInterop: true,
  target: ts.ScriptTarget.ES2021, module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  baseUrl: root, paths: { '@shared/*': ['shared/*'] },
});
const diagnostics = ts.getPreEmitDiagnostics(program);
console.log(diagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n'));
console.log(`Locale spec TypeScript check: ${diagnostics.length} diagnostics`);
process.exitCode = diagnostics.length ? 1 : 0;
'@ | node
```

T13: added listingDesignMarket(record, timezone?) as the single V3 market entry point. It passes only timezone to resolveLocale, maps the resolved locale with marketForLocale and delegates country precedence to designMarket. Browser timezone is read only for an undefined argument; constructor/resolvedOptions failures delegate without fallback. No organization or billing input is read. resolveSlot and listingBindings.ts are unchanged, consistent with the D6 audit. `npx vitest run src/lib/__tests__/v3ListingWorkflow.spec.ts --reporter=verbose` (cwd `client`) → exit 0; **25 passed (25)**, including T6/T7 market, browser-failure and existing slot/snapshot contracts. No tests changed. `git diff --check` passed.

T14: extended the single countries label map to all 14 D7 labels; both existing selects use the shared country list and show the exact helper line below them with v3-lp-help. Find-listing now uses LISTING_DEFAULT_CURRENCY and retains its unconditional amount reset. Form country changes set the shared default only when the current draft amount is null; typed amounts, including zero, retain their currency. Numeric hint locale selection, Listing source wording and CSS are unchanged. `npx vitest run src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx --reporter=verbose` (cwd `client`) → exit 0; **41 passed (41)**, including all 12 T8 contracts and 29 existing tests. No tests changed. `git diff --check` passed.

T15: legacy rows now map en-AE or AED to AE, preserving existing recognized-locale precedence. AED/EUR pass through as currencies; en-EU/EUR retains the existing country fallback rather than inventing a country. `npx vitest run tests/properties/properties.service.spec.ts --reporter=verbose` (cwd `api`) → exit 0; **36 passed (36)**, including DE/EUR create/get validation and all historical mappings. No tests changed. The owner clarification about empty-amount currency defaults for the original four countries is queued explicitly in T16 above; STORY.md Implementation Notes remain reserved for that task. `git diff --check` passed.

T16 (continued 2026-12-11): checked the preserved D1–D9 Implementation Notes and D6 audit. The notes include the AED/EUR compact-display inconsistency and empty-amount property-form currency defaults for all countries, including IN→US giving USD. Gate 1: run by reviewer. Per the owner scope update, npm run test:unit and npm run check are not run in this continuation due to machine memory. Targeted consumers re-run sequentially: `npx vitest run tests/assistant/make-version.action.spec.ts --reporter=verbose` (cwd `api`) → exit 0, **1 file / 33 passed**; `npx vitest run src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx src/components/editor/v3/assistant/__tests__/designIdeas.spec.ts src/components/editor/v3/assistant/__tests__/makeVersion.spec.ts --reporter=verbose` (cwd `client`) → exit 0, **3 files / 128 passed**. All consumer specs remain unchanged. `git diff --check` passed. Gate 2 visual comparison remains unrun; Gate 3 not run (no CSS/token changes); Gate 4 live smoke not run (mapping-only service change with no DI/schema/module change). No source/test changes; story status, ACs, test-case statuses and DoD unchanged.
