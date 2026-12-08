---
title: Story Card — US-PAY-120
type: story
tags: [orion, pay, assistant, llm-cost, usage-ledger]
updated: 2026-12-08
---

# Story Card — US-PAY-120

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
*I want* free AI actions (Quick edit, Ask, panel text actions) to run on a small, cheap model for every plan, with the
real token cost recorded
*So that* a free action costs about ₹0.10, the 20-a-day cap stays inside the 85% margin floor, and the ledger proves it.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** `api/src/modules/assistant/assistant-llm.service.ts` uses one server-side text model setting
      for every plan (primary `gemini-2.5-flash`, fallback `gpt-4o-mini` when the Gemini key is missing or the call
      fails as unavailable). The plan-based `GEMINI_TIERS` switch is removed for the Assistant; Pro, Agency and
      Brokerage no longer reach `gpt-4o` from the Assistant.
- [x] **AC2 [happy-path]:** Per-token rates for both models live in `api/src/config/ai-models.config.ts`
      (`LLM_TOKEN_RATES`, USD per million input and output tokens), next to the existing rates.
- [x] **AC3 [happy-path]:** Each model call returns its input and output token counts (Gemini `usageMetadata`; OpenAI
      `usage`, with `stream_options.include_usage` on streamed calls), and the run's ledger row (US-PAY-117) records
      `provider`, `model`, `inputTokens`, `outputTokens` and `providerCostUsd` = tokens × rates, summed over every model
      call in the run.
- [x] **AC4 [edge-case]:** A run whose provider returns no usage numbers records the per-call estimate from
      `LLM_MODELS` and logs `llm_usage_missing` (ids only).
- [x] **AC5 [happy-path]:** The existing assistant, quick-edit, Ask and make-version mocked e2e suites pass unchanged
      with the new model setting.
- [x] **AC6 [security]:** The model name is never sent to the client in Assistant events or errors.

---

## Out of Scope

- The generation pipeline's text model (`openai.service.ts`, layout planner)
- Prompt rewrites or quality tuning beyond what the e2e suites already check
- Fair-use caps (US-PAY-121)
- Model choice per plan as a selling point (decided: text models are not tiered)

---

## Engineering / PR

- **Branch:** `feat/pay/m-06-usage-ledger-fair-use`
- **PR:** milestone PR
- **Primary files touched:**
  - `api/src/modules/assistant/assistant-llm.service.ts` — single model setting, fallback, token usage returned
  - `api/src/config/ai-models.config.ts` — `LLM_TOKEN_RATES`, `gpt-4o-mini` entry
  - `api/src/modules/assistant/assistant.service.ts` — sum usage into `RunState` for the ledger row
  - `api/tests/assistant/assistant-llm.service.spec.ts`, `assistant.service.spec.ts` — tests (TBC names)

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root.

Story: US-PAY-120 — Free AI actions on a small model, with token cost in the ledger

As the owner, I want every plan's free AI actions on a small, cheap model with real token cost recorded, so that a free
action costs about ₹0.10 and the ledger proves it.

Acceptance Criteria: see STORY.md AC1–AC6. Depends on US-PAY-117.
Out of Scope: see STORY.md.
Primary files: see STORY.md — touch nothing else.

Rules:
- One server-side model setting; no plan-based text model switching in the Assistant.
- Never send model names to the client.
- Do not change prompts; the e2e suites are the quality check.
- Run Gate 1 and the assistant / quick-edit / Ask mocked e2e before declaring done.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PAY-120-01 | Unit | P0 | Given a Pro user's quick edit, then the call uses `gemini-2.5-flash`, not `gpt-4o` | ✅ | |
| TC-PAY-120-02 | Unit | P0 | Given a call returning 1,000 input and 200 output tokens, then the ledger cost = tokens × rates | ✅ | |
| TC-PAY-120-03 | Unit | P0 | Given no Gemini key, then the call uses `gpt-4o-mini` and records its rates | ✅ | |
| TC-PAY-120-04 | Unit | P1 | Given no usage in the response, then the estimate is recorded and `llm_usage_missing` logged | ✅ | |
| TC-PAY-120-05 | E2E (mocked) | P1 | Assistant, quick-edit, Ask and make-version suites pass | ✅ | |

---

## Definition of Done

- [x] All ACs checked ✅
- [x] All test cases run and recorded
- [x] Gate 1 passes
- [x] Gate 3 passes (assistant e2e)
- [x] Gate 4 passes (backend)
- [x] [TASKS.md](./TASKS.md) task list fully checked
- [x] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

### 2026-12-08 — implemented on the milestone branch
- `assistant-llm.service.ts`: one model for every plan — Gemini 2.5 Flash, GPT-4o mini fallback when the Gemini key is
  missing or a Gemini call fails (never after a streamed answer has started, never on a cancel). `GEMINI_TIERS` removed
  from the Assistant. Every call (route, stream, vision) reports token usage to an optional sink; streams read Gemini's
  aggregated response and ask OpenAI for `include_usage`.
- `ai-models.config.ts`: `LLM_TOKEN_RATES` (Gemini 2.5 Flash $0.30 / $2.50, GPT-4o mini $0.15 / $0.60 per million),
  `tokenCostUsd()`, a `gpt-4o-mini` entry.
- `assistant.service.ts`: the run's metered handle passes the sink; the ledger row gets summed tokens and
  tokens × rates, plus the per-call estimate for any call that reported nothing (`llm_usage_missing`, ids only).
  Unknown token counts are recorded as null, not 0 (bug caught by TC-PAY-120-04).
- `photo-adjust.action.ts`: uses the run's handle for vision, so that call is metered too (closes the gap ADR-006
  noted for US-PAY-117).
- **Contract change:** two existing tests pinned "Brokerage uses GPT-4o"; updated with comments (OpenAI is now only the
  fallback, as GPT-4o mini).
- The generation pipeline's text model (`openai.service.ts`, layout planner) is unchanged, as scoped.
- Gate 1 green (typecheck; 1,444 backend + 1,500 client unit tests). Mocked e2e 40/40 (assistant panel, quick edit,
  Ask, cost, make-version, design ideas). Those suites mock the API, so they prove the client is unaffected; prompt
  quality on Gemini Flash for Pro / Agency users should still be checked by hand once on staging.

---

*Story created: 2026-12-08*
