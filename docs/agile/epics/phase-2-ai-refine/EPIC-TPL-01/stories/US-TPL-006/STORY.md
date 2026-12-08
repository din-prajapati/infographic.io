---
title: Story Card — US-TPL-006
type: story
tags: [orion, story, tpl, templates]
updated: 2026-12-08
---

# Story Card — US-TPL-006 — WhatsApp Post and Status templates for every market

> **Status:** 🔲 Not Started
> **Feature:** F-TPL-04 — Template library expansion
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-02-market-content](../../milestones/M-TPL-02-market-content.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** —
> **Blocked by:** US-TPL-004
> **Supersedes (first slice):** [EPIC-AI-09](../../../../phase-4-backlog/EPIC-AI-09/EPIC.md) — sample template format expansion. Follow its constraints section (canvasDesign shape, tag rules).

> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screens 2, 4 and 7 (gallery cards, V3 panel, WhatsApp templates). Match its layout and copy; colours come from the existing theme tokens, not the mockup's literals.
---

## Story

*As an* agent who markets mostly on WhatsApp
*I want* ready-made WhatsApp Business Post and Status templates with real photos
*So that* I can share a listing where my buyers actually are, and listing kits can include a WhatsApp card

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `api/scripts/seed-premium-templates.ts` adds 2 curated templates: "WhatsApp Listing Post" (1080×1080, format tag `whatsapp-post`) and "WhatsApp Listing Status" (1080×1920, format tag `whatsapp-status`), `markets` = all, `proven: true`, `version: 1`.
- [ ] **AC2 [happy-path]:** Both use the binding contract (US-PROP-004): slots `property.heroImage`, `property.intent`, `property.price`, `property.facts`, `property.location`, `agent.name`, `agent.phone`, `agent.rera`, `brand.logo` — every text element has a slot id so facts fill in on apply.
- [ ] **AC3 [happy-path]:** Photo sets use `warm-daytime-square.jpg` (post) and `luxury-portrait-alt.jpg` / `twilight-cover-landscape.jpg` cropped portrait (status) from `us/`, `in/`, `eu/` — the files `docs/design/*_PHOTO_PROMPTS.md` already name "Used by: WhatsApp Business Post".
- [ ] **AC4 [regression]:** The US-TPL-001 validator passes (no SVG photos, all files exist); tags follow the `BADGE_TO_FORMAT_TAG` rule (no raw ratios as tags).
- [ ] **AC5 [happy-path]:** `FormatPickerDialog.tsx` / V3 Templates panel filtered to WhatsApp → Post and Status each show ≥1 template.
- [ ] **AC6 [edge-case]:** Status template keeps all text inside the 1080×1420 safe area (top 250px and bottom 250px free for WhatsApp UI overlays).

---

## Out of Scope

- Facebook, LinkedIn and the remaining print formats (later EPIC-TPL stories)
- Animated statuses / video
- Sharing directly to WhatsApp (integration)

---

## Engineering / PR

- **Branch:** `feat/tpl/epic-tpl-01-market-templates`
- **PR:** #_____ (M-TPL-02 PR)
- **Primary files touched:**
  - `api/scripts/seed-premium-templates.ts` — 2 template definitions
  - `api/tests/templates/seed-template-images.spec.ts` — cases for the new templates
  - `client/src/components/pages/FormatPickerDialog.tsx` only if the WhatsApp filter needs the tag wired (check first)

---

## AI Implementation Prompt

```
Story: US-TPL-006 — WhatsApp Post and Status templates for every market (first slice of EPIC-AI-09).
Copy the structure of an existing curated template in seed-premium-templates.ts (e.g. "Luxury Home Showcase" for
1:1). Every text element gets a slot id from client/src/lib/slotIds.ts. Respect the Status safe area.
Run the seed with --dry-run locally to check, then Gate 1 + Gate 2 (visual check of both templates in IN/US/EU).
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-TPL-006-01 | Unit | P0 | Seed data contains whatsapp-post and whatsapp-status templates with markets = all | 🔲 | |
| TC-TPL-006-02 | Unit | P0 | Every text element in both has a slot id | 🔲 | |
| TC-TPL-006-03 | Manual | P0 | Apply Status template to an IN listing → ₹ price, BHK, RERA line, real photo | 🔲 | |
| TC-TPL-006-04 | Manual | P1 | Status text inside safe area | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · tests recorded · Gates 1, 2 pass
- [ ] EPIC-AI-09 updated: WhatsApp formats done here
- [ ] PR merged · [TASKS.md](./TASKS.md) checked · status ✅ Done
