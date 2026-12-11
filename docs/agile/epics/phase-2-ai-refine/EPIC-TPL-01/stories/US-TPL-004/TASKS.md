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
- **AC9 implementation is blocked by D10:** read the audit below. No market transport, apply-path or additional-file changes until the owner gives direction. The conditional AC9 tasks below do not authorize such changes.
- Client dependencies are absent at T0 (`Test-Path client/node_modules` = False). Attempt only the requested targeted command; report package-resolution failure and do not install anything.

## Four Pillars Pre-flight

- [x] **Brain** — STORY.md and owner brief read; D1–D11 override older handoff proposals.
- [x] **Muscle** — tasks, exact contracts, files and commands below.
- [x] **Map** — runtime audit below; epic architecture reference is [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd).
- [x] **Env** — read-only git, no seed/DB, missing client dependencies, targeted tests only; AC9 requires owner direction.

## Runtime audit (T0; no implementation)

### D6 — Listing snapshot access

`client/src/hooks/useV3ListingWorkflow.ts` exports the Zustand `useV3ListingStore`. Its `snapshot` contains `pending`, `applied`, `selectedListingId` and `appliedListingId`. `V3ListingPanel.tsx` uses the workflow hook, and `V3Editor.tsx` already imports this store from the same module. `V3Panels.tsx` can import the existing store and subscribe with `useV3ListingStore(state => state.snapshot)`; no store, editor or prop change is required.

Use pending country only when `(selectedListingId ?? appliedListingId)` identifies a linked listing or pending country differs from `createEmptyListing().property.country` (`IN`). Otherwise use time zone alone. `listingDesignMarket(record, timezone?)` currently requires a ListingRecord and reads Intl internally, so extract just its browser time-zone-market fallback into a tiny exported helper in the allowed `client/src/lib/v3ListingWorkflow.ts`; retain existing listingDesignMarket behavior. No second Intl read. AE message uses MARKETS label `UAE`; DE resolves to EU label `Europe`.

### D10 — Apply path and stop condition

1. **V3 panel:** `V3Panels.tsx` `Templates.apply()` calls `canvasTemplatesApi.getOne(template.id)` at the trust boundary, then `onUseTemplate(fresh)` (or restores fresh.canvasData when no callback). It does not apply the curated query object. API `getOne()` requests `/canvas-templates/:id`; `CanvasTemplatesController.findOne()` calls `DesignsService.findOne(id, userId)`. Neither accepts market today, and findOne does not return markets/photoSets.
2. **Gallery:** every Use Template action (including preview) calls `onOpenEditor(String(template.id))`. `client/src/App.tsx` `handleOpenTemplate()` builds a URL with only templateId. `V3Editor.tsx` resolves the URL through `resolveUrlTemplate(templateId, canvasTemplatesApi.getOne)` in `client/src/lib/v3EditorUrl.ts`, which fetches curated templates by ID. The gallery market and fetched canvas object do not travel with the callback/URL.
3. **Creation:** `V3Editor.tsx` `useTemplate()` calls `createDesignFromTemplate(template.canvasData, sourceListing.pending, selectedListingId, selectedListingVersion)` and then `designsApi.save()` with a fresh design ID. This save payload currently does not pass sourceTemplateId/sourceTemplateVersion. `createDesignFromTemplate()` in `client/src/lib/v3TemplateWorkflow.ts` calls `createReusableTemplate()`, which blanks bound images, then blanks mapped image slots again before applying listing values. Thus merely resolving the fetched template does not prove that an unfilled bound hero retains the regional sample.
4. **Re-apply:** the template UI creates a separate Design or replaces canvas contents; no in-place template market-change/re-apply path was found. Listing Apply is separate and honors snapshot overrides. `isTemplateSampleImage()` recognizes every `/template-assets/` path as sample. Do not invent a template re-apply feature or claim that replacing a canvas preserves its prior uploads. Record “no re-apply path” for template market changes in final notes; test retained user photos only if an applicable path is confirmed with the owner.

**STOP / owner direction required before AC9 changes:** D10 explicitly requires reporting a findOne re-fetch. Both flows re-fetch. A complete gallery fix may require `client/src/App.tsx`, `client/src/components/editor/v3/V3Editor.tsx` and `client/src/lib/v3EditorUrl.ts`; retaining regional samples may require `client/src/lib/v3TemplateWorkflow.ts`. These files are outside the allowlist. Do not edit them, bypass the authorization re-fetch, silently overwrite the user photo contract, or substitute a helper-only test for the real apply path. AC9 transport and provenance tasks remain conditional pending an agreed path and any explicit scope expansion. No unapproved files are included as executable task scope below.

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
- `client/src/components/editor/v3/__tests__/V3Panels.spec.tsx` — market messages, query keys, card tags; conditional apply proof.
- `client/src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx` — run unchanged after label-map move.

New files:

- `api/tests/designs/curated-templates-market.spec.ts` — resolver, service filtering and controller normalization. No existing CanvasTemplatesController spec found under api/tests/designs or api/tests/canvas (or by reference scan across api/tests); place controller tests in this explicitly allowed new file.
- `client/src/components/pages/__tests__/TemplatesPage.spec.tsx` — no existing TemplatesPage spec found.
- `client/src/components/pages/__tests__/MyDesignsPage.spec.tsx` — no existing MyDesignsPage spec found.
- `client/src/components/templates/__tests__/CountryTag.spec.tsx` — explicitly requested new component spec.

