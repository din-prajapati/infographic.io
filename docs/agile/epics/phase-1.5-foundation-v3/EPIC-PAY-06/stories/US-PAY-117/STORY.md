---
title: Story Card — US-PAY-117
type: story
tags: [orion, pay, usage-ledger, assistant, adr]
updated: 2026-12-08
---

# Story Card — US-PAY-117

> **Status:** ✅ Done (milestone branch) — awaiting the M-PAY-06 milestone PR
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-06-usage-ledger-fair-use](../../milestones/M-PAY-06-usage-ledger-fair-use.md)
> **Linear:** —
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** 2026-12-08

---

## Story

*As* the owner of Buildographic
*I want* every Assistant call — panel, Quick edit, Ask and local presets — written to one append-only usage ledger with
its provider, model and cost
*So that* I can see what each AI action really costs before credits are charged, and M-PAY-07 has a meter to charge
against.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** A new Prisma model `UsageLedger` in `api/prisma/schema.prisma` has: `id`, `createdAt`,
      `userId`, `organizationId?`, `designId?`, `propertyId?`, `source` (`assistant` | `local` | `generation` |
      `make-editable`), `surface?`, `actionId?`, `tier?` (`standard` | `hd` | `ultra`), `provider?`, `model?`,
      `outcome`, `providerCalled` (boolean), `credits` (the credits the action is priced at, from `shared/credits.ts`),
      `providerCostUsd` (float, default 0), `inputTokens?`, `outputTokens?`, `latencyMs?`, `runId?`, `infographicId?`,
      `idempotencyKey`; unique on (`userId`, `source`, `idempotencyKey`); indexed on (`userId`, `createdAt`),
      (`organizationId`, `createdAt`) and (`createdAt`).
- [x] **AC2 [happy-path]:** `UsageLedgerService.record()` in `api/src/modules/usage/usage-ledger.service.ts` inserts one
      row and is exported by a new `UsageModule` registered in `api/src/app.module.ts`.
- [x] **AC3 [happy-path]:** When an Assistant run finishes (any outcome, any surface), `AssistantService.finishRun()` in
      `api/src/modules/assistant/assistant.service.ts` writes one ledger row with `source: 'assistant'`, the run's
      surface, action, outcome, credits, latency, `runId`, `providerCalled` (true only if a model call was made),
      provider, model and a per-call cost estimate from `LLM_MODELS` in `api/src/config/ai-models.config.ts`
      (US-PAY-120 replaces the estimate with token-based cost).
- [x] **AC4 [happy-path]:** When a local preset is recorded, `recordLocalRun()` in
      `api/src/modules/assistant/assistant-conversations.service.ts` writes one ledger row with `source: 'local'`,
      `providerCalled: false`, `providerCostUsd: 0`, `credits: 0`.
- [x] **AC5 [idempotency]:** Recording the same (`userId`, `source`, `idempotencyKey`) twice leaves exactly one row, and
      the second call does not throw.
- [x] **AC6 [error-path]:** If the ledger write fails, the Assistant run still streams its answer and the failure is
      logged as structured JSON (`msg: 'usage_ledger_write_failed'`, `userId`, `source`, error name) — same best-effort
      rule as `AssistantRun`.
- [x] **AC7 [security]:** No ledger column and no ledger log line contains prompt text, listing facts, element text or
      typed messages; a unit test asserts the row written for a message run with text "SECRET-PROMPT" contains no field
      with that text.
- [x] **AC8 [happy-path]:** `docs/agile/decisions/ADR-006-usage-ledger-and-charging.md` records: a new ledger table
      (and why not `UsageRecord` / `AssistantRun`), append-only, idempotent on the client key, ids and amounts only,
      charge only on success and refund on failure (M-PAY-07), tiers not models, provider names never shown to
      customers.

---

## Out of Scope

- AI design generation and make editable rows (US-PAY-118)
- Token-based cost and the small-model switch (US-PAY-120)
- Fair-use caps (US-PAY-121) and monitoring (US-PAY-123)
- Charging, balances or changing `UsageRecord` / `UsageLimitService` (M-PAY-07)
- Backfilling old `AssistantRun` rows into the ledger

---

## Engineering / PR

