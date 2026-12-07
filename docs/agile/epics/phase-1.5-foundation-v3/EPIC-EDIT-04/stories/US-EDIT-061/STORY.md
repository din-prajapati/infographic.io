---
title: Story Card — US-EDIT-061
type: story
tags: [orion, story, phase-1.5, ai-assistant, ask]
updated: 2026-12-07
---

# Story Card — US-EDIT-061 — Ask follow-ups: always-reachable entry, Bolder in the panel, discarded-Ask cleanup, ADR-005 accepted

> **Status:** ✅ Done — merged to `main` in [PR #114](https://github.com/din-prajapati/infographic.io/pull/114) on 2026-12-05 (finished on the milestone branch 2026-12-05)
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-12-assistant-quick-edit-v2](../../milestones/M-EDIT-12-assistant-quick-edit-v2.md)
> **Size:** S
> **Depends on:** US-EDIT-059, US-EDIT-060
> **Decision record:** [ADR-005](../../../../../decisions/ADR-005-assistant-conversation-storage.md)
> **Created:** 2026-12-05 | **Closed:** 2026-12-05

---

## Story

*As* an agent using ✦ Ask
*I want* to always find it, see every step of an Ask when it moves to the Assistant, and know discarded Asks don't linger
*So that* Ask is discoverable at any screen width and my history is kept tidy

---

## Acceptance Criteria

- [x] **AC1 [happy-path] Ask in ⋯ More:** for one text element, the toolbar's ⋯ menu (Design mode) ends with
  **✦ Ask Buildographic · Ctrl J**, which opens an Ask on that text. Other element types and multi-selections don't get
  it. Tests that pin the menu's exact items change with the contract and say so.
- [x] **AC2 [happy-path] Ask in All AI actions:** AI mode's ⋯ All AI actions menu offers **✦ Ask about this text ·
  Ctrl J** for a free text, beside "Whole design? Ask Assistant". The toolbar ✦ Ask button keeps showing when there is
  room.
- [x] **AC3 [happy-path] Bolder in the panel:** a Bolder step in an Ask is stored as an element change (a font-weight
  patch, with the previewed wording when there is one), so an Ask continued in the Assistant previews it there and Keep
  applies it. The panel's wording resolver accepts `fontWeight` as well as `content`, both checked by the existing patch
  validation; other keys are still dropped. Older Asks with the earlier Bolder format still read in the Ask card.
- [x] **AC4 [happy-path] Discarded-Ask cleanup:** a daily job deletes Asks that have been discarded for more than 30
  days (`surface = 'ask'`, `status = 'discarded'`, `updatedAt` older than 30 days); their messages go by cascade. Open,
  kept and continued Asks and panel conversations are never touched. It logs the count only. The same cleanup runs by
  hand with `npm run assistant:purge-discarded-asks` (dry run by default, `--apply` to delete).
- [x] **AC5 [docs] ADR-005 accepted:** status Accepted; the retention note points to the job; the contract step (drop
  the legacy full-thread `PUT` and the `thread` column, one release after this ships) is recorded as a follow-up for
  the next milestone.
- [x] **AC6 [regression]** Gate 1 green; Ask, assistant, quick-edit and toolbar e2e green; full `e2e/editor` once.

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
- 2026-12-05 — Implemented. A text's ⋯ More menu (toolbar and overflow panel, not the Layers row menu) ends with
  "✦ Ask Buildographic · Ctrl J"; AI mode's All AI actions offers "✦ Ask about this text" for free text, just before
  "Whole design? Ask Assistant". Four tests pinned the exact More list (two unit, two e2e); each now expects Ask last
  for text and says why. Bolder / Lighter are stored as the same `element-patches` result as wording (a `fontWeight`
  patch, carrying the previewed wording); the panel resolver accepts `fontWeight` (100–900, plus the shared patch
  validation), so a handed-over Ask previews it; the US-EDIT-059 `ask-style` part still reads. `purgeDiscardedAsks`
  deletes Asks discarded over 30 days ago, daily at 03:17 UTC (`AssistantRetentionService`) and by hand with
  `npm run assistant:purge-discarded-asks` (dry run unless `--apply`); logs counts only. ADR-005 accepted, with the
  contract step recorded for the next milestone and "✦ Ask on photos" for the image milestone. Gate 1 green:
  `npm run check`; unit 1395 backend + 1497 client (1 skipped, pre-existing). Mocked editor e2e: 277/279 on the full run;
  both failures are the known `v3-browser-annotations` "…between inspectors" flake at its "overflow closes" check, which
  fails the same way on the commit before this story (3 of 16 repeats). `v3-ask.spec.ts` 7/7 (1 new).
- 2026-12-07 — Merged to `main` in PR #114 (2026-12-05), with the milestone; closeout recorded.
