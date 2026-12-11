---
title: PR Task List — US-TPL-004
type: tasks
tags: [orion, tasks, tpl]
updated: 2026-12-11
---

# PR Task List — US-TPL-004 — Regional photo sets and country tags

> **Story:** [STORY.md](./STORY.md)
> **Worktree:** `D:/Dinesh/DCloud/GITDrive/Work/Products/infographic-tpl-002`, detached HEAD at `13a16ea`.
> **PR:** #_____ (milestone PR; owner handles git)
> This is the T0 planning deliverable only. Story status, ACs and test-case status remain unchanged.

## Execution protocol

- One subsequent `next task` run performs exactly one unchecked task, records its targeted result here, and ticks that task only when its deliverable is complete. Tests come before implementation; a contract-test task may deliberately report RED against the old implementation, without weakening assertions. An unavailable test runner is not a passing test.
- Only the task's named file is edited, plus this task checklist/result log. Final notes task may edit STORY.md Implementation Notes only.
- No git mutations, branch changes, pushes, installation, seed execution (including dry-run), database access, schema changes, legacy editor edits, organization settings, or billing changes.
- Commands below run sequentially, with the indicated working directory. Never run `npm run check` or `npm run test:unit` until the owner explicitly authorizes the final task. No `.skip`, `.todo`, `.only`, or weakened existing assertions.
- **AC9 follows D12:** the reviewer resolved D10 with market passthrough through the existing getOne re-fetch. The narrowly expanded file scope and AC9 interpretation below are authorized; createDesignFromTemplate source and new provenance behavior remain out of scope.
- Client tests resolve through the root node_modules even though client/node_modules is absent. Owner verified `src/lib/__tests__/api.spec.ts`: 4 passed. Run targeted commands from cwd client as specified; do not install anything. Report an actual resolution failure if encountered, without assuming the runner is unavailable.

## Four Pillars Pre-flight

- [x] **Brain** — STORY.md and owner brief read; D1–D12 override older handoff proposals; D12 resolves the D10 stop condition.
- [x] **Muscle** — tasks, exact contracts, files and commands below.
- [x] **Map** — runtime audit below; epic architecture reference is [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd).
- [x] **Env** — read-only git, no seed/DB, root node_modules supports client tests, targeted tests only; D12 authorizes narrow market transport.

## Runtime audit (T0; no implementation)

### D6 — Listing snapshot access

`client/src/hooks/useV3ListingWorkflow.ts` exports the Zustand `useV3ListingStore`. Its `snapshot` contains `pending`, `applied`, `selectedListingId` and `appliedListingId`. `V3ListingPanel.tsx` uses the workflow hook, and `V3Editor.tsx` already imports this store from the same module. `V3Panels.tsx` can import the existing store and subscribe with `useV3ListingStore(state => state.snapshot)`; no store, editor or prop change is required.

Use pending country only when `(selectedListingId ?? appliedListingId)` identifies a linked listing or pending country differs from `createEmptyListing().property.country` (`IN`). Otherwise use time zone alone. `listingDesignMarket(record, timezone?)` currently requires a ListingRecord and reads Intl internally, so extract just its browser time-zone-market fallback into a tiny exported helper in the allowed `client/src/lib/v3ListingWorkflow.ts`; retain existing listingDesignMarket behavior. No second Intl read. AE message uses MARKETS label `UAE`; DE resolves to EU label `Europe`.

### D10 — Apply path audit (stop condition resolved by D12)

1. **V3 panel:** `V3Panels.tsx` `Templates.apply()` calls `canvasTemplatesApi.getOne(template.id)` at the trust boundary, then `onUseTemplate(fresh)` (or restores fresh.canvasData when no callback). It does not apply the curated query object. API `getOne()` requests `/canvas-templates/:id`; `CanvasTemplatesController.findOne()` calls `DesignsService.findOne(id, userId)`. Neither accepts market today, and findOne does not return markets/photoSets.
2. **Gallery:** every Use Template action (including preview) calls `onOpenEditor(String(template.id))`. `client/src/App.tsx` `handleOpenTemplate()` builds a URL with only templateId. `V3Editor.tsx` resolves the URL through `resolveUrlTemplate(templateId, canvasTemplatesApi.getOne)` in `client/src/lib/v3EditorUrl.ts`, which fetches curated templates by ID. The gallery market and fetched canvas object do not travel with the callback/URL.
3. **Creation:** `V3Editor.tsx` `useTemplate()` calls `createDesignFromTemplate(template.canvasData, sourceListing.pending, selectedListingId, selectedListingVersion)` and then `designsApi.save()` with a fresh design ID. This save payload currently does not pass sourceTemplateId/sourceTemplateVersion. `createDesignFromTemplate()` in `client/src/lib/v3TemplateWorkflow.ts` calls `createReusableTemplate()`, which blanks bound images, then blanks mapped image slots again before applying listing values. Thus merely resolving the fetched template does not prove that an unfilled bound hero retains the regional sample.
4. **Re-apply:** the template UI creates a separate Design or replaces canvas contents; no in-place template market-change/re-apply path was found. Listing Apply is separate and honors snapshot overrides. `isTemplateSampleImage()` recognizes every `/template-assets/` path as sample. Do not invent a template re-apply feature or claim that replacing a canvas preserves its prior uploads. Record “no re-apply path” for template market changes in final notes; D12 confirms no re-apply path, so no retained-user-photo test is required.

