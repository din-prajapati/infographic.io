---
title: Story Card — US-TPL-004
type: story
tags: [orion, story, tpl, templates]
updated: 2026-12-09
---

# Story Card — US-TPL-004 — Regional photo sets and country tags on templates and designs

> **Status:** ✅ Done (2026-12-11) — Gate 1 green; Gates 2–4, the manual checks and the staging seed check at the M-TPL-01 milestone review
> **Feature:** F-TPL-03 — Market-aware templates
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-01-market-foundation](../../milestones/M-TPL-01-market-foundation.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** 2026-12-11
> **Blocked by:** US-TPL-001, US-TPL-007
> **Re-scoped:** 2026-12-09 — no saved market and no switcher (on hold in M-TPL-03). Market comes from the listing's property country; country tags make templates and designs easy to tell apart.

> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screens 2–4 and 11 (Template Gallery, before/after, V3 Templates panel, My Designs) — use the Design canvas page "In scope now": https://claude.ai/artifact/LSq33636qY9L6nS443TgeF. Match its layout and copy; colours come from the existing theme tokens, not the mockup's literals.
---

## Story

*As an* agent in India (or the UK, UAE, Europe)
*I want* the template gallery to show homes that look like my market
*So that* a template looks like something I could post today, not an American suburb

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** Each curated template in `api/scripts/seed-premium-templates.ts` carries `canvasDesign.markets: MarketId[]` (the 5 existing ones: all markets) and `canvasDesign.photoSets: Partial<Record<PhotoSetId, Record<elementId, src>>>` with entries for `us`, `in`, `eu` built from the files already in `client/public/template-assets/{us,in,eu}/` (mapping table in [HANDOFF.md](../../HANDOFF.md)).
- [x] **AC2 [happy-path]:** `designs.service.ts` `findAdminCuratedTemplates()` returns `markets` and `photoSets`; `GET /canvas-templates?visibility=admin_curated&market=IN` returns only templates whose `markets` include IN, with `thumbnail` and image `src`s resolved to the IN photo set (falls back to `us` when a set or slot is missing), plus `market: 'IN'` on each template.
- [x] **AC3 [null-input]:** No `market` query param → behaviour identical to today (all templates, `us` photos, no `market` field).
- [x] **AC4 [error-path]:** An invalid `market` value is ignored (treated as no market) — never a 400 (rule: degrade, never block).
- [x] **AC5 [happy-path]:** V3 Templates panel (`client/src/components/editor/v3/V3Panels.tsx`): market = `designMarket(listing)` from US-TPL-007 (the open listing's property country), else `resolveLocale` time zone, else none. It is passed to `canvasTemplatesApi.getAdminCurated(market)`; the React Query key includes it. One line above the list: "This listing is in {Country}" when it came from the listing, "Showing {Country} photos (from your time zone)" when detected, nothing when none. No link to Settings and no switcher.
- [x] **AC6 [happy-path]:** Template Gallery (`client/src/components/pages/TemplatesPage.tsx`, no listing): a "Country" filter row under the format filters — India · United States · United Kingdom · Canada · UAE · Europe — preselected from the time zone (none preselected when undetected → US photos). Picking one reloads with that market's photos; the choice is remembered per user in `localStorage` (wrapped in try/catch; works without it). It changes only what the gallery shows — nothing is saved to the organization.
- [x] **AC7 [happy-path]:** Country tag on template cards: every card in the gallery and the V3 panel shows a small tag with the country code of the photo set it displays (e.g. "IN"), and the full name as its accessible label. No tag when no market is resolved.
- [x] **AC8 [happy-path]:** Country tag on designs: `designs.service.ts findAll()` returns `country` for designs with a linked Property (`Infographic.propertyId` → `Property.record.property.country`, else the existing `properties.service.ts` locale mapping); `client/src/components/pages/MyDesignsPage.tsx` shows it as the same tag on each design card. Designs without a Property show no tag. No extra query per design (one `include`/batched lookup).
- [x] **AC9 [happy-path]:** Applying a template to a design uses the market's photo set for image slots that have not been replaced by the user's own photo; the template's `version` and `sourceTemplateVersion` behaviour is unchanged.
- [x] **AC10 [edge-case]:** GB and AE: if `client/public/template-assets/gb/` and `ae/` do not exist when this story is implemented, `MARKETS.GB.photoSet = 'eu'`, `MARKETS.AE.photoSet = 'us'` and `MARKETS.CA.photoSet = 'us'`, recorded in Implementation Notes; when the owner adds those folders, only `MARKETS` and the seed mapping change.
- [x] **AC11 [security]:** Nothing in this story reads or writes organization settings, plan, subscription or billing currency (existing guard test extended).

---

## Out of Scope

- Market wording and compliance text (US-TPL-005)
- New templates (US-TPL-006)
- A saved organization market, a market switcher, "All markets" view (M-TPL-03, on hold)
- Filtering My Designs by country (tags only for now)
- Generating new GB/AE photos (owner task — prompts can be added to `docs/design/` as a separate doc commit)

---

## Engineering / PR

- **Branch:** `feat/tpl/epic-tpl-01-market-templates`
- **PR:** #_____ (M-TPL-01 PR)
- **Primary files touched:**
  - `api/scripts/seed-premium-templates.ts` — `markets`, `photoSets`; validator from US-TPL-001 checks every set
  - `api/src/modules/designs/services/designs.service.ts`, `api/src/modules/designs/controllers/canvas-templates.controller.ts` — `market` filter + photo-set resolution (pure helper, unit-tested)
  - `api/tests/designs/curated-templates-market.spec.ts` (new)
  - `client/src/lib/api.ts` — `getAdminCurated(market?)`
  - `client/src/components/pages/TemplatesPage.tsx`, `client/src/components/editor/v3/V3Panels.tsx`
  - `client/src/components/pages/MyDesignsPage.tsx` + `designs.service.ts findAll()` — design country tag
  - `client/src/components/templates/CountryTag.tsx` (new, shared by the three screens)
  - `shared/locale.ts` — `photoSet` on `MarketProfile` if not added in US-TPL-002

---

## AI Implementation Prompt

```
Story: US-TPL-004 — Regional photo sets and country tags on templates and designs.
No saved market, no switcher: the editor uses designMarket(listing); the gallery uses its own Country filter (localStorage).
Use the photo mapping table in EPIC-TPL-01/HANDOFF.md. Put photo-set resolution in one pure function
(resolveTemplateForMarket(template, market)) used by the service; unit-test it. Invalid market = no market.
Keep legacy TemplatesPanel.tsx untouched. Touch only listed files. Gates 1, 2, 4.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-TPL-004-01 | Unit | P0 | resolveTemplateForMarket(tpl,'IN') → thumbnail /template-assets/in/… | ✅ | `curated-templates-market.spec.ts` "US-TPL-004 resolveTemplateForMarket" — IN thumbnail and image srcs from the `in` set; exact shipped photo sets in `seed-template-images.spec.ts` |
| TC-TPL-004-02 | Unit | P0 | Missing IN slot → falls back to us src | ✅ | `curated-templates-market.spec.ts` resolver block — missing set or key falls back to `us`, then to the current src |
| TC-TPL-004-03 | Unit | P1 | market='XX' → same as no market | ✅ | `curated-templates-market.spec.ts` controller parsing blocks (list and getOne) — `XX`, empty, array and padded values behave as no market, never a 400 |
| TC-TPL-004-04 | E2E | P1 | Gallery Country = India → cards show in/ photos and IN tag | ⏸ Milestone | Unit-covered in `TemplatesPage.spec.tsx` (chips, query key, IN tag); browser check runs with Gate 2 at the M-TPL-01 review |
| TC-TPL-004-06 | Unit | P1 | findAll returns country from linked Property; none without Property | ✅ | `designs.service.spec.ts` "US-TPL-004 DesignsService.findAll linked property country" — record country, legacy locale fallback, no key without a Property, one findMany |
| TC-TPL-004-07 | E2E | P1 | Listing country AE → V3 panel says "This listing is in UAE" | ⏸ Milestone | Unit-covered in `V3Panels.spec.tsx` ("AC5 linked AE … says exactly This listing is in UAE"); browser check at the M-TPL-01 review |
| TC-TPL-004-05 | Manual | P1 | Apply IN template, replace hero with own photo, reload → own photo kept | ⏸ Milestone | Manual check at the M-TPL-01 review. Per D12 bound photo slots are emptied on create, so the user's own photo is what fills them; unbound images keep the regional src (`v3TemplateWorkflow.spec.ts` D12 case) |

---

## Definition of Done

- [x] All ACs ✅ · tests recorded · Gate 1 passes · [ ] Gates 2–4 at the M-TPL-01 review
- [ ] Seed `--refresh` run on staging and checked at the data layer (owner-run)
- [ ] PR merged · [x] [TASKS.md](./TASKS.md) checked · [x] status ✅ Done

**Reviewer Gate 1 (2026-12-11, worktree @ `a0d2b53`, US-TPL-004 T47):** backend `Test Files 94 passed (94)`, `Tests 1832 passed (1832)`; client `Test Files 116 passed (116)`, `Tests 1649 passed | 1 skipped (1650)` (pre-existing skip); `npm run check` exit 0 (205 s).

**AC9 reading (D12):** the market travels through the template fetch, so the gallery, the V3 panel and previews show the regional photo. Creating a design still empties bound photo slots (existing contract) so the listing's own photos fill them; unbound images keep the regional photo. Starting new designs with the regional sample photo in bound slots would be a separate story.


---

## Implementation Notes

- **R5 — UK/UAE photo sets (owner-approved 2026-12-14).** GB uses `gb`, AE uses `ae`; CA stays `us`, EU stays `eu`. All seven templates mirror IN slots/filenames, including thumbnail, into the approved GB/AE folders. Seed data uses the canonical shared PhotoSetId via a type-only import. The generic read-time resolver and its US/original fallbacks are unchanged. Exact seed/client pins, resolver outputs and every referenced GB/AE file are verified: API 614 passed (14 files), client 69 passed (2 files), all `--no-cache`. `npm run check` and `git diff --check` also passed. TASKS.md R5 records commands and evidence. No seeding, environment action or Git mutation.

T48 is documentation only, as explicitly directed by the owner. No tests or gates were run in this task. Status, acceptance criteria, test-case status and Definition of Done remain unchanged; the reviewer closes the story. The evidence below distinguishes earlier task runs from reviewer-run Gate 1 and leaves milestone review items open.

### Reviewer decisions

- **D1 - Exact photo sets.** The five existing template names and US sources are pinned below. `thumbnail` is the card thumbnail; remaining keys are image element IDs. Each IN/EU file is under its own `/template-assets/in/` or `/template-assets/eu/` directory. Agent photos and logo remain shared and are excluded from photo sets. Market Report deliberately uses each set's `professional-market-square.jpg`, retaining the US-TPL-001 result instead of HANDOFF's earlier neighborhood-community suggestion.

| Exact template name | US thumbnail and hero | IN/EU thumbnail and hero file | Other regional key |
|---|---|---|---|
| Premium Listing — Story | `/template-assets/us/ps-hero.jpg` (`thumbnail`, `ps-hero`) | `luxury-portrait-alt.jpg` | None |
| Luxury Home Showcase | `/template-assets/us/sq-hero.jpg` (`thumbnail`, `sq-hero`) | `warm-daytime-square.jpg` | None |
| Open House Flyer — Print Ready | `/template-assets/us/oh-hero.jpg` (`thumbnail`, `oh-hero`) | `twilight-cover-landscape.jpg` | None |
| MLS Listing Sheet | `/template-assets/us/ml-hero.jpg` (`thumbnail`, `ml-hero`) | `twilight-cover-landscape.jpg` | `ml-gallery`: US `/template-assets/ml-gallery.jpg`; IN/EU `bright-living-room.jpg` in the respective set |
| Market Report — Email Header | `/template-assets/us/professional-market-square.jpg` (`thumbnail` only) | `professional-market-square.jpg` | None |

- **D2 - Data, seed and validation.** Metadata lives beside each template in import-free `api/scripts/data/premium-templates.data.ts`. All five have markets exactly `['IN','US','GB','CA','AE','EU']` and `us`, `in`, `eu` photo sets. The seed persists both fields into `canvasDesign` on create and `--refresh`, retaining existing version behavior. The validator checks every photo-set source with the existing three reasons (`svg-data-url`, `missing-file`, `outside-template-assets`), identifying a failure as `photoSets.<set>.<key>`. Static tests establish validation and exit 1 before DB access; the seed was never executed by the agent.
- **D3 - Pure resolver and legacy rows.** `resolveTemplateForMarket` in the new designs service helper returns a null/undefined-market input unchanged, with no added `market`. For a supplied market it clones the template, resolves thumbnail and image IDs via requested set, then `us`, then current source, adds the market and preserves other metadata. Only `type === 'image'` elements are changed; defensive nested `children` traversal is covered. Legacy rows lacking markets/photoSets remain eligible for every market and keep their sources. Prototype-safe photo-set lookup remains an open review item below.
- **D4 - Controller parsing.** Both curated list and getOne use a controller-local parser: string-only trim/uppercase, own MARKETS key validation, otherwise undefined. Empty/invalid/array input never produces a market-validation 400. The list passes optional MarketId into `findAdminCuratedTemplates`. No-market curated responses retain existing templates/sources and omit `market`, apart from the two newly exposed metadata fields.
- **D5 - Client API.** `AdminCuratedTemplate` gains optional markets/photoSets/market. `getAdminCurated(market?)` conditionally appends `&market=XX`; omitted, undefined and null preserve the original URL. D12 similarly extends getOne without transforming the fetched response.
- **D6 - V3 market rule and blank-listing product fix.** Templates subscribes to `useV3ListingStore(state => state.snapshot)` and reads `pending`, not `applied`. Listing country decides only for a saved link (`selectedListingId ?? appliedListingId`) or a pending country different from `createEmptyListing().property.country`. This prevents the default blank IN listing from claiming India. Otherwise the extracted `timezoneDesignMarket` helper performs the existing Intl/resolveLocale/marketForLocale fallback; no duplicate Intl read was introduced. The query key is `['v3-templates', userId, 'curated', market ?? 'none']`. Copy is exactly `This listing is in {label}` or `Showing {label} photos (from your time zone)`; none produces no line. AE uses UAE, DE maps to Europe. No Settings link or editor switcher was added.
- **D7 - Gallery selection.** Country chips immediately follow format filters, ordered India, United States, United Kingdom, Canada, UAE, Europe and using existing chip classes/MARKETS labels. Initial market is valid per-user storage, else time zone, else none. Reads and writes of `buildographic.templateCountry.<userId>` are caught, including a throwing localStorage getter. Re-selecting the active chip does nothing. The query key includes user and market; a user-keyed gallery child resets selection between users. There is no All option or organization persistence. Unresolved market requests default US sources with no tag.
- **D8 - Shared tags and country names.** CountryTag renders code with the supplied full-name aria-label/title and theme tokens only. Gallery (including preview/related cards), V3 panel and My Designs use it. Template tags come from the response's market, not inferred UI context; absent market means no tag. The 14-country map moved unchanged to shared `LISTING_COUNTRY_LABELS`; V3ListingPanel imports it with unchanged output and unchanged passing spec. Design DE is Germany; listing AE's full name remains United Arab Emirates while MARKETS.AE.label is UAE. The plain-span accessible-label approach remains open for review below.
- **D9 - Design country with one query.** `findAll` adds `include: { property: { select: { record: true, locale: true, currency: true } } }` to its existing single findMany. A supported string in linked `record.property.country` wins; otherwise the linked property uses exported pure `legacyListingCountry(row)`. That helper extracts the prior locale/currency expression unchanged and is reused by legacyListing. No linked property means no country key. Tests assert one findMany and no per-design property lookup. No property organization relation is read. Reading the already-selected legacy Property currency scalar preserves the existing country fallback; it is not an organization/billing-currency lookup.
- **D10 - Apply audit and original stop condition.** The panel and gallery both re-fetch by ID before applying; using the cached regional list object would bypass the existing trust boundary. The audit therefore triggered D10's stop condition, resolved explicitly by D12. Applying does not add provenance behavior or an in-place market re-apply feature.
- **D11 - Billing/organization guard.** The existing locale static guard now scans template-market.ts alongside its existing paths; an additional resolver guard checks forbidden plan/subscription/billing/organization-settings identifiers. Existing guard assertions remain. The resolver imports only shared MARKETS/types. This story does not read/write organization settings, plan, subscription or billing currency.
- **D12 - Market travels through getOne; AC9 interpretation.** Both apply paths retain the authorized `GET /canvas-templates/:id?market=XX` re-fetch. Controller findOne uses the D4 parser; service findOne preserves the authorization predicate and leaves canvas-editor/private responses unchanged, ignoring market there. Only the curated canvas-template branch exposes markets/photoSets and resolves the supplied market; no market retains existing sources and omits market. The API client conditionally appends `?market=XX`. V3Panels passes its D6 market into getOne, then uses the fresh result through its existing callback/restore and cancellation guards. Gallery actions pass selected market to App.handleOpenTemplate; buildV3EditorUrl conditionally adds `&market=XX`. The URL parser validates MARKETS keys; V3Editor passes parsed market to resolveUrlTemplate, which forwards it to getOne. Starter behavior, URL precedence, refusals and no-market call shapes remain unchanged.

  `createDesignFromTemplate` / production v3TemplateWorkflow.ts are unchanged: bound photo slots are still emptied on create so listing photos can fill them. For shipped bound regional photo slots, regional sample photos show in gallery/panel/previews only; they are not retained as the created design's bound hero/gallery photos. Unbound image elements keep their regional src. All shipped regional image elements are bound, and Market Report has only a regional thumbnail, so the unbound-image proof uses an explicit fixture (`/template-assets/in/bright-living-room.jpg`) and also asserts the bound ps-hero becomes empty. This is the owner's AC9 interpretation, not a claim that bound regional samples survive creation. Exact IN hero/thumbnail and unchanged version/sourceTemplateVersion are asserted on fetched/panel-forwarded objects. V3Editor's existing save omission of sourceTemplateId/sourceTemplateVersion remains pre-existing and out of scope. **No re-apply path** exists for an in-place template market change; no retained-user-photo re-apply test or behavior was added.

### Source audit

- Seeded templates are Infographic rows with `aiModel: 'canvas-template'`, stored in `propertyData.canvasDesign`. The list projects metadata, applies explicit market-array filtering and resolves the projected template. Metadata-free rows remain compatible before reseeding.
- Real canvas data is a flat `elements` array built from text/box/image/line helpers, with image id/type/src directly on each element. No shipped nested groups/children were found. CanvasElement and hasTemplateLayout use the same flat runtime shape. A nested children fixture tests defensive resolver traversal without introducing another runtime canvas format.
- Listing snapshot access required no store, hook or editor-prop changes for D6. The pending snapshot and saved-listing identifiers are available through the existing exported Zustand store. The time-zone helper extraction preserves listingDesignMarket's existing behavior.
- Panel path: Templates.apply -> canvasTemplatesApi.getOne(id, market) -> controller/service -> resolver -> fresh onUseTemplate object. Gallery path: card/preview -> onOpenEditor(id, market) -> App URL helper -> parsed V3Editor props -> resolveUrlTemplate -> getOne -> existing useTemplate/createDesignFromTemplate/save path. The editor change is only destructuring market and passing it to the resolver.
- Infographic.propertyId already relates to Property; no schema change was needed. Country is returned by one relation include and a pure legacy fallback, with no additional query per design.
- Verified existing MARKETS fallbacks without changing shared/locale.ts: GB -> eu, AE -> us, CA -> us. gb/ and ae/ asset folders do not exist. Adding those assets later requires only MARKETS and seed mapping changes.
- No existing controller spec, TemplatesPage spec, MyDesignsPage spec or App handler spec was found in the scoped audit. Added the explicitly allowed curated backend spec, gallery/design page specs and CountryTag spec. Existing API, V3Panels, URL, workflow, properties, designs and guard specs were extended; V3ListingPanel and v3ListingWorkflow regression specs ran unchanged. App handler wiring was inspected and covered through gallery callbacks plus URL helper contracts; no new App/V3Editor spec was authorized.

### Files changed across T1-T47

Production/data files:

- `api/scripts/data/premium-templates.data.ts`
- `api/scripts/seed-premium-templates.ts`
- `api/scripts/lib/template-images.ts`
- `api/src/modules/designs/services/template-market.ts`
- `api/src/modules/designs/services/designs.service.ts`
- `api/src/modules/designs/controllers/canvas-templates.controller.ts`
- `api/src/modules/properties/properties.service.ts`
- `shared/listingWorkflow.ts`
- `client/src/lib/api.ts`
- `client/src/lib/v3ListingWorkflow.ts`
- `client/src/components/templates/CountryTag.tsx`
- `client/src/components/pages/TemplatesPage.tsx`
- `client/src/components/editor/v3/V3Panels.tsx`
- `client/src/components/pages/MyDesignsPage.tsx`
- `client/src/components/editor/v3/V3ListingPanel.tsx`
- `client/src/App.tsx`
- `client/src/lib/v3EditorUrl.ts`
- `client/src/components/editor/v3/V3Editor.tsx`

Test files (new files identified in the audit above):

- `api/tests/templates/seed-template-images.spec.ts`
- `api/tests/designs/curated-templates-market.spec.ts`
- `api/tests/properties/properties.service.spec.ts`
- `api/tests/designs/designs.service.spec.ts`
- `api/tests/ai-generation/locale.spec.ts`
- `client/src/lib/__tests__/api.spec.ts`
- `client/src/components/templates/__tests__/CountryTag.spec.tsx`
- `client/src/components/editor/v3/__tests__/V3Panels.spec.tsx`
- `client/src/components/pages/__tests__/TemplatesPage.spec.tsx`
- `client/src/components/pages/__tests__/MyDesignsPage.spec.tsx`
- `client/src/lib/__tests__/v3EditorUrl.spec.ts`
- `client/src/lib/__tests__/v3TemplateWorkflow.spec.ts`

Documentation: this STORY.md Implementation Notes section and [TASKS.md](./TASKS.md). shared/locale.ts, production v3TemplateWorkflow.ts, schema and legacy editor files were not changed.

### Per-task evidence

The following is summarized from the existing [TASKS.md execution log](./TASKS.md), which retains each exact command, cwd, exit result and contract detail. RED is the recorded tests-first state at that task, not a current gate failure. Counts are per run and must not be added across tasks. No historical task result was rerun for these notes.

| Task | Deliverable recorded in TASKS.md | Recorded result |
|---|---|---|
| T1 | added five exact photoSets object assertions and five all-six-market assertions in api/tests/templates/seed-template-images.spec.ts | exit 1: 10 failed, 35 passed (45 total) |
| T2 | added photo-set validator contracts for us/in/eu thumbnail and ps-hero values covering all three reasons (including traversal paths), exact photoSets.in.ps-hero missing-file reporting, later-slot/set traversal, and shipped-data validation | exit 1: 37 failed, 37 passed (74 total) |
| T3 | created api/tests/designs/curated-templates-market.spec.ts with 16 resolver cases: six exact market thumbnail/ps-hero mappings, null/undefined unchanged/no-market-key contracts, independent missing thumbnail/hero slots, missing set, missing requested/US slots and sets preserving current sources, legacy metadata-free input, non-image ID/type preservation and defensive nested group/children traversal | exit 1: one failed suite, no tests collected (template-market.ts absent until T19) |
| T4 | added nine real DesignsService curated-list cases with Prisma mocked only at the database boundary: exact IN response and stored metadata, explicit US-only exclusion for IN with retained legacy order, legacy inclusion with unchanged sources for all six markets, and strict no-market response equality (all prior fields/sources, stored metadata, no market key) | exit 1: one failed suite, no tests collected (template-market.ts absent until T19) |
| T5 | added 21 CanvasTemplatesController.findAll cases with its service dependency mocked: 12 invalid/absent/nonstring/prototype-key inputs resolve normally and forward undefined, six valid keys normalize with trim/uppercase, and three non-curated visibility cases retain requesting-user/template-only filtering without calling the curated service | exit 1: one failed suite, no tests collected (template-market.ts absent until T19) |
| T6 | added 20 exact legacyListingCountry helper cases for recognized locale precedence (including en-AE), USD/GBP/CAD/AED fallbacks, absent/null/empty/unknown currency, historical en-IN/en-EU fallback and case-sensitive inputs | exit 1: 24 failed, 36 passed (60 total) |
| T7 | added 28 findAll country cases in api/tests/designs/designs.service.spec.ts: batch DE/legacy-AE/unlinked response with exact single findMany/include and no per-design lookups; all 14 supported record countries override conflicting scalar locale/currency; 10 malformed/missing/unsupported record-country cases fall back to en-AE; unknown-locale GBP fallback; null/undefined property omits country entirely | exit 1: 26 failed, 8 passed (34 total) |
| T8 | added four getAdminCurated request contracts in client/src/lib/__tests__/api.spec.ts: exact IN URL with &market=IN and unchanged response, plus exact previous URL for omitted/undefined/null market | exit 1: 1 failed, 7 passed (8 total) |
| T9 | created client/src/components/templates/__tests__/CountryTag.spec.tsx with six cases: IN/India, DE/Germany, AE/UAE and AE/United Arab Emirates exact visible code/aria-label/title; changed props update all three; declared theme-token styling at the tag with no inline override | exit 1: one failed suite, no tests collected (CountryTag.tsx absent until T25) |
| T10 | added 10 V3Panels market cases using the real listing store and QueryClient with mocked API/time-zone boundary: selected-only and applied-only AE links, selected/applied links for default IN, unlinked non-default DE, pending GB over applied AE, blank default-IN New York fallback, Kolkata time-zone copy, unknown-timezone none key/no market argument value, and reactive pending-country cache separation | exit 1: 10 failed, 7 passed (17 total) |
| T11 | added nine card-tag cases to V3Panels.spec.tsx: all six market codes/full labels and exact photo thumbnails in both Recently used and More templates, authoritative template.market over listing context, no-market cards untagged in both lists, and an untagged personal card alongside a tagged curated card | exit 1: 18 failed, 8 passed (26 total) |
| T12 | created client/src/components/pages/__tests__/TemplatesPage.spec.tsx with 12 gallery filter cases: visible/accessible Country row immediately under formats, exact six-label order, stored-user precedence, New York/Kolkata detection, unknown-timezone no selection/no market value, invalid stored fallback, UAE request/store/cache separation, selected-chip no-op, throwing storage getItem/setItem/getter, and per-user restoration | exit 1: 12 failed (12 total), each at the missing Country row |
| T13 | added 10 gallery tag cases: all six exact market code/name/thumbnail contracts on two curated cards each, response template.market over filter context, untagged curated/personal/starter cards when unresolved, untagged personal/starter cards alongside tagged IN, and the preview More like this card | exit 1: 21 failed, 1 passed (22 total) |
| T14 | created client/src/components/pages/__tests__/MyDesignsPage.spec.tsx with four cases using real page/card rendering and mocked storage.loadDesigns: DE/Germany exact visible tag, aria-label and title under each grid/list control; unlinked card retains Saved and has no country tag under both controls | exit 1: 2 failed, 2 passed (4 total) |
| T15 | extended the existing locale billing guard scan path to template-market.ts while retaining both original paths, original identifier pattern and assertions | exit 1: 2 failed, 173 passed (175 total) |
| T16 | added all-six markets and exact us/in/eu photoSets alongside all five templates in premium-templates.data.ts, preserving every existing image/element source, version and proven value | exit 1: 27 failed, 47 passed (74 total) |
| T17 | extended validateTemplateImages input typing and iteration to every defined photoSets set/key | exit 1: 2 failed, 72 passed (74 total) |
| T18 | added tpl.markets and tpl.photoSets to canvasDesign in seed-premium-templates.ts create and --refresh payloads only | exit 0: 74 passed (74 total), including both static AST persistence checks and validation-before-database ordering |
| T19 | added the pure resolveTemplateForMarket helper in template-market.ts, importing only shared MARKETS/types | exit 1: 27 failed, 19 passed (46 total) |
| T20 | findAdminCuratedTemplates now accepts optional MarketId, returns stored markets/photoSets, excludes explicit market arrays that do not contain the requested market, retains metadata-free legacy rows, and resolves each projected response through the pure helper | exit 1: 18 failed, 28 passed (46 total) |
| T21 | added a controller-local parseMarket(value: unknown) helper using string-only trim/uppercase and own MARKETS key validation | exit 0: 46 passed (46 total), covering resolver, curated service and controller normalization/private behavior |
| T22 | extracted the existing country expression verbatim into exported pure legacyListingCountry(row), accepting only optional locale/currency scalars | exit 0: 60 passed (60 total), including all 36 original tests and 24 helper/parity contracts |
| T23 | added the exact property record/locale/currency include to findAll's existing single infographic.findMany | exit 0: 34 passed (34 total), including the one-query/include contract, all supported countries, legacy fallbacks and unlinked omission |
| T24 | added optional markets/photoSets/market to AdminCuratedTemplate using shared MarketId/PhotoSetId types | exit 0: 8 passed (8 total), including all four original tests and exact IN/no-market URL contracts |
| T25 | added CountryTag with code/label props, visible code text, aria-label/title from the supplied full label, and the tested bg-muted/text-muted-foreground/border-border theme tokens with compact spacing | exit 0: 6 passed (6 total), covering labels, prop updates and token declarations |
| T26 | exported LISTING_COUNTRY_LABELS in shared/listingWorkflow.ts, copying all 14 keys/values unchanged from the V3ListingPanel local map (including DE Germany and AE United Arab Emirates) | exit 0: 41 passed (41 total), with the spec unchanged |
| T27 | replaced V3ListingPanel's local country map with LISTING_COUNTRY_LABELS imported as countries from shared/listingWorkflow | exit 0: 41 passed (41 total), with the spec unchanged, including exact 14-country label/order contracts |
| T28 | extracted exported timezoneDesignMarket(timezone?) with the existing single Intl read, resolveLocale/marketForLocale mapping and safe null fallback | exit 1: 18 failed, 8 passed (26 total), as panel wiring/tags remain T29-T30; exit 0: 25 passed (25 total), including explicit/omitted/throwing timezone and listing precedence contracts, unchanged |
| T29 | Templates subscribes directly to useV3ListingStore.snapshot, uses pending country only for a selected/applied saved-listing link or non-default pending country, otherwise uses timezoneDesignMarket | exit 1: 8 failed, 18 passed (26 total) |
| T30 | V3 template cards now render the shared CountryTag only when template.market is present, with code from the response and full label from MARKETS | exit 0: 26 passed (26 total), including all six market labels/thumbnails, response-market authority and untagged cases |
| T31 | added the six MARKETS-labelled Country chips directly below format filters using the existing chip classes | exit 1: 9 failed, 13 passed (22 total) |
| T32 | carried response market metadata into the gallery-local TemplateItem model (including optional personal response metadata) and rendered shared CountryTag with MARKETS labels in saved/premium cards, preview details and More like this cards | exit 0: 22 passed (22 total), covering all filter and tag/thumbnail cases including related preview cards |
| T33 | added a country-aware local design view type and CountryTag beside the Saved badge in MyDesignsPage's shared grid/list card renderer | exit 0: 4 passed (4 total), covering DE and unlinked cards under both view controls |
| T34 | added 16 D12 getOne contracts in curated-templates-market.spec.ts: 10 real-service cases for exact curated IN hero/thumbnail/metadata/provenance, exact no-market projection, same-owner curated classification, unchanged canvas-editor responses regardless of visibility, US/current-source fallbacks, legacy version/proven behavior, and existing scoped-query/404 refusals; six controller cases normalize/ignore market inputs with exact delegated arguments | exit 1: 12 failed, 50 passed (62 total) |
| T35 | added four client getOne contracts to api.spec.ts: exact IN query URL and unchanged fetched template/version/sourceTemplateVersion, plus exact original URL/response for omitted, undefined and null market | exit 1: 1 failed, 11 passed (12 total) |
| T36 | added four V3 panel apply contracts: deferred IN trust-boundary fetch passes the fresh resolved canvas/thumbnail and unchanged version/sourceTemplateVersion instead of stale cached data; unresolved market still re-fetches with no market value; refused IN fetch never applies cached data; navigation during fetch cancels apply | exit 1: 3 failed, 27 passed (30 total) |
| T37 | added 16 gallery callback cases covering curated/personal/starter card and preview actions with exact IDs/selected IN, UAE selection forwarding AE, unresolved-market callbacks with no market value, related-preview ID transport, and unchanged no-argument New Template creation | exit 1: 9 failed, 29 passed (38 total) |
| T38 | added 26 cases to the existing v3EditorUrl.spec.ts: exact build/parse and getOne transport for all six markets, eight absent/invalid URL suffixes preserving original params/call shapes, property/template/design precedence, unchanged fetched version/provenance, neutral refusals for failed/mismatched/unusable responses, and starter/invalid/AI-ID behavior with market supplied | exit 1: 16 failed, 27 passed (43 total) |
| T39 | added one D12 fixture case to v3TemplateWorkflow.spec.ts proving createDesignFromTemplate preserves an unbound /template-assets/in/bright-living-room.jpg image exactly, empties the bound ps-hero source, and leaves the fetched IN-resolved input/hero unchanged | exit 0: 4 passed (4 total) |
| T40 | findOne now accepts optional MarketId while retaining its exact authorization query and missing-row/canvas refusals | exit 1: 6 failed, 56 passed (62 total) |
| T41 | findOne reads optional market and forwards it through the same controller-local D4 parseMarket helper used by the curated list | exit 0: 62 passed (62 total), covering list/resolver and D12 getOne service/controller contracts |
| T42 | canvasTemplatesApi.getOne accepts optional MarketId/null and appends ?market only when supplied | exit 0: 12 passed (12 total), including exact getOne market/no-market URLs and response passthrough |
| T43 | passed the current D6-resolved market into Templates.apply's existing canvasTemplatesApi.getOne call | exit 0: 30 passed (30 total), including fresh IN canvas/provenance passthrough, unresolved market, refusal and navigation cancellation |
| T44 | v3EditorUrl now accepts optional MarketId in template URL params, validates/normalizes via own MARKETS keys, conditionally parses/builds market only for template navigation, and forwards the validated market through resolveUrlTemplate to getOne | exit 0: 43 passed (43 total), including all 17 original contracts |
| T45 | App's handleOpenTemplate now accepts optional MarketId and passes it into buildV3EditorUrl for template navigation | exit 1: 9 failed, 72 passed (81 total) |
| T46 | TemplatesPage callback now accepts optional MarketId; both card Use Template actions and the preview Customise action pass the current selected market, or undefined when unresolved | exit 0: 38 passed (38 total), including all 16 D12 callback cases |
| T47 | V3Editor now destructures market from the existing V3EditorParams props and passes it as the third argument to resolveUrlTemplate | exit 0: 43 passed (43 total), covering validated market transport through getOne and existing no-market/refusal contracts |


### Reviewer Gate 1 evidence and verification limits

Reviewer Gate 1 evidence (run by the reviewer at a0d2b53, recorded verbatim):

`npm run test:unit` exit 0 — backend 94 files, 1832 passed; client 116 files, 1649 passed, 1 skipped (pre-existing skip). `npm run check` exit 0 (205 s).

These are reviewer-provided results, not commands executed during T48. Earlier unit runs emitted existing React act/ref and toolchain warnings; they were not suppressed. CountryTag's token test checks class declarations, not computed light/dark visuals. No new skip/todo/only or weakened assertions were added by this story. Visual/manual, browser E2E and server/health checks were not performed by the task-scoped agent runs: no running server/DB/seed work was authorized. Those checks are not claimed as passing. Staging seed execution remains owner-run.

### Open items for milestone review

1. Resolver lookup should use own-key checks (`Object.hasOwn`) for photo-set keys. Current direct indexing plus nullish fallback does not enforce own keys for the set/slot lookups. Review and harden this separately.
2. CountryTag relies on aria-label on a plain span. Use visually-hidden full-name text instead, with appropriate visible-code treatment; current unit attribute assertions do not establish assistive-technology behavior.
3. V3Editor's template effect dependencies omit `market`. T47 intentionally preserved the existing effect lifecycle; review market dependency/URL-change handling at milestone review.
4. MyDesignsPage's tag label falls back to nothing for unknown country codes. Consider `LISTING_COUNTRY_LABELS[code] ?? code` so unexpected codes retain a usable label.

These four items are recorded, not fixed, in this documentation-only task. They remain open despite the reviewer-provided passing Gate 1.

### Owner items

- Confirm IN/AE `compliance.required`; compliance wording/configuration was not changed by this story.
- Run the staging seed check as the owner, including the staging refresh/data-layer verification required by the unchanged DoD. No agent seed run or DB verification is claimed.
- Reviewer owns status/AC/DoD review and story closure, including disposition of the open milestone items and outstanding visual/E2E checks.

### R6 — sample photos stay on open (owner decision 2026-12-14; supersedes the D12 emptying contract)

Appended follow-up to Implementation Notes; Status, AC checkboxes and DoD remain unchanged.

- **R6-a (reviewer decision):** preserve on create only bound `property.*` image slots whose source begins `/template-assets/`. All other bound photo sources still clear, including another property's private image. The original old-photo clearing test is unchanged. Reusable-template saving still strips bound photos; creating a new design restores eligible sample sources from the fetched template without mutating it. IN/GB/AE exact hero paths and gallery samples are pinned; unbound decorative artwork remains unchanged.
- **R6-b (reviewer decision):** property photos stay manually assigned via Replace image. No hero/gallery mapping or ordering/ranking fallback is introduced; `resolveSlot` is unchanged. This replaces the original R6 brief's automatic replacement/never-reblank requirements. Applying listing facts retains a sample's exact source without adding a blocking skipped-image result. The existing replacement helper/commit sets the chosen property-photo source. Saved-design restore is untouched, including previously saved empty slots.
- **Export note:** sibling pure `reviewV3SamplePhotoAdvisories` emits `sample-photo` once if an image bound through element slot/snapshot binding to `property.*` still has a `/template-assets/` source. Exact message: `This design still uses a sample photo. Replace it with a photo of your property before you share it.` Agent/brand/unbound decorative images and hosted URLs merely containing that path do not qualify. The message shares the existing Export advisories list with missing-registration, but has no button. The existing registration button appears only for missing-registration. A retained built-in sample is no longer treated as a missing linked image; genuinely empty frames remain blocking. Download remains enabled after artwork acceptance when no independent findings exist. Replacing the source removes the note.
- **Runtime audit:** V3Editor.useTemplate and assistant designIdeas both call createDesignFromTemplate; creation then applies facts once and the normal saved-design restore loads the resulting payload. No later create/apply pass blanks a retained sample. The two original create clearing steps are handled in the new-design wrapper; createReusableTemplate, saved restore, legacy editor and the manual assignment rule are unchanged. AI background/poster replacement contracts are unrelated explicit actions and remain unchanged.
- **Verification:** test-first targeted run: 15 failed / 124 passed (139); GREEN targeted run: 5 files, 139 passed. Requested client run `npx vitest run src/lib/__tests__ src/components/editor/v3/__tests__ --no-cache`: exit 0, **57 files, 951 passed**. TASKS.md R6 contains detailed evidence. Existing React act and Browserslist/Tailwind warnings remain. No seed, DB/environment action, Git mutation or story reopening.

R6 final checks: `npm run check` from the root (frontend and API TypeScript) and `git diff --check` exited 0 after the final source change.
