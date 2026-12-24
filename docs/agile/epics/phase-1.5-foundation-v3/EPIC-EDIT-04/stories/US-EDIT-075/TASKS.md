---
title: Tasks — US-EDIT-075
type: tasks
tags: [orion, ai, generation, ideogram]
updated: 2026-12-24
---

# Tasks — US-EDIT-075

> **Story:** [STORY.md](./STORY.md)
> **Branch:** `feat/edit/us-edit-075-ideogram-4-6-photo-remix`
> **Base:** `hotfix/edit/backdrop-completion-and-prompt` @ `b565075d`
> **PR:** none in this session (no push, PR or merge).

## Four Pillars Pre-flight

- [x] **Brain** — AC1–AC5 and exclusions in STORY.md; API fields from the Ideogram v2 docs (GET, 2026-12-24).
- [x] **Muscle** — exact file map and commands below.
- [x] **Map** — existing [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd); runtime chain in STORY.md.
- [x] **Env** — one new optional env var `IDEOGRAM_PHOTO_REMIX_MODEL` (default off). Tests are mock-based: no DB, no provider credentials, no paid calls.
- [x] **Rules** — [scaffold.json](./scaffold.json).

## PR Scope Summary

Add Ideogram 4.6 Remix as an opt-in model for the listing-photo path, record the model actually used in spend and ledger, and leave the 4.0 request unchanged by default.

## Task Breakdown

### T1 — Story and tasks

- [x] Write STORY.md, TASKS.md and scaffold.json.
- **Commit:** `docs(edit): T1 write story and tasks — US-EDIT-075`.

### T2 — Switch, env validation and price

- [x] Tests first: resolver, env validation values, price key.
- [x] `resolvePhotoRemixModel()` + `PHOTO_REMIX_4_6_*` constants in `image-generation.config.ts`; optional enum in `env.validation.ts`; placeholder in `.env.example`; `ideogram-4-6-remix` $0.06 UNVERIFIED in `ai-models.config.ts`.
- **ACs:** AC1, AC5. **Commit:** `feat(edit): T2 add the photo remix model switch and the 4.6 price — US-EDIT-075`.

### T3 — 4.6 request in IdeogramService

- [x] Tests first: 4.6 fields, 4.0 byte-for-byte, unsafe image, 4xx/5xx, no prompt in logs.
- [x] `composeWithSourceImage(..., remixModel = resolvePhotoRemixModel())` branches to the v2 4.6 endpoint.
- **ACs:** AC2, AC3, AC4. **Commit:** `feat(edit): T3 send the listing photo to Ideogram 4.6 Remix when switched on — US-EDIT-075`.

### T4 — Orchestrator bills the model actually used

- [x] Tests first: switch on/off model + cost in UsageRecord and ledger; partial unsafe failure.
- [x] Photo branch resolves the remix model once, passes it to the service and records `ideogram-4-6-remix` when on.
- **ACs:** AC2, AC4, AC5. **Commit:** `feat(edit): T4 record the photo remix model actually used — US-EDIT-075`.

### T5 — Evidence

- [x] Tick ACs/TCs with evidence; record gate output.
- **Commit:** `docs(edit): T5 record verification — US-EDIT-075`.

## File → Task Map

| File | Task | ACs | Change |
|------|:----:|-----|--------|
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-075/STORY.md` | T1, T5 | all | story + evidence |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-075/TASKS.md` | T1, T5 | all | tasks + evidence |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-075/scaffold.json` | T1 | all | rules scope |
| `api/src/config/image-generation.config.ts` | T2 | 1, 2 | switch resolver, 4.6 request constants |
| `api/src/config/env.validation.ts` | T2 | 1 | optional enum |
| `.env.example` | T2 | 1 | placeholder + doc |
| `api/src/config/ai-models.config.ts` | T2 | 5 | `ideogram-4-6-remix` $0.06 UNVERIFIED |
| `api/tests/config/env.validation.spec.ts` | T2 | 1 | new cases only |
| `api/tests/ai-generation/photo-remix-4-6.spec.ts` | T2, T3, T4 | 1–5 | new mocked contract tests |
| `api/src/modules/ai-generation/services/ideogram.service.ts` | T3 | 2, 3, 4 | 4.6 branch in `composeWithSourceImage` |
| `api/src/modules/ai-generation/services/ai-orchestrator.service.ts` | T4 | 2, 4, 5 | photo branch: pass + bill the model used |

## Exact Test Commands

```bash
cd api && npx vitest run --config vitest.config.ts tests/ai-generation/photo-remix-4-6.spec.ts tests/config/env.validation.spec.ts tests/ai-generation/ideogram.service.spec.ts
npm run check
cd api && npx vitest run --config vitest.config.ts --testTimeout 20000
node scripts/check-task-scope.mjs --base origin/main --title "US-EDIT-075"
```

No dev server, no DB, no provider calls.

## Task Checklist

- [x] T1
- [x] T2 (`a1b27ef6`)
- [x] T3 (`3a588c75`)
- [x] T4 (`bd1ac772`)
- [x] T5
- [x] Gate 1 passes (`npm run check` clean; 124 files / 2498 tests).

## Anti-patterns

- Do not call Ideogram in any form (including `dry_run=true`).
- Do not change the 4.0 request when the switch is off.
- Do not return a safety-blocked (empty url) image as a variation.
- Do not log prompts or listing facts.

*Tasks created: 2026-12-24*