### D12 - Reviewer decision: market transport and AC9 interpretation

D12 supersedes the earlier D10 blocker and authorizes the following exact scope:

- **API:** `GET /canvas-templates/:id?market=XX` uses the same D4 parser as the list route: trim/uppercase string input, validate against own MARKETS keys, ignore invalid/empty/nonstring values including arrays, never 400. `DesignsService.findOne(id, userId, market?)` leaves the authorized user's own canvas-editor/private branch unchanged and ignores market there. Only the admin-curated fallback branch returns markets/photoSets and calls resolveTemplateForMarket; no market preserves the existing response apart from those two metadata fields. Keep the existing authorization predicate and trust-boundary fetch.
- **Client/panel:** `canvasTemplatesApi.getOne(id, market?)` appends `?market=XX` only when given. V3Panels Templates.apply passes its D6-resolved market into this same re-fetch, then passes the fresh template to its existing callback/restore path. Do not substitute the cached query object.
- **Gallery/URL:** TemplatesPage passes the selected market (or nothing) to onOpenEditor. App.tsx handleOpenTemplate accepts optional market and includes `&market=XX` in the template editor URL only when given. v3EditorUrl.ts reads the URL market, validates it against MARKETS keys, ignores invalid values and passes valid market to getOne. V3Editor.tsx changes only the line(s) needed to pass the URL market into resolveUrlTemplate; no other editor behavior changes. Preserve existing no-market URLs, call behavior, and URL precedence.
- **AC9 interpretation for the owner:** createDesignFromTemplate and v3TemplateWorkflow.ts source are NOT changed. Unbound images retain the market-resolved src; bound photo slots are emptied on Use Template so listing photos can fill them. The existing tested "empty until a listing photo is applied" contract wins for bound slots. All shipped regional image elements (ps-hero, sq-hero, oh-hero, ml-hero, ml-gallery) have property photo slots, and Market Report has only a regional thumbnail, so use an explicit fixture for an unbound regional image and say so in Implementation Notes.
- **Required proof:** getOne('<template-id>', 'IN') returns exact IN ps-hero/thumbnail; createDesignFromTemplate on an IN-resolved fixture retains the unbound `/template-assets/in/...` image and empties its bound hero. Assert version/sourceTemplateVersion are unchanged on the fetched object and the template object V3Panels already passes. Do not introduce new provenance fields into the editor save. V3Editor currently omits sourceTemplateId/sourceTemplateVersion from designsApi.save; that pre-existing behavior remains out of scope and must be noted in Implementation Notes.
- **Re-apply:** no in-place template re-apply exists; write "no re-apply path" in Implementation Notes. No retained-user-photo test beyond that.
- **Newly allowed source files, only for this decision:** client/src/App.tsx (handler market passthrough), client/src/lib/v3EditorUrl.ts (URL validation/transport), client/src/components/editor/v3/V3Editor.tsx (market passthrough line(s) only).
- **Newly allowed tests:** add cases only to client/src/lib/__tests__/v3TemplateWorkflow.spec.ts and the existing client/src/lib/__tests__/v3EditorUrl.spec.ts. No App handler spec exists (scanned client test/spec filenames); cover its upstream callback contract through TemplatesPage.spec.tsx as directed. Do not create an App spec or edit/create a V3Editor spec under this scope.

D12 is recorded here now and must be copied with the audit results and AC9 interpretation into STORY.md Implementation Notes in the final task only.

### D3 — Canvas data shape

`StarterCanvasTemplate.canvasData` contains version, canvasWidth, canvasHeight, backgroundColor, zoom and `elements: Array<Record<string, unknown>>`. All five seed templates build a flat elements array from box/text/image/line helpers. Images keep `id`, `type: 'image'`, `src` directly on the element. No nested children or group nodes exist in this seed data. Runtime `CanvasElement` types are text/shape/image/line, with no group type or children field; `hasTemplateLayout()` validates the same flat form. Resolver tests must pin flat image IDs and non-image preservation; a defensive nested `children` fixture may test traversal without changing runtime canvas types. Do not invent a second canvas format.

