---
title: Story Card — US-PAY-121
type: story
tags: [orion, pay, fair-use, rate-limit, assistant]
updated: 2026-12-08
---

# Story Card — US-PAY-121

> **Status:** 🔲 Not Started
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-06-usage-ledger-fair-use](../../milestones/M-PAY-06-usage-ledger-fair-use.md)
> **Linear:** —
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** —

---

## Story

*As* the owner of Buildographic
*I want* free AI actions capped per user per day (5 on Free, 20 on paid plans) and per minute (20), enforced on the
server from the usage ledger
*So that* no account can cost more in free actions than its plan earns, while paid actions and manual editing keep
working.

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `shared/credits.ts` exports `FAIR_USE = { freePlanDaily: 5, paidPlanDaily: 20,
      burstPerMinute: 20, resetTimeZone: 'Asia/Kolkata' }`; no other file holds these numbers.
- [ ] **AC2 [happy-path]:** `FairUseService.check(user)` in `api/src/modules/usage/fair-use.service.ts` counts today's
      ledger rows for the user where `source = 'assistant'`, `credits = 0` and `providerCalled = true`, with "today"
      starting at 00:00 Asia/Kolkata; the limit is `freePlanDaily` when the user has no organization or its plan tier
      is `FREE`, else `paidPlanDaily`.
- [ ] **AC3 [rate-limit]:** In `AssistantService.run()`, before any model call, a free run (credits 0) from a user at the
      daily limit is rejected with HTTP 429 and body `{ code: 'daily_limit', limit, used, resetsAt }` (`resetsAt` = next
      00:00 IST as ISO); a run under the limit proceeds.
- [ ] **AC4 [rate-limit]:** The 21st `POST /assistant/runs` from the same user within 60 seconds is rejected with 429
      `{ code: 'burst_limit', retryAfterSeconds }`, counted per user (not per IP), whether the run is free or paid.
- [ ] **AC5 [happy-path]:** Runs that are paid (credits > 0), local presets (`/assistant/runs/local`), runs refused or
      cancelled before a model call, and manual editing are never blocked by the daily cap and do not count towards
      it.
- [ ] **AC6 [happy-path]:** Run N asks counts each ask: N asks started together count as N towards the cap, and asks
      beyond the limit are rejected individually with `daily_limit`.
- [ ] **AC7 [happy-path]:** `GET /api/v1/assistant/fair-use` returns `{ limit, used, remaining, resetsAt }` for the
      signed-in user (401 when signed out), for the UI in US-PAY-122.
- [ ] **AC8 [edge-case]:** A user whose ledger cannot be read is not blocked (fail open) and the failure is logged as
      `fair_use_check_failed` with ids only.

---

## Out of Scope

- The limit message in the UI (US-PAY-122)
- Monthly caps, paid add-ons to raise the cap, or per-plan values beyond Free / paid
- Caps on generation or make editable (they are paid actions)
- Changing the global throttler for other routes

---

## Engineering / PR

- **Branch:** `feat/pay/m-06-usage-ledger-fair-use`
- **PR:** milestone PR
- **Primary files touched:**
  - `shared/credits.ts` — `FAIR_USE`
  - `api/src/modules/usage/fair-use.service.ts` — new
  - `api/src/modules/assistant/assistant.service.ts` — check before the run
  - `api/src/modules/assistant/assistant.controller.ts` — per-user burst limit, `GET fair-use`
  - `api/src/common/guards/proxy-aware-throttler.guard.ts` — per-user tracker for the runs route (TBC; or a ledger/run count)
  - `api/tests/usage/fair-use.service.spec.ts`, `api/tests/assistant/*.spec.ts` — tests

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root.

Story: US-PAY-121 — Fair-use caps on free AI actions (server)

As the owner, I want free AI actions capped at 5/day on Free, 20/day per user on paid plans and 20/minute, enforced on
the server from the ledger, so that no account costs more in free actions than its plan earns.

Acceptance Criteria: see STORY.md AC1–AC8. Depends on US-PAY-117.
Out of Scope: see STORY.md.
Primary files: see STORY.md — touch nothing else.

Rules:
- Count only rows that actually called a provider (providerCalled = true) and are free (credits = 0).
- Day boundary is 00:00 Asia/Kolkata for every user.
- Reject before any model call; fail open if the ledger can't be read.
- Run Gate 1 before declaring done.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PAY-121-01 | Unit | P0 | Given a Free user with 5 counted runs today, when a 6th free run starts, then 429 `daily_limit` with `resetsAt` = next 00:00 IST | 🔲 | |
| TC-PAY-121-02 | Unit | P0 | Given a paid user with 19 counted runs, then the 20th proceeds and the 21st is rejected | 🔲 | |
| TC-PAY-121-03 | Unit | P0 | Given a user at the cap, then a paid run and a local preset still proceed | 🔲 | |
| TC-PAY-121-04 | Unit | P0 | Given refused / cancelled-before-call rows, then they don't count | 🔲 | |
| TC-PAY-121-05 | Unit | P0 | Given runs at 23:59 and 00:01 IST, then they fall on different days | 🔲 | |
| TC-PAY-121-06 | Unit | P1 | Given 21 runs in 60 s from one user, then the 21st gets 429 `burst_limit`; another user is unaffected | 🔲 | |
| TC-PAY-121-07 | Unit | P1 | Given the ledger read throws, then the run proceeds and `fair_use_check_failed` is logged | 🔲 | |

---

## Definition of Done

- [ ] All ACs checked ✅
- [ ] All test cases run and recorded
- [ ] Gate 1 passes
- [ ] Gate 4 passes (backend)
- [ ] [TASKS.md](./TASKS.md) task list fully checked
- [ ] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

---

*Story created: 2026-12-08*
