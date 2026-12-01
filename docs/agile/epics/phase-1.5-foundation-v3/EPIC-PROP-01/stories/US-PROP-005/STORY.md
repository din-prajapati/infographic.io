---
title: Story Card — US-PROP-005
type: story
tags: [orion, story, phase-1.5]
updated: 2026-10-30
---

# Story Card — US-PROP-005 — Template version and proven flag

> **Status:** ✅ Done — merged in PR #91 (`main` @ `cfd6f7c`, 2026-11-30); staging seed refresh 2026-12-01; AC2 and AC3 verified on staging 2026-12-01. Production refresh is part of BL-57.
> **Epic:** [EPIC-PROP-01](../../EPIC.md)
> **Milestone:** [M-PROP-03-template-contract](../../milestones/M-PROP-03-template-contract.md)
> **Size:** S
> **Depends on:** [US-PROP-004](../US-PROP-004/STORY.md) merged into M-PROP-03; then 005 starts from that milestone branch. Independent of US-PROP-001 per runbook D1: M-PROP-03 reaches main first; M-PROP-01 later rebases and preserves both sides of the shared service/DTO edits.
> **Created:** 2026-10-29 | **Closed:** 2026-12-01
> **Source:** Phase 1.5 restructure — [ADR-003](../../../../../decisions/ADR-003-phase-1-close-and-phase-1.5.md)

---

## Story

*As* the product owner curating templates
*I want* templates to carry a version and a "proven" mark, and designs to remember which template version they came from
*So that* kits can later be built only from stable, proven templates, and changing a template never silently changes existing designs

---

## Storage decision

The curated gallery templates are `Infographic` rows with `aiModel: 'canvas-template'`; their metadata lives in
`propertyData.canvasDesign` JSON. `version` (int) and `proven` (bool) belong **in that JSON — no Prisma migration**. The
`Template` Prisma model is the AI generation template-selection table, not the gallery, so it is not touched.

`Infographic.templateId` always points at the default `Template` row (a constraint placeholder set in `DesignsService.save()`),
so a design's source canvas template is recorded as `canvasDesign.sourceTemplateId` (the canvas-template row's id) and
`canvasDesign.sourceTemplateVersion` in the design's own JSON.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** `StarterCanvasTemplate` in `api/scripts/data/premium-templates.data.ts` gains `version: number` and `proven: boolean`; all curated premium templates have `version: 1` and `proven: true`. `npm run check` and `npm run test:unit` pass.
- [x] **AC2 [happy-path]:** `seed-premium-templates.ts` writes `version` and `proven` on create, and on `--refresh` writes `version + 1` to each refreshed canvas-template row (only `aiModel: 'canvas-template'` rows); a user design created earlier with `sourceTemplateVersion: 1` still has `1` afterwards. — ✅ 2026-12-01 on staging (`ep-billowing-cell`): `--refresh --dry-run` planned 5 refreshes (version 1 → 2, proven true), the real `--refresh` refreshed 5, created 0; database read-back: all 5 curated rows `version: 2`, `proven: true`.
- [x] **AC3 [happy-path]:** `GET /api/v1/canvas-templates?visibility=admin_curated` returns numeric `version` and boolean `proven` on every item; the curated items show `proven: true` and `version ≥ 1`. A row seeded before this story (no `version` in its JSON) is returned as `version: 1` (`version ?? 1`), so the AC holds before the first `--refresh`. — ✅ 2026-12-01 on staging (`ae6d9ed`), signed-in QA session: HTTP 200, 5 curated templates, each `version: 2` (number) and `proven: true` (boolean).
- [x] **AC4 [security]:** `POST` / `PUT /api/v1/canvas-templates` with `proven: true` in the body still respond 200/201, but the stored `canvasDesign` has `proven` absent or `false` — only the seed script can set it. (The global `forbidNonWhitelisted` pipe may instead reject the unknown key with 400 — either outcome passes, as long as nothing is stored.)
- [x] **AC5 [happy-path]:** `POST /api/v1/designs` with `sourceTemplateId` and `sourceTemplateVersion: 1` stores both in `canvasDesign`, and `GET /api/v1/designs/:id` returns them.
- [x] **AC6 [rollback]:** `DesignsService.save()` rebuilds `canvasDesign` on every `PUT` — it must carry `version`, `proven`, `sourceTemplateId` and `sourceTemplateVersion` forward from the existing row (the same way it carries `visibility`). A design created with `sourceTemplateVersion: 1`, then `PUT` without those fields, still returns them; a curated template re-saved through `PUT /api/v1/canvas-templates/:id` keeps its `version` and `proven`. Covered in `template-version-proven.spec.ts` with a mocked prisma update.
- [x] **AC7 [error-path]:** When a design POST or PUT supplies `sourceTemplateVersion: 0`, `-1`, `1.5` or `'1'`, the `@IsInt()` / `@Min(1)` decorators in `create-design.dto.ts` reject it (HTTP 400 at the API boundary); integer `1` and an omitted sourceTemplateVersion are accepted. Covered by DTO validation cases in `template-version-proven.spec.ts`.

