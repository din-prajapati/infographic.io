---
title: Story Card — US-EDIT-092
type: story
tags: [orion, story, studio]
updated: 2027-01-01
---

# Story Card — US-EDIT-092 — Create a design popup: search, recent sizes, custom size

> **Status:** 🟡 In progress
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-19](../../milestones/M-EDIT-19-studio-to-editor.md) · **Size:** S · **Estimate:** 2 h · **Created:** 2027-01-01

---

## Story

*As an* agent who knows the size I need
*I want* to search for it or pick it again
*So that* I get a blank page in one step.

## Context

The popup replaces the layout of the existing Format Picker, so Studio, Templates, Designs and Listings all open the same one. Custom sizes above 8,000 px were accepted by the popup and then silently dropped by the editor link.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When the agent presses Create, "Create a design" opens with kinds on the left, a search box, Recently used (only after a first use) and Popular with agents.
- [x] **AC2 [happy-path]:** When the agent searches, formats from every kind match, including everyday words such as "reel" or "square".
- [x] **AC3 [happy-path]:** When the agent picks a format, the editor opens with a blank page of that size and the format becomes the first recent one. New chat never opens this popup.
- [x] **AC4 [error-path]:** With no match the popup says "No format matches your search. Try “story” or “flyer”, or choose Custom size." A custom size outside 100 to 10,000 says "Enter a width and height from 100 to 10,000.", and every accepted size reaches the editor.

---

## Out of Scope

- New formats.

---

## Engineering / PR

- **Files:** `FormatPickerDialog.tsx`, `formatTaxonomy.ts`, `storage.ts`, `product-surfaces.css`, `v3EditorUrl.ts`
- **Branch:** `feat/edit/m-19-studio-to-editor`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-092-01 | Unit | P1 | Search, synonyms, no match | ✅ | |
| TC-EDIT-092-02 | Unit | P1 | Recents order and limit | ✅ | |
| TC-EDIT-092-03 | Unit | P1 | Custom size limits; 10,000 reaches the editor | ✅ | |
