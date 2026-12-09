---
title: M-TPL-03-cross-market-compliance — Licence per market, Export checks, Assistant card
type: milestone
tags: [orion, milestone, tpl, compliance]
updated: 2026-12-09
---

# M-TPL-03-cross-market-compliance — Licence per market, Export checks, Assistant card

> **Epic:** [EPIC-TPL-01](../EPIC.md)
> **Feature:** F-TPL-05
> **Status:** 🔲 Not Started
> **Target date:** TBD

---

## Goal

An agent's licence number shows only on listings in the market it belongs to, and the product catches a missing or wrong-market number at the two moments that matter — opening the listing and exporting it — without blocking work or spending credits.

---

## Stories in this Milestone

| Order | Story | Title | Size | Blocked By | Status | PR |
|:-----:|-------|-------|:----:|------------|:------:|:--:|
| 1 | [US-TPL-008](../stories/US-TPL-008/STORY.md) | Licence numbers per market | M | US-TPL-005, US-TPL-007 | 🔲 | — |
| 2 | [US-TPL-009](../stories/US-TPL-009/STORY.md) | Market compliance checks in Export review | S | US-TPL-008 | 🔲 | — |
| 3 | [US-TPL-010](../stories/US-TPL-010/STORY.md) | Assistant card for cross-market licences | M | US-TPL-009 | 🔲 | — |

---

## Acceptance (Milestone Done When…)

- [ ] Indian agent (RERA saved), Dubai listing, no DLD number: the poster shows no licence line; the Assistant card appears on first open; Export shows the "Add your DLD Permit number" warning and still downloads
- [ ] Same agent types their RERA number onto the Dubai poster by hand: Export shows "This shows your India RERA number on a UAE listing" with a fix
- [ ] Adding the DLD number from the card puts "DLD Permit …" on the poster and clears both warnings
- [ ] No licence number appears in `AssistantRun` rows, logs or model requests
- [ ] All stories above ✅ Done · Gates 1, 2, 4 green

---

## Notes / Blockers

- `compliance.required` per market and any number-format patterns need the owner's confirmation (US-TPL-002 / US-TPL-009 AC4). Defaults: required for IN and AE only; no patterns.
- US-KIT-006 must reuse `licenses` and `reviewV3Compliance()` instead of building its own compliance store.

---

*Milestone created: 2026-12-09*
