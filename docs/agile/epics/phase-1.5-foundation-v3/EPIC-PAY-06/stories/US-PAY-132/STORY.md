---
title: Story Card — US-PAY-132
type: story
tags: [orion, pay, m-pay-07, credits]
updated: 2026-12-09
---

# Story Card — US-PAY-132

> **Status:** 🔲 Not Started
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-07-credits-pricing-switch](../../milestones/M-PAY-07-credits-pricing-switch.md)
> **Linear:** —
> **Size:** S
> **Created:** 2026-12-09 | **Closed:** —

---

## Story

*As* the owner of Buildographic
*I want* Free plan exports to carry a small Buildographic watermark
*So that* Free users who like the product have a reason to upgrade, and paid exports stay clean.

**Title:** Watermark on Free exports

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `exportCanvasToImage` / `downloadCanvas` in `client/src/lib/canvasExport.ts` draw a watermark ("Made with Buildographic", bottom-right, 40% opacity, scaled to the export size) when the organization's plan is FREE.
- [ ] **AC2 [happy-path]:** Exports on every paid plan (Starter and above) have no watermark.
- [ ] **AC3 [security]:** The plan comes from the server (the session's organization via the credits / quota response), not from localStorage; if the plan is unknown, the export is watermarked.
- [ ] **AC4 [happy-path]:** The export review and preview show the watermark the file will carry, so there is no surprise after download.

---

## Out of Scope

- One-off watermark removal purchase (deferred)
- Watermarking server-side renders or shared links
- Custom brand watermark

---

## Engineering / PR

- **Branch:** `feat/pay/m-07-credits-pricing-switch`
- **PR:** milestone PR (opens when M-PAY-07's Acceptance is complete; stacked on #116)
- **Primary files touched:**
  - `client/src/lib/canvasExport.ts` — see TASKS.md
  - `client/src/components/editor/v3/V3ExportReview.tsx` — see TASKS.md
  - `client/src/components/editor/v3/V3Editor.tsx` — plan source
  - `client/src/lib/__tests__/canvasExport.watermark.spec.ts` — new

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root; EPIC-PAY-06 "Decisions taken" for every number.

Story: US-PAY-132 — Watermark on Free exports

As the owner of Buildographic, I want Free plan exports to carry a small Buildographic watermark so that Free users who like the product have a reason to upgrade, and paid exports stay clean.

Acceptance Criteria: see STORY.md. Out of Scope: see STORY.md.
Files: see TASKS.md "File → Task Map" — touch nothing else (the CI scope check enforces it).

Rules:
- Prisma is canonical; direct Prisma via `import { prisma } from '../../database/prisma.client'`. Wouter only.
- Money in integer rupees / paise; never floats for amounts.
- Ids and amounts only in rows and logs; never prompt text or listing facts; never a model or provider name to the client.
- Never weaken or skip failing tests; when a contract changes, say so in a comment in the test.
- Run Gate 1 before declaring done.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PAY-132-01 | Unit (client) | P0 | FREE → watermark drawn; SOLO → none | 🔲 | |
| TC-PAY-132-02 | Unit (client) | P0 | unknown plan → watermarked | 🔲 | |
| TC-PAY-132-03 | Manual | P1 | downloaded PNG matches the preview | 🔲 | |

---

## Definition of Done

- [ ] All ACs checked ✅
- [ ] All test cases run and recorded
- [ ] Gate 1 passes
- [ ] Gates 2/3/4 pass where they apply
- [ ] [TASKS.md](./TASKS.md) task list fully checked
- [ ] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

---

*Story created: 2026-12-09*
