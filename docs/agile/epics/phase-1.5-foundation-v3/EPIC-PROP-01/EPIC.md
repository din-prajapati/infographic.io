---
title: EPIC-PROP-01 — Property & Brand Foundation
type: epic
tags: [orion, epic, prop, phase-1.5]
updated: 2026-10-29
---

# EPIC-PROP-01 — Property & Brand Foundation

> **Phase:** Phase 1.5 — Property Foundation & V3 Editor
> **Status:** 🔲 Not Started — drafted 2026-10-29
> **Owner:** Dinesh
> **Decision:** [ADR-003](../../../decisions/ADR-003-phase-1-close-and-phase-1.5.md)

---

## Goal

**Outcome:** A listing is entered once — as a saved **Property** with structured price and listing intent — and the agent's
identity is saved once as a **Brand profile**. Every design points at them, and every text element knows which fact it shows.

**Why now:** Every later layer depends on it. A Campaign belongs to a Property; a Kit is a set of proven Templates applied to a
Property and a Brand profile; an AI campaign agent fills assets from them. Today the listing facts are stored *inside each
design* (US-EDIT-018), so two designs for the same flat hold two copies, and the agent re-enters contact details per design.

**Success metric:** Two designs created for one Property show the same price after either is edited; an agent sets up their
brand once and it appears on every new design; a rental listing reads "FOR RENT · ₹50,000 / month" on the canvas and in the
generated poster.

---

## Root Cause / Pre-Story Analysis

- **Observed problem:** facts live per design; price is a free-text string with no sale/rent intent or period; contact details
  are typed per design; element-to-fact links are inferred from a slot tag, with no way to see, detach or reconnect them.
- **Underlying cause:** M-EDIT-05 made the *stores* the single source of truth for one open design, but there is no persisted
  entity above the design.
- **Constraints:** existing designs (with and without an embedded `listing`) must keep opening; Prisma migrations run as the
  Railway `preDeployCommand` (US-DEPLOY-004); the extractor (`POST /extractions`) already returns `listingType` and a numeric price.