### D1/D2 — Pinned existing data and validation

Exact data names and US thumbnail values:

| Template name | US thumbnail | Regional keys |
|---|---|---|
| Premium Listing — Story | `/template-assets/us/ps-hero.jpg` | thumbnail, ps-hero → luxury-portrait-alt.jpg |
| Luxury Home Showcase | `/template-assets/us/sq-hero.jpg` | thumbnail, sq-hero → warm-daytime-square.jpg |
| Open House Flyer — Print Ready | `/template-assets/us/oh-hero.jpg` | thumbnail, oh-hero → twilight-cover-landscape.jpg |
| MLS Listing Sheet | `/template-assets/us/ml-hero.jpg` | thumbnail, ml-hero → twilight-cover-landscape.jpg; ml-gallery → bright-living-room.jpg |
| Market Report — Email Header | `/template-assets/us/professional-market-square.jpg` | thumbnail → professional-market-square.jpg |

Regional files above are under `/template-assets/in/` and `/template-assets/eu/`. US ml-gallery stays `/template-assets/ml-gallery.jpg`. Agent photos/logo are shared and absent from all sets. Data module stays import-free; all five receive `['IN','US','GB','CA','AE','EU']`. Seed already invokes validator at the beginning of main(), before any DB operation, and uses templateImageFields() for imageUrl/thumbnail on create and refresh. Preserve validation exit 1 and version bump behavior.

`shared/locale.ts` already has GB→eu, AE→us, CA→us. Asset directories found: us, in, eu only. No shared/locale.ts edit is allowed or needed. AC10 is covered by exact resolver tests and final notes.

### D8/D9 — Country and types

The 14-country map currently lives in `V3ListingPanel.tsx` as `countries`; move it unchanged (including AE = `United Arab Emirates`) to shared LISTING_COUNTRY_LABELS. MARKETS.AE.label remains `UAE` for template messages/tags. Designs DE label must be `Germany`.

`findAll()` currently performs one infographic.findMany without property include. Add only `property: { select: { record: true, locale: true, currency: true } }` to that call, derive supported record country or legacy fallback, and omit country when no property is linked. Extract the exact locale/currency expression in properties.service.ts legacyListing(); do not change its precedence or fallback.

MyDesignsPage loads `DesignMetadata[]` through storage.loadDesigns(). DesignMetadata in storage.ts currently has no country member, and storage.ts is outside the allowlist. Keep any necessary country-aware view typing local to the allowed page/API file; do not edit storage.ts. Likewise preserve market metadata through the gallery/V3 card view types without expanding the allowlist.

### Existing specs and new specs

Extend:

- `api/tests/templates/seed-template-images.spec.ts` — current validator, exact shipped image/thumbnail contracts.
- `api/tests/designs/designs.service.spec.ts` — existing service mocks; add findAll country/include contract here.
- `api/tests/properties/properties.service.spec.ts` — legacy mapping regression and exported helper parity.
- `api/tests/ai-generation/locale.spec.ts` — existing AC8 billing guard; extend for resolver and organization-settings identifiers.
- `client/src/lib/__tests__/api.spec.ts` — exact curated URLs.
- `client/src/components/editor/v3/__tests__/V3Panels.spec.tsx` — market messages, query keys, card tags and D12 fresh-fetch/callback proof.
- `client/src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx` — run unchanged after label-map move.
- `client/src/lib/__tests__/v3EditorUrl.spec.ts` - existing URL parsing/building/resolution contracts; extend for D12 market validation/transport and unchanged no-market calls.
- `client/src/lib/__tests__/v3TemplateWorkflow.spec.ts` - add D12 resolved-image fixture cases only; preserve all existing assertions.
- No App handler spec exists; TemplatesPage.spec.tsx will assert the callback receives selected market (or no market), per D12.

New files:

- `api/tests/designs/curated-templates-market.spec.ts` — resolver, service filtering and controller normalization. No existing CanvasTemplatesController spec found under api/tests/designs or api/tests/canvas (or by reference scan across api/tests); place controller tests in this explicitly allowed new file.
- `client/src/components/pages/__tests__/TemplatesPage.spec.tsx` — no existing TemplatesPage spec found.
- `client/src/components/pages/__tests__/MyDesignsPage.spec.tsx` — no existing MyDesignsPage spec found.
- `client/src/components/templates/__tests__/CountryTag.spec.tsx` — explicitly requested new component spec.

