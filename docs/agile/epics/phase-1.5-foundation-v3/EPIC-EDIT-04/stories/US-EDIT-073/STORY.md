---
title: Story Card — US-EDIT-073
type: story
tags: [orion, story, phase-1.5, ai, generation, hotfix, metering]
updated: 2026-12-16
---

# Story Card — US-EDIT-073 — Bound generated-image processing and preserve provider spend

> **Status:** ✅ Done — merged to `main` in [PR #125](https://github.com/din-prajapati/infographic.io/pull/125) (2026-12-17); AC6 background save retry in [PR #127](https://github.com/din-prajapati/infographic.io/pull/127) (2026-12-28), verified live (a run repaired after restart, 2026-12-20).
> **Feature:** N/A — M-EDIT-15 repair
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-15-ai-design-without-photo](../../milestones/M-EDIT-15-ai-design-without-photo.md)
> **Linear:** N/A
> **Size:** M
> **Depends on:** existing US-EDIT-067 generation path and US-INFRA-002 rehosting
> **Created:** 2026-12-16 | **Closed:** —
> **Source:** owner request to fix TC-EDIT-068-09 findings; [additional paid attempt](../../../../../../testing/reports/2026-12-tc-edit-068-09/ATTEMPT-2.md)

---

## Story

*As a* solo real estate agent generating a Standard design from a photo-free listing
*I want* a finished result or a clear failure when generated images cannot be rehosted
*So that* I am not left waiting indefinitely and Buildographic can account for images already generated without charging me for a failed design.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When Ideogram returns all requested image URLs and configured storage completes within the deadline, `AiOrchestrator.generateInfographic` persists the owned primary and ordered variation URLs and reaches `Infographic.status: 'completed'`; the existing `/generations` Socket.io `progress` event reports `{ generationId, status: 'completed' }` through the caller. `UsageRecord.creditsUsed` becomes `1` only after the design is persisted. Standard AI design charges exactly `10` credits once.
- [x] **AC2 [error-path]:** When a provider-image fetch, response-body read, or storage upload never settles, generated-image rehosting stops waiting after a shared **20,000 ms per-image deadline covering all three operations**. The request's AbortSignal is aborted and is passed to both fetch and the storage SDK upload. The run retains that image's original provider URL, retains successful siblings in their original order, and completes instead of remaining `processing`. A rejected generation or persistence error still reaches the existing failed-status path and emits `progress` with `{ generationId, status: 'failed', errorMessage }`; no customer credit charge or trial consumption occurs for a failed design. No timeout path issues another provider generation call.
- [x] **AC3 [edge-case]:** When one of several already-submitted provider calls fails after other calls return images, `ai-orchestrator.service.ts` waits for the submitted calls to settle and records spend for the successfully returned images before propagating failure. When all requested provider calls succeed, provider spend is persisted in the existing `UsageRecord` **before any rehosting fetch/upload starts**, with `creditsUsed: 0` while the design is not yet persisted. The recorded `costUsd` uses the existing model-pricing calculation for the number of successful images; provider failure before any image is returned records zero spend. The final append-only `UsageLedger` row uses the same actual recorded spend and terminal outcome, including a later persistence failure.
- [x] **AC4 [idempotency]:** When accounting for one generation is finalized or an accounting write is repeated, there is at most one `UsageRecord` for its unique `infographicId`, one final `UsageLedger` entry keyed by that infographic ID, and one customer charge keyed by that infographic ID. Recording provider cost before rehosting never charges credits or consumes a trial, and finalization does not add the same provider spend twice. Ledger entries contain IDs, model, amounts and outcomes only; no note, answer, prompt or listing text.
- [x] **AC5 [regression]:** When storage is absent or `StorageService.isConfigured()` returns false, both the orchestrator and the legacy `InfographicProcessor` return the provider URL without a provider-image download or upload attempt. When configured, both paths use the same bounded rehosting contract and retain their existing fallback and orphan reporting. Successful-storage, existing photo/illustrative generation, metering and credit-charging regression tests remain green without a schema migration, new dependency, paid provider call or frontend change.
- [x] **AC6 [durability, owner decision 2026-12-20]:** When the copy to our storage fails, the run still completes with the provider's link (AC2), and the copy is tried again in the background after 30 s, 2, 10 and 30 min, then hourly until that link expires (24 h). Attempts resume after a restart. On success the permanent link replaces the temporary one in the run, its editable version and the organization's saved designs; a design saved later from an open editor gets it too. No provider generation and no charge. If the link expires first, it is logged as an error (`storage:rescue:expired`). Not covered: the cleaned background made by Make editable.

---

## Out of Scope

