---
title: Tasks — US-EDIT-063
type: tasks
tags: [orion, ai-assistant, credits, charging]
updated: 2026-12-14
---

# Tasks — US-EDIT-063

> **Story:** [US-EDIT-063](./STORY.md) · **Branch:** `feat/edit/us-edit-063-backdrop-charge` · **PR:** #_____
> **PR scope:** Price backdrop runs at `background-image` (5 credits) through the existing reserve → ledger → charge-on-success path; expose `creditsCharged` for the receipt.

## Four-Pillars Pre-flight

- [ ] **Brain** — STORY.md ACs; ADR-006 rules 3, 6, 7, 9; `shared/credits.ts`.
- [ ] **Muscle** — US-EDIT-062 merged into the milestone branch; backdrop request works locally with image generation mocked.
- [ ] **Map** — `generations.service.ts` (credit check + release), `ai-orchestrator.service.ts` (ledger + charge ~580-615), `credits.service.ts`, `getVariations`.
- [ ] **Env** — `npm run dev`; no real provider key needed.

## Tasks

### T1 — Price at start
- [ ] Backdrop requests reserve `CREDIT_COSTS['background-image']`; reject HD/Ultra on backdrop; non-backdrop pricing unchanged.
**Effort:** S
### T2 — Ledger and charge
- [ ] Carry the action (`background-image`) to the orchestrator's ledger/charge step; charge only on `ok`; one row and one charge per request id.
**Effort:** S
### T3 — Receipt field
- [ ] `getVariations` returns `creditsCharged` for completed backdrop runs.
**Effort:** XS
### T4 — Verify
- [ ] TC-EDIT-063-01…07; payments unit tests.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/infographics/services/generations.service.ts` | T1, T3 | edit |
| `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` | T2 | edit |
| `api/src/modules/infographics/dto/generate-from-chat.dto.ts` | T1 | edit |
| `api/tests/infographics/backdrop-charge.spec.ts` | T4 | new |

## Test Commands

```bash
npm run check && npm run test:unit
npm run test:payments:unit
cd api && npx vitest run tests/infographics/backdrop-charge.spec.ts --reporter=verbose
```

## Anti-patterns for this story

- **Do not hard-code 5.** Read `CREDIT_COSTS['background-image']`.
- **Do not charge on start.** Reserve at start, charge only on a successful outcome (ADR-006 rule 7).
- **Do not touch AI design or regenerate pricing.** TC-04 guards it.

*Tasks created: 2026-12-14*