Related existing regression files: `api/tests/designs/designs.property-link.spec.ts`, `api/tests/canvas/template-version-proven.spec.ts`, `api/tests/canvas/premium-templates-seed-data.spec.ts`; run targeted unchanged as needed. `client/src/lib/__tests__/v3TemplateWorkflow.spec.ts` already asserts empty bound photo slots; D12 explicitly preserves that contract and now permits added cases in this spec. Production v3TemplateWorkflow.ts remains untouched.

## Task Breakdown — tests first

Each row names one edited file (in addition to TASKS.md progress). Estimates are effort, not elapsed run limits. API commands use cwd `api`; client commands use cwd `client`.

| Done | Task | AC / decision; single file and exact deliverable | Targeted command | Estimate |
|---|---|---|---|---|
| [x] | T1 | AC1/AC10, D1/D2: `api/tests/templates/seed-template-images.spec.ts` — five explicit photoSets toEqual assertions, all-six markets, pinned US thumbnails and ml-gallery, shared agent/logo exclusion. | API: `npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose` | 20m |
| [x] | T2 | AC1, D2: same spec — every set value checked for all three reasons; missing IN hero reports exactly photoSets.in.ps-hero; shipped data validates []; static seed checks require metadata on create and refresh and validation before DB operations without importing/executing seed. | API: `npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose` | 20m |
| [x] | T3 | AC2/AC3/AC10, D3: new `api/tests/designs/curated-templates-market.spec.ts` — frozen Story fixture IN/EU/GB/AE/CA exact thumbnail/ps-hero/market; missing slot/set/us fallback to exact source; null/undefined deep-equal unchanged, no market key, no mutation, non-image unchanged; children traversal defensive fixture. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 25m |
| [x] | T4 | AC2/AC3, D3/D4: same spec — mocked service returns markets/photoSets, IN excludes US-only template, legacy metadata-free row included for every market with unchanged photos; no-market response preserves existing fields/srcs and has no market key. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 20m |
| [x] | T5 | AC4, D4: same spec — controller XX, empty, undefined and array values pass undefined and never throw; 'in ' passes IN; private visibility behavior unchanged. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 15m |
| [ ] | T6 | AC8, D9: `api/tests/properties/properties.service.spec.ts` — legacyListingCountry exact locale-over-currency precedence (including en-AE), currency fallbacks, unknown→IN; retain all existing legacyListing assertions. | API: `npx vitest run tests/properties/properties.service.spec.ts --reporter=verbose` | 15m |
| [ ] | T7 | AC8, D9: `api/tests/designs/designs.service.spec.ts` — exactly one findMany with exact property include, valid linked DE→DE, record:null/en-AE→AE, invalid/unsupported record country→legacy, no property→no country key; no per-design query. | API: `npx vitest run tests/designs/designs.service.spec.ts --reporter=verbose` | 20m |
| [ ] | T8 | AC2/AC3, D5: `client/src/lib/__tests__/api.spec.ts` — getAdminCurated('IN') exact URL visibility=admin_curated&market=IN; undefined/null exact old URL. | Client: `npx vitest run src/lib/__tests__/api.spec.ts --reporter=verbose` | 15m |
| [ ] | T9 | AC7/AC8, D8: new `client/src/components/templates/__tests__/CountryTag.spec.tsx` — exact code, aria-label and title; theme-token styling contract. | Client: `npx vitest run src/components/templates/__tests__/CountryTag.spec.tsx --reporter=verbose` | 10m |
| [ ] | T10 | AC5, D6: `client/src/components/editor/v3/__tests__/V3Panels.spec.tsx` — linked AE exact listing line, market request/query key; unlinked non-default DE→Europe; pending wins over applied; default-IN/unlinked+New_York→US time-zone line; unknown timezone→no line/no param; selected/applied link cases. | Client: `npx vitest run src/components/editor/v3/__tests__/V3Panels.spec.tsx --reporter=verbose` | 25m |
| [ ] | T11 | AC7, D8: same V3Panels spec — resolved-market cards exact code and accessible name/title, no market→no tag; personal cards without market not mislabelled. | Client: `npx vitest run src/components/editor/v3/__tests__/V3Panels.spec.tsx --reporter=verbose` | 10m |
| [ ] | T12 | AC6, D7: new `client/src/components/pages/__tests__/TemplatesPage.spec.tsx` — Country row directly below format filters, six chips in exact order, per-user stored selection wins over timezone, invalid stored value falls back, timezone/unknown cases, AE click requests/stores AE, selected-chip click no-op, throwing storage still renders/filters, user isolation and key includes market. | Client: `npx vitest run src/components/pages/__tests__/TemplatesPage.spec.tsx --reporter=verbose` | 30m |
| [ ] | T13 | AC7, D8: same TemplatesPage spec — market-bearing cards show exact tag/label/title and matching thumbnail; no-market cards show no tag, including starter/private cards without market metadata. | Client: `npx vitest run src/components/pages/__tests__/TemplatesPage.spec.tsx --reporter=verbose` | 10m |
| [ ] | T14 | AC8, D8: new `client/src/components/pages/__tests__/MyDesignsPage.spec.tsx` — loaded DE card has DE/Germany tag; card without linked country has no tag; cover existing grid/list card views. | Client: `npx vitest run src/components/pages/__tests__/MyDesignsPage.spec.tsx --reporter=verbose` | 20m |
| [ ] | T15 | AC11, D11: `api/tests/ai-generation/locale.spec.ts` — extend static guard to template-market.ts for plan/subscription/billing/organization-settings identifiers; preserve existing guards and scan scope. | API: `npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose` | 10m |

