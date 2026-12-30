---
title: Tasks — US-EDIT-088
type: tasks
updated: 2026-12-29
---

# Tasks — US-EDIT-088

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
- Commits: one per task, `{type}(edit): T{n} {summary} — US-EDIT-088`, no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Tests first
- [x] TC-EDIT-088-01 to 04 failing.
- **Commit:** `test(edit): T1 tags, loading state, saved properties spacing — US-EDIT-088`

### T2 — Tags
- [x] AC1.
- **Commit:** `feat(edit): T2 one tag per value, the market shown once — US-EDIT-088`

### T3 — Loading and errors
- [x] AC2, AC3.
- **Commit:** `feat(edit): T3 the gallery says nothing was found only after it has loaded — US-EDIT-088`

### T4 — Saved properties
- [x] AC4.
- **Commit:** `fix(edit): T4 saved property cards start under the count — US-EDIT-088`

### T5 — Record
- [x] Gate 1 green; tick ACs and TCs.
- **Commit:** `docs(edit): T5 record verification — US-EDIT-088`

## File → Task Map

Only these paths may change. Add a row before touching any other file.

| File | Task | Change |
|------|------|--------|
| `client/src/lib/templateTags.ts` | T2 | new: tag normalising |
| `client/src/components/pages/TemplatesPage.tsx` | T2, T3 | tags, loading, empty and error states |
| `client/src/components/editor/v3/V3ListingPanel.tsx` | T4 | not changed: the markup needed no class |
| `client/src/components/editor/v3/v3-listing-panel.css` | T4 | card spacing, cover background |
| `client/src/lib/__tests__/templateTags.spec.ts` | T1 | new |
| `client/src/components/pages/__tests__/TemplatesPage.spec.tsx` | T1 | cases |
| `client/src/components/editor/v3/__tests__/V3ListingPanel.spec.tsx` | T1 | cases |

## Test commands

```bash
npm run check
npm run test:unit
```

## Final closeout — 2026-12-30

- [x] All tasks complete; evidence in STORY.md.
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main`; parent trackers reconciled.