---

## Out of Scope

- The Look picker — US-EDIT-022 filters by `proven`; this story only exposes it
- The client sending `sourceTemplateId`/`sourceTemplateVersion` when a template is used — `designsApi.save` builds a fixed body today; wiring it belongs to US-EDIT-022, where the template is picked. This story makes the API accept, store, return and keep them.
- Versioning user-saved templates
- Any Prisma migration
- Kit definitions (EPIC-KIT-01, Phase 2)

---

## Engineering / PR

- **Branch:** `feat/prop/us-prop-005-template-version` (base: `feat/prop/m-03-template-contract`)
- **PR:** #_____
- **Primary files touched:**
  - `api/scripts/data/premium-templates.data.ts` — `version`, `proven` on the interface and curated templates
  - `api/scripts/seed-premium-templates.ts` — write on create; increment on `--refresh`; show in dry-run and summary
  - `api/src/modules/designs/services/designs.service.ts` — expose `version`/`proven` in `findAdminCuratedTemplates()`; never persist `proven` from a request; store and return `sourceTemplateId`/`sourceTemplateVersion`
  - `api/src/modules/designs/dto/create-design.dto.ts` — optional `sourceTemplateId`, `sourceTemplateVersion` (no `proven`)
  - `api/tests/canvas/template-version-proven.spec.ts` — new

---

## AI Implementation Prompt

> Paste this block into Claude Code to implement the story.