## Implementation tasks

| Done | Task | AC / decision; single file and exact deliverable | Targeted command | Estimate |
|---|---|---|---|---|
| [ ] | T16 | AC1/AC10, D1/D2: `api/scripts/data/premium-templates.data.ts` — import-free metadata types/data, all-six markets and exact three sets next to each of five templates; existing US images unchanged. | API: `npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose` | 20m |
| [ ] | T17 | AC1, D2: `api/scripts/lib/template-images.ts` — inspect every photoSets value with same three reasons and photoSets.set.key identity. | API: `npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose` | 15m |
| [ ] | T18 | AC1, D2: `api/scripts/seed-premium-templates.ts` — persist markets/photoSets in canvasDesign on create and refresh; keep early validation exit 1, image fields and version/proven unchanged. Never execute seed. | API: `npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose` | 10m |
| [ ] | T19 | AC2/AC3/AC10, D3: new `api/src/modules/designs/services/template-market.ts` — one pure non-mutating resolver using MARKETS, exact requested→US→current fallback and conditional market; preserve metadata and flat/nested image structure. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 20m |
| [ ] | T20 | AC2/AC3, D3/D4: `api/src/modules/designs/services/designs.service.ts` — optional MarketId curated query, return metadata, filter only explicit markets membership (legacy rows count as all), call pure resolver; no unrelated service changes. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 15m |
| [ ] | T21 | AC4, D4: `api/src/modules/designs/controllers/canvas-templates.controller.ts` — parse market strings with trim/uppercase and own MARKETS keys; nonstrings/empty/invalid→undefined, no 400; forward optional market for curated list. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 10m |
| [ ] | T22 | AC8, D9: `api/src/modules/properties/properties.service.ts` — exported pure legacyListingCountry extraction only; legacyListing calls it with identical behavior. | API: `npx vitest run tests/properties/properties.service.spec.ts --reporter=verbose` | 10m |
| [ ] | T23 | AC8, D9: `api/src/modules/designs/services/designs.service.ts` — exact single property include, supported record country or legacyListingCountry, no property→omit country; no organization relation reads. | API: `npx vitest run tests/designs/designs.service.spec.ts --reporter=verbose` | 15m |
| [ ] | T24 | AC2/AC3, D5: `client/src/lib/api.ts` — optional markets/photoSets/market on AdminCuratedTemplate; getAdminCurated optional MarketId/null and conditional exact URL. Any design-country response typing stays in this allowed file or local page view type. | Client: `npx vitest run src/lib/__tests__/api.spec.ts --reporter=verbose` | 10m |
| [ ] | T25 | AC7/AC8, D8: new `client/src/components/templates/CountryTag.tsx` — code/label props, visible code, aria-label/title, existing theme tokens only. | Client: `npx vitest run src/components/templates/__tests__/CountryTag.spec.tsx --reporter=verbose` | 10m |
| [ ] | T26 | AC8, D8: `shared/listingWorkflow.ts` — export unchanged 14-country LISTING_COUNTRY_LABELS map only. | Client: `npx vitest run src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx --reporter=verbose` | 5m |
| [ ] | T27 | AC8, D8: `client/src/components/editor/v3/V3ListingPanel.tsx` — replace local map with shared import only, unchanged panel output. | Client: `npx vitest run src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx --reporter=verbose` | 5m |
| [ ] | T28 | AC5, D6: `client/src/lib/v3ListingWorkflow.ts` — export tiny time-zone-market helper and reuse from listingDesignMarket, preserving its behavior; no other workflow changes. | Client: `npx vitest run src/components/editor/v3/__tests__/V3Panels.spec.tsx --reporter=verbose` | 10m |
| [ ] | T29 | AC5, D6: `client/src/components/editor/v3/V3Panels.tsx` — subscribe to snapshot.pending, apply linked/nondefault rule, request market and exact curated query key, render exact listing/time-zone message; no Settings/switcher. | Client: `npx vitest run src/components/editor/v3/__tests__/V3Panels.spec.tsx --reporter=verbose` | 20m |
| [ ] | T30 | AC7, D8: `client/src/components/editor/v3/V3Panels.tsx` — CountryTag on market-bearing cards, label from MARKETS, no market→no tag. | Client: `npx vitest run src/components/editor/v3/__tests__/V3Panels.spec.tsx --reporter=verbose` | 10m |
| [ ] | T31 | AC6, D7: `client/src/components/pages/TemplatesPage.tsx` — authenticated per-user key, safe stored/timezone/none initialization and writes; Country chips below formats using existing classes; no deselect; market-specific query key/request, no org persistence. | Client: `npx vitest run src/components/pages/__tests__/TemplatesPage.spec.tsx --reporter=verbose` | 25m |
| [ ] | T32 | AC7, D8: `client/src/components/pages/TemplatesPage.tsx` — carry template.market in local card model and show CountryTag wherever a market-bearing card is rendered; no invented tags for starter/private cards. | Client: `npx vitest run src/components/pages/__tests__/TemplatesPage.spec.tsx --reporter=verbose` | 10m |
| [ ] | T33 | AC8, D8: `client/src/components/pages/MyDesignsPage.tsx` — country-aware local view typing, shared CountryTag and LISTING_COUNTRY_LABELS for grid/list cards; country absent→no tag. | Client: `npx vitest run src/components/pages/__tests__/MyDesignsPage.spec.tsx --reporter=verbose` | 15m |

