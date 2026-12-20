---
title: Tasks — US-EDIT-062
type: tasks
tags: [orion, ai-assistant, generation, backdrop]
updated: 2026-12-16
---

# Tasks — US-EDIT-062

> **Story:** [US-EDIT-062](./STORY.md) · **Branch:** `feat/edit/us-edit-062-backdrop-server-path` · **PR:** #_____
> **PR scope:** Add an optional `backdrop` request to the generation start: listing photo staged server-side, mood in the text-free prompt, user-scoped request id, progress on status. Poster path unchanged.

## Four-Pillars Pre-flight

- [x] **Brain** — STORY.md ACs; BL-66 items 1–3; BL-63; ADR-006 rules 3 and 9; US-AI-051 text-free prompt.
- [x] **Muscle** — local `POST /infographics/generations` works on a QA account with image generation mocked; one saved Property with a durable photo.
- [x] **Map** — `generate-from-chat.dto.ts`, `generations.service.ts` (generateFromChat, getStatus, emitProgress calls), `ai-orchestrator.service.ts` (~286 composition branch, ledger ~600), `infographic-prompt.builder.ts` (~407), `properties.service.ts` (`isListingMedia`), `infographics.controller.ts` (upload-photo staging dir).
- [x] **Env** — `npm run dev`; a local Postgres for the migration check if the schema changes.

## Tasks

### T1 — DTO and validation
- [x] `BackdropRequestDto` nested in `GenerateFromChatDto`: `propertyId`, `mood?` (≤200), `requestId` (UUID v4); `backdrop` and `photoReference` mutually exclusive.
**Effort:** S
### T2 — Listing photo staging and ownership
- [x] Load the property scoped to the caller's organization (404 otherwise); pick the first durable listing photo; stage it as a UUID file in the upload directory; pass it as `photoReference`. No photo → run without a reference.
**Effort:** M
### T3 — Text-free prompt with mood
- [x] Backdrop runs force `composition: 'background'`; the text-free builder takes `mood`; no listing facts in the prompt.
**Effort:** S
### T4 — Request id de-duplication
- [x] Store `requestId` with the row (column + unique `(userId, requestId)` or `propertyData` + lookup — decide during Map, prefer the unique index); a repeat returns the first id before any credit check or provider call.
**Effort:** M
### T5 — Progress on status
- [x] Persist the last `{step, stepLabel, progress}` when progress is emitted; `getStatus` returns them when present.
**Effort:** S
### T6 — Verify
- [x] TC-EDIT-062-01…08; `/security-review`; migration check if T4 adds a column.
**Effort:** S

### T7 — Labels and no-text on the photo path (owner decisions 2026-12-17)
- [x] Photo backdrop → V3 generate with the photo as `style_reference_images`, `GENERAL` style, `BACKDROP_NEGATIVE_PROMPT`; prompt without the US-AI-051 framing.
- [x] `background` audit opened before the provider call (fails closed); `backdropUsedPhoto` + `auditId` on variations.
- [x] Number plates in `BACKDROP_NEGATIVE_PROMPT` ("number plates, license plates, vehicle registration"), owner decision 2026-12-17 after TC-EDIT-068-09 attempt 3; same terms as M-EDIT-15's illustrative prompt (merged `688ec64`). A plate check belongs to the listing-photo paid run, when approved.
**Effort:** S

## Build notes (2026-12-16)

- Built on `feat/edit/m-13-generate-background`, based on `feat/edit/m-15-ai-design-without-photo` @ `7d15d6d` (M-EDIT-15 changed the same generation start and is not merged). One milestone branch, no per-story branch.
- **Muscle:** generation verified with providers mocked in unit tests only; no local server run, no real provider call.
- **Map decisions:** T4 adds `Infographic.requestId` + unique `(userId, requestId)` (migration `20261217000000_generation_request_id`); T5 adds `Infographic.progress` (migration `20261217000100_generation_progress`). `npm run check:migrations` passed on an empty local Postgres 16.
- **Photo staging (T2):** only an https photo in this app's bucket under `design-media/<caller's org or user-id>/` is staged (read via the storage SDK, re-encoded to JPEG with sharp). Any other host, or another owner's upload, → text-free run without a photo. The server never fetches an arbitrary URL from a listing record.
- **No photo (T3):** the backdrop prompt asks for a decorative backdrop and never a house (ADR-007 §3), rather than US-AI-051's "property photo as full background".
- **Mood (T3):** deception refusal (`isDeceptiveImageRequest`) runs on it before credits; features the Listing lacks are removed (`removeUnlistedFeatures`, recorded as `backdrop.leftOutFeatures`); digits, contact details and identifying words are stripped (`sanitizeIllustrativeText`). Q2 to the planning session (2026-12-16) asks to confirm the feature removal.
- **Security review (T6):** manual (the `/security-review` skill needs `origin/HEAD`). Fixed: staging restricted to the caller's own uploads. Noted, unchanged: `GET /:id/status` has no ownership check (pre-existing; the ids are unguessable cuids and the new fields are fixed step labels).

- **T7 (2026-12-17):** the photo backdrop was a V4 remix (photo as the source image), not a style reference as the owner
  message assumed; it is now a V3 style reference so ADR-007 §2a holds and the no-text settings apply. Pricing is
  unchanged (`getTotalCost` already used the tier model for the V3 fallback). Not yet run for real (needs R2 and approval).

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/infographics/dto/generate-from-chat.dto.ts` | T1 | edit |
| `api/src/modules/infographics/services/generations.service.ts` | T2, T4, T5 | edit |
| `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` | T3, T5 | edit |
| `api/src/modules/ai-generation/services/infographic-prompt.builder.ts` | T3, T7 | edit |
| `api/src/modules/ai-generation/services/ideogram.service.ts` (owner-approved fix 2026-12-16) | T3, T7 | edit |
| `api/src/modules/infographics/services/backdrop-photo.ts` | T2 | new |
| `api/src/modules/ai-generation/services/backdrop-scene.ts` | T3 | new (owner decisions 2026-12-20: the scene prompt) |
| `api/src/config/image-generation.config.ts`, `api/src/modules/ai-generation/services/ideogram.service.ts`, `api/tests/ai-generation/ideogram-style-options.spec.ts` | T3 | edit (2026-12-20: 4:5 size) |
| `api/prisma/schema.prisma` + `api/prisma/migrations/20261217000000_generation_request_id/`, `20261217000100_generation_progress/` | T4, T5 | edit / new |
| `api/tests/infographics/backdrop-generation.spec.ts` | T6 | new |
| `shared/property-features.ts` + `api/tests/infographics/illustrative-property-generation.spec.ts` | T3 | edit (2026-12-19: lead-in words go with a removed feature) |
| `api/tests/ai-generation/generation-resilience.spec.ts`, `api/tests/ai-generation/image-persistence.spec.ts` | T6 | edit (2026-12-19: `completed` is the last write) |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/infographics/backdrop-generation.spec.ts --reporter=verbose
DATABASE_URL=postgresql://…/empty_db npm run check:migrations   # only if schema.prisma changed
```

## Anti-patterns for this story

- **Do not accept a URL or `data:` image from the browser.** The server finds the listing photo itself.
- **Do not change the poster path.** Every existing generation spec must pass unchanged (AC6).
- **Do not de-duplicate after the credit check.** The repeat must return before `assertCanSpend` and before any provider call.
- **Do not log the prompt, mood text or listing facts.** Ids and sizes only.

*Tasks created: 2026-12-14*
