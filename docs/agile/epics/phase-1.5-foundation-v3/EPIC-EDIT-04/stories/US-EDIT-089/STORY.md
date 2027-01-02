---
title: Story Card — US-EDIT-089
type: story
tags: [orion, story, studio]
updated: 2027-01-01
---

# Story Card — US-EDIT-089 — Studio page, left menu and saved chats

> **Status:** 🟡 In progress
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-19](../../milestones/M-EDIT-19-studio-to-editor.md) · **Size:** M · **Estimate:** 4 h · **Created:** 2027-01-01

---

## Story

*As an* agent
*I want* one place to start designs, with my earlier chats beside it
*So that* I can pick up where I left off.

## Context

The mockup gives Studio its own full page: a narrow menu, a chat panel that collapses, and the work area. ADR-005 reserves the `studio` surface for these chats.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When a signed-in agent opens `/studio`, they see the approved mockup (page "Studio to editor, Buildographic design") below the same header as every workspace page: the narrow menu (Collapse or Expand chats, Create, Studio, Home, Listings, Templates, Designs, Agent & brand), the chat panel, and the Studio home with its headline, start switch, kinds of design directly above a two-line request box at the foot of the page. When the kinds don't all fit, arrows on both sides slide them; there is no scroll bar. Colours, type and buttons are the product's own, in light and dark. Studio is also the first item in the workspace menu.
- [x] **AC2 [happy-path]:** When the agent presses Collapse chats, the chat panel closes and the button reads Expand chats. It is open by default, except over the template wall; after that the agent's choice holds for the session.
- [x] **AC3 [happy-path]:** When the agent types in Search chats, only chats whose title matches stay, grouped Today, This month and Older. Search sits above New chat. With no match the panel says "No chats match your search."
- [x] **AC4 [happy-path]:** When a request finishes, its chat is saved with surface `studio` and opens again from the panel after a reload, at `/studio/c/<id>`.
- [x] **AC5 [error-path]:** When chats cannot be loaded or saved, Studio says so and the rest of the page still works. A chat of another user reads as not found.

---

## Out of Scope

- Deleting or renaming chats.
- Notifications.

---

## Engineering / PR

- **Files:** `shared/assistant.ts`, `assistant-conversations.service.ts`, `client/src/features/studio/*`, `App.tsx`, `navigation.ts`, `WorkspaceLayout.tsx`
- **Branch:** `feat/edit/m-19-studio-to-editor`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-089-01 | Unit | P1 | API accepts, lists and protects surface `studio`; the legacy full save refuses it | ✅ | |
| TC-EDIT-089-02 | Unit | P1 | Groups and search of the chat list | ✅ | |
| TC-EDIT-089-03 | E2E mocked | P1 | Collapse, search, clear, open a saved chat | ✅ | |

## Change 2027-01-02 — chats are named after the request (owner request)

- A new chat is named from the first request, then the listing: "Open house flyer, Sunday 4 to 6 PM · Palm Grove Villa". A request that only names a kind of design adds its template: "Story · India Tower Story · Palm Grove Villa". Fixed rules in `chatTitle.ts`, no AI.
- Designs keep their own names. The seven older chats of the owner's test account were renamed the same way on 2027-01-02, with approval.