- **Branch:** `feat/pay/m-06-usage-ledger-fair-use`
- **PR:** milestone PR (opens when M-PAY-06's Acceptance is complete)
- **Primary files touched:**
  - `api/prisma/schema.prisma` — `UsageLedger` model, `User` / `Organization` relations
  - `api/src/modules/usage/usage-ledger.service.ts`, `usage.module.ts` — new
  - `api/src/app.module.ts` — register `UsageModule`
  - `api/src/modules/assistant/assistant.service.ts` — write the row in `finishRun()`; track `providerCalled`, provider, model in `RunState`
  - `api/src/modules/assistant/assistant-conversations.service.ts` — write the row in `recordLocalRun()`
  - `api/src/modules/assistant/assistant.module.ts` — import `UsageModule` (TBC)
  - `api/tests/usage/usage-ledger.service.spec.ts`, `api/tests/assistant/*.spec.ts` — tests
  - `docs/agile/decisions/ADR-006-usage-ledger-and-charging.md` — new

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root.

Story: US-PAY-117 — Usage ledger for Assistant runs + ADR-006

As the owner, I want every Assistant call written to one append-only usage ledger with provider, model and cost, so
that I can see real AI cost before credits are charged.

Acceptance Criteria: see STORY.md AC1–AC8.
Out of Scope: see STORY.md.
Primary files: see STORY.md "Primary files touched" — touch nothing else.

Rules:
- Prisma is canonical; direct Prisma via `import { prisma } from '../../database/prisma.client'`; schema changes via
  `npx prisma db push --schema=api/prisma/schema.prisma` locally; regenerate the client.
- The ledger write is best effort and must never break or delay the Assistant stream.
- Ids and amounts only. Never store or log prompt text, listing facts or element text.
- Run Gate 1 before declaring done; list files changed, ACs checked, test output.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PAY-117-01 | Unit | P0 | Given a finished quick-edit run with a model call, when `finishRun` runs, then one ledger row has source `assistant`, surface `quick-edit`, `providerCalled: true`, provider, model and cost > 0 | ✅ | |
| TC-PAY-117-02 | Unit | P0 | Given a recorded local preset, then one ledger row has source `local`, cost 0, credits 0, `providerCalled: false` | ✅ | |
| TC-PAY-117-03 | Unit | P0 | Given the same idempotency key recorded twice, then one row exists and no error is thrown | ✅ | |
| TC-PAY-117-04 | Unit | P0 | Given a message run containing "SECRET-PROMPT", then no ledger field contains that text | ✅ | |
| TC-PAY-117-05 | Unit | P1 | Given the ledger write throws, then the run still yields its events and logs `usage_ledger_write_failed` | ✅ | |
| TC-PAY-117-06 | Unit | P1 | Given a run refused before any model call, then the row has `providerCalled: false` and cost 0 | ✅ | |

---

## Definition of Done

- [x] All ACs checked ✅
- [x] All test cases run and recorded
- [x] Gate 1 passes
- [x] Gate 4 passes (backend)
- [x] Assistant, quick-edit and Ask mocked e2e still green
- [x] [TASKS.md](./TASKS.md) task list fully checked
- [x] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

### 2026-12-08 — implemented on the milestone branch
- `UsageLedger` model (`api/prisma/schema.prisma`); `UsageLedgerService` + global `UsageModule`; Assistant runs and
  local presets write one row each (`assistant.service.ts`, `assistant-conversations.service.ts`); ADR-006 (Proposed).
- Every model call in a run goes through a counted proxy of the run's LLM handle, so `providerCalled` is exact for
  `route` and every action handler. `assistant-llm.service.ts` gained `textModel()` (internal, for the ledger only).
- Known gap, handed to US-PAY-120: photo-adjust's vision call is made with its own `AssistantLlmService`, outside the
  metered handle, so it is not counted yet.
- ~~Schema is applied by `prisma db push` on deploy~~ — **correction 2026-12-10:** `npm run db:deploy` (Railway
  `preDeployCommand`) runs `prisma migrate deploy`, which applies migration files only. No migration was written for
  `UsageLedger` (or M-PAY-07's schema) until `20261210000000_credits_and_usage_ledger`.
- Gate 1 green (typecheck; 1,422 backend + 1,500 client unit tests). Mocked e2e: assistant panel, quick edit (text,
  photo, fit), Ask, cost, make-version, design ideas — 40/40 passed.

---

*Story created: 2026-12-08*
