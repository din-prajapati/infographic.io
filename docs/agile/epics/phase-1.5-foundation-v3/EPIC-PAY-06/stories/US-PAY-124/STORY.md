---
title: Story Card — US-PAY-124
type: story
tags: [orion, pay, spike, quality-tiers, ideogram, nano-banana, make-editable]
updated: 2026-12-08
---

# Story Card — US-PAY-124 (spike)

> **Status:** 🔲 Not Started
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** M-PAY-07-credits-pricing-switch *(planned)* — must finish before quality tiers go live
> **Linear:** —
> **Size:** S (one session, ~4h including generation waits)
> **Created:** 2026-12-08 | **Closed:** —

---

## Story

*As* the owner of Buildographic
*I want* Ideogram V4 Turbo and Nano Banana tested against V4 Default on 10–20 of our real posters
*So that* I know, with evidence, whether Standard can move to a cheaper model (restoring ~85% margin at full use)
without worse poster text or broken make editable — and which model Ultra should use.

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** A fixed test set of 15 real listings (at least 5 sale, 5 rent, 3 with a long headline or a
      price in lakh/crore, 2 with a non-Latin script) is generated on each candidate: V4 Default (control), V4 Turbo,
      Nano Banana, and Nano Banana Pro (Ultra candidate) — same prompts, same orientation, 3 options each.
- [ ] **AC2 [happy-path]:** Each poster is scored on a written rubric: headline spelled exactly, price and contact
      exactly right, text sharp at 100% zoom, layout usable without edits (pass / fail per item, plus a 1–5 overall).
- [ ] **AC3 [happy-path]:** Make editable (Ideogram Layerize) is run on one option per poster per model; record blocks
      detected, blocks mapped to fields, and whether the editable design is usable.
- [ ] **AC4 [happy-path]:** Actual provider cost per design and per editable design is recorded per model (from the
      usage ledger once US-PAY-118 is merged, else from provider invoices), with latency per design.
- [ ] **AC5 [happy-path]:** A findings note (`docs/agile/sessions/` or ADR-007 if it changes a decision) recommends
      the Standard model and the Ultra model, with the pass rates, costs and the resulting full-use margin per plan.
      The bar to move Standard off V4 Default: text pass rate within 5 points of V4 Default and make editable usable at
      the same rate.
- [ ] **AC6 [security]:** Test listings use sample or consented data only; no customer's listing, name or phone number
      is sent to a new provider without consent.

---

## Out of Scope

- Changing `quality-tiers.config.ts` (a follow-up change, only if the findings pass the bar)
- Wiring Nano Banana into the production pipeline (backlog B-17)
- The "background image + canvas text" architecture (backlog B-26)
- GPT-image and FLUX (ruled out on cost or text quality, EPIC-PAY-06 2026-12-08)

---

## Engineering / PR

- **Branch:** `spike/standard-model-poster-test` — never merges; findings go in the note or ADR
- **PR:** none
- **Primary files touched:** throwaway scripts on the spike branch only; the findings note on the milestone branch

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root.

Spike: US-PAY-124 — real-poster test of V4 Turbo and Nano Banana for Standard (and Nano Banana Pro for Ultra)

Generate the fixed 15-listing set on each candidate model, score every poster on the rubric, run make editable on one
option per poster, record cost and latency, and write a findings note with a recommendation.

Acceptance Criteria: see STORY.md AC1–AC6. Out of Scope: see STORY.md.

Rules:
- Spike branch only; never merge code. Real provider calls cost money: budget about $15 for the whole run.
- Sample or consented listing data only.
- Do not change quality-tiers.config.ts; recommend, don't switch.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PAY-124-01 | Manual | P0 | Given the 15-listing set, each candidate has 45 posters scored on the rubric | 🔲 | |
| TC-PAY-124-02 | Manual | P0 | Given one option per poster, make editable results are recorded per model | 🔲 | |
| TC-PAY-124-03 | Manual | P1 | Given the costs, the note shows full-use margin per plan for each Standard candidate | 🔲 | |

---

## Definition of Done

- [ ] All ACs checked ✅
- [ ] Findings note or ADR-007 written and linked from EPIC-PAY-06
- [ ] Decision recorded in EPIC-PAY-06 (Standard and Ultra models)
- [ ] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

---

*Story created: 2026-12-08*
