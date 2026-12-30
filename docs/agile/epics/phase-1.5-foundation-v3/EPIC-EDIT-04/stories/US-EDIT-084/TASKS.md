---
title: Tasks — US-EDIT-084
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-084

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/m-18-check-before-you-send` (milestone branch, from `main`) · **PR:** [#138](https://github.com/din-prajapati/infographic.io/pull/138) into `main` (merged 2026-12-30)

## Four Pillars Pre-flight

- [x] **Brain** — ACs and Out of Scope in STORY.md approved by the owner.
- [x] **Muscle** — tasks and file map below.
- [x] **Map** — runtime path in STORY.md "Engineering / PR" traced in the code.
- [x] **Env** — no new environment variables; mock-based tests need no credentials.

## Working rules

- **No paid provider calls.** Tests mock Gemini and OpenAI. A live run needs the owner's explicit approval in chat, each time; check the `UsageLedger` row afterwards.
- **No template data changes.** `api/scripts/data/premium-templates.data.ts` is being changed on `feat/tpl/us-tpl-011-4x5-rental-layouts`; flag anything that needs it instead of editing it.
- Tests first; never weaken an existing test.
- Commits: one per task, `{type}(edit): T{n} {summary} — US-EDIT-084`, no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Tests first
- [x] TC-EDIT-084-01 to 08 failing.
- **Commit:** `test(edit): T1 headline fallback, empty text, placeholders, bedrooms, fit on apply — US-EDIT-084`

### T2 — Headline fallback and empty text
- [x] AC1, AC2.
- **Commit:** `feat(edit): T2 headline from listing facts; empty linked text is never drawn as a placeholder — US-EDIT-084`

### T3 — Check placeholders and bedrooms
- [x] AC3, AC4.
- **Commit:** `feat(edit): T3 the check finds editor placeholders, empty linked text and a wrong bedroom count — US-EDIT-084`

### T4 — Fit on apply
- [x] AC5, AC6.
- **Commit:** `feat(edit): T4 Apply listing fits overflowing linked text, down to 60% — US-EDIT-084`

### T5 — Record
- [x] Gate 1 green; tick ACs and TCs.
- **Commit:** `docs(edit): T5 record verification — US-EDIT-084`

## File → Task Map

Only these paths may change. Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `client/src/lib/v3ListingWorkflow.ts` | T2, T4 | headline fallback in resolveSlot; fit after apply |
| `client/src/hooks/useV3ListingWorkflow.ts` | T4 | apply and fit as one undo step |
| `client/src/components/canvas/TextElement.tsx` | T2 | empty-text fallback only while editing, never exported |
| `client/src/lib/canvasExport.ts` | T2 | not changed: export draws from stored content (canvasExport.ts:256), so empty text already exports as nothing |
| `client/src/lib/v3FitText.ts` | T4 | floor option, if needed |
| `shared/listingWorkflow.ts` | T2 | headlineFromFacts helper (TBC: or in v3ListingWorkflow.ts) |
| `shared/assistant.ts` | T3 | beds fact, empty flag on elements |
| `api/src/modules/assistant/design-check.ts` | T3 | placeholder phrases, empty linked text, bedrooms |
| `client/src/components/editor/v3/assistant/designCheck.ts` | T3 | send empty linked text |
| `client/src/components/editor/v3/assistant/DesignCheckResult.tsx` | T3 | Bedrooms label, replace phrase |
| `client/src/lib/__tests__/v3ListingWorkflow.spec.ts` | T1 | cases (TBC: file name) |
| `api/tests/assistant/design-check.spec.ts` | T1 | cases |
| `client/src/components/editor/v3/assistant/__tests__/designCheck.spec.tsx` | T1 | cases |
| `client/src/hooks/__tests__/useV3ListingWorkflow.spec.ts` | T1 | apply cases |
| `client/src/components/canvas/__tests__/TextElement.spec.tsx` | T1 | empty linked text |
| `api/src/modules/assistant/actions/check-design.action.ts` | T3 | the facts step names bedrooms |
| `api/tests/assistant/check-design.action.spec.ts` | T1 | contract change: step label |
| `client/src/lib/v3ExportReview.ts` | T2 | export review accepts a headline built from facts (owner request 2026-12-30) |
| `client/src/lib/__tests__/v3ExportReview.spec.ts` | T1 | headline from facts; contract change: address-built headline |

## Test commands

```bash
npm run check
npm run test:unit
```

## Final closeout — 2026-12-30

- [x] All tasks complete; evidence in STORY.md.
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main`; parent trackers reconciled.
