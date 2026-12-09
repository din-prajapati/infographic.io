---
title: Story Card — US-TPL-005
type: story
tags: [orion, story, tpl, locale, compliance]
updated: 2026-12-09
---

# Story Card — US-TPL-005 — Market wording, registration label and missing-number warning

> **Status:** 🔲 Not Started
> **Feature:** F-TPL-03 — Market-aware templates
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-02-market-content](../../milestones/M-TPL-02-market-content.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** —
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

- [ ] **AC1 [happy-path]:** The value is the listing's single `agent.license` (unchanged). The `agent.rera` slot's label comes from `MARKETS[designMarket(listing)].compliance.idLabel`: today's hard-coded `"RERA {}"` format in the seeded templates becomes `"{label} {}"` resolved at bind time in `client/src/lib/listingBindings.ts` — IN "RERA 123…", US "MLS# 123…", GB "EPC …", AE "DLD Permit …".
- [ ] **AC2 [null-input]:** When the market's `idLabel` is empty (EU) or the agent's licence is empty, the whole line is hidden — no dangling label (the existing rule in `listingBindings.ts`).
- [ ] **AC3 [happy-path]:** `property.intent` text uses `MARKETS[market].listingWords` (`client/src/lib/v3ListingWorkflow.ts`): sale/rent words and the rent period ("/ month", "/ year" for AE annual rent, "pcm" for GB).
- [ ] **AC4 [happy-path]:** Price, area and rooms on templates already go through `formatPriceForLocale` / `formatAreaForLocale` / `formatRoomsForLocale`; the market's locale is passed in, so a GB template reads "£750K · 3 BED · 1,200 sq ft" and an EU one "€450K · 3 BED · 110 m²".
- [ ] **AC5 [regression]:** Designs saved before this story keep their text exactly (no re-binding on open); only new binds and explicit "apply facts" use the market wording. `npm run test:unit` listingBindings specs pass with new market cases.
- [ ] **AC6 [edge-case]:** Export warning, never blocking: when the listing's market has `compliance.required` (IN, AE by default) and the listing has no `agent.license`, `V3ExportReview.tsx` shows one amber line — "This is a {Country} listing. Add your {idLabel} number — agents usually show it on listing marketing." with "Add in Listing panel" — in a separate advisories list from `reviewV3Export()` findings. Download stays enabled; the Assistant's "Fix N things" count is unchanged.
- [ ] **AC7 [happy-path]:** The V3 Listing panel's licence field label shows the listing's country and label — "Registration / licence — UAE · DLD Permit" — so a number typed for another country is visible before export (mitigation while US-TPL-008/009 are on hold). Countries with no label show "Registration / licence (optional)".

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
| TC-TPL-005-01 | Unit | P0 | Bind agent licence 'A123' in AE → "DLD Permit A123" | 🔲 | |
| TC-TPL-005-02 | Unit | P0 | EU market → licence line hidden | 🔲 | |
| TC-TPL-005-03 | Unit | P0 | GB rent 2500 → "TO LET · £2,500 pcm" (exact wording per MARKETS.GB) | 🔲 | |
| TC-TPL-005-04 | Unit | P1 | Saved design opened after market change → text unchanged | 🔲 | |
| TC-TPL-005-05 | Unit | P0 | reviewV3Advisories: AE listing, no licence → one missing-number advisory; download not blocked | 🔲 | |
| TC-TPL-005-06 | Unit | P1 | EU listing, no licence → no advisory; IN listing with licence → none | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · tests recorded · Gates 1, 2 pass
- [ ] US-KIT-006 updated to reference this slot
- [ ] PR merged · [TASKS.md](./TASKS.md) checked · status ✅ Done
