---
title: PR Task List — US-TPL-005
type: tasks
tags: [orion, tasks, tpl]
updated: 2026-12-11
---

# PR Task List — US-TPL-005 — Market wording, registration label and missing-number warning

> **Story:** [STORY.md](./STORY.md)
> **Worktree:** `D:/Dinesh/DCloud/GITDrive/Work/Products/infographic-tpl-005` (detached HEAD)
> **Status:** T0 complete; implementation not started. AC6 integration conflict resolved by reviewer D10; D10–D12 recorded in T0b below.

## Execution contract

- One subsequent `next task` run performs exactly one unchecked task, edits its named file plus this checklist/result log, runs its targeted command, records the actual result and stops. Tests precede implementation. A test-writing task may finish RED against the old implementation; record failures without weakening assertions. Dependencies below remain explicit.
- No git add/commit, push, branch creation/switch, seed execution (including dry-run), schema/DB changes, organization settings, plan/subscription/billing reads, legacy editor changes or TemplatesPanel changes.
- US-TPL-006 owns appended templates in another worktree. Change only the four existing agent.rera slotFormats in premium-templates.data.ts; retain placeholder content, colon styles and all other data.
- Only targeted Vitest commands below, sequentially. Do not run npm run check or npm run test:unit. Reviewer owns Gate 1. No skip/todo/only or weakened existing assertions. No installation required by this plan.
- Final notes task runs only when explicitly requested. STORY.md changes are restricted to Implementation Notes; no status/AC/DoD closeout or cascade.
- The owner's current brief overrides older prompt/file references: seed data lives in api/scripts/data/premium-templates.data.ts, shared price/spec formatter signatures and implementations stay unchanged, and wording always uses designMarket(snapshot.pending) without browser fallback.

## Four Pillars Pre-flight

- [x] Brain — STORY.md, brief D1–D9, HANDOFF.md, EPIC.md constraints and prior story notes/audits read.
- [x] Muscle — T1–T26 below: tests first, one AC/file responsibility per task, exact targeted commands.
- [x] Map — existing ARCHITECTURE.mmd; runtime call paths audited below.
- [x] Env — existing ENV.yaml; documentation-only T0 needs no server, DB or seed. Vitest configs discovered at client/vitest.config.ts and api/vitest.config.ts; runner availability is not yet tested.

## Runtime audit (T0; no implementation)

### Binding paths and market source

- listingBindings.ts exports applySlotFormat(format, value). Its sole production caller is writeFieldToCanvas, which projects legacy store edits into slot text. V3 active mode returns early. Legacy PropertyInfo has locale (en-IN/en-US/empty), but no country. Use marketForLocale(property.locale) for this legacy path; unresolved stays null, never infer from viewer/billing. Keep existing literal-format behavior and formatStatsLine unchanged.
- stripSlotFormat(format, content) is called by fieldValueOf. fieldValueOf is called by writeCanvasToField (canvas edit -> legacy property/agent store) and hydrateStoresFromCanvas (load/undo -> stores). Pass the same resolved legacy market into both reverse paths. A resolved label must strip back to the bare licence. Hydration writes stores only, never canvas text.
- v3ListingWorkflow.ts has a private formatValue duplicating applySlotFormat. Its sole caller is applyListingSnapshot's text branch. resolveSlot supplies raw agent.license, hard-coded intent, shared formatListingPrice/formatSpecifications and raw area. Add ONE pure resolveSlotFormat(format, market) in listingBindings.ts, used by forward legacy/V3 formatting and reverse parsing. Pass designMarket(snapshot.pending) through V3 apply/resolveSlot. Avoid new store reads inside that pure helper.
- Dependency risk: listingBindings imports useV3ListingStore; that store imports v3ListingWorkflow. Importing the shared helper into v3ListingWorkflow closes a cycle. Keep the helper pure and avoid top-level calls into either store; exercise real-module imports in the targeted suites rather than mocking the helper/module under test. No new utility file is authorized.
- Saved design open: canvasState.restoreCanvasData loads elements then restores V3 snapshot (or applySavedListing + hydrateStoresFromCanvas for old documents); it does not call applyListingSnapshot. restoreV3ListingWorkflow restores facts/state. Keep these files untouched and test through the actual restore boundary from an allowed spec.
- US-TPL-002 notes pin MARKETS labels/compliance/listingWords and nullable market helpers. US-TPL-007 notes identify the existing AED/EUR compact versus GBP/CAD full discrepancy and unchanged IN/US output. US-TPL-004 has no Implementation Notes section yet in this checkout; its TASKS.md D6 audit is the available record: unlinked default-IN uses viewer timezone for template photos. That rule is specific to photos; US-TPL-005 wording uses listing country even for default IN.