## AC9 / D12 transport tasks - tests first, then single-file source changes

T1-T33 retain their order and scope. T34-T39 define the additional D12 contracts before T40-T47 implement transport. Each task edits only its named file plus TASKS.md. No v3TemplateWorkflow.ts source changes, no new provenance behavior, no bypassing getOne. Backend private and curated branches must be distinguished from row ownership/aiModel, without weakening the existing authorization query.

| Done | Task | AC / decision; single file and exact deliverable | Targeted command | Estimate |
|---|---|---|---|---|
| [ ] | T34 | AC9/AC3/AC4, D12a/e: `api/tests/designs/curated-templates-market.spec.ts` - findOne curated IN returns thumbnail and ps-hero `/template-assets/in/luxury-portrait-alt.jpg`, metadata and market IN; no-market response unchanged apart from metadata; fallback behavior retained; version/sourceTemplateVersion values unchanged. Own canvas-editor/private response deep-equal for IN vs no market with no added metadata/market. Controller findOne forwards IN for 'in ', undefined for XX/empty/absent/array, never throws/400. Preserve authorization, absent-row refusal and no-market contracts. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 25m |
| [ ] | T35 | AC9, D12b: `client/src/lib/__tests__/api.spec.ts` - getOne(id, 'IN') requests exact `/canvas-templates/<id>?market=IN`; no market/null requests original `/canvas-templates/<id>` with no query suffix; returned version/sourceTemplateVersion fields pass through unchanged. | Client: `npx vitest run src/lib/__tests__/api.spec.ts --reporter=verbose` | 15m |
| [ ] | T36 | AC9, D12c/e: `client/src/components/editor/v3/__tests__/V3Panels.spec.tsx` - apply must re-fetch using getOne(id, resolved IN), then pass the fresh IN-resolved canvas/thumbnail and unchanged version/sourceTemplateVersion to onUseTemplate, not cached content. Cover no-market apply without a market value and preserve authorization/error/cancellation behavior. Assert only existing callback behavior, not new editor save provenance. | Client: `npx vitest run src/components/editor/v3/__tests__/V3Panels.spec.tsx --reporter=verbose` | 20m |
| [ ] | T37 | AC9, D12d: `client/src/components/pages/__tests__/TemplatesPage.spec.tsx` - gallery/preview Use Template calls onOpenEditor with exact template ID and selected market IN (also AE after selecting UAE); no resolved market passes no market. Cover every existing Use Template action. This is the authorized callback coverage in lieu of a nonexistent App handler spec. | Client: `npx vitest run src/components/pages/__tests__/TemplatesPage.spec.tsx --reporter=verbose` | 15m |
| [ ] | T38 | AC9, D12d/e: existing `client/src/lib/__tests__/v3EditorUrl.spec.ts` - valid URL market IN parses/builds `/editor?templateId=<id>&market=IN` and reaches getOne(id, 'IN') through resolveUrlTemplate; invalid/empty/absent URL market ignored with original getOne(id) behavior; all six keys supported; no-market URL/object shapes and existing precedence/assertions stay unchanged. Resolved template's version/sourceTemplateVersion pass unchanged; keep starter/no-API and unauthorized/missing cases. | Client: `npx vitest run src/lib/__tests__/v3EditorUrl.spec.ts --reporter=verbose` | 20m |
| [ ] | T39 | AC9 interpretation, D12e/f: `client/src/lib/__tests__/v3TemplateWorkflow.spec.ts` - add cases only: an IN-resolved fixture with an unbound image `/template-assets/in/bright-living-room.jpg` and bound ps-hero `/template-assets/in/luxury-portrait-alt.jpg` yields the exact unbound src and bound hero src ''. Input remains unchanged. Fixture is required because no shipped regional image is unbound; use existing createDesignFromTemplate, weaken no assertions, add no production code. No re-apply/user-photo-retention test or new provenance assertion on the editor save. | Client: `npx vitest run src/lib/__tests__/v3TemplateWorkflow.spec.ts --reporter=verbose` | 15m |
| [ ] | T40 | AC9/AC3, D12a: `api/src/modules/designs/services/designs.service.ts` - add optional market to findOne; preserve authorization/own canvas-editor response exactly and ignore market there; only curated fallback adds markets/photoSets and invokes the existing pure resolver. Preserve existing version/sourceTemplateVersion behavior. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 15m |
| [ ] | T41 | AC9/AC4, D12a: `api/src/modules/designs/controllers/canvas-templates.controller.ts` - optional findOne market query parsed through the same D4 parser as list; pass normalized market to service, invalid ignored and never 400. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 10m |
| [ ] | T42 | AC9, D12b: `client/src/lib/api.ts` - getOne(id, market?) optional MarketId/null transport with query only when supplied; preserve current response and no-market URL behavior. | Client: `npx vitest run src/lib/__tests__/api.spec.ts --reporter=verbose` | 10m |
| [ ] | T43 | AC9, D12c: `client/src/components/editor/v3/V3Panels.tsx` - pass current D6 market into existing trust-boundary getOne call; retain fresh-object callback/restore and all lifecycle guards; no provenance or workflow changes. | Client: `npx vitest run src/components/editor/v3/__tests__/V3Panels.spec.tsx --reporter=verbose` | 10m |
| [ ] | T44 | AC9, D12d: `client/src/lib/v3EditorUrl.ts` - validate URL market against MARKETS keys, conditionally parse/build it for template navigation and pass it into getOne through resolveUrlTemplate. Preserve old no-market object/URL/call shapes, existing precedence and starter behavior. Expose only the helper/parameter needed for V3Editor's narrow URL-market passthrough. | Client: `npx vitest run src/lib/__tests__/v3EditorUrl.spec.ts --reporter=verbose` | 20m |
| [ ] | T45 | AC9, D12d: `client/src/App.tsx` - only handleOpenTemplate optional market and conditional template URL market passthrough, using the URL helper; no unrelated routing, editor-prop or handler changes. No App spec exists; verify TemplatesPage callback contract and URL helper contract with the commands at right and inspect handler wiring in the diff. | Client: `npx vitest run src/components/pages/__tests__/TemplatesPage.spec.tsx src/lib/__tests__/v3EditorUrl.spec.ts --reporter=verbose` | 10m |
| [ ] | T46 | AC9, D12d: `client/src/components/pages/TemplatesPage.tsx` - optional market callback signature and all Use Template actions pass selected market or nothing to App; no other navigation/apply changes. | Client: `npx vitest run src/components/pages/__tests__/TemplatesPage.spec.tsx --reporter=verbose` | 10m |
| [ ] | T47 | AC9, D12d: `client/src/components/editor/v3/V3Editor.tsx` - only line(s) needed to pass URL market into resolveUrlTemplate via the approved URL helper/argument; no workflow, save/provenance, effect lifecycle or other editor changes. Targeted URL tests prove parser/resolver transport; inspect exact editor call wiring in the diff (no newly authorized editor spec). | Client: `npx vitest run src/lib/__tests__/v3EditorUrl.spec.ts --reporter=verbose` | 5m |

