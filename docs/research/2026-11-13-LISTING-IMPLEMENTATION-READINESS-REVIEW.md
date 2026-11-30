# Listing workflow implementation readiness review

Date: 2026-11-13, Asia/Kolkata. Version: 1.1, incorporating the user's India/US/UK/Canada global-product direction.
Reviewed input: attached implementation brief, listing-workflow-v1 refinement/P1 references, current V3 source and story contracts. Worktree: `.codex-worktrees/v3-slice`; branch verified as `codex/v3-arrange-opus`, HEAD `d10ccbb`.

## Verdict

The proposed workflow is feasible, including manual photo selection without ranking. The existing editor is a usable foundation. The brief is not yet an implementation-ready contract: important persistence/state decisions and story dependencies remain unresolved. Start with contract reconciliation and bounded slices, then implement. Live providers can remain outside the first release.

This review does not implement the attached brief. No source, schema, branch, or existing user records were intentionally changed. The mockup tests were rerun; one test regenerates its local SVG/PNG verification artifacts.

## What works already

- V3 has an existing renderer, image editing/replacement, canvas history and export pipeline. Preserve these rather than importing the mockup's fixed SVG artboard.
- Semantic element slots and listing serialization already exist. Text bindings update multiple matching elements; compound specs already derive from component values.
- Authenticated NestJS/Prisma design saving exists. `DesignsService` stores canvas documents within `Infographic.propertyData.canvasDesign`; an additional design database is unnecessary.
- A documented November 8 audit verified authenticated API/database save/reopen and zero differing pixels for two specimens. This is historical evidence for the current foundation, not proof of the proposed workflow.
- The latest US-EDIT-027 card and runtime include central navigation protection. The November 7 handoff's open navigation issue is superseded by later work.
- The mockup demonstrates explicit Apply, customization protection, structured pricing, reviewed import, and export checks. All 30 mockup checks passed freshly in this review.

## Phase-by-phase readiness

| Slice | Existing foundation | Work still required | Assessment |
|---|---|---|---|
| Listing intake and summary | Property/Agent forms and rail destinations | Listing summary, Save/Cancel drafts, saved-property backend/search, reviewed intake | Feasible; significant UI plus data work |
| Pending / applied / Undo apply | Live text bindings and canvas history | Separate record draft, applied snapshot, pending mappings, atomic Apply, customizations and skipped-update rules | Principal behavior change |
| Template Fields | Slots survive serialization; existing image-slot controls | Compatible text/image binding descriptors, detach/reconnect, override precedence and terminology | Extend existing contracts |
| Template versus Design | Existing authenticated design/template services | Reusable defaults without listing facts; independent Design snapshots; explicit save actions and V3 reopening | Feasible; round-trip tests required |
| Structured pricing | Price display string and locale helpers | Amount/currency/intent/period contracts, validation, compatibility and generation implications | Foundation stories unfinished |
| Reviewed text import | Production extraction endpoint and prototype review logic | Evidence per fact, ambiguous choices, mixed-listing/stale checks, protected agent identity; representative evaluation | Mockup parser is insufficient evidence |
| Manual media | Upload, Replace and image-slot controls | Per-design protection, missing-image handling, template placeholders; persistent gallery if retained | Feasible without ranking |
| Export review | Actual V3 PNG export | Fact/image checks, pending/stale state, overflow checks, human acknowledgement tied to document revision | Must use actual renderer |

## Critical gaps, ranked

