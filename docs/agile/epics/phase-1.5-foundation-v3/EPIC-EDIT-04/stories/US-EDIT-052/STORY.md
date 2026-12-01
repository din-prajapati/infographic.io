---
title: Story Card — US-EDIT-052
type: story
tags: [orion, story, phase-1.5, templates, data]
updated: 2026-12-01
---

# Story Card — US-EDIT-052 — Curated listing templates show Sale/rent and listing status (BL-58)

> **Status:** 🔲 Not Started — hardened 2026-12-01
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** S
> **Depends on:** none — can start on day 0
> **Author / reviewer:** Codex / Claude Opus
> **Created:** 2026-12-01 | **Closed:** —
> **Source:** [BACKLOG BL-58](../../../../../BACKLOG.md) · needed by US-EDIT-048 (Make a version writes `property.status`)

---

## Story

*As* an agent using a curated template
*I want* the poster to print FOR SALE / FOR RENT and my listing status (Just listed, Open house, Sold)
*So that* a buyer knows what is on offer, and the Assistant's versions have a place to show the status

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** Every curated template in `PREMIUM_CANVAS_TEMPLATES` that presents a single listing gets one text element bound to `property.intent` and one bound to `property.status` (the market-report template is excluded and named in the PR). Both are inside the artboard and do not overlap existing text boxes at their default sizes.
- [ ] **AC2 [happy-path]:** With a listing applied, the intent element renders `FOR SALE` or `FOR RENT` (existing `resolveSlot`), and the status element renders the listing's status text; an empty status renders nothing visible.
- [ ] **AC3 [contract]:** The data file's `version` stays at its create-time value (1) and `proven` is unchanged; `seed-premium-templates.ts --refresh` bumps each stored row to `previousVersion + 1` (US-PROP-005 mechanism, `seed-premium-templates.ts:347-348`). *(Clarified 2026-12-01.)*
- [ ] **AC4 [regression]:** `property.price`, contact and photo bindings on every template are unchanged (snapshot of bound slots before/after, only the two new slots added).
- [ ] **AC5 [error-path]:** With no listing applied, the new elements never print placeholder text: status defaults to empty and intent to `FOR SALE`, so an export made before Apply shows no `[Status]`/`[Intent]` brackets.

---

## Out of Scope

- New templates or redesigned layouts
- Running the refresh on staging/production (an operator step listed in the runbook, after merge)
- Thumbnail regeneration beyond what `update-template-images.ts` already does

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-052-template-intent-status` · **PR:** #_____
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-052 — curated templates gain property.intent + property.status text elements (BL-58)
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-052/.
VERIFIED CONTEXT (2026-12-01):
- Data: api/scripts/data/premium-templates.data.ts, PREMIUM_CANVAS_TEMPLATES (line 363); helpers text()/box()
  take { slot, weight, align, zIndex }. Today no template binds property.intent or property.status
  (slot counts verified 2026-12-01).
- Slots exist in the editor catalog: client/src/lib/v3ListingWorkflow.ts:12 ('property.intent' → FOR SALE /
  FOR RENT; 'property.status' → p.status).
- Template version/proven: US-PROP-005 (seed --refresh bumps version when data changes).
Rules: touch only mapped files; gates; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-052-01 | Unit | P0 | Every listing template has exactly one `property.intent` and one `property.status` element inside the artboard | 🔲 | |
| TC-EDIT-052-02 | Unit | P0 | Bound-slot snapshot: only the two new slots differ from `main` | 🔲 | |
| TC-EDIT-052-03 | Unit | P1 | New text boxes do not intersect existing text boxes | 🔲 | |
| TC-EDIT-052-05 | Unit | P0 | Default contents: every status element is `""`, every intent element is `FOR SALE`; no `[`…`]` placeholder | 🔲 | |
| TC-EDIT-052-04 | Manual | P1 | Local `seed --refresh --dry-run` reports the changed templates with a version bump | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 green · reviewed by Claude Opus · squash-merged into the milestone branch
- [ ] Runbook §5 lists the post-merge refresh for staging (and production at promotion)

---

*Story hardened: 2026-12-01*