### Export review, navigation and warning tokens

- V3ExportReview already subscribes to useV3ListingStore(state => state.snapshot). Advisories read snapshot.pending, with designMarket(pending), independently of applied-summary and findings.
- V3Editor.tsx:114 listens to window event `v3:open-listing`; it resets competing panel state and sets panel to Listing. Existing quick-edit code uses this mechanism. The advisory button can dispatch new Event('v3:open-listing') and call onClose, without changing V3Editor or adding props. Component test must assert the event reaches a listener and closes the dialog; the existing editor listener is the audited panel-opening boundary.
- v3-export-review.css already defines light/dark --v3-warn-bg and --v3-warn-ink, also used in other V3 panels. Render the separate advisory list with these CSS variables via style in V3ExportReview.tsx; no CSS file change or literal colours required. Existing findings use their own section; acceptance checkbox and Download PNG depend only on accepted/busy/findings.
- Assistant ExportCheckCard imports reviewV3Export directly and counts its findings. Leave this component and count source untouched.
- **AC6 conflict resolved by reviewer D10:** reviewV3Export independently computes expected text using element.slotFormat.replace('{}', raw), producing false blocking `stale` findings for resolved labels and correctly hidden EU lines. D10 authorizes only its stale expected-text comparison to use the SAME pure resolveSlotFormat and the same hidden-line rule as binding, with designMarket(record) of the listing already compared (currently applied). Every existing finding contract and existing test stays exactly as is; the Assistant count source stays untouched and simply stops seeing false stale findings. Literal saved 'RERA {}' compares exactly as today. Do not hide findings, add fake overrides, mutate saved formats or weaken tests. T10 supplies the regression; T24 implements the authorized fix and is no longer blocked.

### Listing field and formatting

- V3ListingPanel.tsx TextField renders label verbatim and uses it as aria-label. optional adds a separate sibling span reading 'Optional'; it does not append '(optional)' to label. For markets with idLabel, retain optional=true and existing help/counter behavior. For CA/EU label includes '(optional)', so set optional=false at that call site to avoid a duplicate Optional badge. Keep help exactly 'Adding a number does not verify it.' Market comes from the pending listing country, not profile/brand.
- Existing locale helpers are sufficient; shared/locale.ts stays untouched. formatAreaForLocale selects its default unit, so the binder must preserve listing.areaUnit: reuse its grouped numeric output and replace only the helper-generated unit with the listing unit ('sq ft' or 'm²' for 'sq m'), without conversion. Do not relabel an EU sq-ft listing as m². formatRoomsForLocale returns '3 BED | 2 BATH'; split/rejoin its parts in the binder per D12 to produce specs '3 BED · 2 BATH · 1,200 sq ft' for new GB/CA/AE/EU binds, or '3 BED · 1,200 sq ft' without baths. property.facts equals property.specs.
- D5 owner default, awaiting confirmation: new GB/CA/AE/EU binds use market locale and compact prices; IN/US retain exact shared formatter output. D4 uses the listing rentalPeriod: GB+month ' pcm'; all other combinations ' / {period}', including monthly AE. Do not force AE annual rent.
- Literal legacy 'RERA {}' must still bind as 'RERA 12345' for a GB listing. D6's 'only apply rewrites it' means Apply may update the value, not silently migrate the literal label: test a GB listing with licence 98765 -> 'RERA 98765', while a tokenized sibling becomes 'EPC 98765'. Opening preserves 'RERA 12345' exactly.
- Seed audit: ps-agentrera/sq-agentrera have 'RERA {}'; oh-agentrera/ml-agentrera have 'RERA: {}'. Neither permitted API seed spec currently pins these formats, so no API spec edits are planned under the brief's conditional permission.

## Reviewer decisions recorded in T0b (carry into final Implementation Notes)

