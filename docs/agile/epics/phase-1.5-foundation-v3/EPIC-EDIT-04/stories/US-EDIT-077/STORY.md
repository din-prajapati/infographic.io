---
title: Story Card — US-EDIT-077
type: story
tags: [orion, story]
updated: 2026-12-29
---

# Story Card — US-EDIT-077 — Plan layouts for a listing photo (server, metered, cached)

> **Status:** 🔲 Ready for implementation — written 2026-12-29 as a Codex assignment ([handoff](../../../../../sessions/2026-12-29_codex-handoff.md))
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-17](../../milestones/M-EDIT-17-ai-layout-planner.md) · **Size:** M · **Estimate:** 4–6 h · **Created:** 2026-12-29

---

## Story

*As an* agent with a listing photo
*I want* the app to work out where text can sit on my photo
*So that* I get layouts that never cover my property.

---

## Context

`LayoutPlannerService` exists and is tested but nothing calls it. This story gives it a server entry point that reads the listing photo itself (never a URL from the browser), meters the call, and caches the answer so the same photo is never paid for twice.

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** **Endpoint:** `POST /api/v1/layouts/plan` with `{ propertyId }` (JWT) returns up to three distinct plans `{ templateId, scrimSide, palette }` for the property's first durable listing photo. Distinct means a different `templateId` or `scrimSide`; the first is the planner's choice and the others are the next-best options (extend the prompt to return a ranked list of up to 3, each validated with the existing `isValidPlannerIntent`).
- [ ] **AC2 [security]:** **Ownership:** A property outside the caller's organization → 404 before any provider call. No durable photo → 400 `{ code: 'no_photo' }`. The photo is resolved on the server the way `api/src/modules/infographics/services/backdrop-photo.ts` does it (`firstListingPhoto` + `ownStorageKey`); a photo hosted elsewhere is never fetched.
- [ ] **AC3 [idempotency]:** **Cache:** Plans are stored per photo (key: the photo's storage key) and returned without a provider call on repeat requests, for every user of the same organization.
- [ ] **AC4 [contract]:** **Metering:** Each provider call writes one usage-ledger row (provider, model, tokens/cost, outcome) like other Assistant calls; credits charged: 0 (owner default, see the milestone). It counts toward fair use (`FAIR_USE` in `shared/credits.ts`) and is refused with the existing fair-use error when over the limit.
- [ ] **AC5 [error-path]:** **Failure:** A provider failure returns `{ plans: [DEFAULT_INTENT], fallback: true }`, never a 500; nothing is cached.
- [ ] **AC6 [security]:** **Privacy:** Logs carry ids, counts and durations only (no photo URL, no reasoning text).

---

## Out of Scope

- Client changes (US-EDIT-078/079).
- Changing the three layout styles.
- Any live provider call without the owner's approval.

---

## Engineering / PR

- **Runtime path:** client → `POST /api/v1/layouts/plan` → new controller → `LayoutPlannerService` (OpenAI GPT-4o Vision).
- Cache: a small Prisma model or a JSON field. A schema change needs a migration (`npm run check:migrations` against an empty local Postgres) and a row in the file map.
- **Branch:** `feat/edit/us-edit-077-layout-plan-endpoint` → PR into `feat/edit/m-17-ai-layout-planner`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-077-01 | Unit | P0 | Owned property with a photo → up to 3 distinct valid plans | 🔲 | |
| TC-EDIT-077-02 | Unit | P0 | Other organization → 404, no provider call | 🔲 | |
| TC-EDIT-077-03 | Unit | P0 | No durable photo or a foreign host → 400 `no_photo`, no fetch | 🔲 | |
| TC-EDIT-077-04 | Unit | P0 | Second request for the same photo → cached, no provider call | 🔲 | |
| TC-EDIT-077-05 | Unit | P1 | Ledger row written; over fair use → refused | 🔲 | |
| TC-EDIT-077-06 | Unit | P1 | Provider failure → default plan, `fallback: true`, nothing cached | 🔲 | |

---

## AI Implementation Prompt

```text
Story US-EDIT-077. Read AGENTS.md, the M-EDIT-17 milestone, STORY.md, TASKS.md, layout-planner.service.ts, planner-intent.types.ts and backdrop-photo.ts.
OpenAI is mocked in every test; no live call. If you need a schema change, add a migration and run the migration check against a local Postgres only.
Gate 1 + scope check. PR into feat/edit/m-17-ai-layout-planner; do not merge.
```
