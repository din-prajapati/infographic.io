---
title: Story Card — US-EDIT-075
type: story
tags: [orion, story, phase-1.5, ai, generation, ideogram, metering]
updated: 2026-12-24
---

# Story Card — US-EDIT-075 — Ideogram 4.6 Remix for "Design from my listing" with a photo (switch, default off)

> **Status:** ✅ Done — merged to `main` in [PR #127](https://github.com/din-prajapati/infographic.io/pull/127) via #128 (2026-12-28). Switch `IDEOGRAM_PHOTO_REMIX_MODEL` stays off; open: confirm the 4.6 price with a photo, then one approved paid run.
> **Feature:** N/A — M-EDIT-15 follow-up (photo path quality)
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-15-ai-design-without-photo](../../milestones/M-EDIT-15-ai-design-without-photo.md)
> **Linear:** N/A
> **Size:** S
> **Depends on:** US-EDIT-068 (photo path sends the cropped listing photo, three named options, 4:5 crop) on `hotfix/edit/backdrop-completion-and-prompt`
> **Created:** 2026-12-24 | **Closed:** —
> **Source:** owner decision 2026-12-24 — a paid test of Ideogram 4.0 Remix changed the house's wall colour (olive → beige) and barely changed the light; the same photo and prompt on Ideogram 4.6 Remix (Ideogram's site) kept the walls and clearly changed the light.

---

## Story

*As a* real estate agent using "Design from my listing" with my listing photo
*I want* the three new-light options to keep my home exactly as photographed (walls, materials) while changing the light
*So that* the design shows the real property, not a repainted one.

---

## Acceptance Criteria

