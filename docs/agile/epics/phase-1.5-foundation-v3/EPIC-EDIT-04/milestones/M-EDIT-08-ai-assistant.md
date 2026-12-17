---
title: M-EDIT-08-ai-assistant — AI Assistant
type: milestone
tags: [orion, milestone, phase-1.5, ai-assistant]
updated: 2026-12-07
---

# M-EDIT-08-ai-assistant — AI Assistant

> **Epic:** [EPIC-EDIT-04](../EPIC.md)
> **Status:** 🟡 Merged to `main` in [PR #110](https://github.com/din-prajapati/infographic.io/pull/110) on 2026-12-03 — 11/11 in-scope stories merged, US-EDIT-051 moved out (D8 → BL-66). Open: the owner demo on staging (last acceptance item). *(Status line reconciled 2026-12-07; it still read "Not Started".)*
> **Milestone branch:** `feat/edit/m-08-ai-assistant` (from `main` @ `a8de8f2`)
> **Target date:** TBD — estimate ~6 working days with three lanes (runbook §1)

---

## Goal

Ship AI inside the V3 editor without AI Studio: one streaming **Assistant panel** (assistant-ui) for whole-design work — Design ideas, Make a version, Generate a background — and **Quick edit** on a selected element for wording, language, fit and photo light/framing. Text actions are free; image generation spends the existing monthly generation quota. Direction: [spec 2026-11-15](../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) (Quick edit + panel) and mockup `Mockups/buildographic-ai-assistant-v4/`.

---

## Stories in this Milestone

| Order | Story | Title | Size | Blocked By | Lane | Status | PR |
|:-----:|-------|-------|:----:|------------|:----:|:------:|:--:|
| 1 | [US-EDIT-045](../stories/US-EDIT-045/STORY.md) | Assistant run endpoint: streaming, allowlisted actions, server-loaded context | M | — | A | ✅ merged to milestone | #95 |
| 1 | [US-EDIT-052](../stories/US-EDIT-052/STORY.md) | Curated listing templates show Sale/rent and listing status (BL-58) | S | — | B | ✅ merged to milestone | #96 |
| 1 | [US-EDIT-046](../stories/US-EDIT-046/STORY.md) | Result card and canvas preview: Keep or Discard, one undo step | M | — | B | ✅ merged to milestone | #98 |
| 2 | [US-EDIT-023](../stories/US-EDIT-023/STORY.md) | Assistant panel on assistant-ui: home, streaming thread, composer | M | 045, 046 | A | ✅ merged to milestone | #100 |
| 3 | [US-EDIT-047](../stories/US-EDIT-047/STORY.md) | Design ideas from my listing | M | 023 | B | ✅ merged to milestone | #102 |
| 3 | [US-EDIT-048](../stories/US-EDIT-048/STORY.md) | Make a version: Open house, Sold, Price improved | M | 023, 052 | A | ✅ merged to milestone | #103 |
| 3 | [US-AI-015](../stories/US-AI-015/STORY.md) | Quick edit: element menus, text wording and language | M | 023, 046 | C | ✅ merged to milestone | #101 |
| 4 | [US-EDIT-049](../stories/US-EDIT-049/STORY.md) | Quick edit: Fit text to its box (no AI) | S | 015 | C | ✅ merged to milestone | #104 |
| 4 | [US-EDIT-050](../stories/US-EDIT-050/STORY.md) | Quick edit for photos: re-centre, brighten, warmer tone | M | 015 | B | ✅ merged to milestone | #105 |
| 4 | [US-EDIT-008](../stories/US-EDIT-008/STORY.md) | Cost on every AI action and the monthly allowance in the Assistant | M | 023 | A | ✅ merged to milestone | #106 |
| 5 | ~~[US-EDIT-051](../stories/US-EDIT-051/STORY.md)~~ | Generate a background — **moved out of M-EDIT-08 (D8, owner 2026-12-02)**; pill hidden until a server-backed version ships · now in [M-EDIT-13](M-EDIT-13-generate-background.md) | M | 008 | A | ⏭️ | — |
| 2 | [US-EDIT-053](../stories/US-EDIT-053/STORY.md) | Template badge polish: room for long statuses, readable contrast, no doubled "Open house" | S | 052 | B | ✅ merged to milestone | #97 |

---

## Acceptance (Milestone Done When…)

- [x] V3 no longer mounts `AIChatBox`; the Assistant panel streams from `POST /api/v1/assistant/runs` (US-EDIT-023; live streaming verified locally 2026-12-02, TC-09)
- [x] Every AI result previews on the canvas and changes nothing until Keep; one Undo reverses it (verified live: Design ideas, Quick edit, Re-centre)
- [x] No AI action changes a listing fact (price, specs, contact); requests to do so point to Listing (linked-fact guard verified live)
- [x] ~~Generate a background never changes any text element~~ — N/A: US-EDIT-051 moved out (D8); the pill is hidden
- [x] Every AI action shows its cost before it runs; paid runs use the existing monthly quota (US-EDIT-008)
- [x] All stories merged to the milestone · Gate 1 green (backend 1277, client 1327) · whole-milestone verify by **Codex** (Gemini retired): two rounds, findings fixed in #108 / #109, remainder deferred by D9 (BL-71); manual real-model testing fixes in #107
- [ ] Owner demo on staging (after merge): listing → Design ideas → Hindi headline → Sold version *(festival backdrop removed with D8)*

---

## Notes / Blockers

- Decisions D1–D5 are recorded in the runbook §0 (streaming on assistant-ui; existing quota; lifecycle versions pulled from US-KIT-004; proven templates for Design ideas; text effects deferred).
- Production still serves pre-V3 code (BL-57). This milestone merges to `main` → staging only; production follows the existing promotion gates.
- Wave 3 (paid image edits: remove background, upscale, day-to-dusk) is **not** in this milestone; decide it from agent feedback on the staging demo.

---

*Milestone created: 2026-10-29 · re-planned and hardened: 2026-12-01*