1. **The current update policy conflicts with the proposal.** `PropertyDetailsForm.tsx` calls `writeFieldToCanvas()` on input changes. New record edits must stage changes until Apply, including linked-text editing. Reusing the forms unchanged would silently violate the approved workflow. Keep legacy behavior isolated where necessary because these helpers are shared.
2. **Reopen currently allows canvas text to overwrite saved facts.** `restoreCanvasData()` applies the saved listing and then calls `hydrateStoresFromCanvas()`. That is incompatible with separately saved pending facts and design-only text overrides: an override could become a canonical fact on reopen. Introduce a versioned snapshot contract and backward-compatible restore rules.
3. **The saved-property catalogue is not implemented in the inspected canonical Prisma schema.** Design-local listing JSON exists, but it is not a searchable, independently editable Property catalogue. Decide record ownership, organization access, revision/conflict handling, agent/brand ownership and deletion behavior. Existing JSON design persistence can be extended; separate Property/media/profile APIs need explicit contracts.
4. **Old stories do not describe this UI and state policy.** US-EDIT-020/021/022/025 remain draft cards, with old sidebar/tab targets and dependencies. US-PROP-004 only specifies text binding descriptors, keeps slot-based writes, and excludes changes to write/hydration functions. It does not cover pending image mappings or protected overrides. Reconcile US-PROP-001/002/003/004/007 and relevant profile/template work before hardening the editor slices. Do not treat the US-EDIT-027 lock as permission for these stories.
5. **Manual Replace clears crop today.** `replacementImagePatch()` retains frame geometry but explicitly sets `crop: undefined`. Keeping a frame is therefore easier than promising unchanged crop when its source changes. Define and test crop behavior for replacement versus record Apply; review any retained crop against new image proportions.
6. **Saving a template needs content sanitization.** Linked price/address/photos must become reusable mappings/placeholders, while intentionally static text and approved generic imagery may remain. A template thumbnail must not misleadingly imply its saved preview's property belongs to a future listing.
7. **Export approval must belong to a specific document revision.** Invalidate it on changes to facts, mappings, image sources or artwork; check again after asynchronous rendering. A retained image from another listing must be clearly flagged and block export until replaced or explicitly confirmed as suitable for the current listing.
8. **Saved-design navigation must retain V3.** The historical live audit documents gallery links that select the legacy editor. Ensure the new workflow opens its saved designs with the V3 query parameter without changing the default editor route.

## Manual photos: recommended reduced scope

The mockup's ranking is an ordered gallery plus role/fallback rules, not an AI photo-quality scoring system. Excluding it removes ranking controls and automatic role/rank/lifecycle selection; it does not remove a costly AI service that currently exists.

Recommended first-release behavior:

1. A reusable template holds image frames, geometry, fit/crop defaults and optional semantic field links. It carries no previous listing's property-specific photo in linked frames.
2. A new Design has explicit empty image placeholders until the user selects photos. Selection uses the existing upload/replacement experience; a saved photo gallery can be added if part of the chosen slice.
3. Manually replacing a linked property photo creates a Design override or explicitly detaches it. Ordinary listing Apply cannot overwrite it. Use linked value removes the override.
4. Users can choose explicit main/secondary images if basic image linking is desired. Field names such as `property.heroImage` do not require ranking or an automatic best-photo algorithm.
5. Switching to another listing does not silently preserve the old property's photo as an approved image. Preserve only with a visible warning and review, or clear to a placeholder for a new Design.
6. Save/reopen retains the chosen image, frame, layer order and agreed crop behavior. Editing a template changes future defaults only; existing Designs remain independent.

Two options:

| Option | Change | Tradeoff |
|---|---|---|
| Minimal manual media | Existing per-frame Replace, explicit placeholders, protected independent Design images | Lowest effort; user selects photos for each Design |
| Manual media plus saved gallery | Add authenticated listing photo records/thumbnails/removal and select a specific photo for each frame | More reusable; needs media persistence and ownership even without ranking |

Preliminary incremental effort: minimal manual-photo hardening **1–3 engineering days**; a persistent gallery/assignment slice **3–6 days total**, depending on reusable asset infrastructure. These are alternatives, not additive estimates. Basic manual replacement already exists. Omitting the role/rank/pack machinery likely avoids **2–4 days** of implementation and verification, but cannot be measured reliably before the stories are reconciled.

## External property data feasibility

### MLS: feasible after access and intended-use approval

There is no universal Listing ID. Store source market/provider/dataset and external record ID together. Resolve provider responses into reviewed canonical fields; do not fetch directly from React. Start with one provider, one market and on-demand lookup rather than a nationwide replication service.

