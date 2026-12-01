---
title: Story Card — US-EDIT-046
type: story
tags: [orion, story, phase-1.5, ai-assistant, frontend, canvas]
updated: 2026-12-01
---

# Story Card — US-EDIT-046 — Result card and canvas preview: Keep or Discard, one undo step

> **Status:** 🔲 Not Started — hardened 2026-12-01
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** M
> **Depends on:** none (pure client; does not import `shared/assistant.ts`)
> **Author / reviewer:** Codex / Claude Opus
> **Created:** 2026-12-01 | **Closed:** —
> **Source:** [Spec 2026-11-15 §3.1 rule 1](../../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) · [UX spec §5.9–5.10, §7](../../../../../../research/2026-11-14-LOVART-AI-ASSISTANT-UI-UX-SPEC.md) · mockup v4 scenes 3, 8

---

## Story

*As* an agent trying an AI suggestion
*I want* to see it on my canvas before it is real, pick between options, and then Keep or Discard it
*So that* nothing the Assistant does can change my design without my say, and one Undo always reverses it

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `ResultCard` renders: title, option strip (one thumbnail button per variant with its name, `aria-pressed` on the active one), "Changed" chips, "Not touched: …" line, optional "I assumed …" line, optional cost line, a collapsed "How I did it · N steps" list, and **Discard** / **Keep** buttons. Styling uses only `--v3-*` tokens and works in light and dark themes.
- [ ] **AC2 [happy-path]:** While a result is open, the canvas shows the active variant as a preview (`useV3DesignPreview`) and the caption reads "Preview · not kept yet". The committed document, autosave and history are unchanged while previewing (UX spec §7 "Preview" row).
- [ ] **AC3 [happy-path]:** **Keep** commits the active variant as exactly one history step (`pushToHistory` then one write); one **Undo** restores the exact previous document. Keep is disabled while applying, so a double click cannot apply twice.
- [ ] **AC4 [happy-path]:** **Discard** (and Escape on the card) clears the preview; the canvas returns to the committed document with no history entry.
- [ ] **AC5 [edge-case]:** Two candidate shapes are supported: a full design (`elements` + optional background) and element patches (`{id, patch}[]`). A patch whose element no longer exists, or that fails `isValidElementPatch`, is skipped and listed as "Not applied"; the rest still preview and keep.
- [ ] **AC6 [edge-case]:** If the user edits the canvas while a preview is open, the preview is marked **stale**: the card says the design changed and Keep is replaced by "Try again" (no silent apply over newer edits).
- [ ] **AC8 [error-path]:** A candidate that cannot be previewed at all (no variants, a malformed design candidate, or every patch invalid) does not start a preview: the card shows "Couldn't apply this result" with Discard only, and the canvas, history and autosave are untouched.
- [ ] **AC7 [a11y]:** Card has an accessible name; option buttons, Keep and Discard are keyboard reachable; result arrival is announced in a polite live region; focus is not stolen from the composer.

---

## Out of Scope

- Where results come from (US-EDIT-023 wires the panel; US-AI-015 wires Quick edit)
- Rating results (thumbs), result history, "Darker / Lighter" adjust chips
- Server persistence of accepted actions

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-046-result-preview` · **PR:** #_____
- **Primary files touched:** [TASKS.md](./TASKS.md) File → Task Map

---

## AI Implementation Prompt

```
Story: US-EDIT-046 — ResultCard + canvas design preview (Keep / Discard / one undo step)
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-046/.

VERIFIED CONTEXT (2026-12-01):
- Single-element preview already exists: client/src/hooks/useV3ElementPreview.ts (previewElementPatch,
  clearElementPreview, isValidElementPatch). Reuse isValidElementPatch; build the design-level preview as a
  sibling store (useV3DesignPreview), do not change the element preview.
- History: useCanvasStore.pushToHistory(snapshot?) (useCanvasStore.ts:202), undo (162), loadCanvas (264).
- V3Canvas renders committed elements at V3Canvas.tsx:70 and already overlays the element preview (line 21).
- Tokens: client/src/styles/v3-tokens.css (--v3-surface, --v3-ink, --v3-muted, --v3-border, --v3-accent,
  --v3-selected, --v3-warn-bg/-ink, --v3-shadow). Mockup reference: Mockups/buildographic-ai-assistant-v4/index.html
  (untracked, in the main checkout) scenes 3 and 8 — same token values.
Rules: touch only mapped files; tests first; npm run check && npm run test:unit; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-046-01 | Unit | P0 | Preview a full-design candidate → store unchanged, history length unchanged | 🔲 | |
| TC-EDIT-046-02 | Unit | P0 | Keep → one history entry; Undo → document deep-equals the pre-Keep document | 🔲 | |
| TC-EDIT-046-03 | Unit | P0 | Discard → preview cleared, no history entry | 🔲 | |
| TC-EDIT-046-04 | Unit | P1 | Patch for a deleted element is skipped and reported; other patches apply | 🔲 | |
| TC-EDIT-046-05 | Unit | P1 | Canvas edited during preview → stale; Keep unavailable | 🔲 | |
| TC-EDIT-046-06 | Component | P1 | ResultCard: option strip switches active variant; aria-pressed follows; Keep double-click applies once | 🔲 | |
| TC-EDIT-046-08 | Unit | P0 | All patches invalid / empty variants → no preview started, `Couldn't apply this result`, store untouched | 🔲 | |
| TC-EDIT-046-07 | Component | P2 | Dark theme renders with tokens only (no hard-coded colours in the CSS file) | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · test cases recorded · Gate 1 green
- [ ] Reviewed by Claude Opus (author ≠ reviewer); squash-merged into the milestone branch
- [ ] [TASKS.md](./TASKS.md) checked · status ✅ Done

---

*Story hardened: 2026-12-01*
