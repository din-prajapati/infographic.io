---
title: Story Card — US-EDIT-056
type: story
tags: [orion, story, phase-1.5, ai-assistant, quick-edit, toolbar]
updated: 2026-12-04
---

# Story Card — US-EDIT-056 — Design | ✦ AI switch in one element toolbar

> **Status:** 🟡 In progress
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-12-assistant-quick-edit-v2](../../milestones/M-EDIT-12-assistant-quick-edit-v2.md)
> **Size:** M
> **Depends on:** —
> **Mockup:** board C2-1 (replaces screen C, the Quick edit popover, and screen I, the ✦ split button)
> **Created:** 2026-12-04 | **Closed:** —

---

## Story

*As* an agent with one text or photo selected
*I want* the element toolbar to switch between Design and ✦ AI, showing the AI actions that fit this element
*So that* a one-click edit is one click away, without a second toolbar or a popover in the way

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** With exactly one free text, linked text or photo selected, the toolbar starts with a
  **Toolbar mode** radiogroup: **Design** and **✦ AI**. It is absent for icons, shapes, lines and multi-selection. The
  toolbar keeps its position; AI mode replaces the bar's contents, it does not add a second bar.
- [ ] **AC2 [happy-path]:** AI mode shows, in order: the top context actions, **Again: X** (when an action was used on
  this kind of element before), a **Describe a change…** box, and **⋯ All AI actions**.
  Top actions: free text → Shorter, More premium, Translate ▾; text that overflows its box → Fit to box, Shorter,
  More premium; photo → Brighten, Re-centre, Warmer tone; linked text → Fit to box plus **Change in Listing →**.
- [ ] **AC3 [happy-path]:** ⋯ lists every action for the element, grouped (Wording, Language, Size, Light, Framing),
  and ends with **Whole design? Ask Assistant →**, which opens the panel with a draft about this element.
- [ ] **AC4 [happy-path]:** Clicking an action runs it at once and shows its result with Keep / Discard (today's result
  box, until US-EDIT-057 brings the preview bar). Enter in the describe box runs the typed change.
- [ ] **AC5 [happy-path]:** The toolbar opens in the last-used mode, across selections and reloads (browser storage,
  best effort: without it the toolbar opens in Design).
- [ ] **AC6 [keyboard]:** With an element selected and focus not in a text field, `/` switches to AI and focuses the
  describe box (Ctrl/Cmd+K does the same). Escape in AI mode closes an open menu first, then returns to Design with focus
  on the Design option. Arrow keys move between the two options (radiogroup).
- [ ] **AC7 [regression]:** The Quick edit popover's menus and prompt (screen C) and the ✦ split button and caret menu
  (screen I) are gone. Panel suggestion chips, the export check's Fit to box and History's Again still run on the
  selected element in either mode.
- [ ] **AC8 [layout]:** On a narrow toolbar the AI bar shows fewer top actions (3 → 2 → 1 → 0) and never wraps; the
  describe box and ⋯ always stay.
- [ ] **AC9 [regression]:** Quick edit unit and e2e specs pass, with their helpers updated to open AI mode and the ⋯ list
  instead of the popover; Gate 1 green.

---

## Out of Scope

- Floating preview bar, run-on-click options ‹ ›, hold B (US-EDIT-057)
- Paid confirm, style-only linked actions such as Stand out and Brand colour (US-EDIT-058; they need a layout action)
- ✦ Ask (US-EDIT-059)

---

## Engineering / PR

- **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## Implementation Update

- 2026-12-04 — Card written; implementation started.