## Final task - explicit owner authorization required

- [ ] **T48 - Gate 1 and Implementation Notes** (AC1-AC11; D1-D12; estimated 30m plus command runtime). Only when the owner explicitly requests this final task, run from repo root, sequentially: `npm run check`, then `npm run test:unit`. Write the exact results, D1-D12 decisions, pinned mapping, GB/AE/CA fallbacks, D6 blank-listing product fix and runtime audit into **STORY.md Implementation Notes only**, and update this task log. Include D12's AC9 interpretation: unbound regional image retained using a fixture (all shipped regional slots are bound), bound hero emptied by the unchanged workflow contract, fetched/callback version fields unchanged, pre-existing V3Editor save omission of sourceTemplateId/sourceTemplateVersion out of scope, and "no re-apply path". Do not tick STORY.md ACs, change status or close the story. Report any gate unavailable/failing honestly. No seed. Visual/E2E/health checks in HANDOFF are not performed by this authorization; record them as not run, with the task-only/no-server/no-DB/file-scope reasons, unless the owner separately authorizes them. Do not claim passing gates for commands not run.

## Run evidence

- T0: read-only runtime audit and task planning completed. Only this file edited. Tests: n/a (planning-only run). No seed, git mutation or broad gate executed. AC9 stop condition reported; no apply changes made.

