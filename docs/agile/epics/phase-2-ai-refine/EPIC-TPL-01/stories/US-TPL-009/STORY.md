---
title: Story Card — US-TPL-009
type: story
tags: [orion, story, tpl, compliance, export]
updated: 2026-12-09
---

# Story Card — US-TPL-009 — Market compliance checks in Export review

> **Status:** ⏸ On hold (owner, 2026-12-09) — multi-market needs a brainstorm first; see [M-TPL-03](../../milestones/M-TPL-03-multi-market-on-hold.md). **Not for Codex.** Re-harden every AC before un-parking.
> **Feature:** F-TPL-05 — Cross-market compliance
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-03-multi-market-on-hold](../../milestones/M-TPL-03-multi-market-on-hold.md)
> **Linear:** LIN-XXX
> **Size:** S
> **Created:** 2026-12-09 | **Closed:** —
> **Blocked by:** US-TPL-008
> **Takes over:** US-TPL-005 AC6 (missing-number warning).
> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screen 6 (Review & export, three checks).

---

## Story

*As an* agent exporting a listing for another country
*I want* to be told when my licence number is missing or belongs to the wrong market
*So that* I don't publish my Indian RERA number labelled as a Dubai permit — a mistake I wouldn't notice myself

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `client/src/lib/v3ExportReview.ts` exports `reviewV3Compliance(doc, { market, licenses, markets })` returning `ExportAdvisory[]` (`{ code, severity: 'warning' | 'info', message, market, elementId?, fix?: 'add-licence' | 'swap-licence' | 'remove-line' }`). It is a separate list from `reviewV3Export()` findings, so advisories can never block download. Pure function, no network, no model call.
- [ ] **AC2 [happy-path]:** `missing-licence` (warning): `MARKETS[market].compliance.required` is true and `licenses[market]` is empty → "This is a {Market} listing. Add your {idLabel} number — agents usually show it on listing marketing." with fix `add-licence` ("Add for {Market} →").
- [ ] **AC3 [happy-path]:** `foreign-licence` (warning, listed first): any text element contains the saved number of **another** market (compare after trimming and collapsing spaces, case-insensitive, numbers of ≥ 4 characters only) → "This shows your {Other market} {other idLabel} number on a {Market} listing." with `elementId` and fix `swap-licence` when `licenses[market]` exists ("Use your {idLabel}"), else `remove-line` ("Remove this line").
- [ ] **AC4 [edge-case]:** `licence-format` (info): only when `MARKETS[market].compliance.pattern` is set and the saved number does not match → "{idLabel} numbers usually look like {example} — check yours." No pattern ships by default; patterns are added per market only after the owner confirms the format (no invented legal formats).
- [ ] **AC5 [happy-path]:** `V3ExportReview.tsx` shows advisories in a separate amber box under the pass/fail area (mockup screen 6) with each fix as a button; "Download PNG" stays enabled. The box shows "You can still download." `ExportCheckCard.tsx` lists the same advisories as "Suggestions" below its fixes; they do **not** count toward the "Fix N things" chip.
- [ ] **AC6 [null-input]:** Market `null`, or a market with no label (EU, CA), produces no advisories.
- [ ] **AC7 [regression]:** `exportRevision()` and the existing findings are unchanged; all `v3ExportReview` tests pass, with new cases for each advisory code.

---

## Out of Scope

- The Assistant card (US-TPL-010)
- Blocking export for compliance (never — "degrade, never block")
- Disclaimer text checks (US-KIT-006)

---

## Engineering / PR

- **Branch:** `feat/tpl/epic-tpl-01-market-templates`
- **PR:** #_____ (M-TPL-03 PR)
- **Primary files touched:**
  - `client/src/lib/v3ExportReview.ts` (+ `__tests__`)
  - `client/src/components/editor/v3/V3ExportReview.tsx`, `v3-export-review.css`
  - `client/src/components/editor/v3/assistant/ExportCheckCard.tsx`
  - `shared/locale.ts` — `compliance.pattern?` / `example?` fields (empty by default)

---

## AI Implementation Prompt

```
Story: US-TPL-009 — Market compliance checks in Export review.
Advisories are a NEW list beside reviewV3Export() findings; never merge them into findings (findings block).
Pure function; deterministic; no model call. Licence values never appear in logs or analytics.
Touch only listed files. Gates 1, 2, 3 (export dialog E2E if one exists).
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-TPL-009-01 | Unit | P0 | AE design, licenses {IN} → missing-licence | 🔲 | |
| TC-TPL-009-02 | Unit | P0 | AE design, canvas text "RERA PR/GJ/AHM/1234" = IN number → foreign-licence with elementId, fix remove-line | 🔲 | |
| TC-TPL-009-03 | Unit | P0 | Same with AE saved → fix swap-licence | 🔲 | |
| TC-TPL-009-04 | Unit | P1 | EU design → no advisories | 🔲 | |
| TC-TPL-009-05 | Unit | P1 | 3-char number never matches | 🔲 | |
| TC-TPL-009-06 | Manual | P0 | Advisory shown, Download PNG still enabled, chip count unchanged | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · tests recorded · Gates 1, 2 pass
- [ ] PR merged · [TASKS.md](./TASKS.md) checked · status ✅ Done
