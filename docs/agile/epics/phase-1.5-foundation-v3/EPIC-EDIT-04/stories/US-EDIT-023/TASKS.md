---
title: Tasks — US-EDIT-023
type: tasks
tags: [orion, ai-assistant, frontend, assistant-ui]
updated: 2026-12-01
---

# Tasks — US-EDIT-023

> **Story:** [US-EDIT-023](./STORY.md) — Assistant panel on assistant-ui
> **Branch:** `feat/edit/us-edit-023-assistant-panel` · **PR:** #_____
> **PR scope:** Install assistant-ui, build the panel from primitives with V3 tokens, stream from US-EDIT-045, render results through US-EDIT-046, and ship one resolver stub per result kind.

---

## Four-Pillars Pre-flight

- [x] **Brain** — spec §3.3 (header + home), UX spec §6.3–6.4 (type, colour, a11y) and §7 (states).
- [x] **Muscle** — `npm install @assistant-ui/react@0.15.38 --save-exact`; open `node_modules/@assistant-ui/react` types and note the tool-UI API name (defineToolkit vs makeAssistantToolUI) in the Implementation Update.
- [x] **Map** — `V3Editor.tsx:100-110, 262-280, 336-345`; `useV3ListingWorkflow.ts`; `api.ts` base URL + token.
- [x] **Env** — Vite only for E2E (mock `/api/v1/assistant/runs` with `page.route` returning a `text/event-stream` body).

---

## Tasks

### T1 — Runtime adapter + panel store
- [x] `assistantAdapter.ts`: fetch POST with AbortSignal, SSE line parser, schema-validated events → cumulative content parts; result events become tool-call parts keyed by result kind.
- [x] `assistantContext.ts`: `{designId, propertyId, selection}` from existing stores; ids only.
- [x] `useV3Assistant.ts`: open/close, `openAssistant({draft?})` (used later by Quick edit hand-over), session conversation list for History.
**Effort:** M

### T2 — Panel UI
- [x] `V3AssistantPanel.tsx`: provider, header (title, History, Collapse), home state + pills, thread viewport, step list, question chips + Skip, composer with cost on send, Stop.
- [x] `v3-assistant.css`: tokens only; bottom sheet ≤ 768 px.
- [x] `resolvers/index.ts` + stubs `designIdeas.ts`, `makeVersion.ts`, `background.ts`, `elementPatches.ts`, each rendering "This isn't available yet" until its story lands.
**Effort:** M

### T3 — Mount
- [x] `V3Editor.tsx`: replace the `AIChatBox` mount with `V3AssistantPanel`; keep the pill and `placeTemplate` for Pick a template.
**Effort:** XS

### T4 — Verify
- [x] Unit TC-01/02; E2E TC-03…09 in `e2e/editor/v3-assistant-panel.spec.ts`.
**Effort:** S

---

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `package.json` | T1 | add `@assistant-ui/react` 0.15.38 (exact) |
| `package-lock.json` | T1 | lock |
| `client/src/components/editor/v3/assistant/assistantAdapter.ts` | T1 | new |
| `client/src/components/editor/v3/assistant/assistantContext.ts` | T1 | new |
| `client/src/hooks/useV3Assistant.ts` | T1 | new |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2 | new |
| `client/src/components/editor/v3/assistant/v3-assistant.css` | T2 | new |
| `client/src/components/editor/v3/assistant/resolvers/index.ts` | T2 | new |
| `client/src/components/editor/v3/assistant/resolvers/designIdeas.ts` | T2 | new stub |
| `client/src/components/editor/v3/assistant/resolvers/makeVersion.ts` | T2 | new stub |
| `client/src/components/editor/v3/assistant/resolvers/background.ts` | T2 | new stub |
| `client/src/components/editor/v3/assistant/resolvers/elementPatches.ts` | T2 | new stub |
| `client/src/components/editor/v3/V3Editor.tsx` | T3 | swap mount |
| `shared/assistant.ts` | T1 | additive: optional `options: string[]` on the `question` event (AC4 chips; approved 2026-12-01) |
| `api/tests/assistant/assistant.service.spec.ts` | T4 | question event with options parses (contract) |
| `client/src/components/editor/v3/v3-responsive.css` | T3 | show the AI Assistant pill on phones so the bottom sheet can open (AC8; approved 2026-12-01) |
| `client/src/hooks/useV3DesignPreview.ts` | T3 | clear on unmount/design load (AC10) |
| `client/src/components/editor/v3/V3Canvas.tsx` | T3 | stale → committed document (AC11) |
| `client/src/components/editor/v3/assistant/ResultCard.tsx` | T3 | live region timing, Keep reset (AC12/AC13) |
| `client/src/components/editor/v3/__tests__/ResultCard.spec.tsx` | T4 | AC12/AC13 cases |
| `client/src/lib/__tests__/v3AssistantApply.spec.ts` | T4 | AC10/AC11 cases |
| `client/src/components/editor/v3/assistant/__tests__/assistantAdapter.spec.ts` | T4 | new |
| `client/src/components/editor/v3/assistant/AssistantText.tsx` | T2 | new — plain-text renderer (AC9) |
| `client/src/components/editor/v3/assistant/__tests__/AssistantText.spec.tsx` | T4 | new |
| `client/src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx` | T4 | new (review: paid starter, question options) |
| `client/src/components/editor/v3/assistant/__tests__/assistantContext.spec.ts` | T4 | new (review: applied listing wins) |
| `client/src/hooks/__tests__/useV3Assistant.spec.ts` | T4 | new |
| `e2e/editor/v3-assistant-panel.spec.ts` | T4 | new |

