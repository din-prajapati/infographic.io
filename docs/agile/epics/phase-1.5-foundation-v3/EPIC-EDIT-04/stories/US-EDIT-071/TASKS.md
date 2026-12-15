---
title: Tasks — US-EDIT-071
type: tasks
tags: [orion, ai, generation]
updated: 2026-12-15
---

# Tasks — US-EDIT-071

> **Story:** [US-EDIT-071](./STORY.md) · **Branch:** `feat/edit/m-15-ai-design-without-photo` · **PR:** milestone PR
> **PR scope:** 422 at the entry of the old `POST /infographics/generate`; nothing else.

## Four-Pillars Pre-flight

- [ ] **Brain** — ADR-007 §3; US-EDIT-067 AC4; STORY.md ACs.
- [ ] **Muscle** — unit tests run with the orchestrator mocked.
- [ ] **Map** — `infographics.service.ts` (generate), `infographics.controller.ts` (~98), `ai-orchestrator.service.ts` (read only: does `dto.photos` reach the image prompt?).
- [ ] **Env** — `npm run dev` not required; unit tests only.

## Tasks

### T1 — Check the photos field
- [ ] Trace `dto.photos` through `generateInfographic`; record the answer (used as background or not) in the PR.
**Effort:** XS
### T2 — Guard
- [ ] `photoOrChoiceRequired()` as the first step of `InfographicsService.generate` (AC1, AC2).
**Effort:** XS
### T3 — Verify
- [ ] TC-EDIT-071-01…04; Gate 1; `/security-review`.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `api/src/modules/infographics/services/infographics.service.ts` | T2 | edit |
| `api/tests/infographics/legacy-generate-no-photo.spec.ts` | T3 | new |
| Existing specs that call `InfographicsService.generate` with no photo | T3 | fixture update only, marked "Contract change (US-EDIT-071)" |

## Test Commands

```bash
npm run check && npm run test:unit
cd api && npx vitest run tests/infographics/legacy-generate-no-photo.spec.ts --reporter=verbose
```

## Anti-patterns for this story

- **Do not put the guard in the orchestrator.** It broke 27 unrelated tests; the entry point is enough.
- **Do not create the default organization before refusing.** A refused request leaves nothing behind.

*Tasks created: 2026-12-15*
