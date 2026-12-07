---
title: Story Card — US-AI-015
type: story
tags: [orion, story, phase-1.5, ai-assistant, quick-edit]
updated: 2026-12-07
---

# Story Card — US-AI-015 — Quick edit: element menus, text wording and language

> **Status:** ✅ Done — merged to the milestone in [PR #101](https://github.com/din-prajapati/infographic.io/pull/101), to `main` in [PR #110](https://github.com/din-prajapati/infographic.io/pull/110) on 2026-12-03 (reconciled 2026-12-07). The AC checklist on this card was not updated at merge; acceptance is recorded in [M-EDIT-08](../../milestones/M-EDIT-08-ai-assistant.md).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) (moved from EPIC-AI-03 on 2026-10-29)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** M
> **Depends on:** US-EDIT-045 (stub `rewrite-text.action.ts`), US-EDIT-023 (`useV3Assistant.openAssistant`, adapter SSE parser), US-EDIT-046 (`ResultCard`)
> **Author / reviewer:** Claude (code-agent, Sonnet) / Codex
> **Created:** 2026-04-28 | **Hardened:** 2026-12-01 | **Closed:** —
> **Source:** [Spec 2026-11-15 §3.1–3.2, §4 calls 1–2](../../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) · mockup v4 scenes 7, 8, 9, 13

**Re-scope note (2026-12-01):** "refine chips after generation" was replaced by Quick edit on the selected element (owner decision 2026-11-15). The old AIChatBox/ConversationAiService approach is dropped.

---

## Story

*As* an agent polishing one element of my poster
*I want* to select it, press Quick edit, and get a shorter, warmer or translated version in place
*So that* small wording changes take seconds and never touch the rest of my design

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** With exactly one element selected, the V3 element toolbar shows **Quick edit**. It opens a box anchored under the element (under the artboard for elements taller than 200 px) with a prompt input, a **Run** button showing the cost label, and menus by element type from a registry (`quick-edit/menus/index.ts`).
- [ ] **AC2 [happy-path] Free text** (text element with no listing binding): menus **Wording** (Shorter, More premium, Warmer) and **Language** (हिन्दी, मराठी, ગુજરાતી, Hinglish). A menu option runs at once (Free); typed text runs on **Run**. The `rewrite-text` action returns three variants; they preview in place through `ResultCard` (inline under the element); Keep commits one undo step.
- [ ] **AC3 [guard] Linked fact** (element bound to a listing slot, e.g. price, contact): no Wording or Language menu; the box states "<value> comes from your listing. I can change how it looks, not what it says." with **Open Listing**. Asking to change the value returns the Listing refusal from US-EDIT-045.
- [ ] **AC4 [happy-path]:** **Hand-over** — a whole-design request typed into Quick edit (server `handover` event) closes Quick edit, opens the Assistant panel with the text filled in, and shows the toast "That changes the whole design, so it is in the Assistant now. Press Enter to run it." Nothing runs automatically.
- [ ] **AC5 [edge-case]:** Variant text longer than the box is still offered (never silently dropped); non-Latin scripts render on canvas and in PNG export (manual TC-06). *The exact "Longer than the box" note needs the renderer's text measure and moved to US-EDIT-049 (2026-12-02, Codex review of #101).*
- [ ] **AC7 [error-path]:** If `rewrite-text` fails or times out, the Quick edit box shows "Couldn't rewrite this — try again" with the prompt kept; the element and history are unchanged.
- [ ] **AC8 [regression]:** `V3ElementToolbar.spec.tsx` and `e2e/editor/v3-element-toolbars.spec.ts` pass unchanged; existing toolbar group order and overflow priorities are untouched.
- [ ] **AC9 [edge-case]:** Styling a linked fact is not a fact change: typed "make the price bigger / bolder / a different colour" in Quick edit is treated as a style request (no Listing refusal) when it carries no new value. *The server rule is implemented in US-EDIT-045 (structural guard, 2026-12-01); this story verifies it at the Quick edit surface.*
- [ ] **AC10 [security]:** A Quick edit rewrite on a linked element is refused with the Listing pointer even when sent as a direct action. *Enforced server-side by US-EDIT-045 (rewrite-text on a slot-bound target); this story asserts the UI shows that refusal.*
- [ ] **AC11 [security]:** When `rewrite-text` gets its real handler, the target element's listing `slot` is resolved from the **stored design** (server), not from the client-sent selection; a request whose target is linked in the stored design is refused even if the body omits `slot`. *(US-EDIT-045 security review finding 4, 2026-12-01.)*
- [ ] **AC6 [edge-case]:** Selection changes or Escape close Quick edit and discard an unkept preview; with several elements selected, Quick edit is hidden (panel chips are out of scope).

---

## Out of Scope

- Fit to box (US-EDIT-049), photo menus (US-EDIT-050), headshot/logo background removal (Wave 3)
- Text effects such as gold foil / glass / neon — text elements have no effect fields today (follow-up, runbook §6)
- Logging Quick edits into the panel thread; multi-select chips; AI lettering
- Changing listing facts from Quick edit

---

## Engineering / PR

- **Branch:** `feat/edit/us-ai-015-quick-edit-text` · **PR:** #_____
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-AI-015 — Quick edit surface + free text wording/language
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-AI-015/.
VERIFIED CONTEXT (2026-12-01):
- Toolbar: client/src/components/editor/v3/V3ElementToolbar.tsx (326 lines; ToolbarGroup with responsive
  priority overflow). Add one group with the Quick edit button; do not restructure existing groups.
- Linked detection: listing snapshot bindings[elementId] (useV3ListingStore → snapshot.bindings).
- Element preview for inline patches: previewElementPatch/clearElementPreview (useV3ElementPreview.ts);
  ResultCard + keep transaction from US-EDIT-046.
- Panel hand-over: useV3Assistant.openAssistant({draft}) from US-EDIT-023. SSE parsing: export from
  assistantAdapter.ts (US-EDIT-023) — import, do not copy.
- TextElement has no effect/shadow fields (canvasTypes.ts:63-82) — effects are out of scope.
Rules: touch only mapped files; tests first; gates; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-AI-015-01 | E2E | P0 | Select headline → Quick edit → Wording › Shorter → 3 variants preview → Keep → Undo restores | 🔲 | |
| TC-AI-015-02 | E2E | P0 | Select price → no Wording/Language; listing message + Open Listing | 🔲 | |
| TC-AI-015-03 | E2E | P0 | Type "new background" in Quick edit → panel opens with draft; nothing runs | 🔲 | |
| TC-AI-015-04 | Unit | P0 | `rewrite-text` action: free element only; bound element id → refusal; 3 variants; language arg validated | 🔲 | |
| TC-AI-015-05 | E2E | P1 | Escape and selection change discard an unkept preview | 🔲 | |
| TC-AI-015-06 | Manual | P1 | हिन्दी and ગુજરાતી variants render on canvas and in exported PNG | 🔲 | |
| TC-AI-015-08 | Unit | P0 | Action error → message, prompt kept, element unchanged | 🔲 | |
| TC-AI-015-09 | Unit+E2E | P0 | Existing toolbar unit + E2E specs pass unchanged | 🔲 | |
| TC-AI-015-10 | Unit | P1 | "make the price bigger" → style request, no refusal; "make the price 95 lakh" → refusal | 🔲 | |
| TC-AI-015-11 | Unit | P0 | Direct action rewrite-text with instruction "say ₹1.2 Cr" → refusal, no model call | 🔲 | |
| TC-AI-015-12 | Unit | P0 | Body omits `slot` but stored design binds the target to property.price → Listing refusal, no model call | 🔲 | |
| TC-AI-015-07 | E2E | P2 | Two elements selected → no Quick edit button | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 + editor E2E · reviewed by Codex · squash-merged
- [ ] [TASKS.md](./TASKS.md) checked · status ✅ Done

---

*Story created: 2026-04-28 · hardened: 2026-12-01*

- 2026-12-07 — Reconciled: merged in PR #101 (milestone branch) and PR #110 (`main`, 2026-12-03).
