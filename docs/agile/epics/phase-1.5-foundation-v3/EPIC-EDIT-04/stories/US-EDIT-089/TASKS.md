---
title: Tasks — US-EDIT-089
type: tasks
updated: 2027-01-01
---

# Tasks — US-EDIT-089

> **Story:** [STORY.md](./STORY.md) · **Branch:** `feat/edit/m-19-studio-to-editor` (milestone branch, from `main`)

## Working rules

- **No paid provider calls.** Nothing in this story needs one.
- Never weaken an existing test. A test that states the old contract changes only where this story changes it.
- Commits carry no AI or tool attribution. `git add` by exact path.
- Gate 1: `npm run check` + `npm run test:unit`.

## Task Breakdown

### T1 — Server surface
- [x] AC4, AC5
- **Commit:** `feat(assistant): T1 studio conversations — US-EDIT-089`

### T2 — Page, menu and chats
- [x] AC1 to AC5
- **Commit:** `feat(studio): T2 studio page with menu and chats — US-EDIT-089`

## File → Task Map

| File | Task | Change |
|------|------|--------|
| `shared/assistant.ts` | T1 | `studio` surface |
| `api/src/modules/assistant/assistant-conversations.service.ts` | T1 | title, legacy save refusal |
| `client/src/lib/assistantApi.ts` | T1 | list without a design |
| `client/src/features/studio/*` | T2 | new |
| `client/src/App.tsx` | T2 | routes |
| `client/src/features/workspace/*` | T2 | menu item, account menu reuse |
| `api/tests/assistant/assistant-conversation-messages.spec.ts` | T2 | changed with this story |
| `client/src/features/workspace/__tests__/navigation.spec.ts` | T2 | changed with this story |
| `client/src/features/listings/ListingDetailPage.tsx` | T2 | changed with this story |
| `client/src/styles/product-surfaces.css` | T2 | changed with this story |
| `e2e/workspace/*` | T2 | changed with this story |
| `e2e/listings/listings.spec.ts` | T2 | changed with this story |