- [x] **AC1 [switch, default off]:** `IDEOGRAM_PHOTO_REMIX_MODEL` selects the photo-remix model: unset or `ideogram-4` → Ideogram 4.0 Remix (today); `ideogram-4-6` → Ideogram 4.6 Remix. Any other value is rejected by boot-time env validation (`api/src/config/env.validation.ts`), and the runtime resolver treats anything but exactly `ideogram-4-6` as off. `.env.example` documents it with a placeholder only.
- [x] **AC2 [4.6 request]:** With the switch on, `IdeogramService.composeWithSourceImage` sends exactly one multipart `POST https://api.ideogram.ai/v2/image/remix/ideogram-4-6` with header `Api-Key` and fields `image` (the photo after `cropToOrientation`, `'4x5'` included), `prompt`, `num_images=1`, `size=source`, `quality=medium` — and **no** `image_weight` (configurable constant, default `undefined`; when set it is sent as a string), no `text_prompt`, no `rendering_speed`, no `resolution`, no `magic_prompt`. It returns `data[0].url`. The orchestrator still makes one call per option, each with its own prompt (3 options → 3 calls, 3 prompts).
- [x] **AC3 [4.0 unchanged]:** With the switch off, the request is byte-for-byte today's: `POST https://api.ideogram.ai/v1/ideogram-v4/remix`, fields `image`, `text_prompt`, `image_weight=75`, `rendering_speed` in that order, no `resolution`. Existing 4.0 tests stay green unchanged.
- [x] **AC4 [safety / errors]:** A 4.6 image whose `url` is empty/null or whose `is_image_safe` is `false` is never returned as a variation: the call throws `HttpException(422)` with a user-readable message, exactly as a failed call does today (the orchestrator's `settleImages` records spend only for images actually received, then fails the run with that message). An empty `data[]` throws the same way. Provider 4xx/5xx keep the existing `HttpException(provider message or generic text, provider status or 500)`. Logs from the 4.6 call carry generation id, model, http status, durations and Ideogram's `generation_id`/`seed` only — never the prompt or listing facts.
- [x] **AC5 [metering]:** `ai-models.config.ts` has a `ideogram-4-6-remix` price of **$0.06/image, marked UNVERIFIED** (Ideogram publishes $0.06 medium for 4.6 *without* a source image; the with-photo price is unknown). When the photo path runs on 4.6, the early spend receipt (`recordProviderSpend`), the final `UsageRecord.aiModel/costUsd`, the `UsageLedger.model/providerCostUsd` and failure-path spend all use `ideogram-4-6-remix` and `getTotalCost('ideogram-4-6-remix', n)`. With the switch off, every recorded model and amount is today's.

---

## Out of Scope

- Turning the switch on in any environment, or any real/paid/dry-run Ideogram call (a `dry_run=true` call to this endpoint was billed 8 images on 2026-12-21).
- Confirming the 4.6 with-photo price, tuning `image_weight`, or 4K/`quality=high`.
- The no-photo prompt text (`design-scene.ts`, `infographic-prompt.builder.ts` — US-EDIT-076) and the client card/layouts and assistant module (US-EDIT-074).
- Async/webhook generation, `reference_images`, `image_asset_identifier`, copyright detection.
- Other Ideogram paths (V3 generate, V4 generate, magic prompt, backdrop/illustrative paths, layerize).
- EPIC.md, milestones, PROJECT_CONTEXT.yaml, ADRs; schema changes; frontend.

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-075-ideogram-4-6-photo-remix`, from `hotfix/edit/backdrop-completion-and-prompt` @ `b565075d` (local, unpushed).
- **PR:** none yet — no push, PR or merge in this session.
- **Primary files touched:** the exact allowlist is in [TASKS.md](./TASKS.md).
- **Runtime path:** `GenerationsService.generateFromChat` → `AiOrchestrator.generateInfographic` (photo branch) → `IdeogramService.composeWithSourceImage(prompt, photo, model, orientation, generationId, remixModel)` → v1 4.0 remix or v2 4.6 remix → `settleImages` → rehost → `recordProviderSpend` / `recordGenerationUsage`.
- **API source (read 2026-12-24 with GET):** `https://developer.ideogram.ai/v2/api-reference/images/remix/ideogram-4-6.md`, `https://developer.ideogram.ai/v2/ideogram-api/models.md`. Response `data[]` items: `url` (nullable, "Empty when the image did not pass safety checks"), `resolution`, `is_image_safe`, `seed`, `prompt`; top level `generation_id`, `seed`. `image_weight` with a `size` of a different aspect is a 400 — `size=source` avoids that. `num_images` default is not documented, so `1` is sent. `quality` values: `very_low`, `low`, `medium` (default), `high`.

---

## AI Implementation Prompt

```text
Story: US-EDIT-075 — Ideogram 4.6 Remix for the listing-photo path, behind IDEOGRAM_PHOTO_REMIX_MODEL (default off).
Read this STORY.md and TASKS.md. Tests first, all mocked (axios); never call Ideogram, not even dry_run.
Add the switch (config resolver + env validation + .env.example placeholder), the UNVERIFIED $0.06 price key,
the 4.6 multipart request inside composeWithSourceImage, and bill the model actually used in the orchestrator's photo branch.
Leave the 4.0 request byte-for-byte unchanged when the switch is off. Touch only TASKS.md's file map.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-075-01 | Unit | P0 | Switch resolver: unset/`ideogram-4`/junk → `ideogram-4`; `ideogram-4-6` → `ideogram-4-6`; env validation accepts both values and rejects others | ✅ | resolver (unset/ideogram-4/5 junk values → 4.0; ideogram-4-6 → 4.6) + env.validation accepts 2 values, rejects 3 naming the var |
| TC-EDIT-075-02 | Unit | P0 | 4.6 on: one POST to the v2 4.6 URL with `Api-Key`, fields `image`,`prompt`,`num_images=1`,`size=source`,`quality=medium`; no `image_weight`/`text_prompt`/`rendering_speed`/`resolution`/`magic_prompt`; returns `data[0].url`; cropped photo sent (4x5 included) | ✅ | exact ordered fields `image,prompt,num_images=1,size=source,quality=medium`, URL, `Api-Key` header; absent keys checked; cropped 1600x900 → 720x900 (4x5), 506x900, 900x900 |
| TC-EDIT-075-03 | Unit | P0 | 4.0 (switch off and explicit `ideogram-4`): exact URL and ordered field list `image,text_prompt,image_weight=75,rendering_speed` | ✅ | switch unset and explicit: URL `/v1/ideogram-v4/remix`, fields `image,text_prompt,image_weight=75,rendering_speed=DEFAULT` (TURBO for turbo); existing ideogram.service.spec unchanged and green |
| TC-EDIT-075-04 | Unit | P0 | 4.6 unsafe image (`url` empty / `is_image_safe:false` / empty `data`) → `HttpException(422)`; logs carry no prompt | ✅ | empty/null url and is_image_safe=false → 422 "safety check"; empty data[] throws; logs hold ids/model/duration, no prompt words; ledger holds no listing facts |
| TC-EDIT-075-05 | Unit | P1 | 4.6 provider 400/500 → `HttpException` with provider status and message | ✅ | 400/402/500/503 → same status + provider message; network error → 500 generic |
| TC-EDIT-075-06 | Unit | P0 | Orchestrator photo path, switch on: 3 calls with 3 different prompts and `remixModel='ideogram-4-6'`; UsageRecord + ledger record `ideogram-4-6-remix` and `getTotalCost('ideogram-4-6-remix', 3)` | ✅ | 3 calls, 3 distinct prompts, 6th arg `ideogram-4-6`; UsageRecord `ideogram-4-6-remix` + `getTotalCost(…,3)`; ledger model/cost match |
| TC-EDIT-075-07 | Unit | P0 | Orchestrator photo path, switch off: `remixModel='ideogram-4'`; records today's model and cost | ✅ | 6th arg `ideogram-4`; UsageRecord/ledger `ideogram-4`, `getTotalCost('ideogram-4',3)` |
| TC-EDIT-075-08 | Unit | P1 | Orchestrator photo path, switch on, one of three images unsafe: run fails, spend recorded for the two received at the 4.6 price, ledger `failed` | ✅ | run rejects, progress `failed` with safety message; receipt = 2 images at 4.6 price, never promoted; ledger `failed` |
| TC-EDIT-075-09 | Unit | P1 | Price table: `ideogram-4-6-remix` = $0.06 | ✅ | `getModelCost('ideogram-4-6-remix')` = 0.06, no unknown-model fallback |

**Status key:** 🔲 Not run · ✅ Pass · ⚠️ Pass with finding · ❌ Fail · ⏸ Blocked

---

## Definition of Done

- [x] All ACs verified by mocked unit tests (`api/tests/ai-generation/photo-remix-4-6.spec.ts`, `api/tests/config/env.validation.spec.ts`).
- [x] `npm run check` clean; backend unit suite 124 files / 2498 tests pass; scope check PASS against the base `b565075d` (against `origin/main` it lists the 40 unmerged base-branch files, none from this story); no test weakened.
- [x] TASKS.md complete.
- [ ] Owner confirms the 4.6 with-photo price before setting `IDEOGRAM_PHOTO_REMIX_MODEL=ideogram-4-6` anywhere.
- [ ] Reviewed and merged (not part of this session).

---

## Verification (2026-12-24)

- No Ideogram or other provider call was made; every test mocks axios. No dev server was started.
- `npm run check` → clean (tsc root + api).
- `cd api && npx vitest run --config vitest.config.ts --testTimeout 20000` → 124 files, 2498 tests passed.
- `node scripts/check-task-scope.mjs --base b565075d --title "US-EDIT-075"` → PASS, 11 files in scope. With `--base origin/main` → FAIL listing 40 files that belong to the unmerged base branch `hotfix/edit/backdrop-completion-and-prompt` (US-EDIT-068/067/073/062/051), not to this story.
- Open: the 4.6 with-photo price ($0.06 is UNVERIFIED); `image_weight` left to Ideogram; whether Ideogram bills a safety-blocked image (today such an image is not counted as spend, same as any failed call).

---

*Story created: 2026-12-24*
