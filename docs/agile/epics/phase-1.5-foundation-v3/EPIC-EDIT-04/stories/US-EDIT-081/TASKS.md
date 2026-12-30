---
title: Tasks — US-EDIT-081
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-081

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/m-18-check-before-you-send` (milestone branch, from `main`) · **PR:** [#138](https://github.com/din-prajapati/infographic.io/pull/138) into `main` (merged 2026-12-30)

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope in STORY.md approved by the owner.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR" traced in the code.
- [x] **Env** — no new environment variables; mock-based tests need no credentials.

## Working rules

- **No paid provider calls.** Tests mock Gemini and OpenAI. A live run needs the owner's explicit approval in chat, each time; check the `UsageLedger` row afterwards.
- Tests first; never weaken an existing test.
- Commits: one per task, `{type}(edit): T{n} {summary} — US-EDIT-081`, no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Tests first
- [x] TC-EDIT-081-01 to 09 failing.
- **Commit:** `test(edit): T1 check before you send panel flow — US-EDIT-081`

### T2 — Start card, request and answer
- [x] AC1, AC2: card, request builder, result renderer, canvas dots.
- **Commit:** `feat(edit): T2 Check before you send card and answer — US-EDIT-081`

### T3 — Fixes and continue
- [x] AC3, AC4: fix buttons wired to existing actions, handled count, ready to export.
- **Commit:** `feat(edit): T3 one-tap fixes and N of M handled — US-EDIT-081`

### T4 — Review & export runs the check
- [x] AC5, AC6.
- **Commit:** `feat(edit): T4 Review & export runs the check first — US-EDIT-081`

### T5 — Record
- [x] Gate 1 green; browser walk on localhost (free paths); tick ACs and TCs.
- **Commit:** `docs(edit): T5 record verification — US-EDIT-081`

## File → Task Map

Only these paths may change. Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2, T3, T4 | start card, renderer, fixes |
| `client/src/components/editor/v3/assistant/DesignCheckResult.tsx` | T2, T3 | new: the answer and fix buttons |
| `client/src/components/editor/v3/assistant/designCheck.ts` | T2, T4 | new: request builder, dots, revision memo |
| `client/src/components/editor/v3/assistant/CheckDots.tsx` | T2 | new: numbered dots overlay |
| `client/src/components/editor/v3/assistant/v3-design-check.css` | T2 | new |
| `client/src/components/editor/v3/assistant/resolvers/elementPatches.ts` | T3 | price stand out, use listing value |
| `client/src/components/editor/v3/V3Editor.tsx` | T4 | Review & export runs the check |
| `client/src/hooks/useV3Assistant.ts` | T4 | request a check from the header (TBC: store location) |
| `client/src/components/editor/v3/assistant/__tests__/designCheck.spec.tsx` | T1 | new |
| `client/src/components/editor/v3/V3Canvas.tsx` | T2 | mount the dots beside the Ask markers |
| `client/src/lib/v3AssistantListingKeep.ts` | T0 | listing confirmation before rewriting listing-linked text (owner decision 2026-12-29, commit 37f26eff); Shorter headline relies on it |
| `client/src/lib/__tests__/v3AssistantListingKeep.spec.ts` | T0 | same |
| `api/tests/assistant/rewrite-text.action.spec.ts` | T0 | same |

## Test commands

```bash
cd api && npx vitest run --config vitest.config.ts tests/assistant --reporter=verbose
cd client && npx vitest run src/components/editor/v3/assistant --reporter=verbose
npm run check
```

## Anti-patterns

- Re-implementing fixes that already exist (Fit to box, Apply, listing confirmation).
- Drawing dots into the design document (they must never be saved or exported).
- Blocking export when the check fails.

## Final closeout — 2026-12-30

- [x] All tasks complete; evidence in STORY.md.
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main`; parent trackers reconciled.
