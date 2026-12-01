---
title: Tasks — US-PROP-005
type: tasks
tags: [orion, prop, templates, versioning]
updated: 2026-10-30
---

# Tasks — US-PROP-005

> **Story:** [US-PROP-005](./STORY.md) — Template version and proven flag
> **Branch:** `feat/prop/us-prop-005-template-version` (base: `feat/prop/m-03-template-contract`, after 004)
> **PR:** #_____
> **PR scope:** `version` + `proven` on curated canvas templates (JSON), seed write/increment, API exposure, `proven` never accepted from requests, design source-template provenance, unit test. No migration.

---

## Four-Pillars Pre-flight

- [x] **Brain** — Read `designs.service.ts`: why `Infographic.templateId` is a placeholder (see `save()` and `getDefaultTemplateId()` in the seed); where `save()` writes `canvasDesign`; how `findAdminCuratedTemplates()` differs from `findAll()`.
- [x] **Muscle** — `npx tsx api/scripts/seed-premium-templates.ts --dry-run` runs; `GET /api/v1/canvas-templates?visibility=admin_curated` returns the curated rows; `canvasDesign.version` is absent today. — run 2026-12-01 (`--refresh --dry-run`, exit 0)
- [x] **Map** — Look at one canvas-template row's `propertyData.canvasDesign` in Prisma Studio. — rows read back 2026-12-01 (Prisma read instead of Studio)
- [x] **Env** — `npm run dev`, `npm run check`, `npm run test:unit` green; no migration file added on this branch. — CI Gate 1 on PR #91 / #92

QA source trace (2026-10-30): global whitelist validation → `CreateDesignDto` → `DesignsService.save` create/update JSON → `findOne`/`findAll`/`findAdminCuratedTemplates`; seed refresh reads system-user `canvas-template` rows and reconstructs `canvasDesign`. This source inspection does not establish live DB state, a successful dry run or green baseline gates; those remain coordinator checks. No dependency on 001 and no Prisma migration (runbook D1/D2).

Execution exception authorized by the user: separate Codex QA/test/implementation/internal-review agents; Opus independent and AC4 security reviews wait for quota refresh. No main merge, production deployment or closeout in this session.

---

## Tasks

### T1 — Seed data fields
- [x] `version: number`, `proven: boolean` on `StarterCanvasTemplate`; `1` / `true` on every curated template. `npm run check`.

**ACs:** AC1 · **Effort:** XS

### T2 — Seed script
- [x] Create: write `version`, `proven`. `--refresh`: `version = (existing ?? 1) + 1`, canvas-template rows only. Dry-run prints "version N → N+1"; summary shows both.

**ACs:** AC2 · **Effort:** S

### T3 — Expose in `findAdminCuratedTemplates()`
- [x] Map `version ?? 1` and `proven ?? false`, so rows seeded before this story still return a numeric `version` (AC3).

**ACs:** AC3 · **Effort:** XS

### T4 — `proven` stripped; source-template provenance
- [x] DTO: optional `sourceTemplateId` (`@IsString`), `sourceTemplateVersion` (`@IsInt @Min(1)`); no `proven`.
- [x] `save()`: never write `proven` from the request; store `sourceTemplateId`/`Version` on create; on update carry `version`, `proven`, `sourceTemplateId`, `sourceTemplateVersion` forward from `existingCanvasDesign` (AC6); return them from `findOne`/`findAll`.

**ACs:** AC4, AC5, AC6, AC7 · **Effort:** S

### T5 — Unit test
- [x] `api/tests/canvas/template-version-proven.spec.ts`: every curated template `proven === true`, integer `version ≥ 1`, none undefined; plus TC-PROP-005-05 (update carries the four fields forward; mocked prisma).
- [x] Cover AC7 DTO invalid integer/minimum values, create/read provenance, request proven protection and gallery metadata fallbacks; exact Given/When/Then contracts and HTTP evidence are in STORY.md under Manual verification.

**ACs:** AC1, AC3, AC4, AC5, AC6, AC7 · **Effort:** XS

### T6 — Manual check and post-merge operator evidence
- [x] Before review: read-only `--refresh --dry-run` exit 0 and request-body/provenance HTTP checks passed; throwaway account cleanup passed. No live refresh performed.
- ⏭️ After milestone merge only (runbook D3): operator runs `--refresh --dry-run`, reads the planned version increments, then `--refresh` on shared dev/staging and verifies rows; repeat in production. Complete refresh-dependent TC-PROP-005-01 and -03 then. Keep this task pending until actual evidence exists. — **staging done 2026-12-01**: dry run (5 planned) → `--refresh` (5 refreshed, 0 created; the tag backfill re-derived the 5 format badges the refresh had reset — net unchanged) → rows verified (`version: 2`, `proven: true`) → `update-template-images.ts` (images were reset to SVG stubs by the refresh; 13 slots + 4 thumbnails restored to `/template-assets/`). Production: BL-57. Production part moved to BL-57.

**ACs:** AC2–AC5 · **Effort:** XS

---

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/scripts/data/premium-templates.data.ts` | T1 | fields |
| `api/scripts/seed-premium-templates.ts` | T2 | write + increment |
| `api/src/modules/designs/services/designs.service.ts` | T3, T4 | expose, strip, provenance |
| `api/src/modules/designs/dto/create-design.dto.ts` | T4 | provenance fields |
| `api/tests/canvas/template-version-proven.spec.ts` | T5 | new |

---

## Test Commands

```bash
npm run check
npm run test:unit
cd api && npx vitest run tests/canvas/template-version-proven.spec.ts --reporter=verbose
npx tsx api/scripts/seed-premium-templates.ts --refresh --dry-run
```

---

## Anti-patterns for this story

- **Adding a Prisma migration.** These fields live in JSON; US-PROP-001 already adds a migration in this wave, and a stray second one muddles the deploy history.
- **Adding `proven` to `CreateDesignDto`.** Its absence is the guard; an optional DTO field invites a future `...dto` spread to persist it.
- **Widening the `--refresh` query beyond `aiModel: 'canvas-template'`.** A name match alone could overwrite a user's design that shares a template's name.

---

*Tasks created: 2026-10-29*

### 2026-10-30 - Independent review and Gate 1 rerun

Opus APPROVE; security PASS; no blocking findings. See OPUS-REVIEW.md. npm run check exit 0; npm run test:unit exit 0 (838 backend and 407 client tests passed, one existing client skip). Logs: root .agent-logs/prop-005-resume-check.log and prop-005-resume-unit.log. Post-merge seed refresh, staging browser checks, CI and merge remain pending; story is not Done.
