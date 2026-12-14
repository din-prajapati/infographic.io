---
title: Story Card — US-TPL-005
type: story
tags: [orion, story, tpl, locale, compliance]
updated: 2026-12-09
---

# Story Card — US-TPL-005 — Market wording, registration label and missing-number warning

> **Status:** ✅ Done (2026-12-14) — Gate 1 green on the combined tree; Gates 2–4 and the manual checks at the M-TPL-02 milestone review
> **Feature:** F-TPL-03 — Market-aware templates
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-02-market-content](../../milestones/M-TPL-02-market-content.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** 2026-12-14
> **Blocked by:** US-TPL-004 (and US-TPL-007's `designMarket`)
> **Related:** US-KIT-006 (compliance layer) builds on the compliance slot defined here.

> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screens 5, 6 and 8 (market wording, Export warning, Listing panel label) — Design canvas page "In scope now": https://claude.ai/artifact/LSq33636qY9L6nS443TgeF. Match its layout and copy; colours come from the existing theme tokens, not the mockup's literals.
---

## Story

*As an* agent in a regulated market
*I want* templates to use my market's listing words and the right registration label next to my number
*So that* I don't have to edit "RERA" into "DLD Permit" or "FOR SALE" into my market's wording on every design

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** The value is the listing's single `agent.license` (unchanged). The `agent.rera` slot's label comes from `MARKETS[designMarket(listing)].compliance.idLabel`: today's hard-coded `"RERA {}"` format in the seeded templates becomes `"{label} {}"` resolved at bind time in `client/src/lib/listingBindings.ts` — IN "RERA 123…", US "Lic. # 123…", GB no label (line hidden), AE "DLD Permit …".
- [x] **AC2 [null-input]:** When the market's `idLabel` is empty (EU) or the agent's licence is empty, the whole line is hidden — no dangling label (the existing rule in `listingBindings.ts`).
- [x] **AC3 [happy-path]:** `property.intent` text uses `MARKETS[market].listingWords` (`client/src/lib/v3ListingWorkflow.ts`): sale/rent words and the rent period ("/ month", "/ year" for AE annual rent, "pcm" for GB).
- [x] **AC4 [happy-path]:** Price, area and rooms on templates already go through `formatPriceForLocale` / `formatAreaForLocale` / `formatRoomsForLocale`; the market's locale is passed in, so a GB template reads "£750K · 3 BED · 1,200 sq ft" and an EU one "€450K · 3 BED · 110 m²".
- [x] **AC5 [regression]:** Designs saved before this story keep their text exactly (no re-binding on open); only new binds and explicit "apply facts" use the market wording. `npm run test:unit` listingBindings specs pass with new market cases.
- [x] **AC6 [edge-case]:** Export warning, never blocking: when the listing's market has `compliance.required` (IN, AE by default) and the listing has no `agent.license`, `V3ExportReview.tsx` shows one amber line — "This is a {Country} listing. Add your {idLabel} number — agents usually show it on listing marketing." with "Add in Listing panel" — in a separate advisories list from `reviewV3Export()` findings. Download stays enabled; the Assistant's "Fix N things" count is unchanged.
- [x] **AC7 [happy-path]:** The V3 Listing panel's licence field label shows the listing's country and label — "Registration / licence — UAE · DLD Permit" — so a number typed for another country is visible before export (mitigation while US-TPL-008/009 are on hold). Countries with no label show "Registration / licence (optional)".

---

## Out of Scope

- Disclaimer paragraphs and brokerage marks (US-KIT-006)
- Generated AI posters' prompt text (US-MKT-003 in EPIC-MKT-01)
- Any translation

---

## Engineering / PR

- **Branch:** `feat/tpl/epic-tpl-01-market-templates`
- **PR:** #_____ (M-TPL-02 PR)
- **Primary files touched:**
  - `client/src/lib/listingBindings.ts` (+ its `__tests__`)
  - `client/src/lib/v3ListingWorkflow.ts`
  - `client/src/lib/v3ExportReview.ts` — `reviewV3Advisories()` (pure, separate from findings) + `client/src/components/editor/v3/V3ExportReview.tsx`
  - `client/src/components/editor/v3/V3ListingPanel.tsx` — licence label
  - `api/scripts/seed-premium-templates.ts` — `"RERA {}"` → `"{label} {}"`
  - `shared/locale.ts` — `listingWords` values if not complete from US-TPL-002

---

## AI Implementation Prompt

```
Story: US-TPL-005 — Market wording and compliance defaults on templates.
Read client/src/lib/listingBindings.ts header comments first (binding contract, US-EDIT-014). Resolve the label at
bind time from MARKETS (shared/locale.ts); never re-bind saved designs on open. Only the missing-number warning is here; wrong-market checks are US-TPL-009 (on hold).
Touch only listed files. Gates 1, 2.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-TPL-005-01 | Unit | P0 | Bind agent licence 'A123' in AE → "DLD Permit A123" | ✅ | `listingBindings.spec.ts` TC-TPL-005-T1-02 (AE `{label} {}` + `12345` → `DLD Permit 12345`); `v3ListingWorkflow.spec.ts` T3-01 applies it to `agent.rera` |
| TC-TPL-005-02 | Unit | P0 | EU market → licence line hidden | ✅ | `listingBindings.spec.ts` T2-01/T2-02/T2-04 and `v3ListingWorkflow.spec.ts` T4-01/T4-03 — EU (no label) hides the whole tokenized line |
| TC-TPL-005-03 | Unit | P0 | GB rent 2500 → "TO LET · £2,500 pcm" (exact wording per MARKETS.GB) | ✅ | `v3ListingWorkflow.spec.ts` T5-01 (GB rent → `TO LET`) and T5-02 (GB rent 2500/month → `£2,500 pcm`); intent and price are separate slots |
| TC-TPL-005-04 | Unit | P1 | Saved design opened after market change → text unchanged | ✅ | `listingBindings.spec.ts` T7-01 (opening a saved GB design keeps `RERA 12345` and both formats exactly); T7-02/T7-03 cover explicit Apply |
| TC-TPL-005-05 | Unit | P0 | reviewV3Advisories: AE listing, no licence → one missing-number advisory; download not blocked | ✅ | `v3ExportReview.spec.ts` T8-01/T8-02 (one `missing-registration` advisory for IN/AE); `V3ExportReview.spec.tsx` T9-02 (Download stays enabled) |
| TC-TPL-005-06 | Unit | P1 | EU listing, no licence → no advisory; IN listing with licence → none | ✅ | `v3ExportReview.spec.ts` T8-03 (IN/AE with licence → none) and T8-04 (GB/US/CA/EU without licence → none) |

---

## Definition of Done

- [x] All ACs ✅ · tests recorded · Gate 1 passes · [ ] Gate 2 at the M-TPL-02 review
- [x] US-KIT-006 updated to reference this slot
- [ ] PR merged · [x] [TASKS.md](./TASKS.md) checked · [x] status ✅ Done

**Reviewer Gate 1 (2026-12-14, combined M-TPL-02 tree @ `a8847bc4` = epic tip + US-TPL-005 + US-TPL-006 + UK/UAE photo sets + R5):** backend `Test Files 94 passed (94)`, `Tests 1920 passed (1920)`; client `Test Files 117 passed (117)`, `Tests 1779 passed | 1 skipped (1780)` (pre-existing skip); `npm run check` exit 0. T29 (`25d97125`, European digit grouping) landed after that run: targeted API 413 and client 143 passed, `npm run check` exit 0; full Gate 1 is re-run at the M-TPL-02 milestone review.

**Owner decisions recorded (2026-12-14):** IN and AE `compliance.required` confirmed — the Export note is a reminder only, never a block; compact prices for the UAE only (D18); European digit grouping for Europe (D19).

---

## Implementation Notes

- **D19 — European number grouping (owner decision 2026-12-14; T29).** Europe uses dot thousands and comma decimals: `450000` -> `450.000`, `1234567` -> `1.234.567`, `999` -> `999`, `1234.5` -> `1.234,5`. The canonical `DigitGrouping` type now includes `european`; `LOCALES['en-EU']` selects it. The European `groupDigits` branch uses string grouping, without host ICU/locale APIs. US/GB/CA/AE remain western, IN remains indian; their implementation paths and exact outputs are unchanged. T28 full EU price now binds as `€450.000`; EU area/specs/facts use `1.200 m²` or `1.200 sq ft`, retaining the listing unit. The un-abbreviated shared price branch uses comma decimals (`€999,5`); compact EU prompt prices stay `€450K`.
  - Runtime audit: V3 full price calls `groupDigits` with shared conventions; V3 area/specs/facts call `formatAreaForLocale`, which also groups via those conventions. Shared price formatting groups only its un-abbreviated branch. Searched `toLocaleString` and `Intl.NumberFormat` in shared/, client/src/lib and api/src/modules/ai-generation: the only match is `groupDigits`' unchanged western `toLocaleString('en-US')`; no EU bypass requires editing. Both prior grouping-union declarations now reference one exported type.
  - Exact regression coverage includes all four requested European examples plus negative/zero, a throwing `toLocaleString` spy proving European independence, every locale's policy, non-EU numeric outputs, EU grouped areas/small prices and unchanged compact prices. Existing exact EU V3 pins updated; no assertion loosened. Requested API suite: 16 files, 413 passed; requested client specs: 2 files, 143 passed (77 V3 workflow, 66 listingBindings), all `--no-cache`. `npm run check` (frontend and API TypeScript) and `git diff --check` also passed. T29 evidence is in TASKS.md. No seed, environment access, Git mutation or story closeout.

Recorded 2026-12-11 from the completed task log. This section records the implemented behavior and reviewer decisions; Status, ACs, test-case status cells and DoD are unchanged. Historical wording/file references above are superseded only as described here. T26 is documentation only: no tests or gates were run in this task.

### Decisions

- **D1 — Listing country owns wording.** New V3 binds resolve `designMarket(snapshot.pending)` without timezone fallback. The default listing country is IN, so its registration label remains RERA. US-TPL-004's linked-listing/timezone distinction is for template photos, not this wording path.
- **D2 — Label token and single formatter.** Seeded registration formats use `{label} {}` or `{label}: {}`. The pure `resolveSlotFormat` resolves `{label}` from `MARKETS[market].compliance.idLabel`; the value remains the single `agent.license`. Literal saved formats such as `RERA {}` are preserved exactly. Forward legacy/V3 formatting and reverse parsing use the same resolver. D13 authorizes its final module location.
- **D3 — Hide the entire tokenized line.** An empty market label resolves to an empty format; `applySlotFormat` suppresses the whole line instead of returning a bare number. Empty values retain the existing empty-content rule. CA/EU and unresolved markets hide tokenized registration lines; literal/nonlabel formats retain their prior semantics.
- **D4 — Intent and rental period.** Intent uses the listing market's `listingWords.sale`/`rent`. GB rent is `TO LET`; sale remains `FOR SALE`. The listing's own `rentalPeriod` is authoritative. GB monthly rent uses ` pcm`; other supported combinations retain ` / {period}`. AE monthly rent is not forced to annual. T18b preserves the shared price verbatim for a currency mismatch, including its existing suffix.
- **D5 — Price style owner confirmed by D18 (2026-12-14).** D18 supersedes the provisional compact-price default for GB/CA/AE/EU: only AE is compact; GB/CA/EU use full prices with existing locale grouping and symbol metadata. IN/US retain exact prior output; T18b currency matching remains authoritative. Area/room rules are unchanged: no conversion, sq ft stays sq ft, and sq m displays as m². Shared formatListingPrice/formatSpecifications signatures and implementations are unchanged.
- **D6 — No rebinding on open.** Saved artwork loads unchanged. A saved `RERA 12345` with literal format `RERA {}` remains exactly that on open, even with GB pending facts. Explicit Apply with licence 98765 returns `RERA 98765` for the literal format; a tokenized sibling returns empty content under D20. Load code is unchanged.
- **D7 — Separate nonblocking advisories.** Pure `reviewV3Advisories(listing, market)` returns `{ code: 'missing-registration', message }[]`. It reads only market compliance defaults and the trimmed listing licence. The dialog derives advisories from `snapshot.pending` and renders its own list; advisories never enter export findings, approval checks, disabled state or the Assistant count. `Add in Listing panel` dispatches the existing `v3:open-listing` event and closes review. Warning styling uses existing variables. IN/AE `compliance.required` defaults remain **awaiting owner confirmation**. D10 is the sole approved exception to leaving `reviewV3Export` unchanged.
- **D8 — Country-labelled licence field.** The label is `Registration / licence — {market label} · {idLabel}` when a label exists, otherwise `Registration / licence (optional)`. It follows pending listing country, not the fetched agent profile. TextField's separate Optional badge is retained only for labelled markets, avoiding duplicate optional wording for CA/EU. Help remains `Adding a number does not verify it.`; counters, editing and explicit save behavior are retained.
- **D9 — Scope boundaries.** No organization settings, plan, subscription or billing reads; no Prisma/schema change. Legacy editor files and `TemplatesPanel.tsx` are untouched. The shared template data edit is restricted to four existing registration format values; placeholder content and array additions owned by US-TPL-006 are untouched. No seed, DB operation, git mutation, branch change, push or PR was performed by this session.
- **D10 — Correct only the stale-text comparison.** `reviewV3Export` now computes expected text with `applySlotFormat(element.slotFormat, raw, designMarket(record))`, where `record` is the applied listing already used by the comparison. This shares the resolver and hidden-line rule with binding, eliminates false stale findings and preserves literal saved formats. All other finding contracts and original review tests are unchanged. The Assistant count source is untouched; it simply no longer receives these false stale findings.
- **D11 — Advisory article.** Use `an` for country labels beginning A/E/I/O and `a` otherwise. U is deliberately excluded: `a UAE`, `a UK`. Exact implemented IN/AE messages are recorded below.
- **D12 — One specs separator.** New GB/CA/AE/EU specs use ` · ` throughout. The binder splits the locale room helper's ` | ` output and rejoins room/area parts with middle dots. Shared locale helpers are unchanged.
- **D13 — Pure formatter extraction approved.** `slotFormatting.ts` contains `resolveSlotFormat`, `applySlotFormat` and `stripSlotFormat`, moved verbatim from `listingBindings.ts`, including T13's suppression rule. It imports only `@shared/locale`, with no stores/hooks. `listingBindings.ts` re-exports all three names and imports the forward/reverse helpers for legacy callers. V3 binds and export comparison import directly from the pure module. This removes the initialization cycle that otherwise failed suite collection.
- **D14 — Update only obsolete GB/CA binder pins.** The US-TPL-007 block pinned that the earlier story did not change formatting. T19b adds GB/CA-specific exact expectations for this story's deliberate change. IN/US table rows and original assertion statements remain byte-for-byte unchanged; shared formatter tests are untouched. GB is `£750K`, `£750K pcm`, `TO LET`; CA is `C$500K`, `C$500K / month`, `FOR RENT`. Both use `3 BED · 2 BATH · 1,500 sq ft` specs/facts and `1,500 sq ft` area.
- **D15 — No impossible missing-period contract.** `rentalPeriod` is required, defaults to `month`, and validation accepts only month/week/year/day. Apply validates before binding. The requested no-period test was never added while its contract was unresolved, so no removal was necessary. Both real currency-mismatch tests remain. No shared formatter workaround for invalid no-period input was added.
- **D16 — Exact form-order pin approved.** T25b changes only the last expected label string in the old agent-form order assertion from `Registration / licence` to `Registration / licence — India · RERA` for its default IN listing. It retains exact `toEqual` and every other expected value.
- **D18 — Owner price-style decision, 2026-12-14 (T28).** Only UAE/AE uses compact prices, e.g. AED 2.4M. GB/CA/EU show full amounts with groupDigits and LOCALES currency symbol/position/spacing metadata; the current EU locale uses western comma grouping, so 450000 EUR is €450,000. GB is £750,000 (monthly rent £2,500 pcm), CA is C$500,000. T18b still requires the listing currency to match its market locale; mismatch keeps exactly formatListingPrice, including its suffix. IN/US remain byte-identical. Legacy listingBindings passes typed price text through and was never made compact, so no legacy production or spec edit was needed. Existing exact AE compact assertions remain. This supersedes D5 price-style default and the compact-price portions of earlier D14/T18b notes; rooms, area, intent and registration rules are unchanged.
- **T18b — Listing currency is authoritative.** Compact market pricing applies only when `localeFromCurrencyToken(p.currency) === localeForMarket(market)`, using the existing locale mapping rather than a hard-coded currency table. Otherwise the binder keeps exactly `formatListingPrice(p)`. A GB/USD 750000 sale is `US$750,000`; a DE/GBP 750000 sale is `£750,000`. The same rule preserves mismatch rent suffixes. Currency matching is relevant to price; rooms/grouping still follow country and area retains its own unit.

### Runtime audit and final paths

1. **V3 projection:** `useV3ListingWorkflow` calls `applyListingSnapshot`; it validates, resolves `designMarket(snapshot.pending)`, obtains values through `resolveSlot`, then delegates text `formatValue` to pure `applySlotFormat`. No viewer timezone, organization or billing source participates in wording. Detached elements, overrides and missing-image handling are retained.
2. **Legacy forward projection:** `listingBindings.writeFieldToCanvas` passes `marketForLocale(usePropertyStore.property.locale)` to `applySlotFormat`. Legacy property data has locale, not country; unresolved locale remains unresolved. Existing V3-active early returns, history behavior and `formatStatsLine` are retained.
3. **Reverse parsing:** `writeCanvasToField` and `hydrateStoresFromCanvas` call `fieldValueOf` → `stripSlotFormat` with the same legacy market. Under D20, GB tokenized content is empty and reverse parsing keeps it empty; real en-US write/edit/hydration cases pin Lic. # handling. Hydration updates stores, not artwork.
4. **Open path:** `canvasState.restoreCanvasData` loads elements and restores the V3 snapshot, or restores legacy facts and hydrates stores. `restoreV3ListingWorkflow` restores state; no new Apply is invoked. T7 exercises the actual JSON-round-tripped restore boundary without mocking restore/binding logic.
5. **Cycle resolved:** direct V3 → listingBindings → useV3ListingWorkflow → V3 imports caused `createListingSnapshot is not a function` before collection. D13's pure module removes that edge; both import directions are covered by B/W runs.
6. **Export and navigation:** the dialog subscribes to `useV3ListingStore.snapshot`; advisories use pending facts, while stale comparison uses applied facts. The existing `V3Editor` window listener handles `v3:open-listing` and opens Listing after clearing competing panel state. Dialog tests assert event delivery and `onClose`; they do not mount the whole editor. `assistant/ExportCheckCard.tsx` still counts only `reviewV3Export` findings.
7. **UI details:** TextField uses its label verbatim for the visible/accessible name; optional renders a separate sibling badge. Existing `v3-export-review.css` findings layout is not colour-neutral, so the advisory copies its layout values inline: 14px vertical margin, 12px padding, 6px radius; list inset 17px, top margin 8px, gap 4px, font 11px, line-height 1.6. Colours remain `var(--v3-warn-bg)` and `var(--v3-warn-ink)`; no CSS/config file changed.

### Files changed

Production:

- `client/src/lib/slotFormatting.ts` (new pure formatter module).
- `client/src/lib/listingBindings.ts` (legacy market wiring and compatible exports).
- `client/src/lib/v3ListingWorkflow.ts` (V3 registration, wording, prices, specs and area).
- `client/src/lib/v3ExportReview.ts` (pure advisories; only stale-text comparison changed inside the existing reviewer).
- `client/src/components/editor/v3/V3ExportReview.tsx` (separate advisory list, layout and Listing action).
- `client/src/components/editor/v3/V3ListingPanel.tsx` (licence label/optional presentation).
- `api/scripts/data/premium-templates.data.ts` (only ps/sq `RERA {}` → `{label} {}` and oh/ml `RERA: {}` → `{label}: {}`).

Tests and documentation:

- `client/src/lib/__tests__/listingBindings.spec.ts`.
- `client/src/lib/__tests__/v3ListingWorkflow.spec.ts`.
- `client/src/lib/__tests__/v3ExportReview.spec.ts`.
- `client/src/components/editor/v3/__tests__/V3ExportReview.spec.tsx` (new).
- `client/src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx`.
- This STORY.md Implementation Notes section and adjacent TASKS.md.

Neither permitted API seed spec pinned registration formats, so neither was edited. `shared/locale.ts`, `shared/listingWorkflow.ts`, load paths, Assistant code, CSS/config and schema are unchanged.

### Exact displayed contracts

| Input / slot | Output |
|---|---|
| Licence 12345 with token format, IN / US / GB / AE | `RERA 12345` / `Lic. # 12345` / empty (line hidden) / `DLD Permit 12345` |
| Token format in CA/EU, or empty licence in any market | `''` (whole line hidden) |
| IN tokenized colon format | `RERA: 12345` |
| Literal `RERA {}` in GB, licence 12345 | `RERA 12345` |
| GB sale 750000 GBP; 3 beds, no baths, 1200 sq ft | Price `£750,000`; specs/facts `3 BED · 1,200 sq ft`; area `1,200 sq ft` |
| Same GB facts with 2 baths | `3 BED · 2 BATH · 1,200 sq ft` |
| DE sale 450000 EUR; 3 beds, 110 sq m | Price `€450,000`; specs/facts `3 BED · 110 m²`; area `110 m²` |
| DE listing with 1200 sq ft | `1,200 sq ft` (not m²) |
| CA sale 750000 CAD / AE sale 2400000 AED | `C$750,000` / `AED 2.4M` |
| IN sale 8500000 INR / US sale 500000 USD | `₹85 Lakh` / `US$500,000` |
| IN/US specs, 3 beds, 2 baths, 1500 sq ft | `3 BEDS · 2 BATHS · 1500 sq ft` |
| GB monthly rent 2500 GBP | Intent `TO LET`; price `£2,500 pcm` |
| AE rent 120000 AED, yearly / monthly | `AED 120K / year` / `AED 120K / month` |
| US weekly rent 500000 USD | `US$500,000 / week` |
| Licence field AE / IN | `Registration / licence — UAE · DLD Permit` / `Registration / licence — India · RERA` |
| Licence field CA/EU | `Registration / licence (optional)` |

Exact advisory messages:

- IN: `This is an India listing. Add your RERA number — agents usually show it on listing marketing.`
- AE: `This is a UAE listing. Add your DLD Permit number — agents usually show it on listing marketing.`

### Recorded verification evidence (not rerun in T26)

Commands below are the targeted commands used after resolving local dependency/cache issues. B/W/R/E/L run from `client`; S runs from `api`.

| Alias | Exact command |
|---|---|
| B | `npx vitest run src/lib/__tests__/listingBindings.spec.ts --reporter=verbose --no-cache` |
| W | `npx vitest run src/lib/__tests__/v3ListingWorkflow.spec.ts --reporter=verbose --no-cache` |
| R | `npx vitest run src/lib/__tests__/v3ExportReview.spec.ts --reporter=verbose --no-cache` |
| E | `npx vitest run src/components/editor/v3/__tests__/V3ExportReview.spec.tsx --reporter=verbose --no-cache` |
| L | `npx vitest run src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx --reporter=verbose --no-cache` |
| S | `npx vitest run tests/canvas/premium-templates-seed-data.spec.ts tests/templates/seed-template-images.spec.ts --reporter=verbose --no-cache` |

All counts are passing / failing; intermediate failures reflect test-first work or the explicitly approved expectation updates, not the latest suite state. Full historical details remain in TASKS.md.

| Task | Recorded evidence |
|---|---|
| T0 / T0b | Documentation/audit only; no tests. D10–D12 recorded. |
| T1 | Initial runner unavailable; reviewer later ran B RED on missing resolver/literal tokens, with prior cases passing. No initial pass claim. |
| T2 | B 44 / 19; T2 itself 8 / 5. All 36 pre-story cases passed. Initial linked-cache EPERM resolved by `--no-cache`. |
| T3 | W 26 / 10; new cases 1 / 10, with literal GB passing. |
| T4 | W 32 / 14; new cases 6 / 4. |
| T5 | W 36 / 16; new cases 4 / 2. |
| T6 | W 48 / 27; new cases 12 / 11. |
| T7 | B 46 / 20; new cases 2 / 1, with open preservation and literal Apply passing. |
| T8 | R 11 / 10; new cases 4 / 10; all seven original cases passed. |
| T9 | E 4 / 7; missing advisory UI/button, real reviewer unmocked. |
| T10 | R 13 / 16; new cases 2 / 6; literal comparisons passed. |
| T11 | L 47 / 6; new cases 6 / 6; all 41 prior cases passed. |
| T12 | B 61 / 5; all 14 T1 cases turned green. |
| T13 | B 65 / 1; all 13 T2 cases green. |
| T14 | First import attempt failed before collection and was reverted. D13 extraction: B 66 / 0; W 59 / 16, all 11 T3 cases green. |
| T15 | W 62 / 13; all 10 T4 cases green. |
| T16 | S: two files, 82 / 0; no seed execution. |
| T17 | W 62 / 13; T5 5 / 1; obsolete GB expectation surfaced. |
| T18 | W 64 / 11; all six T5 and six T6 price cases green. |
| T18b | Tests first: W 64 / 13. Currency fix and D15 continuation: W 66 / 11; both mismatch cases green. |
| T19 | W 75 / 2; all 23 T6 cases green; only obsolete GB/CA pins failed. |
| T19b | W 77 / 0 after D14's exact expectation updates. |
| T20 | B 66 / 0, then W 77 / 0; existing T7 regression sufficient, no redundant spec edit. |
| T21 | R 23 / 6; all 14 T8 and seven original cases green; T10 stale comparisons awaited T24. |
| T22 | E 10 / 1; only navigation button remained missing. |
| T23 | E 11 / 0; event/onClose, download acceptance, copy and separation passed. |
| T24 | R 29 / 0, then E 11 / 0; all eight T10 and seven original review cases green unchanged. |
| T25 | L 52 / 1; all 12 T11 cases green; old form-order label pin failed. |
| T25b | L 53 / 0 after D16's single-string update. |
| T26 | Documentation only; no tests or gates. |

Latest recorded per-suite results are B **66/0**, W **77/0**, R **29/0**, E **11/0**, L **53/0**, S **82/0** across two files. These are separate task checkpoint runs, not a fresh combined-branch verification. Earlier tasks recorded `git diff --check` passing; that is not Gate 1.

### Pending owner decisions and limitations

- **Owner confirmation pending:** existing IN/AE compliance.required defaults. Price style is owner-confirmed by D18: AE only compact; GB/CA/EU full; IN/US preserved, with the T18b currency safeguard.
- **Gate 1 pending:** reviewer will run it on the combined epic branch after integrating parallel work. This session has not run `npm run check` or `npm run test:unit`; targeted Vitest does not establish TypeScript or full-suite coverage.
- **Visual Gate 2 unclaimed:** no running-browser/mockup comparison in light/dark. DOM tests establish copy, behavior and navigation-event delivery, not rendered visual quality or full-editor integration.
- One licence field remains. No jurisdiction-specific validity check or wrong-market-number detection is added; a populated number may still be inappropriate for the listing's country. Cross-market licence features remain out of scope.
- No seed, staging validation, deployment, merge or DoD closeout was performed. The API data tests cover this worktree's existing templates; parallel US-TPL-006 appended templates need the reviewer's combined-branch verification. US-KIT-006 and parent tracking documents are untouched.
- Linked node_modules initially caused runner/cache issues; subsequent targeted runs used `--no-cache`, without config changes. Existing Browserslist-age/Tailwind-content and Vite CJS warnings appeared as recorded in TASKS.md. No new skips, todos, only filters or weakened assertions were introduced.

### T28 owner price-style follow-up (2026-12-14)

D18 implemented in the V3 price branch only; no shared helper, legacy, units/specs or template data change. Exact GB/CA/EU price pins (including the D14 block) updated; all IN/US expectations and test counts/assertion operators unchanged. Existing AE 2400000 AED -> AED 2.4M assertion remains. Tests first W: 71 passed / 6 failed. After implementation, separate --no-cache runs from client: W 77/0, R 29/0, B 66/0. Gate 1 combined-branch rerun remains pending; these targeted runs do not establish a full gate pass. Visual Gate 2 remains unclaimed.

### D20 — Correct UK and US agent licence labels (owner decision 2026-12-14; T30)

Appended after the closeout; Status, AC checkboxes and DoD remain closed. The label examples above are corrected to this decision. GB has no agent licence number label: `MARKETS.GB.compliance.idLabel = ''`; US agents use `Lic. #`. Both `required` flags remain false; every other market field is unchanged. EPC identifies a property's Energy Performance Certificate and MLS# identifies a listing, so neither is an agent licence label.

The existing generic no-label branch gives GB `Registration / licence (optional)` and empty tokenized registration content, even with a populated licence. The US field is `Registration / licence — United States · Lic. #`, and its tokenized content is exactly `Lic. # 12345`. No special-casing or helper/panel implementation change is needed. Literal saved `RERA {}` and `MLS# {}` formats remain verbatim; loading saved artwork is unchanged.

Legacy T1-06/T1-07/T1-08 use tokenized `{label} {}` formats, not literal MLS# templates. `listingBindings` calls `marketForLocale(property.locale)` and the pure helpers read `MARKETS`. The exact new results are en-US write `Lic. # 12345`, reverse edit `Lic. # 98765` -> bare `98765`, and hydration bare `98765` with canvas text preserved as `Lic. # 98765`. Added explicit literal MLS# preservation coverage; existing literal RERA tests remain unchanged. Export review uses the same formatter and treats empty GB and Lic. # US text as current.

Milestone acceptance and the US-TPL-002/005 label documentation are corrected under D20. Historical execution counts remain historical; T30 evidence and requested verification counts are recorded in TASKS.md. No seed, environment access, Git mutation or story reopening.

T30 verification: API requested suites **25 files, 745 passed**; client requested suites **39 files, 768 passed**, all `--no-cache`; then `npm run check` and `git diff --check` exited 0. Full milestone gates remain reviewer-owned.