- **D10 — AC6 stale comparison authorized:** Only reviewV3Export's stale expected-text comparison may change: use the SAME pure resolveSlotFormat plus the same hidden-line rule as binding, with designMarket of the listing already compared (applied). Every existing finding contract and existing test stays exactly as is; the Assistant count source stays untouched. Literal saved 'RERA {}' compares exactly as today. T24 is unblocked and must make T10 green.
- **D11 — Advisory article:** Use 'an' when the country label starts with A, E, I or O; otherwise use 'a'. U is deliberately excluded ('a UAE', 'a UK'). Exact IN message: 'This is an India listing. Add your RERA number — agents usually show it on listing marketing.' Exact AE message: 'This is a UAE listing. Add your DLD Permit number — agents usually show it on listing marketing.' T8/T9 use these strings.
- **D12 — Specs separator:** New GB/CA/AE/EU specs use ' · ' between every part: '3 BED · 2 BATH · 1,200 sq ft', or '3 BED · 1,200 sq ft' without baths. If using formatRoomsForLocale, split/rejoin its parts in the binder; do not change shared/locale.ts. T6 pins these strings; IN/US remain unchanged.

## Targeted commands

Run from the stated working directory; each alias denotes the complete exact command, not a broad suite.

| Alias | Working directory | Command |
|---|---|---|
| B | client | `npx vitest run src/lib/__tests__/listingBindings.spec.ts --reporter=verbose` |
| W | client | `npx vitest run src/lib/__tests__/v3ListingWorkflow.spec.ts --reporter=verbose` |
| R | client | `npx vitest run src/lib/__tests__/v3ExportReview.spec.ts --reporter=verbose` |
| E | client | `npx vitest run src/components/editor/v3/__tests__/V3ExportReview.spec.tsx --reporter=verbose` |
| L | client | `npx vitest run src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx --reporter=verbose` |
| S | api | `npx vitest run tests/canvas/premium-templates-seed-data.spec.ts tests/templates/seed-template-images.spec.ts --reporter=verbose` |

B/W/R/L exist. E is a new spec because no V3ExportReview component spec exists. New tests must read actual returned strings or DOM/store values at the specified slot/field; mocks are limited to external rendering/network boundaries. Isolate/reset real stores between tests.

## Task breakdown

### Contract tests first

