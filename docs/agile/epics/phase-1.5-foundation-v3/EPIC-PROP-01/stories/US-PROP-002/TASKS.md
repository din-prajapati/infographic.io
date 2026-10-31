---
title: Tasks — US-PROP-002
type: tasks
tags: [orion, prop, price, intent]
updated: 2026-10-30
---

# Tasks — US-PROP-002

> **Story:** [US-PROP-002](./STORY.md) — Structured price: parser, schema and generation
> **Branch:** `feat/prop/us-prop-002-structured-price` (base: `feat/prop/m-01-property-record`)
> **PR:** #_____
> **PR scope:** `parseIndianPrice` in `shared/locale.ts`; four `Property` columns + both properties DTOs + `PropertyInfo`; `transaction`/`rentalPeriod` through the generation DTO, service, prompt builder and the two client senders. No editor UI (US-PROP-007).

---

## Four-Pillars Pre-flight

- [x] **Brain** — Read `shared/locale.ts`. `parseIndianPrice` is the inverse of `formatPriceForLocale`: strip the symbol with `extractCurrencyToken`, strip a period hint, strip commas, multiply by the magnitude. Reuse the tables.
- [x] **Muscle** — Find where `generations.service.ts` builds `propertyData` (it sets `listingType` from the extraction) and where `ai-orchestrator.service.ts` calls `buildImagePrompt(propertyData, headline)`.
- [x] **Map** — Trace store → `RightSidebar.tsx` / `AIChatBox.tsx` request → `GenerateFromChatDto` → `propertyData` → `buildImagePrompt` / `buildPrintedListing`.
- [ ] **Env** — US-PROP-001 merged and its migration applied (`Property` visible in Prisma Studio); `npm run test:unit` green at baseline.

QA source trace (2026-10-30): inspected both Property DTOs (`UpdatePropertyDto extends CreatePropertyDto`), the generation DTO, both request senders, `GenerationsService` propertyData, `AiOrchestrator`'s prompt call and shared locale exports. This is source inspection only; baseline execution and current shared-DB state remain unverified. Preserve undefined-only optionality on Property fields; explicit null must fail. Do not tick Env until actual evidence is recorded.

Execution exception authorized by the user: separate Codex QA/test/implementation/internal-review agents; Opus independent migration review waits for quota refresh. Implementation remains provisional until that review. No main merge, production deployment or closeout in this session.

---

## Tasks

### T1 — `parseIndianPrice()` in `shared/locale.ts`
- [x] Export `ParsedPrice { amount; currency: string | null; periodHint: 'month'|'week'|'year'|'day'|null }` and `parseIndianPrice(raw): ParsedPrice | null`.
- [x] Symbol via `extractCurrencyToken`; period from `/`, `per` or `a` + month/week/year/day (incl. monthly/annual forms, canonicalised); commas stripped; `Cr|Crore` 10⁷, `Lakh|Lac|L` 10⁵, `K` 10³ as whole words.
- [x] `null` for no number or 0; never throws.

**ACs:** AC2 · **Effort:** S

### T2 — Parser tests
- [x] `api/tests/ai-generation/locale-price-parser.spec.ts`: the AC2 parses, two format round-trips (incl. `"₹12.3 Lakh"`), three `null` cases. Pure functions, no mocks.

**ACs:** AC2 · **Effort:** XS

