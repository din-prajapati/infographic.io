---
title: Tasks — US-EDIT-076
type: tasks
tags: [orion, ai, generation, prompt]
updated: 2026-12-24
---

# Tasks — US-EDIT-076

> **Story:** [STORY.md](./STORY.md)
> **Branch:** `feat/edit/us-edit-076-no-photo-prompt`
> **Base:** local `hotfix/edit/backdrop-completion-and-prompt` @ `b565075d`
> **PR:** none — no push, PR or merge in this session.

## Four Pillars Pre-flight

- [x] **Brain** — AC1–AC6 and exclusions in STORY.md; owner decision 2026-12-24 and paid-run finding recorded.
- [x] **Muscle** — file map and commands below.
- [x] **Map** — existing [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd); runtime chain in STORY.md.
- [x] **Env** — no new environment variables; mock-based tests only, no DB, no provider, no dev server.
- [x] **Rules** — [scaffold.json](./scaffold.json).

## Task Breakdown

### T1 — Story and tasks

- [x] Write STORY.md, TASKS.md and scaffold.json.
- **Commit:** `docs(edit): T1 write story and tasks — US-EDIT-076`.

### T2 — Exterior prompt, parking and negative prompt (tests first)

- [ ] Write TC-EDIT-076-01…06 and the dated contract changes to TC-EDIT-067-01, -17 and -19 first; see them fail.
- [ ] Change `design-scene.ts` exterior, balcony and amenities scenes; `typicalHomeOf` parking kind; negative prompt additions.
- [ ] Targeted vitest run green.
- **ACs:** AC1–AC6. **Effort:** S.
- **Commit:** `feat(edit): T2 fill the frame with the home and greenery in the no-photo prompt — US-EDIT-076`.

### T3 — Evidence

- [ ] Gate 1 (`npm run check`, full API unit suite), scope check; tick ACs and test cases with evidence.
- **Commit:** `docs(edit): T3 record verification — US-EDIT-076`.

## File → Task Map

| File | Task | ACs | Change |
|------|:----:|-----|--------|
| `api/src/modules/ai-generation/services/design-scene.ts` | T2 | 1, 2, 4, 5 | exterior/balcony/amenities scenes, parking wording |
| `api/src/modules/ai-generation/services/infographic-prompt.builder.ts` | T2 | 2, 3 | `typicalHomeOf` parking kind; `illustrativeStyleOptions` negative prompt additions |
| `api/tests/infographics/illustrative-property-generation.spec.ts` | T2 | all | new TCs; dated contract changes to TC-EDIT-067-01/-17/-19 |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-076/STORY.md` | T1, T3 | all | story |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-076/TASKS.md` | T1, T3 | all | tasks |
| `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-076/scaffold.json` | T1 | all | rules scope |

## Exact Test Commands

```bash
cd api && npx vitest run --config vitest.config.ts tests/infographics/illustrative-property-generation.spec.ts
npm run check
cd api && npx vitest run --config vitest.config.ts --testTimeout 20000
node scripts/check-task-scope.mjs --base origin/main --title "US-EDIT-076"
```

Gates 2–4: N/A (no frontend, no schema, no dev server; no paid provider call).

## Anti-patterns

- Do not name what must not appear (cars, walls, text) in the prompt; it goes in the negative prompt.
- Do not add a feature, adjective or count the Listing lacks.
- Do not call Ideogram, even as a "dry run".

*Tasks created: 2026-12-24*