- T0 amendment: D12 recorded; T34-T47 replace conditional tasks with tests-first, single-file transport work; final task renumbered T48. Existing v3EditorUrl.spec.ts found; no App handler spec found. Owner reports client api.spec.ts 4 passed via root node_modules; corrected the runner note. Tests this run: n/a (TASKS.md only). No source, STORY.md, seed, git mutation or gate changes.

- T1: added five exact photoSets object assertions and five all-six-market assertions in api/tests/templates/seed-template-images.spec.ts. Exact set objects exclude shared logo/agent keys; existing thumbnail and US slot assertions remain unchanged. From cwd api, `npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose` exited 1: 10 failed, 35 passed (45 total). Expected RED: all ten new assertions receive undefined because markets/photoSets data is not implemented until T16. All 35 existing tests passed. Test-writing deliverable complete; no production code, seed, broad gates or STORY.md changes.

- T2: added photo-set validator contracts for us/in/eu thumbnail and ps-hero values covering all three reasons (including traversal paths), exact photoSets.in.ps-hero missing-file reporting, later-slot/set traversal, and shipped-data validation. Added static TypeScript AST checks for create/refresh canvasDesign markets/photoSets assignments and main() validation/exit-1 ordering; the seed is read as text only, never imported or executed. Isolated temporary validator fixtures from inherited shipped photoSets so existing tests remain valid after T16. From cwd api, `npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose` exited 1: 37 failed, 37 passed (74 total). Expected RED: T1 has 10 missing-data failures; T2 has 24 reason/path cases, one traversal case and two seed-metadata cases failing pending T16-T18. Both new passing checks (shipped validation and early-exit ordering) plus all 35 original tests passed. T2 test-writing deliverable complete; no production code or STORY.md changes, seed runs or broad gates.

- T3: created api/tests/designs/curated-templates-market.spec.ts with 16 resolver cases: six exact market thumbnail/ps-hero mappings, null/undefined unchanged/no-market-key contracts, independent missing thumbnail/hero slots, missing set, missing requested/US slots and sets preserving current sources, legacy metadata-free input, non-image ID/type preservation and defensive nested group/children traversal. Fixtures are recursively frozen and compared to pre-call clones. From cwd api, `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` exited 1: one failed suite, no tests collected because the production template-market module does not exist until T19. Expected RED at import; no resolver stub or production code added. T3 test-writing deliverable complete; assertions have not executed yet. No seed, broad gates or STORY.md changes.

- T4: added nine real DesignsService curated-list cases with Prisma mocked only at the database boundary: exact IN response and stored metadata, explicit US-only exclusion for IN with retained legacy order, legacy inclusion with unchanged sources for all six markets, and strict no-market response equality (all prior fields/sources, stored metadata, no market key). Frozen database fixtures verify no mutation; the service query is asserted exactly. From cwd api, `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` exited 1: one failed suite, no tests collected because template-market.ts remains absent until T19. Expected RED at import; new service assertions have not executed and their implementation remains T20. T4 test-writing deliverable complete. No production code, seed, broad gates or STORY.md changes.

- T5: added 21 CanvasTemplatesController.findAll cases with its service dependency mocked: 12 invalid/absent/nonstring/prototype-key inputs resolve normally and forward undefined, six valid keys normalize with trim/uppercase, and three non-curated visibility cases retain requesting-user/template-only filtering without calling the curated service. Exact forwarded arguments and returned values are asserted. From cwd api, `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` exited 1: one failed suite, no tests collected because template-market.ts remains absent until T19. Expected RED at import; controller assertions have not executed and implementation remains T21. T5 test-writing deliverable complete; no production code, seed, broad gates or STORY.md changes.
