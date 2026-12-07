---
title: Story Card — US-EDIT-046
type: story
tags: [orion, story, phase-1.5, ai-assistant, frontend, canvas]
updated: 2026-12-07
---

# Story Card — US-EDIT-046 — Result card and canvas preview: Keep or Discard, one undo step

> **Status:** ✅ Done — merged to the milestone in [PR #98](https://github.com/din-prajapati/infographic.io/pull/98), to `main` in [PR #110](https://github.com/din-prajapati/infographic.io/pull/110) on 2026-12-03 (reconciled 2026-12-07).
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

- [x] **AC1 [happy-path]:** `ResultCard` renders: title, option strip (one thumbnail button per variant with its name, `aria-pressed` on the active one), "Changed" chips, "Not touched: …" line, optional "I assumed …" line, optional cost line, a collapsed "How I did it · N steps" list, and **Discard** / **Keep** buttons. Styling uses only `--v3-*` tokens and works in light and dark themes.
- [x] **AC2 [happy-path]:** While a result is open, the canvas shows the active variant as a preview (`useV3DesignPreview`) and the caption reads "Preview · not kept yet". The committed document, autosave and history are unchanged while previewing (UX spec §7 "Preview" row).
- [x] **AC3 [happy-path]:** **Keep** commits the active variant as exactly one history step (`pushToHistory` then one write); one **Undo** restores the exact previous document. Keep is disabled while applying, so a double click cannot apply twice.
- [x] **AC4 [happy-path]:** **Discard** (and Escape on the card) clears the preview; the canvas returns to the committed document with no history entry.
- [x] **AC5 [edge-case]:** Two candidate shapes are supported: a full design (`elements` + optional background) and element patches (`{id, patch}[]`). A patch whose element no longer exists, or that fails `isValidElementPatch`, is skipped and listed as "Not applied"; the rest still preview and keep.
- [x] **AC6 [edge-case]:** If the user edits the canvas while a preview is open, the preview is marked **stale**: the card says the design changed and Keep is replaced by "Try again" (no silent apply over newer edits).
- [x] **AC8 [error-path]:** A candidate that cannot be previewed at all (no variants, a malformed design candidate, or every patch invalid) does not start a preview: the card shows "Couldn't apply this result" with Discard only, and the canvas, history and autosave are untouched.
- [x] **AC7 [a11y]:** Card has an accessible name; option buttons, Keep and Discard are keyboard reachable; result arrival is announced in a polite live region; focus is not stolen from the composer.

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
| TC-EDIT-046-01 | Unit | P0 | Preview a full-design candidate → store unchanged, history length unchanged | PASS | Automated contract tests pass. |
| TC-EDIT-046-02 | Unit | P0 | Keep → one history entry; Undo → document deep-equals the pre-Keep document | PASS | Automated contract tests pass. |
| TC-EDIT-046-03 | Unit | P0 | Discard → preview cleared, no history entry | PASS | Automated contract tests pass. |
| TC-EDIT-046-04 | Unit | P1 | Patch for a deleted element is skipped and reported; other patches apply | PASS | Automated contract tests pass. |
| TC-EDIT-046-05 | Unit | P1 | Canvas edited during preview → stale; Keep unavailable | PASS | Automated contract tests pass. |
| TC-EDIT-046-06 | Component | P1 | ResultCard: option strip switches active variant; aria-pressed follows; Keep double-click applies once | PASS | Automated contract tests pass. |
| TC-EDIT-046-08 | Unit | P0 | All patches invalid / empty variants → no preview started, `Couldn't apply this result`, store untouched | PASS | Automated contract tests pass. |
| TC-EDIT-046-07 | Component | P2 | Dark theme renders with tokens only (no hard-coded colours in the CSS file) | PASS | Automated contract tests pass. |

---

## Definition of Done

- [ ] All ACs ✅ · test cases recorded · Gate 1 green
- [ ] Reviewed by Claude Opus (author ≠ reviewer); squash-merged into the milestone branch
- [ ] [TASKS.md](./TASKS.md) checked · status ✅ Done

---

*Story hardened: 2026-12-01*

## Implementation Update (log)

### 2026-12-01 — Contract review, malformed-array fix and gate rerun
- Reviewed the existing working-tree implementation against this story and TASKS.md; retained the isolated preview, one-step Keep/Undo, plain-data ResultCard and canvas overlay. Only mapped files and the explicitly requested story/task documentation were changed.
- Extended the existing AC8 malformed-design test with a sparse element array. Before the fix it failed with `expected true to be false` (29 passed / 1 failed). Candidate validation now visits sparse slots and rejects them before rendering, without touching the committed document or history.
- Story verification: `node ../node_modules/vitest/vitest.mjs run src/lib/__tests__/v3AssistantApply.spec.ts src/components/editor/v3/__tests__/ResultCard.spec.tsx --reporter=dot --no-cache` from client: exit 0; `Test Files 2 passed (2)` / `Tests 30 passed (30)`. Cache disabled to avoid writing through the shared node_modules directory; no assertions weakened or skipped.
- Required gates rerun after the fix: `npm run check` completed root/API TypeScript checks with 0 errors. `npm run test:unit` exited 1: backend `Test Files 71 passed (71)` / `Tests 942 passed (942)`; client `Test Files 82 passed (82)` / `Tests 1010 passed | 1 skipped (1011)` / `Errors 1 error`. The unhandled error remains `TypeError: saveFeedback.current?.scrollIntoView is not a function` at `V3ListingPanel.tsx:340:84`, outside the allowed file map. Gate 1 remains blocked; the story is not Done.
- Retried `npm run test:module -- editor` and `npm run test:module -- editor --e2e`: both exit 1 before tests with `EPERM: operation not permitted, lstat 'C:\Users\dinpr'`. Browser visual/theme verification remains pending. No backend change, so Gate 4 is not applicable. No .env access, commits, push or PR.

### 2026-12-01 — US-EDIT-046 implemented in working tree
- **Files changed:** the seven files in TASKS.md File → Task Map, plus these explicitly requested STORY.md/TASKS.md updates. No commits, push, PR, parent-document updates, replay metadata, or .env access.
- **Implementation:** isolated Zustand design preview with owned candidate snapshots, full-design and validated element-patch resolution, per-element skipped reports, committed-document staleness detection, and Keep consumed once with pushToHistory followed by one document write. Undo/Redo restores elements and painted backgrounds. V3Canvas renders the active proposal with its background, preview caption, inert artwork and blocked editing controls. Plain-data ResultCard provides option selection, metadata/provenance, Keep/Discard/Escape, stale retry, error-only discard, skipped-patch disclosure, applying guard and polite announcement without autofocus; CSS uses V3 tokens.
- **ACs covered:** AC1–AC8 by implementation and 30 passing story tests (17 store/transaction and 13 card/canvas); visual light/dark review remains pending beyond component/CSS token assertions.
- **Gate 1 output:** `npm run check` exit 0 (root `tsc` and API `tsc --noEmit`, 0 errors). `npm run test:unit` exit 1: backend `Test Files 71 passed (71)` / `Tests 942 passed (942)`; client `Test Files 82 passed (82)` / `Tests 1010 passed | 1 skipped (1011)` / `Errors 1 error`. The error is the pre-existing `TypeError: saveFeedback.current?.scrollIntoView is not a function` at `client/src/components/editor/v3/V3ListingPanel.tsx:340`, outside this story's allowed files. No test was weakened, deleted or newly skipped.
- **Other verification:** baseline `npm run test:module -- editor` and E2E `npm run test:module -- editor --e2e` both exit 1 before tests with `EPERM: operation not permitted, lstat 'C:\Users\dinpr'`. Gate 2 visual review is not run; Gate 3 has no executed browser results because of that launch error. Gate 4 is not applicable to this client-only story. These checks remain pending; the story is not marked Done or Gate 1 green.
- **Deviation:** corrected an existing unescaped apostrophe in the AC8 ResultCard test title using a template literal so the contract suite parses; assertions are unchanged. Added boundary and canvas-presentation tests in the two mapped specs. Missing per-story scaffold metadata did not expand the user's two-file implementation contract.

- 2026-12-07 — Reconciled: merged in PR #98 (milestone branch) and PR #110 (`main`, 2026-12-03).
