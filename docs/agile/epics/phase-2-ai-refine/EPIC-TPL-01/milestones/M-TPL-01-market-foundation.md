---
title: M-TPL-01-market-foundation — Real photos and market foundation
type: milestone
tags: [orion, milestone, tpl]
updated: 2026-12-08
---

# M-TPL-01-market-foundation — Real photos and market foundation

> **Epic:** [EPIC-TPL-01](../EPIC.md)
> **Feature:** F-TPL-01, F-TPL-02, F-TPL-03
> **Status:** 🔲 Not Started
> **Target date:** TBD

---

## Goal

One seed command produces curated templates with real photos, and the gallery shows the photo set for the agent's saved market (IN, US, GB, AE, EU).

---

## Stories in this Milestone

| Order | Story | Title | Size | Blocked By | Status | PR |
|:-----:|-------|-------|:----:|------------|:------:|:--:|
| 1 | [US-TPL-001](../stories/US-TPL-001/STORY.md) | Seed curated templates with real photos in one step | S | — | 🔲 | — |
| 1 | [US-TPL-002](../stories/US-TPL-002/STORY.md) | MarketProfile in `shared/locale.ts` — IN, US, GB, AE, EU | M | — | 🔲 | — |
| 2 | [US-TPL-003](../stories/US-TPL-003/STORY.md) | Primary market and extra markets per organization | M | US-TPL-002 | 🔲 | — |
| 2 | [US-TPL-007](../stories/US-TPL-007/STORY.md) | The Property's country sets the design's market | S | US-TPL-002 | 🔲 | — |
| 3 | [US-TPL-004](../stories/US-TPL-004/STORY.md) | Template market tag, regional photo sets, switcher for multi-market orgs | M | US-TPL-001, 003, 007 | 🔲 | — |

---

## Acceptance (Milestone Done When…)

- [ ] `npx tsx api/scripts/seed-premium-templates.ts --refresh` alone leaves zero `data:image/svg` image `src` values on curated rows (logo placeholder excepted) and a real thumbnail on every row
- [ ] A single-market org (primary IN) never sees a switcher; an IN + AE org sees "India · UAE · All markets" in the gallery and V3 panel; a UAE listing in the editor uses UAE photos and wording
- [ ] Setting the organization's primary market to IN shows the `in/` photos in the Templates page and the V3 Templates panel; EU shows `eu/`; an unset market shows the US set
- [ ] All stories above have status ✅ Done
- [ ] Gate 1 (`npm run check`, `npm run test:unit`) green; Gate 2 visual checklist for the gallery

---

## Notes / Blockers

- `gb/` and `ae/` photo sets do not exist yet. US-TPL-004 either generates them from new prompt docs (owner task: image generation) or maps GB → `eu/` and AE → `us/` until they exist — the story records which.
- Migration in US-TPL-003 runs as Railway `preDeployCommand` (US-DEPLOY-004); add it to the BL-54 production migration check.

---

*Milestone created: 2026-12-08*
