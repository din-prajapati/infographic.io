---
title: M-EDIT-19-studio-to-editor — start from a template in Studio, finish in the editor
type: milestone
tags: [orion, milestone, studio, editor]
updated: 2027-01-01
---

# M-EDIT-19-studio-to-editor — start from a template in Studio, finish in the editor

> **Epic:** [EPIC-EDIT-04](../EPIC.md)
> **Status:** 🟡 In progress (started 2027-01-01)
> **Milestone branch:** `feat/edit/m-19-studio-to-editor` (from `main`); one PR into `main`
> **Source:** the owner's clickable mockup "Studio to editor flow" (claude.ai artifact
> `5523802c-19af-4732-9a1a-7df29e676e4a`, page v2), approved for implementation on 2027-01-01.

## Goal

An agent opens **Buildographic Studio**, picks a template they like from a wall, and gets that template filled with
their own listing. **Edit this design** opens it in the editor, where they refine it and download.

> **Studio is for creation and exploration. The editor is for refinement and production.**

## Design decisions (2027-01-01)

- **Adapting a template is free and uses fixed rules, not AI.** It reuses `createDesignFromTemplate`. No provider is
  called, so Studio never spends credits in this milestone.
- **The steps in the chat are the work that ran**, with measured times. Studio never claims to have thought about
  something it did not do, and says so when a request needs the editor.
- **Facts come from the saved listing.** Typed words choose the kind of design, an open-house day and time, and a
  label such as SOLD. They never change a price, address or contact.
- **Chats are saved on the server** as Assistant conversations with surface `studio` (reserved in ADR-005 rule 10).
  `surface` is a text column, so there is no migration.
- **Download stays in the editor**, through Review & export. The Assistant stays docked on the right.

## Stories

| # | Story | Title | Size | Status |
|---|---|---|---|---|
| 1 | [US-EDIT-089](../stories/US-EDIT-089/STORY.md) | Studio page, left menu and saved chats | M | 🟡 |
| 2 | [US-EDIT-090](../stories/US-EDIT-090/STORY.md) | Template wall and the request box | M | 🟡 |
| 3 | [US-EDIT-091](../stories/US-EDIT-091/STORY.md) | Adapt the template to the listing, with visible steps | L | 🟡 |
| 4 | [US-EDIT-092](../stories/US-EDIT-092/STORY.md) | Create a design popup: search, recent sizes, custom size | S | 🟡 |
| 5 | [US-EDIT-093](../stories/US-EDIT-093/STORY.md) | The editor after Studio: way back, blank page help, Assistant | S | 🟡 |

Order: 089 → 090 → 091 → 093. 092 is independent.

## Acceptance (milestone)

- [x] Every story's ACs pass and its TASKS.md is ticked.
- [x] Gate 1 green: `npm run check` + `npm run test:unit`.
- [ ] Mocked browser suites green, including the new `e2e/studio` walk. _(Studio walk green. Four older editor tests fail; the same four fail on main 512b6cf9: TC-EDIT-031-18, design-ideas TC-03, assistant-panel TC-10, property-handoff "picking a template".)_
- [x] Walked on a local server against real templates and a real listing. _(2027-01-02: throwaway Postgres, curated templates, a listing without photos. Studio → design → editor → rename → save → reload → back to the chat. No page errors, failed requests or AI calls.)_

## Out of scope

- The listing to marketing asset flow: next iteration, M-PROP-04. Until then "Start from a listing" only chooses the listing.
- Any paid image work in Studio, and the image quality menu that would go with it.
- The evening look for photos: Ideogram photo remix stays off.
- Notifications (the mockup's bell): the product has none.
- Several designs from one request.
