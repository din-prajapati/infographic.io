---
title: Story Card — US-EDIT-059
type: story
tags: [orion, story, phase-1.5, ai-assistant, ask]
updated: 2026-12-07
---

# Story Card — US-EDIT-059 — ✦ Ask on an element: marker, thread, refine, Keep / Discard, Run N asks

> **Status:** ✅ Done — merged to `main` in [PR #114](https://github.com/din-prajapati/infographic.io/pull/114) on 2026-12-05 (finished on the milestone branch 2026-12-04)
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-12-assistant-quick-edit-v2](../../milestones/M-EDIT-12-assistant-quick-edit-v2.md)
> **Size:** M
> **Depends on:** US-EDIT-054 (Ask storage and routes), US-EDIT-057 (preview on the canvas), US-EDIT-058 (paid confirm)
> **Mockup:** boards C2-5 "Ask Buildographic", C2-7 (activity group)
> **Decision record:** [ADR-005](../../../../../decisions/ADR-005-assistant-conversation-storage.md) — this story settles its two open questions
> **Created:** 2026-12-04 | **Closed:** 2026-12-04

---

## Story

*As* an agent working on one element of a design
*I want* to ask for a change in my own words, see it on the canvas, refine it by replying and keep or discard it
*So that* I can make changes a preset can't express without opening the whole-design Assistant

---

## Acceptance Criteria

- [x] **AC1 [happy-path] Entry points:** **Ctrl J** (⌘ J on Mac), the toolbar's **✦ Ask · Ctrl J** button (Design mode)
  and right-click › **Ask Buildographic** start an Ask. (The toolbar button shows when the toolbar has room to spare;
  it gives way first and is then hidden, not moved into More, so existing toolbar layouts are unchanged.) With one text element selected, the Ask opens on it at once;
  otherwise Ask mode arms (the cursor changes, a hint shows "Click a text to ask about it · Esc cancels") and the next
  click on a text opens the Ask there. Ctrl J's browser default (Downloads in some browsers) is prevented. Ctrl J, `/`
  and hold-B never fire while typing in a field or editing text inline. Esc or a click on empty canvas disarms.
- [x] **AC2 [happy-path] Marker and ask card:** opening an Ask drops a numbered **✦ diamond marker** (teal) on the
  element and opens a small card beside it: header `@Name · text · wording only`, ✓ (Keep) and × (close), the thread,
  chips **Shorter · Bolder · Translate ▾**, the reply box "Reply to refine… “warmer”, “try Hindi”", and the footer
  **Keep ⏎ · Discard · Esc closes · ask stays**. Asks never look like people's comments (no avatar, no round pin).
- [x] **AC3 [happy-path] Ask runs and previews:** sending text runs the Assistant on that element with run surface
  **`ask`** (recorded on the run with the element id). A wording result previews on the canvas at once; the thread shows
  "✦ Buildographic · changed wording only · free — “option” ‹ Option i of n › Previewing on canvas". ‹ › flip options.
  Holding **B** (focus in the card, not in the reply box) shows the element before the change.
- [x] **AC4 [happy-path] Refine by replying:** a reply (typed or a chip) runs again on the same thread, starting from the
  option on the canvas, and its result replaces the preview. **Bolder** is a free local weight step on top of the
  current preview (no run). Every message is stored in the Ask conversation (create on the first message, then
  append-only), the assistant message linked to its run.
- [x] **AC5 [happy-path] Keep / Discard / close:** **Keep** (✓, the button or Enter in an empty reply box) applies the
  previewed option as one undo step and marks the Ask **kept**; **Discard** removes the preview and marks it
  **discarded** (its marker goes); **Esc** or × closes the card and removes the preview, and the Ask stays open with its
  thread — clicking its marker reopens it and previews again. Text typed but not sent when the card closes is kept as
  **Written, not run**.
