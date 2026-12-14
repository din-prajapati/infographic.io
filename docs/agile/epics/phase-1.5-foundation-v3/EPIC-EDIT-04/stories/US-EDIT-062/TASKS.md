---
title: Tasks — US-EDIT-062
type: tasks
tags: [orion, ai-assistant, generation, backdrop]
updated: 2026-12-14
---

# Tasks — US-EDIT-062

> **Story:** [US-EDIT-062](./STORY.md) · **Branch:** `feat/edit/us-edit-062-backdrop-server-path` · **PR:** #_____
> **PR scope:** Add an optional `backdrop` request to the generation start: listing photo staged server-side, mood in the text-free prompt, user-scoped request id, progress on status. Poster path unchanged.

## Four-Pillars Pre-flight

- [ ] **Brain** — STORY.md ACs; BL-66 items 1–3; BL-63; ADR-006 rules 3 and 9; US-AI-051 text-free prompt.
- [ ] **Muscle** — local `POST /infographics/generations` works on a QA account with image generation mocked; one saved Property with a durable photo.
- [ ] **Map** — `generate-from-chat.dto.ts`, `generations.service.ts` (generateFromChat, getStatus, emitProgress calls), `ai-orchestrator.service.ts` (~286 composition branch, ledger ~600), `infographic-prompt.builder.ts` (~407), `properties.service.ts` (`isListingMedia`), `infographics.controller.ts` (upload-photo staging dir).
- [ ] **Env** — `npm run dev`; a local Postgres for the migration check if the schema changes.

## Tasks

### T1 — DTO and validation
- [ ] `BackdropRequestDto` nested in `GenerateFromChatDto`: `propertyId`, `mood?` (≤200), `requestId` (UUID v4); `backdrop` and `photoReference` mutually exclusive.
**Effort:** S
### T2 — Listing photo staging and ownership
- [ ] Load the property scoped to the caller's organization (404 otherwise); pick the first durable listing photo; stage it as a UUID file in the upload directory; pass it as `photoReference`. No photo → run without a reference.
**Effort:** M
### T3 — Text-free prompt with mood
- [ ] Backdrop runs force `composition: 'background'`; the text-free builder takes `mood`; no listing facts in the prompt.
**Effort:** S
### T4 — Request id de-duplication
- [ ] Store `requestId` with the row (column + unique `(userId, requestId)` or `propertyData` + lookup — decide during Map, prefer the unique index); a repeat returns the first id before any credit check or provider call.
**Effort:** M
### T5 — Progress on status
- [ ] Persist the last `{step, stepLabel, progress}` when progress is emitted; `getStatus` returns them when present.
**Effort:** S
### T6 — Verify
- [ ] TC-EDIT-062-01…08; `/security-review`; migration check if T4 adds a column.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/infographics/dto/generate-from-chat.dto.ts` | T1 | edit |
| `api/src/modules/infographics/services/generations.service.ts` | T2, T4, T5 | edit |
| `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` | T3, T5 | edit |
| `api/src/modules/ai-generation/services/infographic-prompt.builder.ts` | T3 | edit |
| `api/src/modules/infographics/services/backdrop-photo.ts` (TBC) | T2 | new |
| `api/prisma/schema.prisma` + `api/prisma/migrations/<ts>_generation_request_id/` (TBC) | T4 | edit / new |
| `api/tests/infographics/backdrop-generation.spec.ts` | T6 | new |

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
