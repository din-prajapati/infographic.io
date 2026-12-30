---
title: Story Card — US-EDIT-082
type: story
tags: [orion, story, assistant]
updated: 2026-12-29
---

# Story Card — US-EDIT-082 — Live progress while the Assistant works, and no dead ends

> **Status:** ✅ Done — merged into `main` on 2026-12-30 in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (milestone M-EDIT-18, rebase-and-merge).
> **Closed:** 2026-12-30
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-18](../../milestones/M-EDIT-18-check-before-you-send.md) · **Size:** S · **Estimate:** 3 h · **Created:** 2026-12-29

---

## Story

*As an* agent waiting for the Assistant
*I want* to see what it is doing and for how long, and to be offered something useful when it can't help
*So that* I trust it is working and never hit a wall.

---

## Context

QA-13 (2026-12-29): during a run the panel shows an empty assistant bubble with no step text and no elapsed time;
the steps appear only after the run ends. QA-12: "Reading your request" appears twice. A request the Assistant
cannot do ends in "I can't do that here yet." (`UNSUPPORTED` in `assistant.service.ts`) with nothing to press.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When a run's `step` events arrive one by one, each step label appears in the assistant message as it arrives — before the run ends — with a spinner on the current step, and a header "Working · Ns" whose seconds count up once a second from the moment the request was sent.
- [x] **AC2 [happy-path]:** When the run ends, the steps fold into one line "Done · N steps · Ns · K AI request(s)", where N is the number of steps, Ns the run's whole seconds, and K the number of model calls the server reports on the `done` event (new optional field `modelCalls` in `assistantEventSchema`); K = 0 reads "no AI request". The folded line opens to the step list.
- [x] **AC3 [edge-case]:** When any run is shown, "Reading your request" appears at most once in it — in the live list, in the folded list, and after an answer (Yes/No) to a question that starts a second run.
- [x] **AC4 [error-path]:** When the server answers `unsupported`, the panel shows "I can't do that yet." followed by buttons for things it can do: **Check before I send**, **Design ideas**, and **Make a version**; a request that mentions posting or sharing (Instagram, WhatsApp, Facebook, post, share) also offers **Export**. Each button runs that action. The text "I can't do that here yet." no longer appears anywhere in the panel.
- [x] **AC5 [error-path]:** When a run ends with an error or is stopped, the timer stops, no "Done" line is shown, and the existing "Didn't finish" card (or the stopped state) is shown instead.

---

## Out of Scope

- Streaming the model's own text token by token.
- Showing the model's reasoning.
- New actions behind the dead-end buttons (they run existing actions only).

---

## Engineering / PR

- **Runtime path:** server `step` events → `assistantAdapter.ts` `PartsBuilder` → `StepsPart` in `V3AssistantPanel.tsx`. Find why steps are not drawn while running (the SSE response, the proxy, or the part renderer) before changing anything; record the cause in TASKS.md.
- **Branch:** `feat/edit/m-18-check-before-you-send`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-082-01 | Unit | P0 | Steps streamed with delays → each label visible before `done`; timer reads 0s, then 1s, 2s | ✅ | unit, 2026-12-29 |
| TC-EDIT-082-02 | Unit | P0 | `done` with modelCalls 1 after 3 steps → "Done · 3 steps · Ns · 1 AI request" | ✅ | unit, 2026-12-29 |
| TC-EDIT-082-03 | Unit | P1 | Server path for a typed message emits "Reading your request" once; panel shows it once, also after a Yes answer | ✅ | unit, 2026-12-29 |
| TC-EDIT-082-04 | Unit | P0 | `unsupported` for "Post this to Instagram" → "I can't do that yet." + Check, Design ideas, Make a version, Export | ✅ | unit, 2026-12-29 |
| TC-EDIT-082-05 | Unit | P1 | Error mid-run → timer stops, no Done line, Didn't finish card | ✅ | unit, 2026-12-29 |

---

## AI Implementation Prompt

```text
Story US-EDIT-082. Read the M-EDIT-18 milestone, this STORY.md and TASKS.md, assistantAdapter.ts,
V3AssistantPanel.tsx (StepsPart, ErrorPart), assistant.service.ts (execute, UNSUPPORTED), the controller's SSE
writer, and server/index.ts's proxy for /api/v1. Find the cause before fixing. Gate 1: npm run check + npm run test:unit.
```

## Final closeout — 2026-12-30

- [x] All acceptance criteria pass; every test case in the table above is ✅ (unit, 2026-12-29/30).
- [x] Walked on localhost: "Working · Ns" while running; steps fold into "Done · 5 steps · 6s · 1 AI request"; a clean check reads "no AI request".
- [x] Gate 1 green on the merged head `64eb0316` (pre-push: API 2746, client 2057 passed / 1 skipped) and in CI (Gate 1, Build & Unit Tests, Prisma migrations, Scope).
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main` at `f6302eef` with owner authorization (2026-12-30).
- Production promotion is not part of this closeout; staging deploys from `main`.
