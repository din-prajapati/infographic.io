---
title: Story Card — US-EDIT-023
type: story
tags: [orion, story, phase-1.5, ai-assistant, frontend, assistant-ui]
updated: 2026-12-07
---

# Story Card — US-EDIT-023 — Assistant panel on assistant-ui: home, streaming thread, composer

> **Status:** ✅ Done — merged to the milestone in [PR #100](https://github.com/din-prajapati/infographic.io/pull/100), to `main` in [PR #110](https://github.com/din-prajapati/infographic.io/pull/110) on 2026-12-03 (reconciled 2026-12-07). The AC checklist on this card was not updated at merge; acceptance is recorded in [M-EDIT-08](../../milestones/M-EDIT-08-ai-assistant.md).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** M
> **Depends on:** US-EDIT-045 (endpoint + `shared/assistant.ts`), US-EDIT-046 (`ResultCard`, preview store)
> **Author / reviewer:** Claude (code-agent, Opus) / Codex
> **Created:** 2026-10-29 | **Hardened:** 2026-12-01 | **Closed:** —
> **Source:** [Spec 2026-11-15 §3.1, §3.3, §7](../../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) · [UX spec §5, §6.3–6.4, §7](../../../../../../research/2026-11-14-LOVART-AI-ASSISTANT-UI-UX-SPEC.md) · mockup v4 scenes 1, 2, 6 · decision D1 (assistant-ui streaming) 2026-12-01

**Re-scope note (2026-12-01):** the old draft's "Create design" became Design ideas (US-EDIT-047), "Generate Background" became US-EDIT-051, and pasted-listing review is already in the Listing panel (US-PROP-003). This card is now the panel itself.

---

## Story

*As* an agent working on a listing design
*I want* an Assistant panel that knows my listing, offers the obvious next things to make, and answers as it works
*So that* I can get a new design or version without leaving the editor or retyping my listing

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** The V3 **AI Assistant** pill opens a right-docked panel built on `@assistant-ui/react` (pinned `0.15.38`) primitives with a `useLocalRuntime` streaming adapter. The old `AIChatBox` is no longer mounted in V3 (`V3Editor.tsx`); the legacy editor still uses it.
- [ ] **AC2 [happy-path]:** Header, left to right: title "AI Assistant", **History** icon, **Collapse** icon (spec §7 decision). Collapse restores focus to the pill.
- [ ] **AC3 [happy-path]:** Home state (no conversation): heading "What do you want to make?", the listing name and photo count beneath, centred starter pills with their cost labels from `ASSISTANT_CREDITS` — on a non-empty canvas: **Design ideas from my listing** (Free), **Generate a background** (1 credit), **Make a version…** (expands to Open house, Sold, Price improved); on an empty canvas: Design from my listing, Generate a background, Pick a template. Pills disappear once a conversation starts and return on New conversation.
- [ ] **AC4 [happy-path]:** Sending a message streams: `step` events render as a live step list, `text` as the assistant reply, `question` as one question with option chips and **Skip**, and `result` through a kind-keyed resolver into `ResultCard` (US-EDIT-046). The send button shows the request's cost label. **Stop** aborts the stream (AbortSignal reaches the fetch).
- [ ] **AC5 [contract]:** The adapter POSTs to `/api/v1/assistant/runs` via the existing API base resolution and bearer token, sends only ids and the selection summary (never listing facts), and parses events with the `shared/assistant.ts` schema; an unparseable event becomes a visible error, never a silent drop.
- [ ] **AC6 [error-path]:** `error{code:'unavailable'}` shows "This isn't available yet" with the request kept; HTTP 401 shows the sign-in message without replaying; 429 shows "Too many requests — try again in a minute"; network loss keeps the draft text.
- [ ] **AC7 [happy-path]:** **History** lists this editor session's conversations (newest first) with **New conversation** at the top; choosing one restores its thread. (Session memory only — see Out of Scope.)
- [ ] **AC8 [a11y + theme]:** Panel has an accessible name; Escape closes the innermost popover first and never accepts or cancels a paid run implicitly; new messages don't steal focus; a polite live region announces steps; all colours are `--v3-*` tokens; light and dark verified; at ≤ 768 px the panel becomes a bottom sheet using the existing `--v3-sheet-*` tokens.
- [ ] **AC9 [security]:** Model-written text (`text`, `question`, refusal, step labels) is rendered as plain text only — never as HTML or markdown links — so content injected via selection text cannot become markup or a clickable link. *(US-EDIT-045 security review finding 6, 2026-12-01.)*
- [ ] **AC10 [edge-case]:** An open design preview is cleared when the panel or canvas unmounts, when a design is loaded (`loadCanvas`), and when the design id changes — the next design never opens read-only under an old proposal. *(US-EDIT-046 review item 1.)*
- [ ] **AC11 [edge-case]:** Once a preview is stale, the canvas shows the **committed** document (not the outdated proposal) and the card offers Try again. *(US-EDIT-046 review item 2.)*
- [ ] **AC12 [a11y]:** Result arrival is announced by a live region that is mounted **before** its text is set (not inserted already populated), and the canvas caption and the card do not announce the same thing twice. *(US-EDIT-046 review item 3.)*
- [ ] **AC13 [error-path]:** If Keep fails or returns `kept:false`, or the card receives a new result, Keep becomes available again — it is never stuck disabled. *(US-EDIT-046 review item 4.)*

---

## Out of Scope

- Any action behaviour (US-EDIT-047/048/051 fill the resolvers; this story ships stubs)
- Quick edit (US-AI-015) and cost/quota display beyond static labels (US-EDIT-008)
- Server-side thread persistence, rename/delete of conversations, search in History
- Selection chips in the composer, comment pins, attachments
- Deleting `client/src/components/ai-chat/` (legacy editor still mounts it)
- `npx assistant-ui add thread` scaffolds (Tailwind v4/shadcn styling) — build from primitives with our CSS

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-023-assistant-panel` · **PR:** #_____
- **Primary files touched:** [TASKS.md](./TASKS.md) File → Task Map

---

## AI Implementation Prompt

```
Story: US-EDIT-023 — Assistant panel on assistant-ui (home, streaming thread, composer, History)
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-023/.

VERIFIED CONTEXT (2026-12-01):
- @assistant-ui/react 0.15.38: peer react ^18 || ^19 (we run 18.3.1). Brings its own zod 4, zustand 5,
  radix-ui as dependencies. Pin the exact version (pre-1.0).
- LocalRuntime: useLocalRuntime(adapter); adapter = { async *run({ messages, abortSignal, context }) }.
  Each yield carries the FULL cumulative content (not a delta). Tool-call parts: {type:'tool-call',
  toolCallId, toolName, args, argsText}; keep them in a Map outside the for-await loop.
  Docs now show defineToolkit({ tool: { render({args,result,addResult}) } }) for tool UI; older docs show
  makeAssistantToolUI. CONFIRM which exists in the installed 0.15.38 (node_modules types) before use.
- V3 mount today: V3Editor.tsx:340 renders <AIChatBox …/> inside .v3-ai-panel; pill toggles `assistant`
  state (line 106). placeTemplate (268) stays for the Pick a template path.
- Listing name / photo count: useV3ListingWorkflow (client/src/hooks/useV3ListingWorkflow.ts).
- Auth header pattern: client/src/lib/api.ts:362 (localStorage 'auth_token'); reuse its base-URL logic.
- Tokens: client/src/styles/v3-tokens.css. Mockup: Mockups/buildographic-ai-assistant-v4/index.html scenes 1, 2, 6.
Rules: touch only mapped files; tests first; gates; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-023-01 | Unit | P0 | Adapter turns a mocked SSE body into cumulative content: steps, text, result tool-call | 🔲 | |
| TC-EDIT-023-02 | Unit | P0 | Adapter request body has ids + selection only; no price/specs/contact keys | 🔲 | |
| TC-EDIT-023-03 | E2E | P0 | Pill → panel home with listing name + 3 pills and cost labels; AIChatBox absent | 🔲 | |
| TC-EDIT-023-04 | E2E | P0 | Send → steps stream in, Stop aborts, draft kept | 🔲 | |
| TC-EDIT-023-05 | E2E | P1 | `unavailable`, 401, 429 each show their message; nothing replays | 🔲 | |
| TC-EDIT-023-06 | E2E | P1 | History: two conversations, switch back restores the first thread | 🔲 | |
| TC-EDIT-023-07 | E2E | P1 | Empty canvas shows the empty-canvas pills | 🔲 | |
| TC-EDIT-023-08 | E2E | P1 | Dark theme + 390 px width: bottom sheet, no hard-coded colours | 🔲 | |
| TC-EDIT-023-10 | Unit | P0 | Stream a `text` event containing `<img src=x onerror=…>` and `[link](https://x)` → rendered literally, no element/anchor created | 🔲 | |
| TC-EDIT-023-11 | Unit | P0 | Preview open → design loaded / unmount → preview cleared | 🔲 | |
| TC-EDIT-023-12 | Unit | P1 | Stale preview → canvas renders committed elements | 🔲 | |
| TC-EDIT-023-13 | Unit | P1 | Live region pre-mounted, text set after mount; one announcement | 🔲 | |
| TC-EDIT-023-14 | Unit | P1 | Keep returns kept:false → Keep enabled again | 🔲 | |
| TC-EDIT-023-09 | E2E | P2 | Keyboard: Tab through header, pills, composer; Escape closes popover before panel | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · test cases recorded · Gate 1 green · Gate 2 (`npm run test:module -- editor --e2e`)
- [ ] Reviewed by Codex; squash-merged into the milestone branch
- [ ] [TASKS.md](./TASKS.md) checked · status ✅ Done

---

*Story drafted: 2026-10-29 · hardened: 2026-12-01*

- 2026-12-07 — Reconciled: merged in PR #100 (milestone branch) and PR #110 (`main`, 2026-12-03).