- **What success looks like:** the hierarchy in [the phase README](../README.md#target-hierarchy) has its first two levels — Property and
  Brand — as real records.

---

## Milestones

| Milestone | Scope | Status |
|-----------|-------|:------:|
| [M-PROP-01-property-record](milestones/M-PROP-01-property-record.md) | Property as a saved record · structured price + listing intent · Auto-Fill from a message | 🔲 |
| [M-PROP-02-brand-profile](milestones/M-PROP-02-brand-profile.md) | Brand/agent profile saved once · onboarding screens · brand layers on the canvas | 🔲 |
| [M-PROP-03-template-contract](milestones/M-PROP-03-template-contract.md) | Element binding types (field / compound / independent) · template version + proven flag | 🔲 |

---

## Stories in this Epic

| # | Story | Title | Milestone | Size | Status |
|:-:|-------|-------|-----------|:----:|:------:|
| 1 | [US-PROP-001](stories/US-PROP-001/STORY.md) | Property as a saved record (backend) | M-PROP-01 | M | 🔲 |
| 1b | [US-PROP-006](stories/US-PROP-006/STORY.md) | Property as a saved record (client) — *split from US-PROP-001 on 2026-10-29* | M-PROP-01 | M | 🔲 |
| 2 | [US-PROP-002](stories/US-PROP-002/STORY.md) | Structured price: parser, schema and generation | M-PROP-01 | M | 🔲 |
| 2b | [US-PROP-007](stories/US-PROP-007/STORY.md) | Listing intent and price in the editor — *split from US-PROP-002 on 2026-10-30* | M-PROP-01 | M | 🔲 |
| 3 | [US-PROP-003](stories/US-PROP-003/STORY.md) | Auto-Fill from a listing message, with review | M-PROP-01 | M | 🔲 |
| 4 | [US-AI-028](stories/US-AI-028/STORY.md) | Saved agent profile — the one profile endpoint — *moved from EPIC-AI-05* | M-PROP-02 | S | 🔲 |
| 5 | [US-LAUNCH-016](stories/US-LAUNCH-016/STORY.md) | Post-signup onboarding — Screen 1 required profile — *moved from EPIC-LAUNCH-01* | M-PROP-02 | M | 🔲 |
| 6 | [US-LAUNCH-017](stories/US-LAUNCH-017/STORY.md) | Onboarding brand kit — Screen 2 — *moved from EPIC-LAUNCH-01* | M-PROP-02 | M | 🔲 |
| 7 | [US-EDIT-006](stories/US-EDIT-006/STORY.md) | Brand layers from existing data — logo + licence — *moved from EPIC-EDIT-03* | M-PROP-02 | M | 🔲 |
| 8 | [US-EDIT-007](stories/US-EDIT-007/STORY.md) | Agent headshot + QR code — *moved from EPIC-EDIT-03* | M-PROP-02 | M | 🔲 |
| 9 | [US-PROP-004](stories/US-PROP-004/STORY.md) | Element binding types on the template contract | M-PROP-03 | M | 🔲 |
| 10 | [US-PROP-005](stories/US-PROP-005/STORY.md) | Template version and proven flag | M-PROP-03 | S | 🔲 |

---

## Out of Scope (this epic)

- A Campaign record, campaign kits, the AI campaign agent — Phase 2 and later, built on top of this epic.
- Team roles and shared brand profiles across an agency — EPIC-ORG-01 (Phase 3).
- Market profiles beyond India's currency and units — EPIC-MKT-01 (backlog).

---

## Implementation Update

### 2026-10-30 — US-PROP-002 scoped implementation; persistence scope blocker
- Codex QA/test/code roles implemented parser, four nullable schema fields and DTO/store fields, generation intent, prompt/printed intent and both senders. Targeted 137/137 green; API TypeScript exit 0. Full Gate 1 confirmed: `npm run check` exit 0; `npm run test:unit` exit 0 (919 backend passes; 375 client passes / 1 existing skip).
- Additive shared-dev/staging migration `20261030135830_prop_price_fields` applied (exit 0), without drift/reset; Prisma client regenerated. Pre-migration counts: 191 designs, zero Property rows, zero linked designs.
- Internal review found that PropertiesService's explicit persistence allowlist excludes the new fields. That service is outside the approved scope: no edit made, scope approval pending. Local HTTP confirmed POST/PUT each reject nine invalid/null payloads with 400 and accept valid bodies with 201/200, but GET/direct DB persistence failed; HTTP verification exit 1 (BLOCKED). Scoped account/Property/org cleanup passed; final counts 191 designs, zero Properties, zero linked designs. Story remains blocked and unclosed; successful persistence and manual generation checks remain pending.
- Independent Opus review, production/BL-50 checks, staging E2E, PR merge and closeout remain pending. No production operation performed.

*Epic created: 2026-10-29*

### 2026-10-30 - US-PROP-002 T8 persistence follow-up approved and verified
- Product owner approved PropertiesService and its existing spec. Four explicit allowlist keys now persist structured price on create/update; six independent persistence tests and three generation-service contract tests added within approved scope.
- Final Gate 1 exits 0: type checks, 928 backend and 375 client tests passed (one existing client skip). Live local HTTP/DB create/update/get/omission/zero verification and scoped cleanup passed; 191 designs, zero Properties, zero linked designs remain. Applied migration and curated seeds untouched.
- Independent Opus APPROVE and security PASS; see US-PROP-002/OPUS-REVIEW-T8.md. Historical blocker above is resolved. Browser sender/legacy request checks, CI, staging verification/BL-50 and merge/closeout remain pending; story is not Done.

### 2026-10-31 - US-PROP-002 T7 browser sender evidence
- Opus/Claude in Chrome confirmed both actual senders include rent/month when set and omit undefined fields. Real pre-002 captures match legacy bodies exactly, 227 / 250 bytes; root independently verified equality. All seven story ACs now checked locally; Opus/security approval retained.
- Gate 1 rerun passed (928 backend, 375 client, one existing skip). Dark desktop checked; light inspected with contrast findings; genuine 375px viewport remains blocked. Full Gate 2/3, CI, staging/BL-50 and merge/closeout remain pending. Current build restored, no paid calls/writes/saves or source changes. See US-PROP-002/BROWSER-VERIFICATION.md.