### T3 — Schema, migration, DTOs, store type
- [x] `schema.prisma`: four `Property` columns; `npx prisma migrate dev --name prop_price_fields` (after US-PROP-001's migration). Never `db push`.
- [x] `create-property.dto.ts` **and** `update-property.dto.ts`: the four optional validated fields (AC1 decorators).
- [x] Verify AC7 in the listed parser spec: valid/omitted fields pass both DTOs; invalid and explicit-null fields fail. `UpdatePropertyDto` inherits the create decorators; preserve that inheritance rather than duplicate them.
- [x] `PropertyInfo`: `amount?`, `currency?`, `transaction?`, `rentalPeriod?`; `undefined` in `DEFAULT_PROPERTY`. `npm run check`.

**ACs:** AC1, AC7 · **Effort:** S

### T4 — Generation path
- [x] `GenerateFromChatDto`: optional `transaction`, `rentalPeriod` with `@IsIn`.
- [x] `generations.service.ts`: copy both into `propertyData`; when `transaction` is set, `listingType = transaction === 'rent' ? 'for_rent' : 'for_sale'`. Otherwise unchanged.

**ACs:** AC3, AC6 · **Effort:** XS

### T5 — Prompt builder
- [x] `intent` in `PromptParts`; "- Listing type: …" line; rent price line with period.
- [x] `listingIntent` in `ExpectedText['key']` + `REPAIR_LOCATORS` (`/\bFOR\s+(SALE|RENT)\b/i`); `buildExpectedTexts` and `buildPrintedListing` carry it.
- [x] New cases in `infographic-prompt.builder.spec.ts` (TC-03, TC-04) and `printed-listing.spec.ts`; existing cases unchanged.

**ACs:** AC4, AC6 · **Effort:** S

### T6 — Client senders
- [x] `api.ts` request type: `transaction?`, `rentalPeriod?`.
- [x] `RightSidebar.tsx` and `AIChatBox.tsx`: add both from `usePropertyStore.getState().property` when set — beside the existing `currencyToken` line; omit when `undefined`.

**ACs:** AC5, AC6 · **Effort:** XS

### T7 — Verify
- [x] `npm run check`, `npm run test:unit`; TC-PROP-002-05 and -06 by hand; record in STORY.md.

2026-10-30 coordinator evidence: full `npm run check` exit 0; full `npm run test:unit` exit 0 (919 backend passes; 375 client passes / 1 existing skip). Actual local HTTP POST/PUT validation rejected nine invalid/null payloads each with 400; valid POST/PUT returned 201/200 but GET/direct DB checks failed to persist structured fields. HTTP verification exit 1: BLOCKED by the out-of-scope PropertiesService persistence allowlist. Cleanup passed; DB counts returned to 191 designs, zero Properties and zero linked designs. Keep T7 unchecked until persistence scope is approved/fixed and browser/manual sender evidence is complete.

---

## File → Task Map

| File | Task(s) | Change type |
|---|:--:|---|
| `shared/locale.ts` | T1 | new exports |
| `api/tests/ai-generation/locale-price-parser.spec.ts` | T2, T8 | parser/DTO and generation service contract tests |
| `api/prisma/schema.prisma` | T3 | 4 columns (+ generated migration) |
| `api/src/modules/properties/dto/create-property.dto.ts` | T3 | DTO fields |
| `api/src/modules/properties/dto/update-property.dto.ts` | T3 | DTO fields |
| `api/src/modules/properties/services/properties.service.ts` | T8 | persist four structured fields via explicit allowlist |
| `api/tests/properties/properties.service.spec.ts` | T8 | persistence, omission and ownership regression tests |
| `client/src/hooks/usePropertyStore.ts` | T3 | type fields |
| `api/src/modules/infographics/dto/generate-from-chat.dto.ts` | T4 | 2 fields |
| `api/src/modules/infographics/services/generations.service.ts` | T4 | copy + listingType |
| `api/src/modules/ai-generation/services/infographic-prompt.builder.ts` | T5 | prompt + printed listing |
| `api/tests/ai-generation/infographic-prompt.builder.spec.ts` | T5 | new cases |
| `api/tests/ai-generation/printed-listing.spec.ts` | T5 | new cases |
| `client/src/lib/api.ts` | T6 | request type |
| `client/src/components/editor/RightSidebar.tsx` | T6 | send fields |
| `client/src/components/ai-chat/AIChatBox.tsx` | T6 | send fields |

---

## Test Commands

### T8 - Approved persistence follow-up (2026-10-30)

User explicitly approved PropertiesService changes after the two-file scope question.
- [x] Independent test author: failing create/update persistence tests in the existing service spec; exact Prisma data assertions for amount, currency, transaction and rentalPeriod, omission/carry-forward and ownership protection.
- [x] Extend only the explicit PROPERTY_FIELDS allowlist with those four keys.
- [x] Rerun targeted and full Gate 1, local authenticated HTTP/DB persistence check, file-scope check and independent Opus review. Keep T7 pending for outstanding browser sender checks.

No migration changes, live seed refresh, production deploy or closeout.

Opus follow-up: add AC3/AC6 exact generation service propertyData assertions to the already-scoped locale-price-parser spec (which also houses generation DTO coverage): legacy shape with absent new fields, rent overriding extracted sale, and sale overriding extracted rent. No additional file or production scope.

```bash
npm run check
npm run test:unit
cd api && npx vitest run tests/ai-generation/locale-price-parser.spec.ts tests/ai-generation/locale.spec.ts tests/ai-generation/printed-listing.spec.ts tests/ai-generation/infographic-prompt.builder.spec.ts --reporter=verbose
```

---

## Anti-patterns for this story

- **Creating `shared/priceParser.ts`.** The magnitude table already lives in `shared/locale.ts`; a second copy drifts.
- **Adding the fields to only one properties DTO.** `forbidNonWhitelisted` rejects the whole request; US-PROP-006 sends them on both POST and PUT.
- **`prisma db push`.** Migrations deploy through `migrate deploy` (BL-33); a pushed column is drift the next deploy trips over.

---

*Tasks created: 2026-10-29 · rewritten for the split: 2026-10-30*

T8 final evidence (2026-10-30): independent RED 4 failed / 34 passed; service GREEN 38/38; parser/DTO/generation GREEN 58/58; final check exit 0; final unit exit 0 (928 backend, 375 client, one existing client skip); live authenticated HTTP/DB persistence and cleanup exit 0; independent Opus APPROVE/security PASS. Full file-scope validation is run on the saved T8 commit. T7 remains open for browser sender checks. No migration edits or production operations.

### 2026-10-31 - T7 browser evidence complete; full visual coverage pending

Actual Opus/Claude in Chrome sender set/unset and pre-002 byte-identical comparisons passed for both real handlers (227 sidebar / 250 chat bytes), with synthetic in-memory store/conversation fixtures and generation calls intercepted. Gate 1 rerun exits 0 (928 backend, 375 client passing, one existing skip). BROWSER-VERIFICATION.md records screenshots, method, exact requests and limits. T7/AC5/AC6 are complete; full mobile/visual coverage, repository-wide E2E, CI, staging/BL-50, PR/merge and closeout remain open. Applied migration and source code unchanged. Earlier pending T7 notes above are historical.
