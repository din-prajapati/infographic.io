---
title: Story Card — US-EDIT-049
type: story
tags: [orion, story, phase-1.5, quick-edit]
updated: 2026-12-01
---

# Story Card — US-EDIT-049 — Quick edit: Fit text to its box (no AI)

> **Status:** 🔲 Not Started — hardened 2026-12-01
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** S
> **Depends on:** US-AI-015 (menu registry + stub `menus/fit.ts`)
> **Author / reviewer:** Codex / Claude Opus
> **Created:** 2026-12-01 | **Closed:** —
> **Source:** [Spec 2026-11-15 §4 call 3](../../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) · mockup v4 scenes 7, 15

---

## Story

*As* an agent whose headline or price spills out of its box
*I want* one click that shrinks the text until it fits
*So that* I don't nudge font sizes by hand after every wording change

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** For any text element (free or linked), Quick edit shows **Size › Fit to box** (Free). It runs at once, with no server call, and previews the largest integer font size between 8 px and the current size at which the text's measured height fits the element box at its current width; Keep commits one undo step.
- [ ] **AC2 [edge-case]:** Text that already fits → message "It already fits", no preview.
- [ ] **AC3 [edge-case]:** Text that does not fit even at 8 px → preview at 8 px with the note "Still longer than the box at the smallest size".
- [x] **AC4 [contract]:** Measurement uses the same text-layout function the canvas renderer uses (no second wrapping algorithm), so preview and export agree.
- [ ] **AC6 [error-path]:** If the text cannot be measured (font not loaded yet, zero-width box, or the measure function throws), Fit to box shows "Couldn't measure this text yet" and previews nothing.
- [ ] **AC7 [edge-case]:** Quick edit wording/language variants (US-AI-015) are measured with the same renderer measure; a variant that overflows its box is still offered and its option shows **"Longer than the box"**, with Fit to box as the suggested next step. *(Moved from US-AI-015 AC5, 2026-12-02.)*
- [ ] **AC5 [happy-path]:** Linked facts get Fit to box too (it changes how they look, not what they say).

---

## Out of Scope

- Growing text to fill extra space; changing box size; multi-element fit
- Text effects (gold/glass/neon) — follow-up, runbook §6

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-049-fit-to-box` · **PR:** #_____
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-049 — Quick edit Fit to box (pure client, free)
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-049/.
VERIFIED CONTEXT (2026-12-01): text layout for drawing lives in client/src/lib/canvasUtils.ts / shapeRenderers.ts.
Find the wrap/measure function the renderer uses and call it; do not write a new one. The menu stub
client/src/components/editor/v3/assistant/quick-edit/menus/fit.ts was created by US-AI-015.
If the measure function is not exported, STOP and ask (exporting it touches a file outside the map).
Rules: touch only mapped files; gates; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-049-01 | Unit | P0 | Overflowing 3-line headline at 32 px → largest fitting size found; result fits | 🔲 | |
| TC-EDIT-049-02 | Unit | P0 | Already-fitting text → "It already fits" | 🔲 | |
| TC-EDIT-049-03 | Unit | P1 | Never fits → 8 px + note | 🔲 | |
| TC-EDIT-049-05 | Unit | P1 | Measure throws / zero width → message, no preview | 🔲 | |
| TC-EDIT-049-06 | Unit | P1 | Overflowing Quick edit variant → option labelled "Longer than the box"; fitting variant not labelled | 🔲 | |
| TC-EDIT-049-04 | E2E | P1 | Price (linked) → Size › Fit to box → Keep → Undo | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 + editor E2E · reviewed by Claude Opus · squash-merged

---

*Story hardened: 2026-12-01*

## Implementation Update (log)

### 2026-12-01 - Wave B implementation

- Implemented `v3FitText.ts` with a synchronous, client-only binary search for the largest fitting integer size, an 8px floor, already-fitting / too-long / error results, and no content or element mutation. Linked facts use the same size-only result.
- Extracted the existing export renderer layout into one shared path in `canvasExport.ts`; the default height measure reuses its font, formatting, tracking, inset width, wrapping, line height and vertical padding. Font readiness and missing canvas context fail without a preview size.
- Preserved all original tests and added production-measurement and size-boundary coverage: 25 fit tests pass.
- Gate 1: `npm run check` exited 0 (root TypeScript and API TypeScript). `npm run test:unit` exited 0: backend `Test Files 76 passed (76)`, `Tests 1147 passed (1147)`; client `Test Files 83 passed (83)`, `Tests 1035 passed | 1 skipped (1036)`. The pre-existing skipped test was unchanged. Initial baseline runs failed on the missing fit module; final runs above passed after implementation.
- AC4 is complete. AC1/AC2/AC3/AC5/AC6 have pure-function coverage; their menu, messages, preview and Keep/Undo integration remains deferred by TASKS.md Wave B scope until US-AI-015 merges. They remain unchecked as end-to-end criteria.
- Gates 2/3 and TC-04 E2E deferred under the Wave B contract: no menu/UI integration is in this wave. Gate 4 is inapplicable because no backend changed. Story DoD remains open; no commit, push or PR was made.
