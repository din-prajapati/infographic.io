---
title: M-TPL-02-market-content — Market wording, compliance and WhatsApp templates
type: milestone
tags: [orion, milestone, tpl]
updated: 2026-12-09
---

# M-TPL-02-market-content — Market wording, compliance and WhatsApp templates

> **Epic:** [EPIC-TPL-01](../EPIC.md)
> **Feature:** F-TPL-03, F-TPL-04
> **Status:** 🚧 In Review — 2/2 stories done (2026-12-14); milestone review (Gates 2–4) next
> **Target date:** TBD

---

## Goal

A template opened for a market reads as locally written — price, area, rooms, listing badge and compliance label — and the WhatsApp formats a kit needs exist for every market.

---

## Stories in this Milestone

| Order | Story | Title | Size | Blocked By | Status | PR |
|:-----:|-------|-------|:----:|------------|:------:|:--:|
| 1 | [US-TPL-005](../stories/US-TPL-005/STORY.md) | Market wording, registration label and missing-number warning | M | US-TPL-004 | ✅ | — |
| 1 | [US-TPL-006](../stories/US-TPL-006/STORY.md) | WhatsApp Post and Status templates for every market | M | US-TPL-004 | ✅ | — |

---

## Acceptance (Milestone Done When…)

- [ ] Opening any curated template with market IN shows "₹", Indian digit grouping, "BHK", sq ft and the "RERA" label slot; GB shows "£", "bed", no licence label (line hidden); AE "AED", "DLD Permit"; US "$", "Lic. #"; EU "€", m²
- [ ] `whatsapp-post` and `whatsapp-status` each resolve to ≥1 curated template for every market
- [ ] All stories above have status ✅ Done
- [ ] Gate 1 green; Gate 2 visual checklist; Gate 3 E2E for the gallery filter

---

## Notes / Blockers

- US-KIT-006 (compliance layer) consumes US-TPL-005's compliance slot; update US-KIT-006 when this milestone closes.
- EPIC-KIT-01 starts after this milestone.

---

*Milestone created: 2026-12-08*

D20 (owner decision 2026-12-14): GB has no agent licence label; US uses Lic. #. Both remain optional; literal saved formats are preserved.