- [x] **T0 — Fill task list and runtime audit** (TASKS.md only; this run). Verification: read diff and `git diff --check`; no tests/gates.
- [ ] **T1 — AC1 helper/legacy format contracts** (listingBindings.spec.ts; 20m; B). Pin pure resolver plus applySlotFormat for licence 12345 across IN 'RERA 12345', US 'MLS# 12345', GB 'EPC 12345', AE 'DLD Permit 12345'; colon 'RERA: 12345'; literal 'RERA {}' remains 'RERA 12345' in GB. Assert reverse parser('{label} {}', 'EPC 98765', GB) -> '98765'. Include real legacy en-US store write -> 'MLS# 12345' and reverse MLS# edit -> bare licence.
- [ ] **T2 — AC2 helper hidden-line contracts** (listingBindings.spec.ts; 10m; B). CA/EU tokenized licence 12345 -> ''; empty licence -> '' for all six markets; multiline and existing nonlabel/literal formats retain current behavior. Unresolved market never invents a label.
- [ ] **T3 — AC1 V3 application contracts** (v3ListingWorkflow.spec.ts; 15m; W). Assert applied agent.rera element content for IN/US/GB/AE exact strings above, tokenized colon style, and GB literal 'RERA {}' compatibility. Assert pending country wins over viewer timezone and default IN still yields RERA.
- [ ] **T4 — AC2 V3 hidden-line contracts** (v3ListingWorkflow.spec.ts; 10m; W). Assert CA/DE -> '' with nonempty licence and empty licence -> '' for each market; pending/applied source divergence proves the pending listing controls new Apply.
- [ ] **T5 — AC3 intent/rent contracts** (v3ListingWorkflow.spec.ts; 15m; W). resolveSlot/apply returns GB rent 'TO LET', IN sale 'FOR SALE'; GB 2500 monthly GBP '£2.5K pcm', AE 120000 yearly AED 'AED 120K / year', AE monthly 'AED 120K / month', US weekly USD 'US$500,000 / week'. This compact GB expectation follows D5 over the older STORY test-case table's full price example.
- [ ] **T6 — AC4 exact binder price/spec/area contracts** (v3ListingWorkflow.spec.ts; 25m; W). GB 750000 GBP, beds 3, baths empty, area 1200 sq ft -> '£750K', '3 BED · 1,200 sq ft', area '1,200 sq ft'; with baths 2 -> '3 BED · 2 BATH · 1,200 sq ft'. DE 450000 EUR, beds 3, area 110 sq m -> '€450K', '3 BED · 110 m²', area '110 m²'. DE 1200 sq ft -> '1,200 sq ft'. CA 750000 CAD -> 'C$750K'; AE 2400000 AED -> 'AED 2.4M'. property.facts equals specs. IN 8500000 INR -> '₹85 Lakh'; US 500000 USD -> 'US$500,000'; both keep specs '3 BEDS · 2 BATHS · 1500 sq ft'. Preserve every existing shared-formatter expectation. Include empty amount/area/rooms (no fabricated facts).
- [ ] **T7 — AC5 actual saved-open regression** (listingBindings.spec.ts; 20m; B). Use real restoreCanvasData boundary with saved slotFormat 'RERA {}', content 'RERA 12345' and GB pending listing. Assert canvas content remains byte-for-byte 'RERA 12345' after restore; explicit applyListingSnapshot with GB licence 98765 -> 'RERA 98765'. Tokenized sibling on explicit apply -> 'EPC 98765'. Do not mock restore or binding logic and do not modify load source files.
- [ ] **T8 — AC6 pure advisory contracts** (v3ExportReview.spec.ts; 15m; R). reviewV3Advisories returns exactly [{code:'missing-registration', message:'This is an India listing. Add your RERA number — agents usually show it on listing marketing.'}] for IN empty licence; AE exact 'This is a UAE listing. Add your DLD Permit number — agents usually show it on listing marketing.'. IN with licence -> []; GB/US/CA/EU no licence -> []; whitespace licence counts as missing. Compare real reviewV3Export outputs with/without licence on an otherwise identical unbound-registration fixture; equal findings, never compliance advisories.
- [ ] **T9 — AC6 dialog advisory/navigation contracts** (new V3ExportReview.spec.tsx; 25m; E). Real advisory/reviewer functions and valid listing snapshot with no blocking findings: one separate advisory list with exact IN message 'This is an India listing. Add your RERA number — agents usually show it on listing marketing.' and AE message 'This is a UAE listing. Add your DLD Permit number — agents usually show it on listing marketing.'; checkbox acceptance enables Download PNG despite advisory. Click 'Add in Listing panel': listener receives v3:open-listing once and onClose called once. No licence -> no advisory in GB/US/CA/EU. Pending AE versus applied GB must use UAE wording. Mock only export image renderer/browser APIs as needed; do not stub reviewV3Export to [] to manufacture an enabled download.
- [ ] **T10 — AC6 tokenized-slot export integration regression** (v3ExportReview.spec.ts; 15m; R). Apply a real IN listing to a visible tokenized agent.rera element then review it: exact findings [] for otherwise valid document. EU tokenized hidden line with nonempty licence likewise has no stale finding. D10 authorizes T24 to make these regressions green through the same pure resolver and hidden-line rule as binding, with designMarket of the compared listing. Also pin literal saved 'RERA {}': correctly matched content yields no stale finding and mismatched content retains the existing stale finding. Include pending/applied country divergence to prove the stale comparison uses applied country. Every existing test remains exactly as is.
- [ ] **T11 — AC7 field-label contracts** (V3ListingPanel.spec.tsx; 15m; L). Navigate to Agent form; actual input aria-label/associated label: AE 'Registration / licence — UAE · DLD Permit', IN 'Registration / licence — India · RERA', CA/DE 'Registration / licence (optional)'. Assert one optional indicator per field, original help 'Adding a number does not verify it.' and editable licence value preserved. Use pending country, even with differing saved agent profile.

### Implementation (after the relevant contract task)

