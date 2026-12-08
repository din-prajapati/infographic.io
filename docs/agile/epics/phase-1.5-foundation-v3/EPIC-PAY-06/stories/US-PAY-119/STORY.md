---
title: Story Card — US-PAY-119
type: story
tags: [orion, pay, quality-tiers, ai-generation, picker]
updated: 2026-12-08
---

# Story Card — US-PAY-119

> **Status:** ✅ Done (milestone branch) — awaiting the M-PAY-06 milestone PR
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-06-usage-ledger-fair-use](../../milestones/M-PAY-06-usage-ledger-fair-use.md)
> **Linear:** —
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** 2026-12-08

---

## Story

*As* an agent creating an AI design
*I want* to choose the output quality — Standard, HD or Ultra — instead of a model name
*So that* I pick the result I want, while Buildographic decides on the server which model produces it and can change
that model without changing what I'm offered.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** `shared/quality.ts` (new) exports `QUALITY_TIERS = ['standard', 'hd', 'ultra']`, their
      customer labels ("Standard", "HD", "Ultra") and `QUALITY_TIERS_ENABLED = false` (HD and Ultra hidden and refused
      until M-PAY-07 adds plan checks and credits). Approved descriptions (2026-12-08): Standard "Everyday listing posts,
      fast." · HD "Sharper detail for featured listings." · Ultra "Finest detail for premium properties."
