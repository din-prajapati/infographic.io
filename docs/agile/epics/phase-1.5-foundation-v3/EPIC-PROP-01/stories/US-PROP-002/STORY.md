---
title: Story Card — US-PROP-002
type: story
tags: [orion, story, phase-1.5]
updated: 2026-10-30
---

# Story Card — US-PROP-002 — Structured price: parser, schema and generation

> **Status:** Implemented; all seven ACs verified locally, Opus APPROVE/security PASS, and browser sender/baseline checks passed. Full mobile/visual coverage, CI, staging verification and merge remain pending. Not Done.
> **Epic:** [EPIC-PROP-01](../../EPIC.md)
> **Milestone:** [M-PROP-01-property-record](../../milestones/M-PROP-01-property-record.md)
> **Size:** M
> **Depends on:** [US-PROP-001](../US-PROP-001/STORY.md) (the `Property` table and its DTOs must exist)
> **Unblocks:** [US-PROP-007](../US-PROP-007/STORY.md) (the editor half: intent select, slots, validation, back-fill)
> **Created:** 2026-10-29 | **Closed:** —
> **Source:** Phase 1.5 restructure — [ADR-003](../../../../../decisions/ADR-003-phase-1-close-and-phase-1.5.md)

---

## Story

*As a* real-estate agent who lists both sales and rentals
*I want* the price I type to be understood as a number, and whether the listing is for sale or for rent to reach the generated poster
*So that* a rental poster reads "FOR RENT · ₹50,000 / month" and a sale "FOR SALE · ₹4.2 Cr", and no raw number is ever printed

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** A second migration (after US-PROP-001's), generated with `npx prisma migrate dev --name prop_price_fields`, adds nullable `amount DOUBLE PRECISION`, `currency TEXT` (default `'INR'`), `transaction TEXT` and `rentalPeriod TEXT` to `Property`. **Both** `create-property.dto.ts` and `update-property.dto.ts` accept them as optional: `amount` `@IsNumber() @Min(0)`, `currency` `@IsString() @MaxLength(8)`, `transaction` `@IsIn(['sale','rent'])`, `rentalPeriod` `@IsIn(['month','week','year','day'])` — the API runs `forbidNonWhitelisted: true`, so a field missing from either DTO makes that request 400. `PropertyInfo` in `client/src/hooks/usePropertyStore.ts` gains the same four as optional fields, `undefined` in `DEFAULT_PROPERTY`; `price: string` stays.
- [x] **AC2 [currency-edge]:** A new `parseIndianPrice()` export in **`shared/locale.ts`** (next to `formatPriceForLocale`, `extractCurrencyToken`, `groupDigitsIndian`) returns: `"4.2 Cr"` → 42,000,000; `"50 Lakh"` → 5,000,000; `"₹50,000 / month"` → 50,000 with currency `"₹"` and period `"month"`; `"50,000"` → 50,000; `"1231231"` → 1,231,231; and `null` for `"abc"`, `""`, `"xyz123"`. Formatting those amounts with `formatPriceForLocale(amount, 'en-IN', null)` gives `"₹4.2 Cr"`, `"₹50 Lakh"`, `"₹50,000"`, `"₹50,000"`, `"₹12.3 Lakh"`. All asserted in `api/tests/ai-generation/locale-price-parser.spec.ts` (new).
- [x] **AC3 [happy-path]:** `GenerateFromChatDto` (`api/src/modules/infographics/dto/generate-from-chat.dto.ts`) accepts optional `transaction` (`@IsIn(['sale','rent'])`) and `rentalPeriod` (`@IsIn(['month','week','year','day'])`). `GenerationsService` (`generations.service.ts`, where `propertyData` is built) copies them into `propertyData` and, when `transaction` is set, sets `listingType` to `'for_sale'` / `'for_rent'` from it instead of the extracted value. A request without them builds exactly the `propertyData` it builds today.
- [x] **AC4 [happy-path]:** `buildImagePrompt()` in `infographic-prompt.builder.ts` adds "- Listing type: FOR SALE" or "- Listing type: FOR RENT" when `propertyData.transaction` is set, and the rent price line carries the period ("₹50,000 / month"). `buildPrintedListing()` returns `intent: 'FOR SALE' | 'FOR RENT' | undefined`. `ExpectedText['key']` gains `'listingIntent'` with its `REPAIR_LOCATORS` entry `/\bFOR\s+(SALE|RENT)\b/i`, and `buildExpectedTexts` emits it when `intent` is set. New cases in `infographic-prompt.builder.spec.ts` and `printed-listing.spec.ts`; every existing case stays green.
- [x] **AC5 [happy-path]:** Both client generation senders — `RightSidebar.tsx` (the request built near the existing `currencyToken`, ~line 542) and `AIChatBox.tsx` (~line 803) — add `transaction` and `rentalPeriod` from `usePropertyStore` when they are set, and omit them when `undefined`; the request type in `client/src/lib/api.ts` (~line 114) gains both as optional.
- [x] **AC6 [rollback]:** With none of the new fields set (every existing design and Property), `npm run test:unit` is green with no expectation changed, and a generation request body is byte-identical to today's.
- [x] **AC7 [error-path]:** When either `CreatePropertyDto` or its inherited `UpdatePropertyDto` receives `amount: -1`, a non-number amount, a currency longer than 8 characters, `transaction: 'lease'`, an invalid rental period, or explicit `null` for any of the four new fields, validation rejects that field (HTTP 400 at the Properties endpoint); omitting the four fields is accepted. The new decorators in `create-property.dto.ts` use the existing `@ValidateIf((_, value) => value !== undefined)` pattern, inherited by `update-property.dto.ts`.

---

## Out of Scope

- The editor UI — intent and period selects, price label, blur validation, `property.intent` slot, legacy-price warning and back-fill (all **US-PROP-007**)
- Markets other than India (EPIC-MKT-01)
- Deposit, maintenance or other secondary amounts
- A "SOLD" intent
- Tagging curated templates with `property.intent` (M-PROP-03)

---

## Engineering / PR

- **Branch:** `feat/prop/us-prop-002-structured-price` (base: `feat/prop/m-01-property-record`)
- **PR:** #_____
- **Primary files touched:**
  - `api/src/modules/properties/services/properties.service.ts` - approved persistence allowlist extension (T8)
  - `api/tests/properties/properties.service.spec.ts` - approved create/update, omission and ownership regression coverage (T8)
  - `shared/locale.ts` — `ParsedPrice` + `parseIndianPrice()` (new exports in the existing file)
  - `api/tests/ai-generation/locale-price-parser.spec.ts` — new
  - `api/prisma/schema.prisma` + `api/prisma/migrations/<ts>_prop_price_fields/` — four columns (generated)
  - `api/src/modules/properties/dto/create-property.dto.ts` — four optional validated fields (created by US-PROP-001)
  - `api/src/modules/properties/dto/update-property.dto.ts` — four optional validated fields (created by US-PROP-001)
  - `api/src/modules/infographics/dto/generate-from-chat.dto.ts` — `transaction`, `rentalPeriod`
  - `api/src/modules/infographics/services/generations.service.ts` — copy into `propertyData`; `listingType` from `transaction`
  - `api/src/modules/ai-generation/services/infographic-prompt.builder.ts` — listing-type line, rent period, `intent`, expected text + repair locator
  - `api/tests/ai-generation/infographic-prompt.builder.spec.ts` — new cases
  - `api/tests/ai-generation/printed-listing.spec.ts` — new cases
  - `client/src/hooks/usePropertyStore.ts` — four optional fields
  - `client/src/lib/api.ts` — two optional request fields
  - `client/src/components/editor/RightSidebar.tsx` — send them
  - `client/src/components/ai-chat/AIChatBox.tsx` — send them

---

## AI Implementation Prompt

> Paste this block into Claude Code to implement the story.

```
Context: Buildographic (code name InfographicAI) — NestJS API + React client; Prisma 6; see CLAUDE.md.
Depends on: US-PROP-001 merged (Property table + create/update DTOs exist).

Story: US-PROP-002 — Structured price: parser, schema and generation

CRITICAL — extend, never duplicate:
- shared/locale.ts already has formatPriceForLocale, extractCurrencyToken, groupDigitsIndian and the en-IN magnitudes (Cr = 10^7,
  Lakh = 10^5; the suffix is "Lakh", not "L"). Add parseIndianPrice() HERE — no new shared/priceParser.ts.
- infographic-prompt.builder.ts: REPAIR_LOCATORS is Record<ExpectedText['key'], RegExp> — adding 'listingIntent' to the union
  needs a REPAIR_LOCATORS entry or `npm run check` fails.
- The API runs forbidNonWhitelisted: true. Any field the client may send must be on BOTH properties DTOs.
- Migrations run via `migrate deploy` (Railway pre-deploy, BL-33). Generate with `prisma migrate dev`; never `db push`.

Acceptance Criteria:
AC1: Property gains amount/currency/transaction/rentalPeriod (nullable, generated migration); both properties DTOs accept them;
     PropertyInfo gains them (optional, undefined by default). Keep price: string.
AC2: parseIndianPrice: "4.2 Cr"→42e6 · "50 Lakh"→5e6 · "₹50,000 / month"→50000 + "₹" + "month" · "50,000"→50000 ·
     "1231231"→1231231 · "abc"/""/"xyz123"→null. formatPriceForLocale(1231231,'en-IN',null) === "₹12.3 Lakh".
AC3: GenerateFromChatDto accepts transaction/rentalPeriod; generations.service copies them into propertyData and derives
     listingType from transaction when set. No fields → propertyData unchanged.
AC4: buildImagePrompt "- Listing type: FOR SALE|FOR RENT"; rent price line with period; buildPrintedListing().intent;
     listingIntent expected text + REPAIR_LOCATORS entry. New spec cases; existing ones green.
AC5: RightSidebar.tsx and AIChatBox.tsx send transaction/rentalPeriod when set; api.ts request type gains both.
AC6: Without the new fields, every existing test and request body is unchanged.
AC7: Both Property DTOs reject invalid values and explicit null for each new field; omitted fields are accepted.

Out of Scope: editor UI, slots, validation, back-fill (US-PROP-007) · non-India markets · deposits · SOLD · template tagging.

Primary files (do NOT touch others): see the list above.

Rules: touch only these files; run `npm run check` and `npm run test:unit`; report files changed, ACs checked, test output.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PROP-002-01 | Unit | P0 | happy-path: A second migration (after US-PROP-001's), generated with … | PASS | See unit/API evidence and BROWSER-VERIFICATION.md; delivery gates remain separate |
| TC-PROP-002-02 | Unit | P1 | currency-edge: A new `parseIndianPrice()` export in **** (next to `forma… | PASS | See unit/API evidence and BROWSER-VERIFICATION.md; delivery gates remain separate |
| TC-PROP-002-03 | Unit | P0 | happy-path: `GenerateFromChatDto` () accepts optional `transaction` (… | PASS | See unit/API evidence and BROWSER-VERIFICATION.md; delivery gates remain separate |
| TC-PROP-002-04 | Unit | P0 | happy-path: `buildImagePrompt()` in `infographic-prompt.builder.ts` a… | PASS | See unit/API evidence and BROWSER-VERIFICATION.md; delivery gates remain separate |
| TC-PROP-002-05 | Unit | P0 | happy-path: Both client generation senders — `RightSidebar.tsx` (the … | PASS | See unit/API evidence and BROWSER-VERIFICATION.md; delivery gates remain separate |
| TC-PROP-002-06 | Integration | P1 | rollback: With none of the new fields set (every existing design an… | PASS | See unit/API evidence and BROWSER-VERIFICATION.md; delivery gates remain separate |
| TC-PROP-002-07 | Unit | P0 | error-path: When either `CreatePropertyDto` or its inherited `UpdateP… | PASS | See unit/API evidence and BROWSER-VERIFICATION.md; delivery gates remain separate |

**Status key:** 🔲 Not run · ✅ Pass · ⚠️ Pass with finding · ❌ Fail · ⏸ Blocked

### Manual verification and Given/When/Then

The generated TC table maps to AC numbers. Original manual scenarios remain explicitly tracked here instead of relying on the generator's shortened scenario text.

| ID | Given / When / Then | Evidence / status |
|---|---|---|
| MANUAL-002-PERSIST | Given a throwaway Property, when POST and PUT set structured price fields, then GET and the stored row retain all four fields | PASS: actual authenticated POST 201, changed PUT 200, GET 200 and direct DB checks; omission preserves values, zero amount persists; invalid/null POST and PUT return 400; scoped cleanup passed |
| MANUAL-002-SENDERS | Given rent/month in usePropertyStore, when generating separately from sidebar and chat, then each request carries transaction/rentalPeriod | PASS: Opus/Claude in Chrome clicked both real handlers with the disclosed in-memory store fixture and captured both raw bodies; generation intercepted before provider calls. See BROWSER-VERIFICATION.md |
| MANUAL-002-LEGACY | Given the new store fields are undefined, when each sender serializes a legacy generation request, then its body is byte-identical to baseline and omits both keys | PASS: both actual sender bodies omit the keys and match the pre-002 build exactly, sidebar 227 bytes / chat 250 bytes; fixed synthetic conversation fixture; root independently verified raw string equality. See BROWSER-VERIFICATION.md |
| MANUAL-002-VALIDATION | Given each new Property field independently null or invalid, when POST/PUT runs, then HTTP 400 results and stored facts remain unchanged | PASS for validation: actual POST and PUT each rejected nine invalid/null payloads with HTTP 400. Valid structured-field persistence now passes; see MANUAL-002-PERSIST and T8 evidence |
| MANUAL-002-MIGRATION | Given the shared dev/staging database after 001, when the second additive migration runs, then only the four nullable Property columns are added without reset | PASS: `20261030135830_prop_price_fields` applied, command exit 0; no drift/reset; Prisma client regenerated |

Final Gate 1: `npm run check` exit 0; `npm run test:unit` exit 0 (928 backend and 375 client tests passed; one existing client skip). Targeted service spec 38/38 and parser/DTO/generation spec 58/58 passed. Authenticated HTTP and direct DB persistence passed with scoped cleanup; post-check retained 191 designs, zero Properties and zero linked designs. Independent Opus APPROVE/security PASS is recorded in [OPUS-REVIEW-T8.md](./OPUS-REVIEW-T8.md). Browser sender checks now pass; mobile/full visual coverage remains pending.

---

## Definition of Done

- [x] All ACs checked ✅ · all test cases run and recorded
- [x] `npm run check` and `npm run test:unit` both exit 0, 2026-10-30 (928 backend, 375 client passed; one existing skip). Persistence blocker resolved and HTTP/DB verification passed.
- [ ] Gate 2/3: full mobile/visual coverage and repository-wide E2E remain pending; targeted browser sender checks passed, desktop light/dark inspected with contrast findings (see BROWSER-VERIFICATION.md).
- [ ] Gate 4 — migration applied on staging by the Railway pre-deploy `migrate deploy`; no drift
- [ ] PR merged (PR #_____)
- [ ] [TASKS.md](./TASKS.md) fully checked ✅ · STORY.md status `✅ Done`

---

## Implementation Update (log)

> Appended by code-agent during/after implementation. Newest entries on top.

### 2026-10-30 — Codex implementation; persistence scope blocker
- Separate test author first recorded targeted RED exit 1: 59 failed / 51 passed. Implemented parser, schema/DTO/store fields, generation path, prompt intent/repair and both senders; targeted GREEN 137/137 and API TypeScript exit 0.
- Generated and applied additive migration `20261030135830_prop_price_fields` (exit 0), with no drift/reset and no changes to an applied migration. Prisma client regenerated. Before migration: 191 designs, zero Property rows and zero linked designs.
- Internal review identified a blocker in `api/src/modules/properties/services/properties.service.ts`: its explicit persistence allowlist omits the four new fields. This file is outside the current story scope. No out-of-scope service edit was made; approval to extend scope is pending, so end-to-end Property persistence and final story approval remain blocked.
- Coordinator added runtime architecture map, ENV.yaml and rule-loading scaffold; no new environment variables. Full Gate 1 confirmed: `npm run check` exit 0; `npm run test:unit` exit 0 (919 backend tests passed across 62 files; 375 client passed / 1 existing skip across 21 files). Logs: `.agent-logs/prop-002-check.log` and `prop-002-unit.log`.
- Actual local HTTP checks using the production ts-node loader: POST and PUT each rejected nine invalid/null payloads with HTTP 400; valid requests returned 201/200. GET and direct DB persistence checks failed for structured fields because of the known allowlist blocker, so the HTTP verification exited 1 and is BLOCKED rather than passed. Scoped account/Property/organization cleanup passed. After migration and 005 cleanup, counts remained 191 designs, zero Property rows and zero linked designs.
- Independent Opus review, browser/manual sender checks, successful Property persistence smoke checks after scope approval, production migration/BL-50 verification, staging E2E, PR merge and closeout remain pending. T7 remains unresolved. Do not mark the story Done.

### 2026-10-30 — Codex QA contract preparation; independent review pending
- User-authorized temporary ADR-004 execution exception: separate Codex QA, unit-test, implementation and internal-review agents; Codex may author this migration. Opus independent review is deferred until quota refresh; no production merge, deployment or story closeout is authorized by this preparation.
- Added AC7 by making the existing Property DTO validation rules explicit; added Given/When/Then cases without removing the existing manual checks. ORION lock must be written after these contract changes; the older prose "hardened" label is not lock evidence.
- Read-only source trace: `usePropertyStore` → sidebar/chat generation request → `GenerateFromChatDto` → `GenerationsService` propertyData (currently extracted listingType) → `AiOrchestrator.buildImagePrompt` → prompt/printed listing. Property updates inherit `CreatePropertyDto`, including its undefined-only optionality.
- QA did not execute baseline gates, inspect the live DB or apply a migration. These remain coordinator preflight/evidence requirements. Internal Codex review is not independent Opus approval.

### 2026-10-30 — split after the Opus review of PR #83
- The intent has to travel `GenerateFromChatDto` (whitelisted) → `generations.service.ts` → `buildImagePrompt`, sent by `RightSidebar.tsx` and `AIChatBox.tsx`. None of those were on the card, so AC4 could not have been met inside the scope lock.
- With them added the card was ~14 files across schema, parser, UI, bindings and prompt — over one session. Split: this story keeps parser + schema + DTOs + generation; the editor half moved to **US-PROP-007**.
- The four fields now go on `create-property.dto.ts` too: US-PROP-006 sends them on `POST`, and `forbidNonWhitelisted` would reject them.

### 2026-10-29 — hardened by /new-story
- Found against the code: the en-IN suffix in `shared/locale.ts` is "Lakh", so 1,231,231 formats as "₹12.3 Lakh" (the draft said "₹12.3 L"). Pinned in TC-PROP-002-02.
- `REPAIR_LOCATORS` is typed by `ExpectedText['key']`; adding `listingIntent` needs a matching entry.
- The parser belongs in the existing `shared/locale.ts`; a new file would duplicate the magnitude table.

---

*Story drafted: 2026-10-29 · hardened: 2026-10-29 · split: 2026-10-30*

### 2026-10-30 - Resume: independent Opus review

- Requested Codex implementation / Opus review assignment retained. Independent claude-opus-5-5 static review is saved in [OPUS-REVIEW.md](./OPUS-REVIEW.md); source was supplied with reviewer tools disabled. Review success is not runtime or deployment verification.
- See the review for blocking findings. Existing service persistence blocker still requires the explicit two-file scope approval requested by the saved handoff and runbook. No service or test edits made while that decision is pending.
- No push, PR, merge, live seed refresh, production deploy or story closeout performed.

### 2026-10-30 - T8 approved PropertiesService persistence follow-up

- Product owner explicitly approved the previously requested two-file extension: PropertiesService and its existing unit spec. STORY primary files and TASKS map updated; ORION audit passed and lock refreshed before implementation. Historical blocked entries above describe the earlier state.
- Independent test author first ran the original service spec: 32/32 passed. Six regression tests added: RED exit 1 (4 failed / 34 passed), then GREEN exit 0 (38/38) after four allowlist keys were added. Tests cover create/update data, zero amount, partial/omitted fields, forged ownership and cross-organization denial. No existing expectation weakened.
- Production fix adds only amount, currency, transaction and rentalPeriod to PROPERTY_FIELDS. Explicit field picking, omission behavior and organization guards are retained. Applied migration untouched.
- First Opus re-review confirmed the persistence fix and security, but requested AC3/AC6 generation service test coverage and current status documentation. Adding exact legacy/rent/sale service assertions in the already-scoped locale-price-parser spec; no new file scope.
- Full Gate 1, successful local HTTP/DB smoke and final Opus verdict will be recorded below when observed. Browser sender checks, staging migration/BL-50, PR/merge and closeout remain pending.

### 2026-10-30 - T8 live verification evidence

- Gate 1 before the final generation-test follow-up: npm run check exit 0; npm run test:unit exit 0 (925 backend passes, 375 client passes, one existing client skip). Final rerun after added generation tests is recorded separately.
- Gate 4 local: authenticated real NestJS/ts-node API health passed; POST and changed PUT persist amount/currency/transaction/rentalPeriod, GET and direct Prisma reads agree, an omitted-fields PUT preserves values, and amount zero persists. Nine invalid/null payloads each on POST and PUT return 400. Probe exit 0. Initial cold-start timeout was retried successfully after the unit workload finished.
- Scoped throwaway user/organization/Property cleanup passed. Read-only post-check: 191 designs, zero Properties, zero linked designs, five curated templates with metadata still unchanged. No migration or seed operation performed. Verification API stopped.
- This backend follow-up changes no UI: Gates 2/3 are not triggered by the T8 fix. The original story browser sender/legacy body checks remain pending, as do staging migration deployment, BL-50, CI, PR/merge and closeout. T7 remains unchecked.

### 2026-10-30 - T8 final verification and independent approval

- Final Gate 1 after all test additions: npm run check exit 0; npm run test:unit exit 0 (928 backend tests / 62 files; 375 client tests / 21 files, one existing client skip). Logs: root .agent-logs/prop-002-final-check.log and prop-002-final-unit.log. Independent generation-service cases pass for exact legacy payload, rent override and sale override.
- Final Opus re-review: APPROVE, no blocking findings, security PASS. Earlier review is retained as history; latest verdict is [OPUS-REVIEW-T8.md](./OPUS-REVIEW-T8.md). Current-state persistence blockers in the manual table/DoD and T8 task boxes are corrected. Remaining non-blocking suggestions are in the review for later scoped work.
- Local Gate 4 health, authenticated POST/PUT/GET and direct DB persistence passed; throwaway cleanup passed and verification API stopped. Applied migration unchanged; no seed refresh performed.
- Original story T7, AC5 and AC6 stay unchecked for browser sender/legacy request evidence. CI, staging migrate-deploy/BL-50, PR/merge and closeout remain pending. No push, merge, production deployment or story closeout.

### 2026-10-31 - T7 browser sender and baseline verification

- Opus used Claude in Chrome in the user-confirmed signed-in session. Actual RightSidebar Quick Generate and AIChatBox Send passed set-field and undefined-omission checks; two actual pre-002 sender captures matched the current unset bodies byte-for-byte (227 / 250 bytes). Root independently checked the report strings, exact field values and omissions with exit 0. Method and raw requests are in [BROWSER-VERIFICATION.md](./BROWSER-VERIFICATION.md).
- New transaction/period values used a disclosed in-memory store fixture; visible controls belong to 007. Generation and synthetic-conversation writes were intercepted, no paid calls or saved designs. Browser test state/wrappers restored. Current branch restored after the baseline pass.
- Gate 1 rerun before this evidence commit: check exit 0; unit exit 0 (928 backend, 375 client passes, one existing client skip). T7 and AC5/AC6 now pass. Original story delivery gates remain open.
- Desktop dark visible controls passed. Light CSS was inspected through a per-tab DOM fixture, with Premium-label and button contrast findings. Actual 375px viewport remained blocked by Chrome resizing limitations, so full Gate 2 is not passed. No repository-wide Playwright run or full Gate 3 pass claimed.
- Chat currencyToken QA reproduced on baseline and current builds; separately scoped follow-up. No source, CSS, migration, seed, PR, push, merge or deployment changes in this verification. Story is not Done.
