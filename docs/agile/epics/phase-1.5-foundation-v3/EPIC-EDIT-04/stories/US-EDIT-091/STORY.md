---
title: Story Card — US-EDIT-091
type: story
tags: [orion, story, studio]
updated: 2027-01-01
---

# Story Card — US-EDIT-091 — Adapt the template to the listing, with visible steps

> **Status:** 🟡 In progress
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-19](../../milestones/M-EDIT-19-studio-to-editor.md) · **Size:** L · **Estimate:** 4 h · **Created:** 2027-01-01

---

## Story

*As an* agent
*I want* the chosen template filled with my listing while I watch
*So that* I trust what it did and can go straight to editing.

## Context

`createDesignFromTemplate` fills linked fields but repeats all features in every feature box, leaves `[DAY DATE]` placeholders and empty boxes, and does not place the photo.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When the agent sends a request, a new design is saved from the template with the listing's photo, price, details and contact. The template and the listing are unchanged.
- [x] **AC2 [happy-path]:** Each step in the chat is work that ran, with its measured time and details the agent can open. Empty boxes are removed, a fully empty row gives its space to the photo, and long text is made to fit.
- [x] **AC3 [happy-path]:** An open-house day and time in the text fill the date chip; without one the chip is removed. "Sold", "rented" or "just listed" sets the design's label only, and the chat says the listing was not changed. SOLD never appears beside FOR SALE, and the same label never appears twice.
- [x] **AC4 [happy-path]:** When it is done, the agent sees the design and **Edit this design**, which opens it in the editor.
- [x] **AC5 [edge-case]:** With no template chosen, Studio picks the best match and names it. With no listing photo it says the sample photo is still in place. Missing contact details or RERA number are named.
- [x] **AC6 [edge-case]:** When a follow-up changes nothing Studio can change, no second design is made, and the chat says what Studio can change and what the editor's Assistant can.
- [x] **AC7 [error-path]:** While Studio works, Send is replaced by Stop. When the agent presses Stop before saving, no design is made. When a step fails, the chat says which and offers Try again.
- [x] **AC8 [edge-case]:** Fixed sample wording never states something untrue of the listing: a bedroom count becomes the listing's own, and "Replace with your QR", another state's RERA site and an empty logo box are removed.

---

## Out of Scope

- Changing wording, colours or layout by chat in Studio.
- Paid image work.

---

## Engineering / PR

- **Files:** `client/src/features/studio/adaptTemplate.ts`, `requestDetails.ts`, `studioRun.ts`, `StudioThread.tsx`
- **Branch:** `feat/edit/m-19-studio-to-editor`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-091-01 | Unit | P1 | Features one per box; empty row removed; photo enlarged | ✅ | |
| TC-EDIT-091-02 | Unit | P1 | Open-house text parsed; chip removed without it | ✅ | |
| TC-EDIT-091-03 | Unit | P1 | Every curated template passes the export review, for sale and sold | ✅ | |
| TC-EDIT-091-04 | Unit | P1 | Stop saves nothing; failure offers Try again | ✅ | |
| TC-EDIT-091-05 | E2E mocked | P1 | Request → steps → Edit this design | ✅ | |
| TC-EDIT-091-06 | E2E mocked | P1 | Send becomes Stop while working; Stop makes no design | ✅ | |