```
Context: Buildographic (code name InfographicAI) — NestJS API; curated canvas templates are Infographic rows
(aiModel 'canvas-template') with metadata in propertyData.canvasDesign JSON. See CLAUDE.md.

Story: US-PROP-005 — Template version and proven flag

Acceptance Criteria:
AC1: StarterCanvasTemplate gains version + proven; curated templates version 1, proven true.
AC2: Seed writes both on create; --refresh increments version on canvas-template rows only; user designs untouched.
AC3: GET /api/v1/canvas-templates?visibility=admin_curated returns version + proven on every item.
AC4: POST/PUT /api/v1/canvas-templates never persists proven from the request body (still 200/201).
AC5: POST /api/v1/designs stores sourceTemplateId + sourceTemplateVersion in canvasDesign; GET returns them.
AC6: save() rebuilds canvasDesign on PUT — carry version, proven, sourceTemplateId, sourceTemplateVersion forward from the
     existing row (like visibility). AC3: return version ?? 1 for rows seeded before this story.
AC7: DTO validation accepts integer sourceTemplateVersion >= 1 or omission and rejects zero, negatives, fractions and strings.

Constraints:
- NO Prisma migration — version/proven live in canvasDesign JSON. Do not touch the Template Prisma model (it is AI template
  selection, not the gallery). US-PROP-001 adds a migration in the same wave; don't add another.
- Infographic.templateId is a placeholder to the default Template row — record provenance as canvasDesign.sourceTemplateId/Version.
- Do not add proven to CreateDesignDto, and never spread the DTO into canvasDesign.

Out of Scope: Look picker (US-EDIT-022) · versioning user templates · any migration · kits.

Primary files (do NOT touch others): api/scripts/data/premium-templates.data.ts · api/scripts/seed-premium-templates.ts ·
api/src/modules/designs/services/designs.service.ts · api/src/modules/designs/dto/create-design.dto.ts ·
api/tests/canvas/template-version-proven.spec.ts (new)

Rules: touch only these files; run `npm run check` and `npm run test:unit`; report files changed, ACs checked, test output.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PROP-005-01 | Unit | P0 | happy-path: `StarterCanvasTemplate` in gains `version: number` and `p… | 🔲 | |
| TC-PROP-005-02 | Unit | P0 | happy-path: `seed-premium-templates.ts` writes `version` and `proven`… | 🔲 | |
| TC-PROP-005-03 | Unit | P0 | happy-path: returns numeric `version` and boolean `proven` on every i… | 🔲 | |
| TC-PROP-005-04 | Unit | P1 | security: `POST` / with `proven: true` in the body still respond 20… | 🔲 | |
| TC-PROP-005-05 | Unit | P0 | happy-path: with `sourceTemplateId` and `sourceTemplateVersion: 1` st… | 🔲 | |
| TC-PROP-005-06 | Integration | P1 | rollback: `DesignsService.save()` rebuilds `canvasDesign` on every … | 🔲 | |
| TC-PROP-005-07 | Unit | P0 | error-path: When a design POST or PUT supplies `sourceTemplateVersion… | 🔲 | |

### Manual verification and Given/When/Then

The generated TC table above maps to AC numbers. The original manual scenarios are retained below with stable descriptive IDs to avoid confusing their former numbers with the generated rows.

| ID | Given / When / Then | Evidence / status |
|---|---|---|
| MANUAL-005-GALLERY | Given existing curated rows, when GET canvas-templates with admin_curated visibility runs before refresh, then every result has numeric version and boolean proven | PASS against the implemented Nest API; the all-proven-true check is deferred until refresh |
| MANUAL-005-PROVEN | Given an authenticated test user, when POST/PUT attempts top-level or nested proven/version injection, then it cannot grant canonical trusted metadata | PASS; top-level unknown metadata rejected, nested input cannot grant canonical proven/version |
| MANUAL-005-PROVENANCE | Given sourceTemplateId and sourceTemplateVersion 1 on a new design, when POST then PUT omits provenance, then GET and list retain its original provenance | PASS against the API |
| MANUAL-005-INVALID | Given an otherwise valid request, when sourceTemplateVersion is 0, -1, 1.5 or string 1, then HTTP validation returns 400 | PASS against the API |
| MANUAL-005-REFRESH | Given a design with sourceTemplateVersion 1, when the post-merge operator refresh increments curated versions, then the user's design still returns version 1 | DEFERRED: milestone must merge first; do not run live refresh during the story |
| MANUAL-005-SEEDED | Given dev/staging then production after milestone merge, when dry-run and live refresh finish one command at a time, then curated rows have proven true and version >= 1 | DEFERRED: no live refresh or production operation performed |

Read-only `seed-premium-templates.ts --refresh --dry-run` exited 0. Throwaway HTTP account cleanup passed. Mocked seed tests cover create/refresh version behavior without mutating gallery rows.

**Status key:** 🔲 Not run · ✅ Pass · ⚠️ Pass with finding · ❌ Fail · ⏸ Blocked

---

## Definition of Done

- [x] All ACs checked ✅ · all test cases run and recorded — 7/7 ACs; TC-01–05/07 ✅, TC-06 ⚠️ (unit only)
- [x] `npm run check` · `npm run test:unit` pass — both exit 0, 2026-10-30; independent review remains pending
- [x] Independent Opus review and AC4 security review approved - 2026-10-30; see [OPUS-REVIEW.md](./OPUS-REVIEW.md)
- ⏭️ Seed `--refresh` run on dev/staging, then production after merge (one operator command at a time, verified at the data layer) — staging ✅ 2026-12-01 (refresh, then `update-template-images.ts` to restore real images: 13 image slots, 4 thumbnails); production pending in BL-57 → staging ✅; production moved to BL-57
- [x] PR merged (PR #91)
- [x] [TASKS.md](./TASKS.md) fully checked ✅ · STORY.md status `✅ Done`

---

## Implementation Update (log)

> Appended by code-agent during/after implementation. Newest entries on top.

### 2026-10-30 — Codex implementation and internal verification
- Implementation complete in the five scoped production/test files. Separate Codex internal review verdict: APPROVE. This is not independent Opus/security approval and does not authorize merge or Done.
- Red-to-green: initial targeted tests 20 failed / 3 passed (exit 1); final targeted suite 23/23 passed. Full `npm run check` exit 0. Full `npm run test:unit` exit 0: backend 838 passed across 62 files; client 407 passed / 1 skipped across 22 files (existing skip retained).
- Actual HTTP checks passed: pre-refresh gallery metadata types; provenance POST/PUT/GET/list; invalid versions HTTP 400; top-level and nested malicious bodies cannot grant canonical proven/version. Test account cleanup passed. Read-only seed dry-run exit 0; no live refresh was run.
- Coordinator added runtime architecture map, ENV.yaml and rule-loading scaffold; no new environment variables. Gate 4 local endpoint smoke evidence above is complete for the implemented paths. Post-merge staging/production seed checks, staging browser/E2E, PR merge, independent Opus/security review and closeout remain pending.
- Evidence logs live under root `.agent-logs/prop-005-check.log`, `prop-005-unit.log` and the coordinator's HTTP/dry-run report. Logs are gitignored; this entry records the durable result.

### 2026-10-30 — Codex QA contract preparation; independent review pending
- Reconciled dependency/refresh timing with the newer handoff and M-PROP-03 runbook: 004 precedes 005; no dependency on 001; live seed refresh follows milestone merge, dev/staging before production, dry-run and row checks required.
- User-authorized temporary ADR-004 execution exception: separate Codex QA, test, implementation and internal-review agents; Opus independent review and AC4 security review wait for quota refresh. No main merge, production deployment or closeout in this preparation.
- Added AC7 for the existing integer/minimum DTO requirement and concrete Given/When/Then cases; no new production file scope. Refresh the ORION lock after contract edits.
- Source trace: global whitelist ValidationPipe → CreateDesignDto → DesignsService.save → propertyData.canvasDesign; save reconstructs that JSON on PUT and currently carries only visibility. Gallery reads filter canvas-template rows; the seed's refresh query is scoped to its system user and aiModel canvas-template. No live DB or runtime verification was performed by QA; baseline gates, smoke checks and dry-run evidence remain pending.

### 2026-10-30 — Opus review of PR #83
- AC6 added: `save()` rebuilds `canvasDesign` on every PUT, so provenance — and a curated template's `version`/`proven` — would be lost on the first re-save.
- AC3 returns `version ?? 1` so it holds before the first `--refresh`. Client wiring of provenance is out of scope (US-EDIT-022).

### 2026-10-29 — hardened by /new-story
- Found against the code: the draft put `version`/`proven` on the `Template` Prisma model — the wrong table. Gallery templates are `Infographic` rows; both fields go in `canvasDesign` JSON, with no migration.
- "Design stores templateId" was ambiguous: `Infographic.templateId` is a placeholder, so provenance is `canvasDesign.sourceTemplateId/Version`.

---

*Story drafted: 2026-10-29 · hardened: 2026-10-29*

### 2026-10-30 - Resume: independent Opus review

- Requested Codex implementation / Opus review assignment retained. Independent claude-opus-5-5 static review is saved in [OPUS-REVIEW.md](./OPUS-REVIEW.md); source was supplied with reviewer tools disabled. Review success is not runtime or deployment verification.
- Verdict APPROVE; security PASS; no blocking findings. Non-blocking suggestions are recorded without expanding implementation scope. Post-merge seed checks remain unchecked. Gate 1 rerun evidence is recorded in the task handoff.
- No push, PR, merge, live seed refresh, production deploy or story closeout performed.
