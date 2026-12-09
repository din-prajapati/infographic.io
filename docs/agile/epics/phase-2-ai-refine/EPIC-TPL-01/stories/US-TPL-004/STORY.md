---
title: Story Card — US-TPL-004
type: story
tags: [orion, story, tpl, templates]
updated: 2026-12-08
---

# Story Card — US-TPL-004 — Template market tag and regional photo sets

> **Status:** 🔲 Not Started
> **Feature:** F-TPL-03 — Market-aware templates
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-01-market-foundation](../../milestones/M-TPL-01-market-foundation.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** —
> **Blocked by:** US-TPL-001, US-TPL-002

> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screens 2–4 (Template Gallery, before/after, V3 Templates panel). Match its layout and copy; colours come from the existing theme tokens, not the mockup's literals.
---

## Story

*As an* agent in India (or the UK, UAE, Europe)
*I want* the template gallery to show homes that look like my market
*So that* a template looks like something I could post today, not an American suburb

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** Each curated template in `api/scripts/seed-premium-templates.ts` carries `canvasDesign.markets: MarketId[]` (the 5 existing ones: all markets) and `canvasDesign.photoSets: Partial<Record<PhotoSetId, Record<elementId, src>>>` with entries for `us`, `in`, `eu` built from the files already in `client/public/template-assets/{us,in,eu}/` (mapping table in [HANDOFF.md](../../HANDOFF.md)).
- [ ] **AC2 [happy-path]:** `designs.service.ts` `findAdminCuratedTemplates()` returns `markets` and `photoSets`; `GET /canvas-templates?visibility=admin_curated&market=IN` returns only templates whose `markets` include IN, with `thumbnail` and image `src`s resolved to the IN photo set (falls back to `us` when a set or slot is missing).
- [ ] **AC3 [null-input]:** No `market` query param → behaviour identical to today (all templates, `us` photos).
- [ ] **AC4 [error-path]:** An invalid `market` value is ignored (treated as no market) — never a 400 (rule: degrade, never block).
- [ ] **AC5 [happy-path]:** `client/src/components/pages/TemplatesPage.tsx` and `client/src/components/editor/v3/V3Panels.tsx` pass the resolved market — in the editor the open design's Property market first (US-TPL-007), then the last market picked in the switcher (per user, `localStorage`, try/catch), then the org primary market (US-TPL-003), then timezone — to `canvasTemplatesApi.getAdminCurated(market)`; the React Query key includes the market. Both show a one-line market notice — gallery: "Showing templates for {Market} · {symbols}" with "Change in Settings"; V3 panel: "{Market} templates · Change" — and the link opens `#settings/organization`. With no saved market the notice adds "(detected from your time zone)".
- [ ] **AC8 [happy-path]:** Only when the organization has extra markets (`markets.length > 0`), the notice becomes a segmented switcher — primary first, then extra markets, then "All markets" — in both the gallery and the V3 panel. "All markets" lists every template, each card with a small market flag, in the resolved market's photos. A single-market organization never sees a switcher.
- [ ] **AC9 [edge-case]:** In the editor, when the design's Property market differs from the switcher choice, the panel shows "This listing is in {Market}" and uses the Property market; the switcher still lets the agent browse other markets without changing the Property.
- [ ] **AC6 [happy-path]:** Applying a template to a design uses the market's photo set for image slots that have not been replaced by the user's own photo; the template's `version` and `sourceTemplateVersion` behaviour is unchanged.
- [ ] **AC7 [edge-case]:** GB and AE: if `client/public/template-assets/gb/` and `ae/` do not exist when this story is implemented, `MARKETS.GB.photoSet = 'eu'` and `MARKETS.AE.photoSet = 'us'` and the story's Implementation Notes record it; when the owner adds those folders, only `MARKETS` and the seed mapping change.

---

## Out of Scope

- Market wording and compliance text (US-TPL-005)
- New templates (US-TPL-006)
- Generating new GB/AE photos (owner task — prompts can be added to `docs/design/` as a separate doc commit)

---

## Engineering / PR

- **Branch:** `feat/tpl/epic-tpl-01-market-templates`
- **PR:** #_____ (M-TPL-01 PR)
- **Primary files touched:**
  - `api/scripts/seed-premium-templates.ts` — `markets`, `photoSets`; validator from US-TPL-001 checks every set
  - `api/src/modules/designs/services/designs.service.ts`, `api/src/modules/designs/controllers/canvas-templates.controller.ts` — `market` filter + photo-set resolution (pure helper, unit-tested)
  - `api/tests/designs/curated-templates-market.spec.ts` (new)
  - `client/src/lib/api.ts` — `getAdminCurated(market?)`
  - `client/src/components/pages/TemplatesPage.tsx`, `client/src/components/editor/v3/V3Panels.tsx`
  - `shared/locale.ts` — `photoSet` on `MarketProfile` if not added in US-TPL-002

---

## AI Implementation Prompt

```
Story: US-TPL-004 — Template market tag and regional photo sets.
Use the photo mapping table in EPIC-TPL-01/HANDOFF.md. Put photo-set resolution in one pure function
(resolveTemplateForMarket(template, market)) used by the service; unit-test it. Invalid market = no market.
Keep legacy TemplatesPanel.tsx untouched. Touch only listed files. Gates 1, 2, 4.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-TPL-004-01 | Unit | P0 | resolveTemplateForMarket(tpl,'IN') → thumbnail /template-assets/in/… | 🔲 | |
| TC-TPL-004-02 | Unit | P0 | Missing IN slot → falls back to us src | 🔲 | |
| TC-TPL-004-03 | Unit | P1 | market='XX' → same as no market | 🔲 | |
| TC-TPL-004-04 | E2E | P1 | Org market IN → Templates page cards show in/ photos | 🔲 | |
| TC-TPL-004-05 | Manual | P1 | Apply IN template, replace hero with own photo, reload → own photo kept | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · tests recorded · Gates 1–4 pass
- [ ] Seed `--refresh` run on staging and checked at the data layer
- [ ] PR merged · [TASKS.md](./TASKS.md) checked · status ✅ Done
