---
title: Tasks — US-EDIT-067
type: tasks
tags: [orion, ai, generation]
updated: 2026-12-15
---

# Tasks — US-EDIT-067

> **Story:** [US-EDIT-067](./STORY.md) · **Branch:** `feat/edit/us-edit-067-no-photo-generation` · **PR:** #_____
> **PR scope:** `illustrativeProperty` request, text-free prompt from specs and answers, 422 for silent no-photo requests, audit open.

## Four-Pillars Pre-flight

- [x] **Brain** — ADR-007 §3; STORY.md ACs.
- [x] **Muscle** — generation start works locally with image generation mocked; one Property with features.
- [x] **Map** — `generate-from-chat.dto.ts`, `generations.service.ts` (generateFromChat, regenerate), `ai-orchestrator.service.ts` (~286), `infographic-prompt.builder.ts` (~177, ~407), legacy callers.
- [x] **Env** — `npm run dev`; legacy editor via `?editor=legacy`.

## Tasks

### T1 — DTO
- [x] `IllustrativePropertyDto` with enums and limits; mutual exclusion with `photoReference` and `backdrop`.
**Effort:** S
### T2 — Ownership and storage
- [x] Organization-scoped Property load; `answers.features` subset check (400); `imageKind`, `leftOutFeatures` on the row and in variations.
**Effort:** S
### T3 — Prompt
- [x] `shared/property-features.ts` vocabulary + matcher; remove unlisted features from the note before the prompt.
- [x] Extend the text-free builder with answers and safe specs; never facts or names.
**Effort:** M
### T4 — No silent invention
- [x] 422 `photo_or_choice_required` for requests with no photo or choice (start and regenerate), before credits.
**Effort:** S
### T5 — Audit and legacy
- [x] Open audit + `acknowledged`; check legacy error display.
**Effort:** S
### T6 — Verify
- [x] TC-EDIT-067-01…08 (incl. 06b, 06c) unit; `/security-review` clean (2026-12-15)
- [x] TC-EDIT-067-09 waived (owner decision 2026-12-15: the legacy editor will be retired; AC5 code trace stands)
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/infographics/dto/generate-from-chat.dto.ts` | T1 | edit |
| `api/src/modules/infographics/services/generations.service.ts` | T2, T4, T5 | edit |
| `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` | T3 | edit |
| `api/src/modules/ai-generation/services/infographic-prompt.builder.ts` | T3 | edit |
| `shared/property-features.ts` | T3 | new (also used by US-EDIT-068) |
| `client/src/components/editor/legacy/RightSidebar.tsx` | T5 | edit only if the 422 breaks it |
| `client/src/components/ai-chat/AIChatBox.tsx` | T5 | edit only if the 422 breaks it |
| `api/tests/infographics/illustrative-property-generation.spec.ts` | T6 | new |
| `api/src/modules/infographics/controllers/generations.controller.ts` | AC7, AC8, AC9 | edit (caller and acknowledgement passed to regenerate, status, variations, compose; owner decisions 2026-12-15/17) |
| `api/src/modules/ai-generation/services/ideogram.service.ts` | AC10 | edit (`styleOptions`, ported unchanged from M-EDIT-13 `5706ebd`; owner-approved 2026-12-17) |
| `api/tests/ai-generation/ideogram-style-options.spec.ts` | AC10 | new (ported unchanged from `5706ebd`) |
| `api/tests/infographics/generation-ownership.spec.ts` | AC9 | new |
| `api/tests/ai-generation/printed-listing.spec.ts` | AC9 | fixture update only, "Contract change (US-EDIT-067 AC9)" |
| `api/tests/infographics/editable-gating.spec.ts` | AC9 | fixture update only, "Contract change (US-EDIT-067 AC9)" |
| `api/tests/infographics/quality-tiers.spec.ts` | AC4 | fixture update only, "Contract change (US-EDIT-067 AC4)" (accepted 2026-12-15) |
| `api/tests/usage/credits.generation.spec.ts` | AC4, AC7, AC8 | fixture update only, marked "Contract change (US-EDIT-067 …)" (accepted 2026-12-15) |
| `api/tests/usage/tier-trials.spec.ts` | AC4 | fixture update only, "Contract change (US-EDIT-067 AC4)" (accepted 2026-12-15) |
| `api/src/modules/ai-generation/services/design-scene.ts` | T3 | new (2026-12-20: both Design from my listing prompts) |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/infographics/illustrative-property-generation.spec.ts --reporter=verbose
```

## Anti-patterns for this story

- **Do not keep any path that invents a house without the agent's choice.** AC4 covers start and regenerate.
- **Do not put locality or address in the prompt**, even as "style" — the model may write it as text.
- **Do not check credits before the 422.** A refused request costs nothing and touches no provider.
- **Do not let an unlisted feature reach the prompt**, from chips or the note. Leave it out and report it; don't refuse the run.

*Tasks created: 2026-12-15*
