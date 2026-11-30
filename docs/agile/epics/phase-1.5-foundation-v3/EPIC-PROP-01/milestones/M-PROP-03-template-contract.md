---
title: M-PROP-03-template-contract — Template contract
type: milestone
tags: [orion, milestone, phase-1.5]
updated: 2026-10-29
---

# M-PROP-03-template-contract — Template contract

> **Epic:** [EPIC-PROP-01](../EPIC.md)
> **Status:** 🟡 1/2 Done — US-PROP-004 merged and closed (PR #91, 2026-11-30); US-PROP-005 merged but open until the seed `--refresh` proves AC2/AC3 on staging.
> **Target date:** TBD (Phase 1.5 sequence — see the [phase README](../../README.md))

---

## Reconciled integration scope — 2026-11-13

**Sequence:** US-PROP-004 → US-EDIT-020.

US-PROP-004 now owns V3 pending/applied bindings, snapshot migration, customization, atomic Apply/Undo. Existing seed bindings are read, not bulk reauthored. US-PROP-005 proven-template/version expansion remains deferred and does not block reusable-template integration.

The reconciled story cards supersede conflicting historical acceptance/dependency notes below for this delivery. Historical rows are retained for traceability, not as claims of completion. Done requires actual scoped AC evidence and gates; deferred siblings do not become Done.

## Goal

Every text element carries an explicit link type, and templates carry a version and a proven mark — the contract kits will be built on.

---

## Stories in this Milestone

| Order | Story | Title | Size | Blocked By | Status | PR |
|:-----:|-------|-------|:----:|------------|:------:|:--:|
| 1 | [US-PROP-004](../stories/US-PROP-004/STORY.md) | Element binding types on the template contract | M | — | ✅ Done | #91 |
| 1 | [US-PROP-005](../stories/US-PROP-005/STORY.md) | Template version and proven flag | S | — | 🟡 Merged; AC2/AC3 await staging seed refresh | #91 |

---

## Acceptance (Milestone Done When…)

- [ ] Every curated template element has an explicit binding
- [ ] The API stores, returns and keeps (across re-saves) the template a design came from; the client starts sending it in US-EDIT-022
- [ ] All stories above have status ✅ Done
- [ ] Verification gates pass for affected domains

---

## Notes / Blockers

- US-PROP-004 is a prerequisite of the linking UI (US-EDIT-020); US-PROP-005 of the Look picker (US-EDIT-022).
- **Shared files with M-PROP-01:**
  - US-PROP-005 changes `DesignsService.save()` and `create-design.dto.ts`, the same function and DTO US-PROP-001 changes (the cross-org `propertyId` guard). **Start US-PROP-005 after US-PROP-001 merges.**
  - US-PROP-004 only *adds* exports to `listingBindings.ts` (US-PROP-007 and US-PROP-003 edit existing functions there). It can run in parallel; whichever merges second rebases.
- Within this milestone, US-PROP-004 and US-PROP-005 share only `api/scripts/data/premium-templates.data.ts` — merge one, rebase the other.

---

*Milestone created: 2026-10-29*


## Current reconciliation — 2026-11-14

2026-11-14 — reconciled from committed Opus baseline3e95a40; implementation present, release hardening/review and UI/font acceptance in progress; not merged Done. Current source and story evidence supersede older status summaries above, including the historical US-EDIT-027 AC4 gap (its card records8/8 implementation ACs). Release-specific template navigation repair remains separately tracked. See docs/research/2026-11-14-V3-RELEASE-HARDENING.md. No formal milestone closure.
