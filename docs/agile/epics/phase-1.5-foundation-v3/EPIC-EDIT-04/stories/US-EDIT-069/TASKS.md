---
title: Tasks — US-EDIT-069
type: tasks
tags: [orion, ai, compliance]
updated: 2026-12-15
---

# Tasks — US-EDIT-069

> **Story:** [US-EDIT-069](./STORY.md) · **Branch:** `feat/edit/us-edit-069-refusals-and-markets` · **PR:** #_____
> **PR scope:** Deception refusals; `Organization.country`; shared market policy table enforced on server and client.

## Four-Pillars Pre-flight

- [x] **Brain** — ADR-007 §4.4, §4.7; STORY.md ACs.
- [x] **Muscle** — US-EDIT-066 and 068 merged; Assistant runs locally.
- [x] **Map** — `assistant-llm.service.ts`, `assistant.service.ts`, `generations.service.ts`, `schema.prisma`, settings panes.
- [x] **Env** — `npm run dev`; empty DB for the migration check.

## Tasks

### T1 — Refusals
- [x] Router prompt rule + server-side phrase check on AI image requests; refusal text; recorded as `refused`.
**Effort:** S
### T2 — Country
- [x] `Organization.country` + migration (default `IN`); Settings › Organization select.
**Effort:** S
### T3 — Policy table and enforcement
- [x] `shared/ai-image-policy.ts`; server 403; client hides features and locks labels.
**Effort:** M
### T4 — Verify
- [x] TC-EDIT-069-01…05.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/assistant/assistant-llm.service.ts` | T1 | edit |
| `api/src/modules/assistant/assistant.service.ts` | T1 | edit |
| `api/src/modules/infographics/services/generations.service.ts` | T1, T3 | edit |
| `api/prisma/schema.prisma` + `api/prisma/migrations/<ts>_organization_country/` | T2 | edit / new |
| `client/src/features/settings/panes/OrganizationPane.tsx` (TBC) | T2 | edit |
| `shared/ai-image-policy.ts` | T3 | new |
| `client/src/components/editor/v3/AiImageLabel.tsx` | T3 | edit |
| `api/tests/assistant/deception-refusals.spec.ts` | T4 | new |
| `api/tests/infographics/ai-image-policy.spec.ts` | T4 | new |
| `api/src/modules/users/users.controller.ts` | T2 | edit (`GET`/`PATCH /users/organization/market`; reported 2026-12-16) |
| `api/src/modules/users/users.service.ts` | T2 | edit (market read and set) |

## Test Commands

```bash
npm run check && npm run test:unit
DATABASE_URL=postgresql://…/empty_db npm run check:migrations
```

## Anti-patterns for this story

- **Do not refuse legitimate style words** ("realistic", "photorealistic style"). Only refuse hiding the AI origin.
- **Do not fill in market values without the lawyer's answer.** Ship defaults only.
- **Do not enforce the policy only in the client.** The server decides.

*Tasks created: 2026-12-15*
