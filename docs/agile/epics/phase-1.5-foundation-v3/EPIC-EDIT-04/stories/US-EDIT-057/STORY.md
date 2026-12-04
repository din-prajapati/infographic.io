---
title: Story Card — US-EDIT-057
type: story
tags: [orion, story, phase-1.5, ai-assistant, quick-edit, preview]
updated: 2026-12-04
---

# Story Card — US-EDIT-057 — Preview on the canvas with a floating bar

> **Status:** 🟡 In progress
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-12-assistant-quick-edit-v2](../../milestones/M-EDIT-12-assistant-quick-edit-v2.md)
> **Size:** M
> **Depends on:** US-EDIT-056
> **Mockup:** board C2-2 (replaces the Quick edit result box)
> **Created:** 2026-12-04 | **Closed:** —

---

## Story

*As* an agent who just clicked an AI action on an element
*I want* to see the result on the canvas at once and keep it with one key
*So that* a one-click edit takes two or three clicks, not five

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** An action's result previews on the canvas at once, with a small floating bar next to the
  element (below it, or above the toolbar when there is no room below; always inside the canvas). The bar shows the
  action, "Option i of n" when there are several, ‹ ›, **Keep ⏎**, **Discard Esc** and "Hold B for before". The result
  box (screen C's result card) is gone.
- [ ] **AC2 [happy-path]:** ‹ › and the ← → keys flip between options on the canvas (not while typing in a field).
- [ ] **AC3 [happy-path]:** Keep (button, or Enter outside a field) commits one undo step; Discard (button or Esc)
  restores the element. Undo still works after Keep. In the describe box, Enter on the text that produced the preview
  keeps it ("/ shorter ⏎ ⏎").
- [ ] **AC4 [happy-path]:** Starting another action, or clicking away (another element or the empty canvas), keeps the
  open preview first, and records it as kept. Fit to box on a previewed rewrite still refines that rewrite instead.
- [ ] **AC5 [happy-path]:** Holding B shows the element before the change; releasing B shows the preview again. Nothing
  is committed and history is untouched.
- [ ] **AC6 [states]:** While running, the bar shows "Action · Working…" with Cancel (Esc), which stops it and changes
  nothing. An error shows the error copy with Try again and Dismiss; a notice (already fits, a server reply, the photo
  guard, too long) shows with Dismiss; neither previews anything.
- [ ] **AC7 [happy-path]:** A rewrite longer than its box says "Longer than the box" in the bar, with **Fit to box**.
- [ ] **AC8 [a11y]:** The bar is a toolbar named "Preview of {action}". Its title and description say what changed and
  what did not (e.g. "Changes text · not font, colour or position"). Option changes are announced politely.
- [ ] **AC9 [regression]:** Panel chips, the export check's Fit to box and History's Again open the same bar. Quick edit
  unit and e2e specs updated where they read the result box; Gate 1 green; mocked editor e2e green.

---

## Out of Scope

- Paid confirm in the bar (US-EDIT-058)
- Multi-element preview (later milestone)
- Assistant panel results (they keep their preview pill and result card)

---

## Engineering / PR

- **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## Implementation Update

- 2026-12-04 — Card written; implementation started. Note: AC4 follows board C2-2 ("starting your next action or
  clicking away also counts as Keep"); before this story both discarded the preview.
