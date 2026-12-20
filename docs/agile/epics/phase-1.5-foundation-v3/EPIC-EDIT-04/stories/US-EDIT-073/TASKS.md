---
title: Tasks — US-EDIT-073
type: tasks
tags: [orion, ai, generation, hotfix]
updated: 2026-12-16
---

# Tasks — US-EDIT-073

> **Story:** [STORY.md](./STORY.md)
> **Branch:** `hotfix/edit/generated-image-processing`
> **Base / PR target:** `feat/edit/m-15-ai-design-without-photo`
> **PR:** #_____ — package a focused repair into M-EDIT-15 after verification.

## Four Pillars Pre-flight

- [x] **Brain** — AC1–AC5 and exclusions written; failure evidence in `docs/testing/reports/2026-12-tc-edit-068-09/ATTEMPT-2.md`.
- [x] **Muscle** — exact file map, coherent runtime task and gate commands below.
- [x] **Map** — existing [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd); runtime chain recorded in STORY.md.
- [x] **Env** — existing [ENV.yaml](../../ENV.yaml) and local development setup; new environment variables N/A. Mock-based tests require no DB/provider credentials or paid calls.
- [x] **Rules** — [scaffold.json](./scaffold.json) lists cross-cutting, backend, database and testing rules.

## PR Scope Summary

Bound image rehosting, preserve provider URL fallbacks, record provider spend before image handling, and charge once only for a delivered design.

## Task Breakdown

### T1 — Repair and regression-test the generation completion/accounting contract

- [x] Write the AC contract tests before implementation; reproduce the hung image path with fake timers.
- [x] Implement the shared bounded rehosting and configuration check for orchestrator and processor.
- [x] Preserve successful-image spend before rehosting and on partial provider failure; finalize accounting without duplicate charges.
- [x] Verify AC1–AC5 and all applicable gates; do not call a real provider.
- **ACs:** AC1–AC5.
- **Effort:** M (2–4 hours).
- **Commit:** `fix(edit): T1 bound image processing and preserve provider spend — US-EDIT-073`.

Runtime and regression tests form one coherent task/commit because the timeout and early-accounting change must ship together. Existing assertions are not weakened; fixture changes are allowed only to represent the explicitly changed accounting contract.

### T2 — Record verification and prepare the parent milestone repair

- [x] Record actual gate output, regression results, limitations and packaging status in HOTFIX.md.
- [x] Tick only proven ACs/test cases; update this task list and the parent epic/milestone repair entry.
- **Effort:** S (documentation/review preparation).
- **Commit:** `docs(edit): T2 record generation hotfix verification — US-EDIT-073`.

## Primary files touched / File-to-Task Mapping

Only these exact paths are permitted for this story; a new required path must be added before editing it.

