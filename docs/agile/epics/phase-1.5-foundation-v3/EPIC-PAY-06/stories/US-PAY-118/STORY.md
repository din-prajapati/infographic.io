---
title: Story Card — US-PAY-118
type: story
tags: [orion, pay, usage-ledger, ai-generation, make-editable]
updated: 2026-12-08
---

# Story Card — US-PAY-118

> **Status:** ✅ Done (milestone branch) — awaiting the M-PAY-06 milestone PR
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-06-usage-ledger-fair-use](../../milestones/M-PAY-06-usage-ledger-fair-use.md)
> **Linear:** —
> **Size:** S
> **Created:** 2026-12-08 | **Closed:** 2026-12-08

---

## Story

*As* the owner of Buildographic
*I want* every AI design generation, regenerate and "make editable" call written to the usage ledger with its tier,
model and provider cost
*So that* the cost of the paid actions — the bulk of our spend — is measured in the same place as Assistant calls.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When an AI design generation completes in
      `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` (Step 4, next to the existing `UsageRecord`
      write), one ledger row is written with `source: 'generation'`, `actionId: 'ai-design'`, the tier, provider
      `ideogram`, the image model, `providerCalled: true`, `providerCostUsd` equal to the `costUsd` already computed,
      `credits: CREDIT_COSTS['ai-design']`, `infographicId`, and `idempotencyKey` = the infographic id.
- [x] **AC2 [happy-path]:** The same holds for the queue path in
      `api/src/modules/ai-generation/services/infographic.processor.ts`, so a generation writes one ledger row whichever
      path ran it.
- [x] **AC3 [happy-path]:** A regenerate (`generations.service.ts` regenerate path) writes a row with
      `actionId: 'regenerate-design'` and `credits: CREDIT_COSTS['regenerate-design']`.
- [x] **AC4 [happy-path]:** When make editable calls layerize via `layer-extraction.service.ts` (route in
      `generations.controller.ts`), one row is written with `source: 'make-editable'`, `actionId: 'make-editable'`,
      provider `ideogram`, model `layerize-text`, `credits: CREDIT_COSTS['make-editable']`, and
      `providerCostUsd: LAYERIZE_COST_PER_IMAGE` only when the provider returned a result (the existing billing rule),
      else 0 with `outcome: 'failed'`.
- [x] **AC5 [error-path]:** A generation that fails after the provider returned images records the cost spent with
      `outcome: 'failed'`; a generation that fails before any provider call records `providerCalled: false`, cost 0.
- [x] **AC6 [idempotency]:** A retried usage write for the same infographic (the existing 500 ms retry) leaves one
      ledger row.
- [x] **AC7 [error-path]:** A failing ledger write never fails the generation or make editable; it logs
      `usage_ledger_write_failed` with ids only. The existing `UsageRecord` write and quota counting are unchanged.
- [x] **AC8 [security]:** No generation ledger row or its log line contains the prompt or listing facts.

---

## Out of Scope

- Changing which model or how many images a generation uses (US-PAY-119)
- Removing or changing `UsageRecord` or `UsageLimitService` (M-PAY-07)
- Charging credits or refunds (M-PAY-07)
- Removing the existing prompt-text log line in `generations.controller.ts` (noted as a follow-up; not this story)

---

## Engineering / PR

- **Branch:** `feat/pay/m-06-usage-ledger-fair-use`
- **PR:** milestone PR
- **Primary files touched:**
  - `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` — ledger row next to the `UsageRecord` write
  - `api/src/modules/ai-generation/services/infographic.processor.ts` — ledger row on the queue path
  - `api/src/modules/infographics/services/generations.service.ts` — regenerate action id passed through (TBC)
  - `api/src/modules/ai-generation/services/layer-extraction.service.ts` or `generations.controller.ts` — make editable row (TBC: whichever owns the result)
  - `api/src/modules/ai-generation/ai-generation.module.ts`, `infographics.module.ts` — import `UsageModule` (TBC)
  - `api/tests/ai-generation/*.spec.ts`, `api/tests/infographics/*.spec.ts` — tests

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root.

Story: US-PAY-118 — Generations and make editable into the usage ledger

As the owner, I want every AI design, regenerate and make-editable call written to the usage ledger with tier, model
and cost, so that paid-action spend is measured next to Assistant calls.

Acceptance Criteria: see STORY.md AC1–AC8. Depends on US-PAY-117 (UsageLedgerService) and US-PAY-119 (tier).
Out of Scope: see STORY.md.
Primary files: see STORY.md — touch nothing else.

Rules:
- Use UsageLedgerService.record() from US-PAY-117; best effort, never fail the generation.
- Cost values come from the existing costUsd / LAYERIZE_COST_PER_IMAGE; do not invent new rates.
- Leave UsageRecord and quota counting exactly as they are.
- Run Gate 1 before declaring done.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PAY-118-01 | Unit | P0 | Given a completed orchestrated generation, then one ledger row has source `generation`, action `ai-design`, model, tier and cost = costUsd | ✅ | |
| TC-PAY-118-02 | Unit | P0 | Given make editable returns blocks, then one row has source `make-editable`, cost 0.09; given it returns null, cost 0 and outcome `failed` | ✅ | |
| TC-PAY-118-03 | Unit | P0 | Given the usage write is retried, then one ledger row exists | ✅ | |
| TC-PAY-118-04 | Unit | P1 | Given the ledger write throws, then the generation still completes and UsageRecord is still written | ✅ | |
| TC-PAY-118-05 | Unit | P1 | Given a regenerate, then the row has action `regenerate-design` | ✅ | |

---

## Definition of Done

- [x] All ACs checked ✅
- [x] All test cases run and recorded
- [x] Gate 1 passes
- [x] Gate 4 passes (backend)
- [x] [TASKS.md](./TASKS.md) task list fully checked
- [x] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

### 2026-12-08 — implemented on the milestone branch
- `ai-orchestrator.service.ts`: one ledger row per generation after the `UsageRecord` write (keyed on the infographic
  id, so the existing retry can't double it), with tier from `propertyData.qualityTier`, model, `costUsd` and
  `CREDIT_COSTS[action]`; a failure records `outcome: failed` with the cost already spent (only once images arrived).
  `composeDesignForEdit` records each layerize call: success keyed on the variation (the compose cache prevents a second
  paid call), failure keyed per attempt with cost 0. The ledger is a field, not a constructor parameter, so the six
  existing specs that build the orchestrator positionally are unchanged.
- `infographic.processor.ts`: the queue path writes the same row. `generations.service.ts`: regenerate passes
  `usageAction: 'regenerate-design'`.
- **Found, not changed (out of scope):** regenerate calls the orchestrator without `variations`, so it makes **1**
  image (the orchestrator's default) while a new design makes 3; and `generations.controller.ts` still logs the first
  80 characters of the prompt. Both noted for follow-up.
- `UsageRecord` and quota counting are unchanged. Gate 1 green (typecheck; 1,432 backend + 1,500 client unit tests).

---

*Story created: 2026-12-08*
