---
title: Story Card — US-EDIT-090
type: story
tags: [orion, story, studio]
updated: 2027-01-01
---

# Story Card — US-EDIT-090 — Template wall and the request box

> **Status:** 🟡 In progress
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-19](../../milestones/M-EDIT-19-studio-to-editor.md) · **Size:** M · **Estimate:** 4 h · **Created:** 2027-01-01

---

## Story

*As an* agent
*I want* to scroll real templates and drop one into my request
*So that* I can ask for something that looks like it.

## Context

Curated thumbnails show only the background photo (QA-09), so the wall draws each template itself, filled with sample details.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When the agent picks a type on the Studio home, presses Start from a template, or types, the wall of templates opens with matching ones first and the starter text in the box. Typing is never interrupted. Cards appear one after another; the wall moves in every direction by wheel, trackpad, touch or dragging, and never ends. The card pointed at grows and the cards around it make room.
- [x] **AC2 [happy-path]:** When the agent picks a template, it gets a ring and a tick and appears as a picture in the box. Picking it again, or pressing its ×, removes it.
- [x] **AC3 [happy-path]:** The box shows the listing it will use (the newest by default). Start from a listing opens the listing picker, or Add a listing when there is none. When the typed text names another saved listing, the box switches to that one.
- [x] **AC4 [happy-path]:** The + menu offers: choose a template, choose another listing, listing photos, past designs, upload a photo.
- [x] **AC5 [error-path]:** When templates fail to load, the wall says so with Try again. With no saved listing, the box links to adding one and Send stays off. A failed upload shows its reason.

---

## Out of Scope

- Changing curated thumbnails in the database.
- A quality menu: Studio makes no images in this milestone.

---

## Engineering / PR

- **Files:** `client/src/features/studio/*`, `client/src/lib/canvasExport.ts`
- **Branch:** `feat/edit/m-19-studio-to-editor`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-090-01 | Unit | P1 | Kind detection and template matching | ✅ | |
| TC-EDIT-090-02 | Unit | P1 | A named listing wins over the default | ✅ | |
| TC-EDIT-090-03 | E2E mocked | P1 | Type tile → wall → pick → remove | ✅ | |
| TC-EDIT-090-04 | E2E mocked | P1 | Start switch opens the wall, or the listing picker | ✅ | |
| TC-EDIT-090-05 | Unit + E2E mocked | P1 | Endless wall: always filled, each template met once, dragging never picks | ✅ | |
