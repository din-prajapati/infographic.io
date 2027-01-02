---
title: Story Card — US-EDIT-093
type: story
tags: [orion, story, studio]
updated: 2027-01-01
---

# Story Card — US-EDIT-093 — The editor after Studio: way back, blank page help, Assistant

> **Status:** 🟡 In progress
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-19](../../milestones/M-EDIT-19-studio-to-editor.md) · **Size:** S · **Estimate:** 3 h · **Created:** 2027-01-01

---

## Story

*As an* agent who came from Studio
*I want* a way back and the Assistant beside me
*So that* refining feels like the same job.

## Context

The Assistant stays docked on the right (owner decision). Download stays in Review & export.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When a design opens from Studio, the editor header shows Back to Studio, which returns to the same chat, and the Assistant is open on the right.
- [x] **AC2 [happy-path]:** When the page is blank, the Assistant says which blank format is ready and offers **Pick a template in Studio**. The design is titled "Untitled <format>", and export is off until something is on the page.
- [x] **AC3 [happy-path]:** The panel is called Assistant. For a selected photo it also offers Use another listing photo, which is free.
- [x] **AC4 [edge-case]:** Opening a design any other way keeps today's back link, and a studio value in the link that is not a chat id is ignored.

---

## Out of Scope

- Moving the Assistant.
- Evening look (paid photo remix is off).

---

## Engineering / PR

- **Files:** `v3EditorUrl.ts`, `V3Editor.tsx`, `V3AssistantPanel.tsx`
- **Branch:** `feat/edit/m-19-studio-to-editor`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-093-01 | Unit | P1 | Link keeps and validates the studio value | ✅ | |
| TC-EDIT-093-02 | Unit | P1 | Blank page message and card | ✅ | |
| TC-EDIT-093-03 | E2E mocked | P1 | Edit this design → Back to Studio | ✅ | |
