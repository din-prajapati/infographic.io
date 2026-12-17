---
title: Story Card — US-EDIT-071
type: story
tags: [orion, story, phase-1.5, ai, generation, imagery]
updated: 2026-12-15
---

# Story Card — US-EDIT-071 — Old generate endpoint: no invented house

> **Status:** 🟡 In Review — implemented on `feat/edit/m-15-ai-design-without-photo` 2026-12-15 (T1: `dto.photos` never reaches the image, so every request gets the 422)
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-15-ai-design-without-photo](../../milestones/M-EDIT-15-ai-design-without-photo.md)
> **Size:** S
> **Depends on:** US-EDIT-067 (reuses `photoOrChoiceRequired()`)
> **Author / reviewer:** Claude Opus (paid generation path, ADR-004) / Codex
> **Created:** 2026-12-15 | **Closed:** —
> **Source:** Build-session finding on US-EDIT-067 (2026-12-15); owner decision 2026-12-15. [ADR-007](../../../../../decisions/ADR-007-ai-imagery-and-listings.md) §3

---

## Story

*As* the product owner
*I want* the old `POST /infographics/generate` endpoint to refuse a request that has no listing photo
*So that* no route can still invent a house without the agent's choice

---

## Context

US-EDIT-067 closed the no-photo path on `POST /infographics/generations` (start and regenerate). The older
`POST /infographics/generate` (`infographics.controller.ts` ~98 → `InfographicsService.generate` →
`AiOrchestrator.generateInfographic`) still reaches the "property photo as full background" poster prompt. Nothing in
the app calls it today (`infographicsApi.generate` in `client/src/lib/api.ts` has no caller), but any API client can.
A guard inside the orchestrator broke 27 unrelated tests, so the guard goes at this route's own entry.

---

## Acceptance Criteria

- [x] **AC1 [refuse at entry]:** `InfographicsService.generate` throws `photoOrChoiceRequired()` (422
  `photo_or_choice_required`, the same body as US-EDIT-067) as its first step, before the organization lookup or
  default-org creation, the usage check, the template choice, the record create and any provider call. No row is
  created and nothing is charged or counted.
- [x] **AC2 [photos field]:** T1 checks whether `dto.photos` ever reaches the orchestrator as the background image.
  If it does, a request whose `photos` holds at least one https URL that the orchestrator uses is allowed through
  unchanged. If it does not (expected), every request gets the 422, and the finding is written in the PR.
- [x] **AC3 [no other change]:** `POST /infographics/generations` and every other route behave exactly as before
  (regression tests). The orchestrator is not changed.
- [x] **AC5 [no dead code]:** (Owner decision 2026-12-15.) The route's old body is deleted, not kept as an unreachable
  method. Git history keeps it if the route is ever re-enabled.
- [x] **AC4 [logs]:** The refusal logs ids only (`userId`, no request body); the existing `JSON.stringify(result)` log
  line is not extended.

---

## Out of Scope

- Removing the endpoint or `infographicsApi.generate` (a separate decision once API customers are known)
- Any change to `AiOrchestrator` or the poster prompt itself
- Rewriting the route's console logging (pre-existing)

---

## Engineering / PR

- **Branch:** `feat/edit/m-15-ai-design-without-photo` (single-agent milestone branch)
- **Primary files touched:** see [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-071 — Old generate endpoint: no invented house (M-EDIT-15). Read ADR-007 §3 and US-EDIT-067 AC4.
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-071/.
VERIFIED CONTEXT (2026-12-15, milestone branch):
- Route: api/src/modules/infographics/controllers/infographics.controller.ts ~98 (@Post('generate')).
- Service: api/src/modules/infographics/services/infographics.service.ts generate() — org lookup/heal, then
  usageLimitService.assertCanGenerate, template choice, prisma.infographic.create, fire-and-forget orchestrator.
- photoOrChoiceRequired() is exported from ai-generation/services/ai-orchestrator.service.ts (US-EDIT-067).
- GenerateInfographicDto has photos?: string[] (URLs).
Rules: tests first; touch only mapped files; do not change the orchestrator; Gate 1; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-071-01 | Unit | P0 | No photo → 422 `photo_or_choice_required`; no org create, usage check, record create or orchestrator call | ✅ | 422 before org lookup/create, usage, template, row, orchestrator |
| TC-EDIT-071-02 | Unit | P0 | User with no organization → 422 and no default org created | ✅ | no default org created |
| TC-EDIT-071-03 | Unit | P1 | `photos` behaviour per AC2 (allowed only if the orchestrator really uses it) | ✅ | `photos` is read nowhere after the DTO → 422 too |
| TC-EDIT-071-04 | Unit | P1 | `POST /infographics/generations` unchanged (regression) | ✅ | photo request on /generations still starts |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 · `/security-review`
- [ ] Reviewed by Codex; part of the M-EDIT-15 milestone PR

---

*Story created: 2026-12-15*