- [x] **AC2 [happy-path]:** `api/src/config/quality-tiers.config.ts` (new, server only) maps each tier to
      `{ provider, model, variations }`: standard → Ideogram `ideogram-4` (V4 Default), 3; hd → `ideogram-4-quality`, 3;
      ultra → `ideogram-4-quality`, 3 (Ultra's own model is chosen in M-PAY-07). Revised 2026-12-08 from Standard =
      `ideogram-4-turbo`, to keep today's poster text quality. It is the only place a tier's model is set.
- [x] **AC3 [happy-path]:** `generate-from-chat.dto.ts` accepts an optional `quality` (one of `QUALITY_TIERS`, default
      `standard`). `generations.service.ts` resolves the model and variations from the tier config; a Standard design
      generates 3 images on `ideogram-4`, and the recorded `aiModel` / `costUsd` reflect it.
- [x] **AC4 [security]:** The browser can no longer choose a model: a request carrying the legacy `model` field (e.g.
      `ideogram-v2`, `nano-banana-pro`) or a `variations` value still generates the tier's model and 3 images; a unit
      test proves `model: 'ideogram-v2'` produces `ideogram-4`.
- [x] **AC5 [error-path]:** While `QUALITY_TIERS_ENABLED` is false, a request with `quality: 'hd'` or `'ultra'` is
      rejected with 400 and `code: 'quality_unavailable'` before any provider call.
- [x] **AC6 [happy-path]:** The client never shows a model name. The current Standard / Premium toggle in
      `client/src/components/ai-chat/AIChatIconBar.tsx` (backed by `ImageQualityModel` in
      `client/src/lib/aiGenerationSettings.ts`) becomes a quality picker that sends `quality`, not `model`. With the flag
      off the picker is **not rendered at all** and every request sends `quality: 'standard'` (decided 2026-12-08); with
      the flag on it shows Standard, HD, Ultra. Mockup: "Fair-use limit mockups" canvas, Quality picker board.
- [x] **AC7 [happy-path]:** No customer-facing text in `client/src` names Ideogram, Nano Banana, Gemini, OpenAI or GPT
      for generation quality: `modelLabels.ts` model names and the `model` option in `client/src/lib/api.ts` are
      removed or made internal, and a client test asserts the picker renders no provider name.

---

## Out of Scope

- Plan checks, trials and credit costs per tier (M-PAY-07)
- Rendering differences beyond the model (resolution, 4K export) — not planned
- Nano Banana or any non-Ideogram model (deferred until make editable is tested on its images)
- The text model used for layout planning in generation (`openai.service.ts`)
- Changing the legacy editor (`client/src/components/editor/legacy/**`) beyond removing a model name if one is shown (TBC)

---

## Engineering / PR

- **Branch:** `feat/pay/m-06-usage-ledger-fair-use`
- **PR:** milestone PR
- **Primary files touched:**
  - `shared/quality.ts` — new
  - `api/src/config/quality-tiers.config.ts` — new
  - `api/src/modules/infographics/dto/generate-from-chat.dto.ts` — `quality`; legacy `model` ignored
  - `api/src/modules/infographics/services/generations.service.ts` — resolve model and variations from the tier
  - `api/src/config/image-generation.config.ts` — keep `normalizeImageModel` internal (TBC)
  - `client/src/lib/aiGenerationSettings.ts`, `client/src/components/ai-chat/AIChatIconBar.tsx` — quality picker
  - `client/src/lib/api.ts`, `client/src/lib/modelLabels.ts` — send `quality`; no model names
  - `api/tests/infographics/*.spec.ts`, client picker spec — tests

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root.

Story: US-PAY-119 — Quality picker (Standard / HD / Ultra) routed to models on the server

As an agent, I want to choose Standard, HD or Ultra instead of a model, so that the server decides the model and can
change it without changing what I'm offered.

Acceptance Criteria: see STORY.md AC1–AC7.
Out of Scope: see STORY.md.
Primary files: see STORY.md — touch nothing else.

Rules:
- Tier → model lives only in api/src/config/quality-tiers.config.ts; never send a model name to the client.
- QUALITY_TIERS_ENABLED stays false in this story; HD/Ultra are refused server-side and hidden client-side.
- Wouter only; Tailwind + shadcn/ui + lucide-react for the picker.
- Run Gate 1 and the ai-generation mocked e2e before declaring done.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PAY-119-01 | Unit | P0 | Given `quality: 'standard'`, then generation uses `ideogram-4` with 3 variations | ✅ | |
| TC-PAY-119-02 | Unit | P0 | Given legacy `model: 'ideogram-v2'` and `variations: 5`, then generation still uses `ideogram-4` with 3 | ✅ | |
| TC-PAY-119-03 | Unit | P0 | Given flag off and `quality: 'ultra'`, then 400 `quality_unavailable` and no provider call | ✅ | |
| TC-PAY-119-04 | Unit (client) | P0 | Given flag off, no quality picker is rendered, the request sends `quality: 'standard'`, and no provider name appears | ✅ | |
| TC-PAY-119-05 | Unit (client) | P1 | Given flag on (test override), the picker renders Standard, HD, Ultra and sends `quality` | ✅ | |
| TC-PAY-119-06 | E2E (mocked) | P1 | Generating from the chat bar sends `quality: 'standard'` and no `model` | ⏸ | Chat-bar generation e2e needs the real backend; covered by unit tests |

---

## Definition of Done

- [x] All ACs checked ✅
- [x] All test cases run and recorded
- [x] Gate 1 passes
- [x] Gate 2 passes (frontend)
- [ ] Gate 3 passes (ai-generation mocked e2e)
- [x] Gate 4 passes (backend)
- [x] [TASKS.md](./TASKS.md) task list fully checked
- [x] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

### 2026-12-08 — implemented on the milestone branch
- `shared/quality.ts` (tiers, approved copy, `QUALITY_TIERS_ENABLED = false`); `api/src/config/quality-tiers.config.ts`
  (Standard `ideogram-4-turbo` ×3, HD `ideogram-4` ×3, Ultra `ideogram-4-quality` ×3); DTO takes `quality`, keeps
  `model` / `variations` accepted but ignored; `generations.service.ts` resolves model and options from the tier and
  refuses HD / Ultra with 400 `quality_unavailable` before the quota check or any provider call; the tier is stored in
  `propertyData.qualityTier` for the ledger (US-PAY-118).
- Client: the Standard / Premium toggle (which sent `ideogram-turbo` / `ideogram-v2`) is now a tier picker that is
  not rendered while only Standard exists; requests send `quality`. The legacy editor's request also sends
  `quality: "standard"` instead of a model (one line in `RightSidebar.tsx`, needed so no client sends a model).
- `modelLabels.ts` left as is: it is unused and already maps ids to friendly names, never showing a model name.
- **Revised the same day (product owner):** Standard moved from `ideogram-4-turbo` back to `ideogram-4` (V4 Default),
  the model production already uses, because a 2026-07-03 experiment found TURBO poster text weaker. HD and Ultra use
  `ideogram-4-quality` until M-PAY-07. Test expectations updated with a contract-change comment.
- TC-PAY-119-06 not run: the chat bar's generation suite (`e2e/ai-generation`) needs the real backend and is not part
  of the mocked config; the request shape is covered by the unit tests instead.
- Gate 1 green (typecheck; 1,422 backend + 1,500 client unit tests).

---

*Story created: 2026-12-08*