Related existing regression files: `api/tests/designs/designs.property-link.spec.ts`, `api/tests/canvas/template-version-proven.spec.ts`, `api/tests/canvas/premium-templates-seed-data.spec.ts`; run targeted unchanged as needed. `client/src/lib/__tests__/v3TemplateWorkflow.spec.ts` already asserts empty bound photo slots; it is outside the explicitly named component/API spec scope for edits and must not be weakened. AC9 direction must reconcile that contract before implementation.

## Task Breakdown — tests first

Each row names one edited file (in addition to TASKS.md progress). Estimates are effort, not elapsed run limits. API commands use cwd `api`; client commands use cwd `client`.

| Done | Task | AC / decision; single file and exact deliverable | Targeted command | Estimate |
|---|---|---|---|---|
| [ ] | T1 | AC1/AC10, D1/D2: `api/tests/templates/seed-template-images.spec.ts` — five explicit photoSets toEqual assertions, all-six markets, pinned US thumbnails and ml-gallery, shared agent/logo exclusion. | API: `npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose` | 20m |
| [ ] | T2 | AC1, D2: same spec — every set value checked for all three reasons; missing IN hero reports exactly photoSets.in.ps-hero; shipped data validates []; static seed checks require metadata on create and refresh and validation before DB operations without importing/executing seed. | API: `npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose` | 20m |
| [ ] | T3 | AC2/AC3/AC10, D3: new `api/tests/designs/curated-templates-market.spec.ts` — frozen Story fixture IN/EU/GB/AE/CA exact thumbnail/ps-hero/market; missing slot/set/us fallback to exact source; null/undefined deep-equal unchanged, no market key, no mutation, non-image unchanged; children traversal defensive fixture. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 25m |
| [ ] | T4 | AC2/AC3, D3/D4: same spec — mocked service returns markets/photoSets, IN excludes US-only template, legacy metadata-free row included for every market with unchanged photos; no-market response preserves existing fields/srcs and has no market key. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 20m |
| [ ] | T5 | AC4, D4: same spec — controller XX, empty, undefined and array values pass undefined and never throw; 'in ' passes IN; private visibility behavior unchanged. | API: `npx vitest run tests/designs/curated-templates-market.spec.ts --reporter=verbose` | 15m |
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

## Conditional AC9 tasks — do not start before owner direction

These tasks reserve order and test contracts, not an implementation approach. Once the owner resolves D10, amend their scope in TASKS.md before proceeding. If the fix needs multiple files, split implementation into one task per approved file and renumber the final task. Do not tick AC9 based on fetched-object assertions alone.

| Done | Task | Scope / required evidence | Targeted command | Estimate |
|---|---|---|---|---|
| [ ] | T34 | AC9, D10: `client/src/components/editor/v3/__tests__/V3Panels.spec.tsx` — after approved apply design, test actual fresh-fetch/apply path yields `/template-assets/in/luxury-portrait-alt.jpg` in ps-hero and sourceTemplateVersion equals the input template version. If an in-place re-apply exists, add exact retained non-sample-photo assertion; otherwise document no re-apply path. Blocked: current callback/file scope cannot prove full editor save behavior. | Client: `npx vitest run src/components/editor/v3/__tests__/V3Panels.spec.tsx --reporter=verbose` | TBD after direction |
| [ ] | T35 | AC9, D10: `client/src/components/pages/__tests__/TemplatesPage.spec.tsx` — after approved transport design, prove gallery IN choice survives Use Template into real apply path, with exact hero and provenance. Blocked: current ID-only callback loses market and editor files are outside scope. | Client: `npx vitest run src/components/pages/__tests__/TemplatesPage.spec.tsx --reporter=verbose` | TBD after direction |
| [ ] | T36 | AC9, D10: **implementation scope unresolved; no file edit authorized by this row.** Owner must select market transport through getOne and approve any required editor/workflow/URL file expansion; split into single-file tasks with matching targeted tests before implementation. Preserve trust-boundary fetch, user photo semantics and version behavior. | Client (provisional acceptance command): `npx vitest run src/components/editor/v3/__tests__/V3Panels.spec.tsx src/components/pages/__tests__/TemplatesPage.spec.tsx --reporter=verbose` | TBD after direction |

## Final task — explicit owner authorization required

- [ ] **T37 — Gate 1 and Implementation Notes** (AC1–AC11; D1–D11; estimated 30m plus command runtime). Only when the owner explicitly requests this final task, run from repo root, sequentially: `npm run check`, then `npm run test:unit`. Write the exact results, D1–D11 decisions, pinned mapping, GB/AE/CA fallbacks, D6 blank-listing product fix, runtime audit and approved AC9 outcome into **STORY.md Implementation Notes only**, and update this task log. Do not tick STORY.md ACs, change status or close the story. Report any gate unavailable/failing honestly. No seed. Visual/E2E/health checks in HANDOFF are not performed by this authorization; record them as not run, with the task-only/no-server/no-DB/file-scope reasons, unless the owner separately authorizes them. If AC9 remains unresolved or a client runner cannot resolve packages, record the limitation and do not claim completion.

## Run evidence

- T0: read-only runtime audit and task planning completed. Only this file edited. Tests: n/a (planning-only run). No seed, git mutation or broad gate executed. AC9 stop condition reported; no apply changes made.
