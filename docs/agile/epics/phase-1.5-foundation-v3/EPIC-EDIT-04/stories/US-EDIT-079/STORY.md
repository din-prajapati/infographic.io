---
title: Story Card — US-EDIT-079
type: story
tags: [orion, story]
updated: 2026-12-29
---

# Story Card — US-EDIT-079 — "Made for your photo" layouts in Design from my listing

> **Status:** 🔲 Ready for implementation — written 2026-12-29 as a Codex assignment ([handoff](../../../../../sessions/2026-12-29_codex-handoff.md))
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-17](../../milestones/M-EDIT-17-ai-layout-planner.md) · **Size:** S · **Estimate:** 3–4 h · **Created:** 2026-12-29

---

## Story

*As an* agent with a listing photo
*I want* layouts made for my photo next to the ready-made ones
*So that* I can pick the one that suits my property.

---

## Context

Joins 077 (plans) and 078 (builder) into the existing layout step of `DesignFromListingCard` (US-EDIT-074).

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** With a durable listing photo, the layout step requests plans once and shows up to three "Made for your photo" layouts before the curated ones, each with a thumbnail and the same preview and keep behaviour. Without a photo the step is unchanged.
- [ ] **AC2 [error-path]:** While planning, the curated layouts are already usable; the planned ones appear when ready (no blocking spinner). A planning failure or `fallback: true` shows curated layouts only, with no error message.
- [ ] **AC3 [regression]:** The rest of the flow (picture choice, confirm before paying, result, Keep as one undo step) is unchanged and works with a planned layout.
- [ ] **AC4 [contract]:** A mocked Playwright test: photo listing → planned + curated layouts → pick a planned one → "Your photo as it is" → Keep → Undo, with every `/api` call answered inside the test (pattern: `e2e/editor/v3-design-from-listing.spec.ts`). Run headless against local: `CI=true PLAYWRIGHT_BASE_URL=http://localhost:5000`.

---

## Out of Scope

- Server and builder changes beyond wiring.
- A live planner call (owner-approved, after merge).

---

## Engineering / PR

- **Runtime path:** `DesignFromListingCard` → `POST /api/v1/layouts/plan` (077) → `buildPlannedLayout` (078) → existing preview and keep.
- **Branch:** `feat/edit/us-edit-079-made-for-your-photo` → PR into the milestone branch (after 077 and 078 are in it).

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-079-01 | Component | P0 | Photo listing → planned layouts first, curated still shown | 🔲 | |
| TC-EDIT-079-02 | Component | P0 | Planning fails or falls back → curated only, no error | 🔲 | |
| TC-EDIT-079-03 | Component | P1 | No photo → no planning request | 🔲 | |
| TC-EDIT-079-04 | E2E | P0 | Mocked flow: planned layout → as it is → Keep → Undo | 🔲 | |

---

## AI Implementation Prompt

```text
Story US-EDIT-079. Read AGENTS.md, the M-EDIT-17 milestone, STORY.md, TASKS.md and DesignFromListingCard.tsx. Needs 077 and 078 merged into the milestone branch.
Component tests mock the API; the Playwright test mocks every /api call and runs headless against local only. Gate 1 + scope check. PR into the milestone branch; do not merge.
```
