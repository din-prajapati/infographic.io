---
title: Story Card — US-TPL-004
type: story
tags: [orion, story, tpl, templates]
updated: 2026-12-09
---

# Story Card — US-TPL-004 — Regional photo sets and country tags on templates and designs

> **Status:** 🔲 Not Started
> **Feature:** F-TPL-03 — Market-aware templates
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-01-market-foundation](../../milestones/M-TPL-01-market-foundation.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** —
> **Blocked by:** US-TPL-001, US-TPL-007
> **Re-scoped:** 2026-12-09 — no saved market and no switcher (on hold in M-TPL-03). Market comes from the listing's property country; country tags make templates and designs easy to tell apart.

> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screens 2–4 and 11 (Template Gallery, before/after, V3 Templates panel, My Designs) — use the Design canvas page "In scope now": https://claude.ai/artifact/LSq33636qY9L6nS443TgeF. Match its layout and copy; colours come from the existing theme tokens, not the mockup's literals.
---

## Story

*As an* agent in India (or the UK, UAE, Europe)
*I want* the template gallery to show homes that look like my market
*So that* a template looks like something I could post today, not an American suburb

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** Each curated template in `api/scripts/seed-premium-templates.ts` carries `canvasDesign.markets: MarketId[]` (the 5 existing ones: all markets) and `canvasDesign.photoSets: Partial<Record<PhotoSetId, Record<elementId, src>>>` with entries for `us`, `in`, `eu` built from the files already in `client/public/template-assets/{us,in,eu}/` (mapping table in [HANDOFF.md](../../HANDOFF.md)).
- [ ] **AC2 [happy-path]:** `designs.service.ts` `findAdminCuratedTemplates()` returns `markets` and `photoSets`; `GET /canvas-templates?visibility=admin_curated&market=IN` returns only templates whose `markets` include IN, with `thumbnail` and image `src`s resolved to the IN photo set (falls back to `us` when a set or slot is missing), plus `market: 'IN'` on each template.
- [ ] **AC3 [null-input]:** No `market` query param → behaviour identical to today (all templates, `us` photos, no `market` field).
- [ ] **AC4 [error-path]:** An invalid `market` value is ignored (treated as no market) — never a 400 (rule: degrade, never block).
- [ ] **AC5 [happy-path]:** V3 Templates panel (`client/src/components/editor/v3/V3Panels.tsx`): market = `designMarket(listing)` from US-TPL-007 (the open listing's property country), else `resolveLocale` time zone, else none. It is passed to `canvasTemplatesApi.getAdminCurated(market)`; the React Query key includes it. One line above the list: "This listing is in {Country}" when it came from the listing, "Showing {Country} photos (from your time zone)" when detected, nothing when none. No link to Settings and no switcher.
- [ ] **AC6 [happy-path]:** Template Gallery (`client/src/components/pages/TemplatesPage.tsx`, no listing): a "Country" filter row under the format filters — India · United States · United Kingdom · Canada · UAE · Europe — preselected from the time zone (none preselected when undetected → US photos). Picking one reloads with that market's photos; the choice is remembered per user in `localStorage` (wrapped in try/catch; works without it). It changes only what the gallery shows — nothing is saved to the organization.
- [ ] **AC7 [happy-path]:** Country tag on template cards: every card in the gallery and the V3 panel shows a small tag with the country code of the photo set it displays (e.g. "IN"), and the full name as its accessible label. No tag when no market is resolved.
- [ ] **AC8 [happy-path]:** Country tag on designs: `designs.service.ts findAll()` returns `country` for designs with a linked Property (`Infographic.propertyId` → `Property.record.property.country`, else the existing `properties.service.ts` locale mapping); `client/src/components/pages/MyDesignsPage.tsx` shows it as the same tag on each design card. Designs without a Property show no tag. No extra query per design (one `include`/batched lookup).
- [ ] **AC9 [happy-path]:** Applying a template to a design uses the market's photo set for image slots that have not been replaced by the user's own photo; the template's `version` and `sourceTemplateVersion` behaviour is unchanged.
- [ ] **AC10 [edge-case]:** GB and AE: if `client/public/template-assets/gb/` and `ae/` do not exist when this story is implemented, `MARKETS.GB.photoSet = 'eu'`, `MARKETS.AE.photoSet = 'us'` and `MARKETS.CA.photoSet = 'us'`, recorded in Implementation Notes; when the owner adds those folders, only `MARKETS` and the seed mapping change.
- [ ] **AC11 [security]:** Nothing in this story reads or writes organization settings, plan, subscription or billing currency (existing guard test extended).

---

## Out of Scope

- Market wording and compliance text (US-TPL-005)
- New templates (US-TPL-006)
- A saved organization market, a market switcher, "All markets" view (M-TPL-03, on hold)
- Filtering My Designs by country (tags only for now)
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
  - `client/src/components/pages/MyDesignsPage.tsx` + `designs.service.ts findAll()` — design country tag
  - `client/src/components/templates/CountryTag.tsx` (new, shared by the three screens)
  - `shared/locale.ts` — `photoSet` on `MarketProfile` if not added in US-TPL-002

---

## AI Implementation Prompt

```
Story: US-TPL-004 — Regional photo sets and country tags on templates and designs.
No saved market, no switcher: the editor uses designMarket(listing); the gallery uses its own Country filter (localStorage).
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
| TC-TPL-004-04 | E2E | P1 | Gallery Country = India → cards show in/ photos and IN tag | 🔲 | |
| TC-TPL-004-06 | Unit | P1 | findAll returns country from linked Property; none without Property | 🔲 | |
| TC-TPL-004-07 | E2E | P1 | Listing country AE → V3 panel says "This listing is in UAE" | 🔲 | |
| TC-TPL-004-05 | Manual | P1 | Apply IN template, replace hero with own photo, reload → own photo kept | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · tests recorded · Gates 1–4 pass
- [ ] Seed `--refresh` run on staging and checked at the data layer
- [ ] PR merged · [TASKS.md](./TASKS.md) checked · status ✅ Done