- [x] **AC6 [happy-path] Beyond the element:** when a request reaches beyond the element ("make the whole poster
  warmer", or anything the server routes to a whole-design action) nothing runs on the element and the thread shows
  "That changes more than the {name}. The Assistant can plan it across the design." with **Only the {name}**, which runs
  the same words as a wording change on this element. (Continue in Assistant is US-EDIT-060.)
- [x] **AC7 [happy-path] Markers and count:** markers show **open / previewing**, **written, not run** (dashed) and
  **kept** (check). Kept markers show only with **Show asks** on (off by default; the choice is remembered in the
  browser). The canvas footer reads "N asks · M open" (N = asks not discarded, M = open ones, written included). Asks are
  loaded from the server when a saved design opens.
- [x] **AC8 [happy-path] Run N asks:** with written asks waiting, the footer offers **Run N asks**. It runs one run per
  ask, one after another, shown in one activity group (C2-7) with a row per ask (running, done, didn't finish; Open);
  each ask succeeds or fails on its own (ADR-005 rule 9). Results wait on their markers; opening one previews it.
- [x] **AC9 [happy-path] Credits:** an Ask whose request resolves to a paid action shows US-EDIT-058's confirm (cost
  from `shared/credits.ts`, cost only, See plans at 0) before it runs; Cancel sends nothing. For **Run N asks**, if any
  ask is paid, **one** confirm shows the total credits before anything runs. Free asks run at once. Fair-use counting is
  only the recorded `ask` surface for now. Tested with a stub paid request, since nothing an Ask runs today is paid.
- [x] **AC10 [happy-path] Deleting a design deletes its Asks** (with their messages), and only the caller's.
- [x] **AC11 [regression]** Gate 1 green; assistant, quick-edit and toolbar e2e green; new mocked e2e for the Ask flow.

---

## Decisions (ADR-005 open questions, settled here)

- **Kept markers** sit behind a **Show asks** toggle (off by default). Open and written asks always show.
- **Discarded Asks** are retained 30 days, then may be deleted. No cleanup job in this story (documented in ADR-005).
- **"Run 3 asks"** = one run per ask, each charged and failing on its own (rule 9, unchanged).

---

## Out of Scope

- Ask → Assistant handoff, "Open in Assistant ↗", "Continue in Assistant", the continued marker (US-EDIT-060)
- Asks on photos, shapes and icons (photo typing stays in AI mode's describe box with its guard)
- Previewing several asks at once (multi-select preview, later milestone)
- People's comments (collaboration)
- A cleanup job for discarded Asks; server fair-use enforcement and charging (billing milestone)
- Moving or re-anchoring a marker by drag

---

## Engineering / PR

- **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## Implementation Update

- 2026-12-04 — Card written; implementation started.
- 2026-12-04 — Implemented. Runs from an Ask record `surface = 'ask'` with the element (no migration: the column is a
  string); a request about the whole poster hands over without a model call, and routed whole-design actions hand over
  as on Quick edit. Deleting a design deletes the caller's Asks in the same transaction. The client keeps Asks in
  `asks/askStore.ts` and stores them through the panel's message-by-message sync (`createConversationSync`, now with
  an Ask's create body and status), in panel-compatible parts so US-EDIT-060 can copy them as they are. Entry: Ctrl / ⌘ J
  (browser default prevented; never while typing), the toolbar's ✦ Ask (when there is room), right-click › Ask
  Buildographic, and Ask mode. The card previews the latest result through the shared element preview (‹ ›, hold B),
  refines from the option on the canvas, runs Bolder locally, keeps as one undo step, and keeps unsent words as
  "Written, not run". Footer: "N asks · M open", Show asks, Run N asks (one run per ask, one total confirm, activity
  group). ADR-005's open questions are answered there. Gate 1 green: `npm run check`; unit 1389 backend + 1479 client
  (1 skipped, pre-existing). Mocked editor e2e 276/276 (272 + 4 new in `v3-ask.spec.ts`).
- 2026-12-07 — Merged to `main` in PR #114 (2026-12-05), with the milestone; closeout recorded.
