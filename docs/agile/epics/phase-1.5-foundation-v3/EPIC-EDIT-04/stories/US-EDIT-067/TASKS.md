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

- [ ] **Brain** — ADR-007 §3; STORY.md ACs.
- [ ] **Muscle** — generation start works locally with image generation mocked; one Property with features.
- [ ] **Map** — `generate-from-chat.dto.ts`, `generations.service.ts` (generateFromChat, regenerate), `ai-orchestrator.service.ts` (~286), `infographic-prompt.builder.ts` (~177, ~407), legacy callers.
- [ ] **Env** — `npm run dev`; legacy editor via `?editor=legacy`.

## Tasks

### T1 — DTO
- [ ] `IllustrativePropertyDto` with enums and limits; mutual exclusion with `photoReference` and `backdrop`.
**Effort:** S
### T2 — Ownership and storage
- [ ] Organization-scoped Property load; `imageKind`, `unlistedFeatures` on the row and in variations.
**Effort:** S
### T3 — Prompt
- [ ] Extend the text-free builder with answers and safe specs; never facts or names.
**Effort:** M
### T4 — No silent invention
- [ ] 422 `photo_or_choice_required` for requests with no photo or choice (start and regenerate), before credits.
**Effort:** S
### T5 — Audit and legacy
- [ ] Open audit + `acknowledged`; check legacy error display.
**Effort:** S
### T6 — Verify
- [ ] TC-EDIT-067-01…09; `/security-review`.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/infographics/dto/generate-from-chat.dto.ts` | T1 | edit |
| `api/src/modules/infographics/services/generations.service.ts` | T2, T4, T5 | edit |
| `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` | T3 | edit |
| `api/src/modules/ai-generation/services/infographic-prompt.builder.ts` | T3 | edit |
| `client/src/components/editor/legacy/RightSidebar.tsx` | T5 | edit only if the 422 breaks it |
| `client/src/components/ai-chat/AIChatBox.tsx` | T5 | edit only if the 422 breaks it |
| `api/tests/infographics/illustrative-property-generation.spec.ts` | T6 | new |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/infographics/illustrative-property-generation.spec.ts --reporter=verbose
```

## Anti-patterns for this story

- **Do not keep any path that invents a house without the agent's choice.** AC4 covers start and regenerate.
- **Do not put locality or address in the prompt**, even as "style" — the model may write it as text.
- **Do not check credits before the 422.** A refused request costs nothing and touches no provider.

*Tasks created: 2026-12-15*
