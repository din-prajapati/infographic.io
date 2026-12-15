---
title: Tasks — US-EDIT-065
type: tasks
tags: [orion, ai, audit]
updated: 2026-12-15
---

# Tasks — US-EDIT-065

> **Story:** [US-EDIT-065](./STORY.md) · **Branch:** `feat/edit/us-edit-065-ai-image-audit` · **PR:** #_____
> **PR scope:** New `AiImageAudit` + `AiImageAuditEvent` models, service, read endpoint, Terms version constant, retention job.

## Four-Pillars Pre-flight

- [x] **Brain** — ADR-007 §4; ADR-006 rules 2, 5; STORY.md ACs.
- [x] **Muscle** — local Postgres for the migration check; unit tests run without a DB.
- [x] **Map** — `schema.prisma`, `assistant-retention.service.ts` (job precedent), `usage-ledger` module, `terms.json`.
- [x] **Env** — `npm run dev`; `DATABASE_URL` to an empty throwaway DB for `check:migrations`.

## Tasks

### T1 — Models and migration
- [x] `AiImageAudit`, `AiImageAuditEvent`, cascades from User, indexes on (`organizationId`, `createdAt`) and (`createdAt`).
**Effort:** S
### T2 — Service
- [x] `open`, `record` (append-only, idempotent), `labelState`; ids-only logging.
**Effort:** M
### T3 — Terms version
- [x] `shared/terms.ts` constant + test against `terms.json`.
**Effort:** XS
### T4 — Read endpoint and retention job
- [x] Organization-scoped `GET /api/v1/ai-image-audits/:id`; daily retention job with `AI_IMAGE_AUDIT_RETENTION_DAYS`.
**Effort:** S
### T5 — Verify
- [x] TC-EDIT-065-01…06 unit; TC-07 cascade checked by hand on local Postgres 16; `/security-review` clean (2026-12-15)
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/prisma/schema.prisma` + `api/prisma/migrations/<ts>_ai_image_audit/` | T1 | edit / new |
| `api/src/modules/ai-image-audit/ai-image-audit.module.ts` | T2, T4 | new |
| `api/src/modules/ai-image-audit/ai-image-audit.service.ts` | T2 | new |
| `api/src/modules/ai-image-audit/ai-image-audit.controller.ts` | T4 | new |
| `api/src/modules/ai-image-audit/ai-image-audit-retention.service.ts` | T4 | new |
| `api/src/app.module.ts` | T2 | edit |
| `shared/terms.ts` | T3 | new |
| `api/tests/ai-image-audit/ai-image-audit.service.spec.ts` | T5 | new |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/ai-image-audit --reporter=verbose
DATABASE_URL=postgresql://…/empty_db npm run check:migrations
```

## Anti-patterns for this story

- **Do not put answers or notes in the usage ledger.** ADR-006 rule 5.
- **Do not allow updates or deletes from application code** except the retention job and user-delete cascade.
- **Do not log `note`.** It is free text and may hold personal data.

*Tasks created: 2026-12-15*