RESO defines the transport/data standard and does not supply MLS data. SimplyRETS requires authorized MLS/provider credentials and a feed for each supported MLS area. Access to a feed must also cover the intended product: downloadable marketing artwork, photo reuse/storage, transformations, attribution, multi-tenant agent access and retention after a listing changes status. IDX website access alone does not establish those permissions. See [RESO](https://www.reso.org/reso-web-api/) and [SimplyRETS FAQ](https://simplyrets.com/faq).

Public platform prices checked on 2026-11-13:

| Service | Published platform charge | Exclusions / qualification |
|---|---|---|
| SimplyRETS | Basic $49/month, Premium $99/month, Enterprise $199/month; $99 one-time connection fee per feed | MLS licence/approval is separate; additional feeds/add-ons add cost |
| Spark | $50/month per accessible MLS | Data plans separate; high-volume overages possible. Broker/agent own-data keys have a stated no-charge exception except extreme volume |

Sources: [SimplyRETS pricing](https://simplyrets.com/) and [Spark pricing](https://www.sparkapi.io/pricing/). A broker's own-listings route may be a better first fit than broad third-party inventory, subject to the approved use case.

For SimplyRETS Basic, platform-only year-one cost for one feed is **$687** ($49 × 12 + $99); Premium is **$1,287**. Neither is an all-in MLS quote. A usable budget is platform + actual MLS licence + photo/storage/egress + maintenance + any contractual minimums/tax. Do not advertise unlimited property fetches before quotas and licences are known.

### India RERA: feasible for project information; not an established full listing feed

A project registration number identifies a registered project, not necessarily a specific resale flat or current rental offer. Treat project/promoter/registration facts as distinct from unit asking price, live availability, seller instructions and approved marketing photos. Require separate supplied facts where the source does not cover them.

India has a unified RERA portal: the Ministry confirmed its September 4, 2025 launch and requested API integration from state authorities in its [March 16, 2026 parliamentary answer](https://sansad.in/getFile/annex/270/AU2612_wzBGp8.pdf?source=pqars). That government integration initiative does not establish an available commercial third-party API. State public search exists, for example [Telangana project/agent search](https://rera.telangana.gov.in/Home/Sitemap).

This research did not verify a published self-service commercial RERA API, price, SLA or redistribution licence for the target product. The unified portal and Maharashtra homepage timed out in this research environment; this is not evidence that they are unavailable generally. Exact coverage/access requires a selected state and authorized sample payload. Government/public viewing does not by itself establish bulk reuse rights.

Start with user-entered RERA ID plus official source link and reviewed facts. Then evaluate an authorized one-state feed or a licensed aggregator. Ask vendors for schema, update cadence, sample coverage, commercial reuse/photo rights, rate limits and a written price. Do not make browser scraping/CAPTCHA-dependent fetching the critical product path. A third-party aggregator is not automatically an official authority feed.

## Effort and cost assumptions

These are engineering planning allowances, not supplier quotations or promises of elapsed AI execution time. One day means eight engineering hours; code generation can reduce typing but not remove access approvals, data validation or browser/database verification.

| Work package | Preliminary effort | Development budget at illustrative ₹1,500–₹3,000/hour |
|---|---:|---:|
| Production listing workflow, manual photos, no live provider; includes contracts, persistence, bindings, intake, export review and verification | 15–25 days | ₹1.8–₹6 lakh |
| First authorized MLS adapter after canonical listing foundation | 8–15 days | ₹96,000–₹3.6 lakh |
| One RERA-state/provider access and sample evaluation | 2–4 days | ₹24,000–₹96,000 |
| Authorized RERA adapter after successful evaluation and canonical foundation | 5–10 additional days | ₹60,000–₹2.4 lakh |

Provider allowances are incremental to the editor foundation. MLS approval/calendar delay is excluded and may exceed development time. Multi-state/multi-MLS expansion needs a new estimate. Gallery work above is part of the selected workflow scope, not an automatic extra charge. AI extraction production-quality evaluation may expand the estimate if supported input languages/formats are broad.

Recurring RERA data fees are **unknown pending a quote**. Monthly infrastructure depends on photo sizes, retained count, storage delivery and lookup volumes. Measure it in the pilot; manual photo selection has no ranking API cost but still uses storage and delivery. Provider maintenance must also cover credential expiry, schema/status changes and data-quality exceptions.

## Minor issues

- Use one consistent vocabulary: Listing / Property information / Agent / Brand / Template Fields. Older Contact/Manage links instructions need reconciliation.
- Distinguish a pending record from the applied listing visible in the artwork.
- A Market Report still needs a separately reviewed market dataset and period, even if it uses manually selected imagery.
- Bound the saved-property search and pagination requirements; a mockup's in-memory filter is not the production catalogue.

## Global rollout: India, US, UK and Canada

The user's clarified objective is a global product. Build one country-aware editor and canonical listing model first; enable authorized providers independently by country/market/customer. All four countries can use manual entry, reviewed paste and photo upload before live fetching is available. Do not require a country launch to wait for nationwide listing coverage.

### Foundation changes to include now

- Separate property country, address structure, display locale, currency and provider identity. The inspected Property store currently permits only `en-US` and `en-IN`; that is insufficient for the requested countries. Do not infer the property's market or currency solely from browser location.
- Use a decimal-safe amount contract with explicit ISO currency (INR, USD, GBP, CAD), intent and rent period. Store area value plus unit and measurement type, allowing square metres/feet and carpet/built-up distinctions. Keep provider raw values and normalize with reviewed conversions. Reconcile the existing draft's floating-point price choice before implementation.
- Preserve state/province/county/postcode fields without forcing all countries into one US address shape. Separate active listing status from sale/rent intent and campaign lifecycle.
- Retain source provider/dataset/external ID, fetched timestamp and field evidence. Model registration identifiers with jurisdiction and type, rather than treating every agent registration as RERA.
- Add a small provider capability catalogue: lookup, photos, statuses, historical sales, project verification, supported countries/markets and access state. Users see only supported operations. Quote-required or unapproved services must not appear as working Fetch options.
- Keep country formatting and provider adapters in the existing NestJS architecture. Credentials stay on the server with organization-specific access. A new microservice per country is unnecessary at this stage.
- Use one human-review/import path for manual paste, CRM imports and external results. Detect stale versions and require explicit adoption of provider updates. Do not automatically overwrite already generated Designs.
- Keep listing currency separate from the SaaS subscription's billing currency. Multi-currency billing and full multilingual localization are separate scope decisions. English-first support for all four markets can precede broader translation; leave locale extensible, including future French Canadian requirements.

### Per-country route

| Market | Recommended initial route | External source route | Verified pricing / limitation |
|---|---|---|---|
| India | Manual/reviewed text, broker-owned photos; RERA ID and official source reference | One authorized state RERA feed or licensed aggregator for project facts; a broker/CRM feed for current inventory | RERA commercial API pricing not established in this review |
| US | Pilot broker's own listings in one MLS | Authorized RESO provider, such as SimplyRETS or Spark | Published platform amounts above; separate licence and marketing/photo rights |
| Canada | Pilot brokerage, then evaluate DDF Technology Provider onboarding | CREA REALTOR.ca DDF Web API, constrained by brokerage feed permissions | Official support publishes CAD 1,500 new-provider onboarding plus feed-count pricing tiers, billed quarterly; exact recurring tier needs confirmation |
| UK | Agent-owned listing export or authorized CRM integration | CRM feed or negotiated portal/data supplier contract | Zoopla's developer page explicitly says its listings API is no longer public and directs commercial enquiries to sales; no verified self-service price |

Canada sources: [CREA DDF support and pricing](https://support.crea.ca/DDF) and [official API documentation](https://ddfapi-docs.realtor.ca/). DDF access/attribution rules do not automatically establish permission to redistribute transformed images into downloadable posters; confirm the product's intended use before committing. The monthly tier chart was not extractable from the retrieved support-page text, so no recurring amount is invented here.

UK sources: [Zoopla developer notice](https://developers.zoopla.co.uk/) and [HM Land Registry Price Paid Data](https://www.gov.uk/government/statistical-data-sets/price-paid-data-downloads). Price Paid Data is historic sale information for England and Wales, not a UK-wide live listing/photo feed. It is available under OGL with address-data conditions; it cannot replace an active inventory source for this workflow. Scotland and Northern Ireland need separate coverage assessment if historical enrichment is later required.

### Recommended sequence and budget impact

1. Release the manual listing/template/design workflow for all four countries, with explicit country formatting, manual images and honest source availability. Add global fields before the state/snapshot contract is locked.
2. Recruit one pilot brokerage per market and request its existing authorized CRM/export/feed route. Prefer one reusable CRM connector serving real customers over buying speculative nationwide access. Support a defined CSV import later if customers have exports; it is an additional bounded feature, not assumed complete now.
3. Build the first live connector where a pilot has credentials, commercial rights and representative data ready. Default priority: a US or Canadian brokerage feed for actual listing facts; Indian RERA project enrichment as a separate capability. Start commercial conversations for UK data in parallel with product development.
4. Expand only after measuring lookup success, missing fields/photos, customer adoption, cost per connected account and support load. Batch replication, automatic sync and market reporting are later scopes.

Preliminary allowance for English-first global model/formatting coverage in the four markets: **4–7 additional engineering days** beyond the 15–25-day core workflow, for a combined **19–32 days** before live providers. At the illustrative rate above that is **₹2.28–₹7.68 lakh**, excluding provider fees. This is an early estimate to refine through story scoping, not a fixed-price quote. Reusing existing locale helpers may reduce it; migrating inconsistent historical values may increase it.

After the shared foundation, allow **5–10 engineering days** for a Canadian DDF adapter and **5–12 days** for one documented UK CRM/provider adapter, conditional on access, schema, samples and approved use. US and RERA allowances remain above. Do not add four full editor builds to the budget: country adapters share normalization, media review, saving and export. Do not promise one flat global data fee; feeds are sold under different market/customer terms.

## Verification boundaries and risk register

Fresh: branch/status/source audit; mockup tests **30 passed, 0 failed**. Existing untracked mockups/checkpoints were preserved. The mockup suite regenerates sample SVG/PNG verification outputs. No production gate, new authenticated write, live provider call, fresh browser layout test or new fidelity audit was run for this assessment. Historical foundation verification is explicitly dated above.

| Risk | Impact | Priority / response |
|---|---|---|
| Pending or customized values become canonical during reopen | High | P1: versioned state/restore contract before UI wiring |
| Wrong listing photo persists into new artwork | High | P1: placeholders, override policy and export review |
| Provider plan bought without marketing/photo rights | High | P1: written intended-use approval before integration commitment |
| Mockup parser/tests interpreted as production proof | High | P1: real service/browser/database evaluation |
| Shared helpers regress legacy editor | High | P1: isolate V3 behavior and cover shared contracts |
| RERA project data mistaken for current unit availability | High | P1: separate project evidence from listing facts |

## Ranked next actions

1. Adopt a first slice with manual photos and no ranking/automatic photo roles/pack rules. Specify whether it includes a persistent gallery or only per-frame replacement.
2. Reconcile existing foundation/editor stories with staged Apply, image mappings, customizations, versioned save/restore and new V3 targets; prepare file-specific tasks and required hardening locks.
3. Implement the canonical record/snapshot contracts and prove save/reopen with one template and two separate listing Designs before expanding UI.
4. Add summary/intake, structured pricing, reviewed text import, Template Fields and export review in small verified slices; preserve actual rendering and existing editor controls.
5. Repeat real authenticated database, browser upload/download and before/after artwork verification for the new state. Run applicable repository gates; do not reuse mockup counts as production evidence.
6. Pick one country and one source market/state. Obtain sample data, commercial rights and pricing; add the provider later behind the same reviewed import contract.

## Local source map

- `client/src/components/editor/v3/V3Editor.tsx`, `V3Panels.tsx`, `V3ElementToolbar.tsx`
- `client/src/components/editor/PropertyDetailsForm.tsx`, `TemplateSlotSection.tsx`
- `client/src/lib/listingBindings.ts`, `v3DesignSession.ts`, `v3ElementEditing.ts`, `canvasState.ts`, `canvasTypes.ts`
- `client/src/hooks/useV3DesignSession.ts`, `usePropertyStore.ts`
- `api/prisma/schema.prisma`, `api/src/modules/designs/services/designs.service.ts`
- `Mockups/listing-workflow-v1/{REFINEMENT.md,P1-ESSENTIALS.md,GAP-ANALYSIS-4180-vs-5194.md,editor.js}` and executed P1/refinement script tests
- `Mockups/approved-v3-editor/LIVE_PERSISTENCE_VERIFICATION_2026-11-08.md`
- `docs/agile/sessions/2026-11-13_v3-arrange-opus-session.md`, US-EDIT-020/021/022/025/027 and US-PROP-002/004 contracts
