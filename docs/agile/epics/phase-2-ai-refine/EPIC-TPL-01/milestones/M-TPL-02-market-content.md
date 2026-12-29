---
title: M-TPL-02-market-content — Market wording, compliance and WhatsApp templates
type: milestone
tags: [orion, milestone, tpl]
updated: 2026-12-29
---

# M-TPL-02-market-content — Market wording, compliance and WhatsApp templates

> **Epic:** [EPIC-TPL-01](../EPIC.md)
> **Feature:** F-TPL-03, F-TPL-04
> **Status:** ✅ Done — merged to `main` in #123 (2026-12-15) and #136 (2026-12-29); 3/3 stories complete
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
| 2 | [US-TPL-011](../stories/US-TPL-011/STORY.md) | 4:5 and rental versions of the curated layouts | M | US-EDIT-074 (merged) | ✅ | [#136](https://github.com/din-prajapati/infographic.io/pull/136) |

---

## Acceptance (Milestone Done When…)

- [ ] Opening any curated template with market IN shows "₹", Indian digit grouping, "BHK", sq ft and the "RERA" label slot; GB shows "£", "bed", no licence label (line hidden); AE "AED", "DLD Permit"; US "$", "Lic. #"; EU "€", m²
- [x] `whatsapp-post` and `whatsapp-status` each resolve to ≥1 curated template for every market
- [x] All stories above have status ✅ Done
- [x] Gate 1 green (e5dedc70, rebased on main) · Gate 2 visual checklist and Gate 3 E2E deferred by the owner on 2026-12-15 (E2E had run against the legacy editor; it will be redone later on V3)

---

## Notes / Blockers

- US-KIT-006 (compliance layer) consumes US-TPL-005's compliance slot; update US-KIT-006 when this milestone closes.
- EPIC-KIT-01 starts after this milestone.

---

*Milestone created: 2026-12-08*

D20 (owner decision 2026-12-14): GB has no agent licence label; US uses Lic. #. Both remain optional; literal saved formats are preserved.

## Expanded-scope closeout — 2026-12-29

- US-TPL-011 added and closed in PR #136: four portrait/rental layouts, transaction ranking, guarded idempotent local seed and plain-text viewing invitations. Four local browser cases pass and review screenshots are linked in the story.
- Expanded milestone complete at 3/3 stories. Earlier acceptance and owner deferral records above remain historical; this closeout does not claim a new verification of US-TPL-005/006.
- Staging/production seeding and production promotion remain owner operations.