| File | Task | ACs | Change |
|------|:----:|-----|--------|
| `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` | T1 | 1–5 | existing runtime orchestration/accounting |
| `api/src/modules/ai-generation/services/infographic.processor.ts` | T1 | 2–5 | legacy rehosting/accounting parity |
| `api/src/modules/ai-generation/services/generated-image-storage.ts` | T1 | 2, 5 | new shared bounded rehosting helper |
| `api/src/modules/ai-generation/services/generated-image-rescue.service.ts`, `api/src/modules/ai-generation/services/temporary-image-url.ts`, `api/src/modules/ai-generation/services/compose-cache-key.ts` | T3 | 6 | new (2026-12-20: background retry; cache key moved out of the orchestrator) |
| `api/src/modules/ai-generation/ai-generation.module.ts`, `api/src/modules/designs/services/designs.service.ts` | T3 | 6 | wiring; permanent link on save |
| `api/tests/ai-generation/generated-image-rescue.spec.ts`, `api/tests/designs/designs.service.spec.ts` | T3 | 6 | tests |
| `api/src/modules/storage/services/storage.service.ts` | T1 | 2, 5 | configuration check and optional abortSignal for upload |
| `api/tests/ai-generation/generation-resilience.spec.ts` | T1 | 1–5 | new mocked regression contracts |
| `api/tests/ai-generation/image-persistence.spec.ts` | T1 | 1, 2, 5 | fallback, sibling order and storage regression |
| `api/tests/ai-generation/usage-ledger-generation.spec.ts` | T1 | 1, 3, 4 | provider cost and terminal ledger regression |
| `api/tests/ai/metering-policy.spec.ts` | T1 | 1, 3, 4 | adapt old late-create fixtures to early receipt and final promotion; preserve cost values |
| `api/tests/storage/storage.service.spec.ts` | T1 | 2, 5 | configuration and SDK cancellation contract |
| `api/tests/usage/credits-charging.spec.ts` | T1 | 1, 4, 5 | only if early-accounting parity fixtures require adjustment |
| `api/src/modules/infographics/services/usage-limit.service.ts` | T1 | 4 | preserve zero creditsUsed in generation quota counts |
| `api/src/modules/infographics/services/usage-alert.service.ts` | T1 | 4 | omit cost-only receipts from usage alert counts |
| `api/src/modules/payments/services/usage-analytics.service.ts` | T1 | 4 | preserve zero creditsUsed in billing display counts |
| `api/tests/usage/generation-usage-counts.spec.ts` | T1 | 4 | new early-spend receipt count regressions |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-073/STORY.md` | T2 | all | acceptance evidence/status |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-073/TASKS.md` | T2 | all | task status/evidence |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-073/scaffold.json` | T2 | all | rules scope |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/EPIC.md` | T2 | all | repair row/update log |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/milestones/M-EDIT-15-ai-design-without-photo.md` | T2 | all | repair row/package requirements |
| `PROJECT_CONTEXT.yaml` | T2 | all | story counter only |
| `docs/testing/reports/2026-12-tc-edit-068-09/HOTFIX.md` | T2 | all | new verification/packaging evidence |

## Exact Test Commands

Gate 1, mandatory before committing:

```bash
npm run check
npm run test:unit
```

Scoped backend regression (run from `api/`; Windows uses `npx.cmd`):

```bash
npx vitest run tests/ai-generation/generation-resilience.spec.ts tests/ai-generation/image-persistence.spec.ts tests/ai-generation/usage-ledger-generation.spec.ts tests/storage/storage.service.spec.ts tests/usage/credits-charging.spec.ts --reporter=dot
```

Gate 4: start existing local dev safely, verify `GET http://localhost:3001/api/v1/health` and `GET http://localhost:5000/api/v1/health`, plus the module tests above. No schema migration, so DB migration/integration checks are N/A. Record any inability to perform smoke accurately.

Gates 2/3: N/A for this backend-only repair; no frontend/CSS/UI change. The paid full browser TC-09 remains failed/unverified and requires a separately authorized future run.

## Task Checklist

- [x] T1 implementation and contract regressions verified.
- [x] T2 evidence and parent tracking updated.
- [x] Gate 1 passes.
- [x] Gate 4 backend smoke and scoped regressions pass.
- [x] AC checkboxes and test findings match actual evidence.
- [x] Parent milestone repair PR text prepared in HOTFIX.md after gates (not opened).
- [ ] Independent review and parent milestone merge complete (not implied by implementation).

## Anti-patterns

- Do not implement a timeout that only stops awaiting while leaving the fetch/SDK request uncancelled.
- Do not drop successful sibling images when one rehost fails or leave a late completion able to mutate the design after fallback.
- Do not zero provider spend because the customer receives no design, or charge customer credits when provider cost is first recorded.
- Do not update/delete the append-only UsageLedger or add a second charge/cost row to work around idempotency.
- Do not run another paid generation, repair prior test DB rows, deploy, or merge into main.

*Tasks created: 2026-12-16*