- [ ] **T12 — AC1 pure token resolver and legacy forward/reverse wiring** (listingBindings.ts; depends T1; 20m; B). Add single pure resolveSlotFormat(format, market), preserve literal formats; reuse from applySlotFormat and stripSlotFormat and pass legacy locale-derived market through all callers. Keep V3 early returns and helper purity. No store access at module evaluation.
- [ ] **T13 — AC2 hide missing-label lines** (listingBindings.ts; depends T2/T12; 10m; B). Tokenized format with empty label produces empty content; retain existing empty-value rule and nonlabel formats.
- [ ] **T14 — AC1 V3 token bind wiring** (v3ListingWorkflow.ts; depends T3/T12; 15m; W). Use the shared resolver in formatValue/applyListingSnapshot, pass designMarket(snapshot.pending); do not use listingDesignMarket/timezoneDesignMarket for wording. Preserve literal legacy labels.
- [ ] **T15 — AC2 V3 hidden registration projection** (v3ListingWorkflow.ts; depends T4/T13/T14; 10m; W). Ensure V3 shares missing-label/empty-value semantics; do not rewrite formats, remove bindings or mark overrides to hide lines.
- [ ] **T16 — AC1 four seeded format tokens** (premium-templates.data.ts only; depends T3/T14; 5m; S). ps/sq '{label} {}'; oh/ml '{label}: {}'. Review diff for exactly four slotFormat value changes, placeholders unchanged. No API spec edits (neither pins formats), no seed run and no appended-template edits.
- [ ] **T17 — AC3 market intent and period suffix** (v3ListingWorkflow.ts; depends T5; 15m; W). listingWords sale/rent via listing country. Keep rentalPeriod authoritative; GB monthly pcm, all others / period. Avoid doubled suffixes; shared formatter source/signatures unchanged.
- [ ] **T18 — AC4 market-aware price binding** (v3ListingWorkflow.ts; depends T6/T17; 15m; W). New GB/CA/AE/EU price binds call formatPriceForLocale with localeForMarket; IN/US retain exact shared output. Keep empty amount empty. Existing shared listingWorkflow price tests untouched.
- [ ] **T19 — AC4 market-aware rooms/specs/facts/area binding** (v3ListingWorkflow.ts; depends T6; 20m; W). Reuse locale helpers, preserve actual area unit, map sq m display to m², use exact chosen specs strings above with ' · ' throughout per D12 (split/rejoin formatRoomsForLocale parts in the binder). IN/US unchanged. No shared/locale.ts edit anticipated.
- [ ] **T20 — AC5 verify saved-open preservation after bind changes** (listingBindings.spec.ts only if an additional necessary regression is found; otherwise verification/result-log only; depends T7/T14–T19; 10m; B then W sequentially). Run actual open regression and bind suite; no load-time rebinding or load source changes. If T7 already covers all contracts, make no redundant spec edit.
- [ ] **T21 — AC6 pure advisories** (v3ExportReview.ts; depends T8; 10m; R). Add exported reviewV3Advisories(listing, market), exact code/message and trimmed missing-value check using MARKETS compliance.required/idLabel/label. Use D11 article rule for the exact message. Leave reviewV3Export unchanged in this task; T24 owns its D10-authorized stale comparison fix. Assistant count source stays untouched. Until T24, report T10 regression failures separately from T8 results.
- [ ] **T22 — AC6 separate amber advisories in dialog** (V3ExportReview.tsx; depends T9/T21; 15m; E). Read snapshot.pending, compute listing market, render own labelled list with --v3-warn-bg/ink. Do not add advisories to findings, approval revision rules or disabled checks.
- [ ] **T23 — AC6 advisory Listing navigation** (V3ExportReview.tsx; depends T9/T22; 10m; E). Button dispatches existing v3:open-listing event and closes review via onClose; preserve current download path.
- [ ] **T24 — AC6 wire the resolver into the stale comparison** (v3ExportReview.ts; authorized by D10, no longer blocked; depends T10/T12–T15/T21–T23; 15m; R then E sequentially). Build expected text using the SAME pure resolveSlotFormat and same hidden-line rule as binding. Market = designMarket(record) of the listing the stale check already compares against (applied), not pending or viewer timezone. This is the only allowed change inside reviewV3Export. Make T10 green, preserve literal saved 'RERA {}' comparison exactly as today, and keep every existing finding contract/test and the Assistant count source untouched. Do not hide findings or manufacture overrides.
- [ ] **T25 — AC7 market licence field label** (V3ListingPanel.tsx; depends T11; 10m; L). Pending listing market -> country/idLabel copy, optional wording once, help/counter behavior retained; no profile, organization or billing reads added.
- [ ] **T26 — Final Implementation Notes only when told** (STORY.md Implementation Notes + TASKS.md result log; depends all prior tasks including T24; 15m). Record reviewer D1–D12 (including D10–D12 above), audit paths, literal-format/open behavior, authoritative rentalPeriod, exact compact/spec formats, actual per-task test evidence and limitations. Mark D5 price default and IN/AE required defaults as awaiting owner confirmation. Reviewer runs Gate 1; visual light/dark verification remains unclaimed unless actually performed. No closeout cascade or other file edits.

## Verification and results

- T0: required documents and runtime call sites audited; TASKS.md populated. No implementation code changed; no tests, broad gates, seed or git mutation run. `git diff --check` result is recorded in the run reply.
- T0b: recorded reviewer D10–D12 and updated affected contracts/implementation tasks; resolved the AC6 audit conflict. TASKS.md only; no additional task checkboxes ticked and no tests run.
- Gate 1: reserved for reviewer. Gate 2: not run in this documentation-only task; no visual verification claimed. No story completion claimed.