---

## Test Commands

```bash
npm run check
npm run test:unit
npx vitest run client/src/components/editor/v3/assistant
npm run test:module -- editor --e2e
```

---

## Anti-patterns for this story

- **Do not use the assistant-ui CLI scaffolds.** They assume Tailwind v4 + shadcn; we are on Tailwind v3 with V3 tokens.
- **Do not send listing facts.** Ids only; the server loads facts (US-EDIT-045 AC3).
- **Do not yield deltas.** LocalRuntime replaces content on each yield — yield the cumulative message.
- **Do not let Collapse or Escape cancel a paid run.** Closing the panel only hides it.

---

## Implementation Update — 2026-12-01

- **assistant-ui 0.15.38 API (from node_modules types):** both `defineToolkit` and `makeAssistantToolUI` are exported (from `@assistant-ui/core/react`); neither was needed. Custom parts render through `MessagePrimitive.Parts components={{ Text, data: { by_name }, tools: { Fallback } }}`. Steps, question, handover and error travel as named `data` parts; results travel as `tool-call` parts.
- **Primitives used:** `useLocalRuntime`, `AssistantRuntimeProvider`, `ThreadPrimitive.Root/Viewport/Messages`, `MessagePrimitive.Root/Parts`, `ComposerPrimitive.Root/Input/Send/Cancel` (`cancelOnEscape={false}`, focus-on-run off), plus `runtime.threads.switchToNewThread/switchToThread` for History.
- The final yield sets `status: complete`, so a result tool-call never auto-continues into a second, possibly paid, run. A paid pill fills the composer and puts its cost on Send. Free pills run straight away as `{kind:'action'}`.
- The `loadCanvas` clear is a one-time wrap of the store action inside `useV3DesignPreview.ts`; `useCanvasStore.ts` is not in the map.
- The npm install also bumped the hoisted `@radix-ui/*` versions in the lock (for example, react-dialog 1.1.15 → 1.3.1) through assistant-ui's `radix-ui` dependency.
- **Gates:** unit 85 files / 1047 tests green; E2E `v3-assistant-panel.spec.ts` 7/7 locally. `npm run check` fails only at `assistantAdapter.spec.ts:131`, a type error inside the test (`last()` returns `any[]`), and tests may not be edited.
- **Mobile entry (AC8, approved):** `v3-responsive.css` now shows the AI Assistant pill at ≤767 px, bottom-right of the canvas, instead of hiding it; the selection readout is narrowed so the two never overlap. E2E TC-08b covers 390 px: pill → sheet → Close returns focus to the pill.
- **PR #100 review round 1:** the paid-starter reset now clears once and detaches, so editing no longer loops and Send issues one POST. `question` gains optional `options` (string ≤200 chars, at most 6), shown as chips plus Skip. ResultCard re-announces a replacement result: the live region is emptied and refilled, and its text now includes the title.
- **PR #100 review round 2:** an edited paid pill stays `{kind:'action'}` with `args.instruction` = the edited text (≤500 chars; `instruction` added to the generate-background args schema) and Send keeps its cost; `setAssistantDesign` keeps History per design, and the panel parks and restores each design's runtime thread; the applied listing id now wins over the URL `propertyId`.
- **PR #100 review round 3:** a failed or Stopped paid run restores its text, action, args and "1 credit" (stream reads now race the abort, so Stop ends the run even when the body ignores the signal); each conversation's exported thread is kept in `useV3Assistant.threads` (keyed design + conversation) and rebuilt with `thread.import` on remount; only the latest message's question shows chips and Skip.
- **PR #100 round-3 blocker:** Send shows "Free" for typed messages (static cost; routing a message is free) and keeps the action's cost ("1 credit") for paid pill/starter runs, after edits and recovery.

*Tasks created: 2026-12-01*
