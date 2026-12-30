---
title: Story Card — US-EDIT-086
type: story
tags: [orion, story, assistant]
updated: 2026-12-29
---

# Story Card — US-EDIT-086 — Results say what changed, in plain words; the panel reads as actions, not a chat

> **Status:** ✅ Done — merged into `main` on 2026-12-30 in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (milestone M-EDIT-18, rebase-and-merge).
> **Closed:** 2026-12-30
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-18](../../milestones/M-EDIT-18-check-before-you-send.md) · **Size:** S · **Estimate:** 3 h · **Created:** 2026-12-29

---

## Story

*As an* agent reading an Assistant result
*I want* to be told exactly what will change on my design, in a plain sentence
*So that* I can decide to keep it without guessing.

---

## Context

- **QA-12 (P2):** Design ideas results say "Changed: Layout, Colours" for every template. That list is hard-coded in `resolvers/designIdeas.ts:93`. `ResultCard.tsx:86` prints "I assumed {assumed}", which reads badly with US-EDIT-083's new sentence ("I assumed Picked for a 3 BHK…").
- **QA-14 (P3):** The panel reads as a toolbar with chat styling. Pills and cards are actions, but every result sits in a chat bubble with an avatar under a user "message" that is really a button press.
- **US-TPL-011 overlap:** that branch adds `transactions: ['sale' | 'rent']` to template metadata (`shared/templateTransactions.ts`). US-EDIT-083's fit table also says sale/rent per template. Reading the template's own value, when it is there, keeps the two from disagreeing, without editing template data here.

**Proposal for QA-14 (how far to go):** a light change, not a redesign. A press of a pill or card shows in the thread as a small action line ("▸ Design ideas"), not as a chat bubble. Its result shows as a card without the assistant avatar bubble. Typed messages and the Assistant's own sentences keep the chat look. The home screen, the composer and the cards stay as they are.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When a design idea result is shown, "Changed" lists what actually differs between the current design and that idea, worked out in code. It can include: "Template: India Tower Story → Premium Listing — Story", "Size: 1080 × 1350 → 1080 × 1920" (only when it differs), "Photos: kept" or "Photos: template sample", and "Listing text: kept". It never shows "Layout, Colours" as a fixed list.
- [x] **AC2 [happy-path]:** When a result has a reason (`assumed`), it is shown as its own sentence, without the "I assumed" prefix. A reason that already starts with "I " is shown unchanged.
- [x] **AC3 [happy-path]:** When a template's own metadata has `transactions` (from US-TPL-011), design ideas use it for the sale/rent fit instead of the US-EDIT-083 table. Without it, the table is used as today.
- [x] **AC4 [happy-path]:** When an action is started from a pill, card, chip or fix button (not typed), the thread shows it as an action line with the action's name and no chat bubble. Its result card shows without the assistant avatar bubble. A typed message and a text reply keep the chat bubble.
- [x] **AC5 [error-path]:** When the current design cannot be read to work out the differences, "Changed" reads "Template: {name}" only, and the result can still be kept.

---

## Out of Scope

- A new free-form "look at my design" answer (the QA report's recommendation; a product decision first).
- New colours, a new layout or a new home screen for the panel.
- Rewording the server's step labels.

---

## Engineering / PR

- **Files:** `resolvers/designIdeas.ts`, `ResultCard.tsx`, `V3AssistantPanel.tsx` (UserMessage / AssistantMessage), `v3-assistant.css`, `api/src/modules/assistant/actions/design-ideas.action.ts`, `shared/designIdeasFit.ts`.
- **Branch:** `feat/edit/m-18-check-before-you-send`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-086-01 | Unit | P0 | Idea with another size and template → Changed names both; same size → no Size line; never "Layout, Colours" | ✅ | unit, 2026-12-29 |
| TC-EDIT-086-02 | Unit | P0 | assumed "Picked for a 3 BHK…" → shown as is, no "I assumed" | ✅ | unit, 2026-12-29 |
| TC-EDIT-086-03 | Unit | P1 | Template with transactions ['rent'] for a sale listing → scored as a deal mismatch, whatever the table says | ✅ | unit, 2026-12-29 |
| TC-EDIT-086-04 | Unit | P1 | Card press → action line, result without avatar bubble; typed message → chat bubble | ✅ | unit, 2026-12-29 |
| TC-EDIT-086-05 | Unit | P1 | Current design unreadable → Changed "Template: {name}" only; Keep works | ✅ | unit, 2026-12-29; Keep on this path is the existing Keep test |

---

## AI Implementation Prompt

```text
Story US-EDIT-086. Read the M-EDIT-18 milestone, this STORY.md and TASKS.md, resolvers/designIdeas.ts, ResultCard.tsx,
V3AssistantPanel.tsx (UserMessage, AssistantMessage), design-ideas.action.ts and shared/designIdeasFit.ts. Do not edit
template seed data. Gate 1: npm run check + npm run test:unit.
```

## Final closeout — 2026-12-30

- [x] All acceptance criteria pass; every test case in the table above is ✅ (unit, 2026-12-29/30).
- [x] Walked on localhost: action lines with ▸, no avatar on their results, real "Changed" lines, plain reason.
- [x] Gate 1 green on the merged head `64eb0316` (pre-push: API 2746, client 2057 passed / 1 skipped) and in CI (Gate 1, Build & Unit Tests, Prisma migrations, Scope).
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main` at `f6302eef` with owner authorization (2026-12-30).
- Production promotion is not part of this closeout; staging deploys from `main`.