- Frontend controls, label rendering, export, prompt quality and additional AI imagery features.
- Automatic retry of any provider generation, another real paid generation, or recovery/rewrite of the previous test rows on Neon.
- Production deployment, merging into `main`, provisioning R2, or changing database schema, model prices or plan entitlements.
- Guaranteed delivery through process termination or database outage; accounting remains subject to the existing database availability and error-reporting policy.

---

## Engineering / PR

- **Branch:** `hotfix/edit/generated-image-processing`, branched from `feat/edit/m-15-ai-design-without-photo`.
- **PR:** #_____ targeting the parent milestone branch; no production hotfix or main merge is implied.
- **Primary files touched:** the exact allowlist is in [TASKS.md](./TASKS.md).
- **Runtime path:** `GenerationsService.generateFromChat` → `AiOrchestrator.generateInfographic` → generated-image rehosting → persistence/accounting; the existing caller sets terminal status and emits progress. The legacy Bull processor has the same rehosting gap.
- **Accounting distinction:** `UsageRecord.costUsd` records provider spend independently of `UsageRecord.creditsUsed` (legacy generation count) and `CreditEntry.credits` (customer credit pool). Early spend persistence uses `creditsUsed: 0`; only a persisted design promotes it to `1`. Keep the final `UsageLedger` append-only.
- **Failure reproduction:** three provider calls succeeded in ~8 seconds; rehosting remained pending for over seven minutes and prevented cost finalization. Use fake timers and mocked provider/storage dependencies to reproduce this without spending credits.

---

## AI Implementation Prompt

```text
Story: US-EDIT-073 — Bound generated-image processing and preserve provider spend.
Read this STORY.md and TASKS.md, PROJECT_CONTEXT.yaml, the listed scaffold rules, and TC-EDIT-068-09/ATTEMPT-2.md.
Implement AC1–AC5 on hotfix/edit/generated-image-processing based on the M-EDIT-15 branch.
Define contract tests first: hung fetch headers, hung body, hung upload, partially failed provider batch, missing storage, and early provider spend.
Use a shared 20-second rehosting deadline with actual AbortSignal cancellation; preserve provider URLs and successful siblings.
Persist provider cost before rehosting without charging a failed design; finalize existing accounting once and preserve the ledger's append-only contract.
Touch only TASKS.md's exact allowlist. Do not modify previous test rows, credentials, frontend, model pricing or schema.
Do not run real paid provider calls. Run Gate 1 and the scoped mock-based backend regression tests before declaring the fix ready.
Report AC evidence, changed files and test output. Package for review into the parent milestone only after those gates pass; do not claim TC-EDIT-068-09's full paid end-to-end flow passed.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-073-01 | Unit | P0 | happy-path: When Ideogram returns all requested image URLs and config… | ✅ | Completed storage/persistence and charge contracts; full backend regression green. |
| TC-EDIT-073-02 | Unit | P0 | error-path: When a provider-image fetch, response-body read, or stora… | ✅ | Hung headers/body/upload, total deadline, late-result and real-fetch abort smoke pass. |
| TC-EDIT-073-03 | Unit | P1 | edge-case: When one of several already-submitted provider calls fail… | ✅ | Early spend and partial provider failure contracts pass. |
| TC-EDIT-073-04 | Unit | P1 | idempotency: When accounting for one generation is finalized or an acc… | ✅ | Unique receipt, one ledger/charge, zero-use quota/billing/alert contracts pass. |
| TC-EDIT-073-05 | Unit | P1 | regression: When storage is absent or `StorageService.isConfigured()`… | ✅ | Both storage entry points and metering/storage/credit regressions pass; API health 200. |
| TC-EDIT-073-06 | Unit | P0 | A failed copy marks the run and schedules a retry after completion | ✅ | Found in the 2026-12-20 paid run: all three copies timed out |
| TC-EDIT-073-07 | Unit | P0 | A retry replaces the link in the run, its editable version and saved designs of that organization; a simultaneous save is kept | ✅ | |
| TC-EDIT-073-08 | Unit | P0 | Retries back off, stop when saved or expired, and resume after a restart | ✅ | |
| TC-EDIT-073-09 | Unit | P1 | A design saved with a temporary link is stored with the permanent one | ✅ | |

**Status key:** 🔲 Not run · ✅ Pass · ⚠️ Pass with finding · ❌ Fail · ⏸ Blocked

---

## Definition of Done

- [x] All ACs and automated test cases verified with evidence in HOTFIX.md.
- [x] `npm run check` and full backend/client unit suites pass; no failing tests weakened.
- [x] Backend smoke and scoped regression checks pass without paid provider calls.
- [x] TASKS.md complete; parent milestone and epic record the repair and its verification limits.
- [ ] Reviewed and merged into the parent milestone branch; full milestone acceptance and paid TC-09 remain separate.
- [ ] STORY.md marked Done only after required review and parent merge.

---

*Story created: 2026-12-16*
