---
title: M-EDIT-17-ai-layout-planner — layouts made for the agent's photo
type: milestone
tags: [orion, milestone, ai, layouts]
updated: 2026-12-29
---

# M-EDIT-17-ai-layout-planner — layouts made for the agent's photo

> **Epic:** [EPIC-EDIT-04](../EPIC.md)
> **Status:** 🔲 Ready — written 2026-12-29 as a Codex assignment ([handoff](../../../../sessions/2026-12-29_codex-handoff.md))
> **Milestone branch:** `feat/edit/m-17-ai-layout-planner` (from `main`); per-story branches merge into it; the milestone PR goes into `main`
> **Estimate:** 13–18 h in total (estimate given to the owner on 2026-12-26)

## Goal

In "Design from my listing", a listing with a photo also gets up to three **"made for your photo"** layouts: AI looks at the
photo once and picks a layout style, the side for the text panel and a palette; our own layout engine then places the
listing's linked text boxes so they never cover the house. They sit next to the curated layouts in the existing layout step.

## What already exists (built 2026-08, unwired)

- `LayoutPlannerService.planLayout(photoUrl)` (`api/src/modules/ai-generation/services/layout-planner.service.ts`, US-AI-044): GPT-4o Vision → `PlannerIntent` (`templateId`, `scrimSide`, `palette`); never throws, falls back to `DEFAULT_INTENT`.
- `layoutDesign()` (`client/src/lib/layout/layoutEngine.ts`, US-AI-043) with three styles (`left-scrim-hero`, `bottom-band`, `corner-card`), and `connectLayout.ts` (US-AI-046).
- BL-07 in BACKLOG.md: the photo has never influenced the layout choice.

## Stories

| # | Story | Title | Size | Status |
|---|---|---|---|---|
| 1 | [US-EDIT-077](../stories/US-EDIT-077/STORY.md) | Plan layouts for a listing photo (server, metered, cached) | M | 🔲 |
| 2 | [US-EDIT-078](../stories/US-EDIT-078/STORY.md) | Build a linked design from a layout plan at any canvas shape | M | 🔲 |
| 3 | [US-EDIT-079](../stories/US-EDIT-079/STORY.md) | "Made for your photo" layouts in Design from my listing | S | 🔲 |

077 and 078 can run in parallel; 079 needs both.

## Owner decisions to confirm before release

- Free for agents (the default in these stories) or a credit price.
- One approved live planner call (a few US cents) before release.
