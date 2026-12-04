---
title: Story Card — US-EDIT-060
type: story
tags: [orion, story, phase-1.5, ai-assistant, ask]
updated: 2026-12-04
---

# Story Card — US-EDIT-060 — Ask → Assistant handoff, "Continued in Assistant" marker

> **Status:** 🟡 In progress
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-12-assistant-quick-edit-v2](../../milestones/M-EDIT-12-assistant-quick-edit-v2.md)
> **Size:** S
> **Depends on:** US-EDIT-055 (panel on message storage), US-EDIT-059 (✦ Ask)
> **Mockup:** board C2-5 "Ask Buildographic" (Ask → Assistant panel)
> **Decision record:** [ADR-005](../../../../../decisions/ADR-005-assistant-conversation-storage.md) rule 3
> **Created:** 2026-12-04 | **Closed:** —

---

## Story

*As* an agent whose Ask has grown beyond one element
*I want* to move it into the Assistant with its thread, element and preview
*So that* I can plan the change across the design without repeating myself or paying twice

---

## Acceptance Criteria

- [ ] **AC1 [happy-path] Open in Assistant:** the ask card's header has **Open in Assistant ↗** at any time once
  something was asked. It calls `POST /assistant/conversations/:id/continue` with a new panel conversation id; the dock
  opens on the **Assistant** tab (also when Template Fields is open) with the same thread, the **@{element}** chip in
  the composer and the open preview carried over (the option the Ask was showing). The card closes.
- [ ] **AC2 [happy-path] Continue in Assistant:** when a reply reaches beyond the element, the suggestion offers
  **Continue in Assistant ↗** beside **Only the {name}**. It does the same handoff and puts the words that reached
  beyond the element in the composer, ready to send. Nothing is sent.
- [ ] **AC3 [happy-path] No run, no charge:** a handoff creates no run and charges nothing; nothing is re-run, before or
  after the panel opens.
- [ ] **AC4 [happy-path] Continued marker:** the Ask's marker stays (it shows whether or not Show asks is on), labelled
  **Continued in Assistant**; clicking it opens the dock on that conversation without calling the server again.
- [ ] **AC5 [edge-case] Idempotent:** a second Open in Assistant (or a retry after a lost response) opens the same
  conversation; one Ask never continues into two conversations.
- [ ] **AC6 [error-path]** On an unsaved design, or when the handoff fails, the card stays open with "Couldn't open this
  in the Assistant — try again" (unsaved: "Save the design to continue in the Assistant"); nothing changes.
- [ ] **AC7 [regression]** Gate 1 green; assistant, Ask and quick-edit e2e green, full `e2e/editor` once.

---

## Out of Scope

- Moving a panel conversation back into an Ask
- Merging an Ask into an existing panel conversation chosen by the person (the API allows it; no UI yet)
- People's comments; multi-select preview

---

## Engineering / PR

- **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## Implementation Update

- 2026-12-04 — Card written; implementation started.
