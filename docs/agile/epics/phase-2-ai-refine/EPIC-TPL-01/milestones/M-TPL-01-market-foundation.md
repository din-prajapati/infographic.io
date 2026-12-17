---
title: M-TPL-01-market-foundation — Real photos and market foundation
type: milestone
tags: [orion, milestone, tpl]
updated: 2026-12-09
---

# M-TPL-01-market-foundation — Real photos and market foundation

> **Epic:** [EPIC-TPL-01](../EPIC.md)
> **Feature:** F-TPL-01, F-TPL-02, F-TPL-03
> **Status:** ✅ Done — merged to `main` on 2026-12-15 in #121 (US-TPL-001, 002, 007) and #122 (US-TPL-004). It went in as two rebase-merges because GitHub cannot rebase-merge more than 100 commits
> **Target date:** TBD

---

## Goal

One seed command produces curated templates with real photos; a design's photos follow its listing's property country; every template and design card carries a country tag.

---

## Stories in this Milestone

| Order | Story | Title | Size | Blocked By | Status | PR |
|:-----:|-------|-------|:----:|------------|:------:|:--:|
| 1 | [US-TPL-001](../stories/US-TPL-001/STORY.md) | Seed curated templates with real photos in one step | S | — | ✅ | — |
| 1 | [US-TPL-002](../stories/US-TPL-002/STORY.md) | MarketProfile in `shared/locale.ts` — IN, US, GB, CA, AE, EU | M | — | ✅ | — |
| 2 | [US-TPL-007](../stories/US-TPL-007/STORY.md) | The listing's property country sets the design's market | S | US-TPL-002 | ✅ | — |
| 3 | [US-TPL-004](../stories/US-TPL-004/STORY.md) | Regional photo sets and country tags on templates and designs | M | US-TPL-001, US-TPL-007 | ✅ | — |

---

## Acceptance (Milestone Done When…)

- [x] `npx tsx api/scripts/seed-premium-templates.ts --refresh` alone leaves zero `data:image/svg` image `src` values on curated rows (logo placeholder excepted) and a real thumbnail on every row
- [ ] A listing with property country IN shows `in/` photos in the V3 Templates panel and "This listing is in India"; AE shows the AE fallback set (`us/`) and "UAE"; a design with no listing country uses the time-zone market, else the US set
- [ ] Every template card (gallery + V3 panel) shows a country tag; the gallery country filter switches the photo set; every My Designs card with a linked Property shows that Property's country tag
- [x] All stories above have status ✅ Done
- [x] Gate 1 (`npm run check`, `npm run test:unit`) green (84470b02, rebased on main) · Gate 2 visual checklist deferred by the owner on 2026-12-15 (E2E had run against the legacy editor; it will be redone later on V3)
- [x] Owner, on the dev/staging DB (2026-12-14): `seed-premium-templates.ts --refresh --dry-run`, then `--refresh`; the gallery shows 5 real photo thumbnails (US-TPL-001 TC-04)
- [ ] Owner confirms the IN/AE `compliance.required: true` defaults (US-TPL-002)

---

## Notes / Blockers

- `gb/` and `ae/` photo sets do not exist yet. US-TPL-004 either generates them from new prompt docs (owner task: image generation) or maps GB → `eu/` and AE → `us/` until they exist — the story records which.
- No Prisma migration in this milestone (US-TPL-003, which had one, is on hold).

---

*Milestone created: 2026-12-08*
