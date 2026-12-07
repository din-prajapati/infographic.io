---
title: Story Card — US-EDIT-060
type: story
tags: [orion, story, phase-1.5, ai-assistant, ask]
updated: 2026-12-07
---

# Story Card — US-EDIT-060 — Ask → Assistant handoff, "Continued in Assistant" marker

> **Status:** ✅ Done — merged to `main` in [PR #114](https://github.com/din-prajapati/infographic.io/pull/114) on 2026-12-05 (finished on the milestone branch 2026-12-04)
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-12-assistant-quick-edit-v2](../../milestones/M-EDIT-12-assistant-quick-edit-v2.md)
> **Size:** S
> **Depends on:** US-EDIT-055 (panel on message storage), US-EDIT-059 (✦ Ask)
> **Mockup:** board C2-5 "Ask Buildographic" (Ask → Assistant panel)
> **Decision record:** [ADR-005](../../../../../decisions/ADR-005-assistant-conversation-storage.md) rule 3
> **Created:** 2026-12-04 | **Closed:** 2026-12-04

---

## Story

*As* an agent whose Ask has grown beyond one element
*I want* to move it into the Assistant with its thread, element and preview
*So that* I can plan the change across the design without repeating myself or paying twice

---

## Acceptance Criteria

- [x] **AC1 [happy-path] Open in Assistant:** the ask card's header has **Open in Assistant ↗** at any time once
  something was asked. It calls `POST /assistant/conversations/:id/continue` with a new panel conversation id; the dock
  opens on the **Assistant** tab (also when Template Fields is open) with the same thread, the **@{element}** chip in
  the composer and the open preview carried over (the option the Ask was showing). The card closes.
- [x] **AC2 [happy-path] Continue in Assistant:** when a reply reaches beyond the element, the suggestion offers
  **Continue in Assistant ↗** beside **Only the {name}**. It does the same handoff and puts the words that reached
  beyond the element in the composer, ready to send. Nothing is sent.
- [x] **AC3 [happy-path] No run, no charge:** a handoff creates no run and charges nothing; nothing is re-run, before or
  after the panel opens.
- [x] **AC4 [happy-path] Continued marker:** the Ask's marker stays (it shows whether or not Show asks is on), labelled
  **Continued in Assistant**; clicking it opens the dock on that conversation without calling the server again.
- [x] **AC5 [edge-case] Idempotent:** a second Open in Assistant (or a retry after a lost response) opens the same
  conversation; one Ask never continues into two conversations.
- [x] **AC6 [error-path]** On an unsaved design, or when the handoff fails, the card stays open with "Couldn't open this
  in the Assistant — try again" (unsaved: "Save the design to continue in the Assistant"); nothing changes.
- [x] **AC7 [regression]** Gate 1 green; assistant, Ask and quick-edit e2e green, full `e2e/editor` once.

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
- 2026-12-04 — Implemented. `asks/askHandoff.ts` stores whatever the Ask still holds, calls `/continue` with one
  target id per Ask (a retry after a lost response reuses it, so the server answers it again), marks the Ask continued
  and hands the panel a request (`useV3Assistant.requestAssistantHandoff`). The panel opens the copied conversation from
  the server, puts the `@{element}` chip in the composer (with any words that reached beyond the element, or unsent
  reply text), and shows the option the Ask was on; the dock switches to the Assistant tab. To carry the preview over,
  the panel's `element-patches` resolver (a stub that read "This isn't available yet") now renders wording results as
  previewable options — a contract change, tested. The continued marker always shows, labelled "Continued in Assistant
  ↗", and opens the conversation without a server call. A local Bolder step is copied but not previewed in the panel.
  Gate 1 green: `npm run check`; unit 1389 backend + 1490 client (1 skipped, pre-existing). Mocked editor e2e: 277/278
  on the full run — the one failure is the known `v3-browser-annotations` "…between inspectors" flake, 12/12 when
  repeated alone; `v3-ask.spec.ts` 6/6 (2 new), panel spec green.
- 2026-12-07 — Merged to `main` in PR #114 (2026-12-05), with the milestone; closeout recorded.
