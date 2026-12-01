---
title: Story Card — US-EDIT-050
type: story
tags: [orion, story, phase-1.5, quick-edit, photo]
updated: 2026-12-01
---

# Story Card — US-EDIT-050 — Quick edit for photos: re-centre, brighten, warmer tone (free)

> **Status:** 🔲 Not Started — hardened 2026-12-01
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** M
> **Depends on:** US-EDIT-045 (stub `photo-adjust.action.ts`), US-AI-015 (stub `menus/photo.ts`)
> **Author / reviewer:** Codex / Claude Opus
> **Created:** 2026-12-01 | **Closed:** —
> **Source:** [Spec 2026-11-15 §3.2, §4 calls 5–6, §6 tier "Corrections"](../../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) · mockup v4 scene 10

---

## Story

*As* an agent whose listing photo is off-centre or dull
*I want* Quick edit to re-frame it on the home and lift the light
*So that* the poster looks professional without a photo editor, and the property still looks exactly as it is

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** **Light** — On an image element, Quick edit shows **Light › Brighten** and **Light › Warmer tone** (Free, instant, no server call). Brighten previews `filters.brightness` +18 and `filters.saturation` +8 (clamped to existing limits); Warmer previews a warm `colorOverlay` at low opacity. Keep = one undo step.
- [ ] **AC2 [happy-path]:** **Framing** — **Framing › Re-centre on the home** (photo) / **Re-centre on the face** (`agent.photo`) calls `photo-adjust`; a vision model returns a focal point as fractions (0–1) of the image. The client converts it to the element's existing `crop` so the subject is centred at the current aspect ratio; preview, then Keep.
- [ ] **AC3 [guard]:** The box for a listing photo states "Listing photo. I can re-frame it and adjust the light. I won't add, remove or re-angle anything." Typed requests to add/remove objects, change angle or stage furniture get the refusal, never an image-model call.
- [ ] **AC4 [edge-case]:** The image goes to the vision model by URL (`aiSourceUrl` or an uploaded `https` src). A `data:` source is not sent (100 kB body limit); the menu explains "Re-centre needs the photo uploaded" and Light still works.
- [ ] **AC5 [error-path]:** A focal point outside 0–1, or a model failure → "Couldn't find the subject"; nothing previews.

---

## Out of Scope

- Paid photo actions: Upscale, Remove background, Day-to-dusk, Clearer sky (Wave 3: needs a vendor and owner decisions)
- Straighten / rotate; new uploads; icon (SVG) elements

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-050-quick-edit-photo` · **PR:** #_____
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-050 — Quick edit photo: Light (client filters) + Framing (vision focal point → crop)
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-050/.
VERIFIED CONTEXT (2026-12-01):
- ImageElement (client/src/lib/canvasTypes.ts:106-150): filters {brightness, contrast, saturation},
  colorOverlay {color, opacity} | null, crop (original-image pixel coords), aiSourceUrl, objectFit, icon.
- Helpers: client/src/lib/v3ElementEditing.ts; patch limits: isValidElementPatch in useV3ElementPreview.ts.
- Vision: Gemini 2.5 Flash accepts image input; route via assistant-llm.service (tier routing).
Rules: touch only mapped files; skip icon elements; gates; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-050-01 | Unit | P0 | Brighten/Warmer patches valid and clamped; Keep → Undo restores | 🔲 | |
| TC-EDIT-050-02 | Unit | P0 | Focal point (0.7, 0.4) → crop centres it at element aspect, inside image bounds | 🔲 | |
| TC-EDIT-050-03 | Unit | P0 | "remove the car" → refusal; no model call | 🔲 | |
| TC-EDIT-050-04 | Unit | P1 | data: src → Re-centre explains upload needed; Light still offered | 🔲 | |
| TC-EDIT-050-05 | E2E | P1 | Photo → Quick edit → Re-centre (mocked focal point) → Keep | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 + editor E2E · reviewed by Claude Opus · squash-merged

---

*Story hardened: 2026-12-01*
