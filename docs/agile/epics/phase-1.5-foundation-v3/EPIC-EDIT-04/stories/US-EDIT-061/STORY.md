---
title: Story Card — US-EDIT-061
type: story
tags: [orion, story, phase-1.5, ai-assistant, ask]
updated: 2026-12-05
---

# Story Card — US-EDIT-061 — Ask follow-ups: always-reachable entry, Bolder in the panel, discarded-Ask cleanup, ADR-005 accepted

> **Status:** 🟡 In progress
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-12-assistant-quick-edit-v2](../../milestones/M-EDIT-12-assistant-quick-edit-v2.md)
> **Size:** S
> **Depends on:** US-EDIT-059, US-EDIT-060
> **Decision record:** [ADR-005](../../../../../decisions/ADR-005-assistant-conversation-storage.md)
> **Created:** 2026-12-05 | **Closed:** —

---

## Story

*As* an agent using ✦ Ask
*I want* to always find it, see every step of an Ask when it moves to the Assistant, and know discarded Asks don't linger
*So that* Ask is discoverable at any screen width and my history is kept tidy

---

## Acceptance Criteria

- [ ] **AC1 [happy-path] Ask in ⋯ More:** for one text element, the toolbar's ⋯ menu (Design mode) ends with
  **✦ Ask Buildographic · Ctrl J**, which opens an Ask on that text. Other element types and multi-selections don't get
  it. Tests that pin the menu's exact items change with the contract and say so.
- [ ] **AC2 [happy-path] Ask in All AI actions:** AI mode's ⋯ All AI actions menu offers **✦ Ask about this text ·
  Ctrl J** for a free text, beside "Whole design? Ask Assistant". The toolbar ✦ Ask button keeps showing when there is
  room.
- [ ] **AC3 [happy-path] Bolder in the panel:** a Bolder step in an Ask is stored as an element change (a font-weight
  patch, with the previewed wording when there is one), so an Ask continued in the Assistant previews it there and Keep
  applies it. The panel's wording resolver accepts `fontWeight` as well as `content`, both checked by the existing patch
  validation; other keys are still dropped. Older Asks with the earlier Bolder format still read in the Ask card.
- [ ] **AC4 [happy-path] Discarded-Ask cleanup:** a daily job deletes Asks that have been discarded for more than 30
  days (`surface = 'ask'`, `status = 'discarded'`, `updatedAt` older than 30 days); their messages go by cascade. Open,
  kept and continued Asks and panel conversations are never touched. It logs the count only. The same cleanup runs by
  hand with `npm run assistant:purge-discarded-asks` (dry run by default, `--apply` to delete).
- [ ] **AC5 [docs] ADR-005 accepted:** status Accepted; the retention note points to the job; the contract step (drop
  the legacy full-thread `PUT` and the `thread` column, one release after this ships) is recorded as a follow-up for
  the next milestone.
- [ ] **AC6 [regression]** Gate 1 green; Ask, assistant, quick-edit and toolbar e2e green; full `e2e/editor` once.

---

## Out of Scope

- Asks on photos (image milestone backlog: "✦ Ask on photos")
- The ADR-005 contract step itself (next milestone)
- Billing: credits migration, fair-use caps (billing milestone)

---

## Engineering / PR

- **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## Implementation Update

- 2026-12-05 — Card written; implementation started.
