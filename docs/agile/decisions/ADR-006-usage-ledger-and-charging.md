---
title: "ADR-006: Usage ledger, charging and quality tiers"
type: decision
tags: [orion, adr, pay, credits, usage-ledger, privacy, quality-tiers]
updated: 2026-12-08
---

# ADR-006: Usage ledger, charging and quality tiers

> **Status:** 🟡 Proposed — 2026-12-08, written with US-PAY-117; accepted when the product owner signs off M-PAY-06
> **Date:** 2026-12-08
> **Deciders:** Dinesh (product owner)
> **Scope:** how every AI call is metered from M-PAY-06 on, and the rules M-PAY-07 charges credits by.
> Epic: [EPIC-PAY-06](../epics/phase-1.5-foundation-v3/EPIC-PAY-06/EPIC.md).

## Context

Credits are now the only billing meter (EPIC-PAY-06, decisions of 2026-12-08), but nothing in the code records what
an AI call really costs. Two tables touch usage today and neither fits:

- `UsageRecord` stores `aiModel`, `costUsd` and `creditsUsed` for AI design generations. Its `infographicId` is
  **unique**, so it can hold one row per design, not one per call, and it cannot hold Assistant, Ask or make-editable
  calls. `UsageLimitService` counts it for today's monthly design quota.
- `AssistantRun` records every Assistant run (outcome, credits, latency, idempotency key) but it also holds
  conversation state (conversation id, element, preset, decision) and is purged by the daily retention job for
  discarded Asks. A billing record must not be deleted with chat history.

The week-6 pricing review, the fair-use caps and M-PAY-07's charging all need one record of every call.

## Decision

1. **A new `UsageLedger` table** holds one row per AI call: Assistant runs on every surface (`source: assistant`),
   browser presets (`local`), AI design generations and regenerates (`generation`), and make editable
   (`make-editable`). `UsageRecord` and `AssistantRun` stay as they are; M-PAY-07 decides whether `UsageRecord` is
   retired once balances are derived from the ledger.
2. **Append-only.** Rows are never updated or deleted by application code; a correction is a new row.
3. **Idempotent on the client's key.** `(userId, source, idempotencyKey)` is unique and writes use
   `skipDuplicates`, so a retried request or a retried write leaves one row.
4. **Best effort, never blocking.** A failed ledger write is logged (`usage_ledger_write_failed`, ids only) and never
   breaks or delays the AI call. The ledger measures; it does not gate (the fair-use check reads it, and fails open).
5. **Ids and amounts only.** Rows and their log lines hold user, organization, design, property and run ids, source,
   surface, action, tier, provider, model, outcome, whether a provider was called, credits, provider cost, tokens and
   latency. Never prompt text, listing facts, element text or typed messages.
6. **`credits` is the price, not a charge.** It records what the action is priced at in `shared/credits.ts` when it
   ran. Charging starts in M-PAY-07.
7. **Charge only on success; refund on failure** (M-PAY-07). A failed or aborted action charges nothing; if a charge
   was taken before the outcome was known, a refund is a new ledger row, never an edit.
8. **Customers buy tiers, not models.** Quality is Standard, HD or Ultra. The model behind each tier is a server-side
   setting (`api/src/config/quality-tiers.config.ts`, US-PAY-119) that can change without changing prices. The browser
   never chooses a model.
9. **Provider and model names never reach the customer** — not in the UI, pricing page, emails, errors or Assistant
   events. They live in the ledger and server config only.
10. **`providerCalled` decides what counts.** Fair-use caps count only free runs that actually called a provider
    (US-PAY-121); runs refused or cancelled before a model call are recorded but do not count.

## Consequences

- One table answers "what did this cost": per day, tier, action and plan (US-PAY-123), and the week-6 review reads it.
- Assistant cost is tokens × `LLM_TOKEN_RATES` (US-PAY-120); a call that returns no token counts costs the per-call
  estimate from `LLM_MODELS` and is logged as `llm_usage_missing`. Photo-adjust's vision call goes through the run's
  metered handle, so every Assistant model call is counted.
- The ledger grows by one row per AI call. Indexes on (`userId`, `createdAt`), (`organizationId`, `createdAt`) and
  (`createdAt`) cover the fair-use count and the cost reports; archiving is out of scope until volume needs it.
- Deleting a user cascades to their ledger rows (same as `UsageRecord`); deleting an organization keeps rows with a
  null organization.
