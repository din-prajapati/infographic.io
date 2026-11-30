---
title: M-PROP-01-property-record — Property record and structured listing
type: milestone
tags: [orion, milestone, phase-1.5]
updated: 2026-10-29
---

# M-PROP-01-property-record — Property record and structured listing

> **Epic:** [EPIC-PROP-01](../EPIC.md)
> **Status:** ✅ **Done — closed 2026-11-30.** 5/5 stories merged in PR #91 (`main` @ `cfd6f7c`, 2026-11-30); on staging, production promotion pending (BL-57); post-merge acceptance sweep BL-56.
> **Target date:** TBD (Phase 1.5 sequence — see the [phase README](../../README.md))

---

## Reconciled integration scope — 2026-11-13

**Sequence:** US-PROP-002 → US-PROP-001 → US-EDIT-025 (in EDIT epic).

The active contracts are US-PROP-002 shared structured global listing/pricing/reviewed import and US-PROP-001 authenticated persistence. Historical US-PROP-003/006/007 overlap is superseded per explicit story notes; do not execute independently. No AI-generated poster/pricing change is required. Property changes remain pending in each Design until Apply.

The reconciled story cards supersede conflicting historical acceptance/dependency notes below for this delivery. Historical rows are retained for traceability, not as claims of completion. Done requires actual scoped AC evidence and gates; deferred siblings do not become Done.

## Goal

A listing is a saved Property with structured price and Sale/Rent intent, filled by typing or by pasting a message and reviewing what was found.

---

## Stories in this Milestone

| Order | Story | Title | Size | Blocked By | Status | PR |
|:-----:|-------|-------|:----:|------------|:------:|:--:|
| 1 | [US-PROP-001](../stories/US-PROP-001/STORY.md) | Property as a saved record (backend) | M | — | ✅ Done | #91 |
| 3 | [US-PROP-006](../stories/US-PROP-006/STORY.md) | Property as a saved record (client) | M | US-PROP-001, US-PROP-002 | ✅ Done | #91 |
| 2 | [US-PROP-002](../stories/US-PROP-002/STORY.md) | Structured price: parser, schema and generation | M | US-PROP-001 | ✅ Done | #91 |
| 3 | [US-PROP-007](../stories/US-PROP-007/STORY.md) | Listing intent and price in the editor — *split from US-PROP-002 on 2026-10-30* | M | US-PROP-002 | ✅ Done | #91 |
| 4 | [US-PROP-003](../stories/US-PROP-003/STORY.md) | Auto-Fill from a listing message, with review | M | US-PROP-002, US-PROP-007 | ✅ Done | #91 |

---

## Acceptance (Milestone Done When…)

- [ ] Two designs on one Property show the same facts
- [ ] A rental shows FOR RENT and its period on canvas and in a generated poster
- [ ] A pasted message fills only the facts the agent ticks
- [ ] All stories above have status ✅ Done
- [ ] Verification gates pass for affected domains

---

## Notes / Blockers

- Order: US-PROP-001 → US-PROP-002 → (US-PROP-006 ∥ US-PROP-007) → US-PROP-003. US-PROP-006 waits for 002 so its payload whitelist includes the price fields; 006 and 007 share no files. US-PROP-003 needs both 002 and 007.
- US-PROP-001 and US-PROP-002 each add a Prisma migration (in that order); US-PROP-001 — runs as the Railway `preDeployCommand`; staging DB is the dev DB (BL-37).

---

*Milestone created: 2026-10-29*


## Current reconciliation — 2026-11-14

2026-11-14 — reconciled from committed Opus baseline3e95a40; implementation present, release hardening/review and UI/font acceptance in progress; not merged Done. Current source and story evidence supersede older status summaries above, including the historical US-EDIT-027 AC4 gap (its card records8/8 implementation ACs). Release-specific template navigation repair remains separately tracked. See docs/research/2026-11-14-V3-RELEASE-HARDENING.md. No formal milestone closure.
