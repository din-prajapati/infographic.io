---
title: Story Card — US-EDIT-052
type: story
tags: [orion, story, phase-1.5, templates, data]
updated: 2026-12-07
---

# Story Card — US-EDIT-052 — Curated listing templates show Sale/rent and listing status (BL-58)

> **Status:** ✅ Done — merged to the milestone in [PR #96](https://github.com/din-prajapati/infographic.io/pull/96), to `main` in [PR #110](https://github.com/din-prajapati/infographic.io/pull/110) on 2026-12-03 (reconciled 2026-12-07).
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

- [x] **AC1 [happy-path]:** Every curated template in `PREMIUM_CANVAS_TEMPLATES` that presents a single listing gets one text element bound to `property.intent` and one bound to `property.status` (the market-report template is excluded and named in the PR). Both are inside the artboard and do not overlap existing text boxes at their default sizes.
- [x] **AC2 [happy-path]:** With a listing applied, the intent element renders `FOR SALE` or `FOR RENT` (existing `resolveSlot`), and the status element renders the listing's status text; an empty status renders nothing visible.
- [x] **AC3 [contract]:** The data file's `version` stays at its create-time value (1) and `proven` is unchanged; `seed-premium-templates.ts --refresh` bumps each stored row to `previousVersion + 1` (US-PROP-005 mechanism, `seed-premium-templates.ts:347-348`). *(Clarified 2026-12-01.)*
- [x] **AC4 [regression]:** `property.price`, contact and photo bindings on every template are unchanged (snapshot of bound slots before/after, only the two new slots added).
- [x] **AC5 [error-path]:** With no listing applied, the new elements never print placeholder text: status defaults to empty and intent to `FOR SALE`, so an export made before Apply shows no `[Status]`/`[Intent]` brackets.

---

## Out of Scope

- New templates or redesigned layouts
- Running the refresh on staging/production (an operator step listed in the runbook, after merge)
- Thumbnail regeneration beyond what `update-template-images.ts` already does

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-052-template-intent-status` · **PR:** #96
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


## Implementation Update (log)

### 2026-12-01

- Added one intent and one initially empty status text element to each of the four listing templates, using layout-specific space without moving existing elements. Excluded `premium-market-report` (Market Report ? Email Header); its content and version are unchanged.
- ~~Increased the four listing seed versions from 1 to 2~~ — **reverted by the orchestrator:** the refresh already bumps stored rows, and the data bump broke 5 US-PROP-005 tests (`tests/canvas/template-version-proven.spec.ts`). Data stays at version 1; the added AC3 test now pins that. All `proven` flags stay true. The existing refresh path increments each stored row's previous version by one and copies these canvas elements.
- Preserved every existing element/binding and existing test assertion. Added Apply tests for sale/rent and Just listed/Open house/Sold/empty status, including clearing a previous status, plus seed version/proven assertions. AC2 implementation follows the existing `createListingSnapshot` ? `applyListingSnapshot` ? `resolveSlot` path; its checkbox remains pending execution of the new runtime tests.
- Independent Node assertions on the data (type annotations stripped in memory only): `5 templates passed; 0 failed (slots, geometry, versions, proven).` This is supplemental validation, not a Vitest or TypeScript gate pass.
- TC-04 / seed refresh dry-run not run: script requires DATABASE_URL and includes root .env loading, conflicting with this task's no-database/no-.env constraints. No staging/production refresh performed. T2 remains pending; review/merge DoD remains unchecked.
- Gates 2–4 not triggered: seed data and unit tests only; no components, CSS, critical user flow, backend modules, controllers, services, schema or middleware changed. Working tree only; no commit, push, PR, ORION state writes or parent-document edits, per the explicit scope.
- **Orchestrator gate run (2026-12-01, packages linked):** `npx vitest run tests/templates tests/canvas/template-version-proven.spec.ts` → 76 passed · `npm run check` → exit 0 · backend unit → 994 passed · client unit → 980 passed, 1 skipped (plus the pre-existing BL-61 flake, unrelated). The earlier failed runs were the Codex worktree having no `node_modules` (runner bug, fixed in PR #94).
- Review (Opus): Approve; non-blocking design notes — long statuses may overflow the narrow MLS/square boxes, `#0ca0eb` intent text is ~2.6–2.9:1 contrast, the flyer could print "Open house" twice. Left for the owner as template-design decisions.

- 2026-12-07 — Reconciled: merged in PR #96 (milestone branch) and PR #110 (`main`, 2026-12-03).
