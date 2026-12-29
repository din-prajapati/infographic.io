---
title: Story Card — US-TPL-011
type: story
tags: [orion, story]
updated: 2026-12-29
---

# Story Card — US-TPL-011 — 4:5 and rental versions of the curated layouts

> **Status:** 🔲 Ready for implementation — written 2026-12-29 as a Codex assignment ([handoff](../../../../../sessions/2026-12-29_codex-handoff.md))
> **Epic:** [EPIC-TPL-01](../../EPIC.md) · **Milestone:** M-TPL-02 · **Size:** M · **Estimate:** 4–6 h · **Created:** 2026-12-29
> **Depends on:** US-EDIT-074 (layouts in Design from my listing, merged 2026-12-28)

---

## Story

*As an* agent making a 4:5 post, or marketing a rental
*I want* layouts designed for that shape and that kind of listing
*So that* "Design from my listing" offers layouts that fit, instead of the same few stretched ones.

---

## Context

The 8 proven curated layouts (`api/scripts/data/premium-templates.data.ts`) are 1080×1080, 1080×1920, 1280×960, 2480×3508
and 1200×400. None is 4:5 (1080×1350), the shape most agents post in, and none is made for rentals. In the 2026-12-26 browser
check a rental and a sale listing were offered the same three layouts, and square layouts had to be stretched onto a 4:5 canvas
(`fillCanvas` in `client/src/components/editor/v3/assistant/resolvers/listingLayouts.ts`).

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** **4:5 layouts:** Two new proven templates at **1080×1350**, adapted (not stretched) from "Luxury Home Showcase" (`premium-square-listing`) and "WhatsApp Listing Post" (`premium-whatsapp-listing-post`): same slots, including `property.heroImage`, same markets and photo sets, readable at the new size. On a 1080×1350 canvas they rank ahead of the square ones.
- [ ] **AC2 [null-input]:** **Rental flag:** Template data gains an optional `transactions?: ('sale' | 'rent')[]`, carried through `findAdminCuratedTemplates` to the client `LayoutTemplate`. Templates without it fit both.
- [ ] **AC3 [happy-path]:** **Rental layouts:** At least two proven layouts marked `transactions: ['rent']` (for example a rental version of each 4:5 layout): the price reads as rent (e.g. "₹60,000 / month" via the existing `formatListingPrice`), the intent badge says FOR RENT, and the call to action suits renters (e.g. "Book a viewing").
- [ ] **AC4 [happy-path]:** **Ranking:** `layoutScore` adds a bonus when a template's `transactions` includes the listing's transaction and a penalty when it lists only the other one. A rental and a sale listing on the same canvas now get different first layouts (tested with the seeded data).
- [ ] **AC5 [security]:** **Seed:** `api/scripts/seed-premium-templates.ts` stays idempotent and inserts or updates the new templates by id. It refuses to run unless `DATABASE_URL` points at `localhost`/`127.0.0.1`, or the owner passes an explicit `--allow-remote` flag; the agent runs it only locally, the owner on staging and production.
- [ ] **AC6 [regression]:** **No paid images:** Pictures come from the existing `/template-assets/` photo sets; no AI-generated assets.
- [ ] **AC7 [regression]:** **Visual check:** Screenshots of each new layout filled with a sample listing (local browser, no paid calls) are attached to the PR for the owner's design review.

- [ ] **AC8 [error-path]:** **Bad data:** a template whose `transactions` holds an unknown value is treated as fitting both and the seed script prints a warning naming the template id; the gallery never fails because of it.
---

## Out of Scope

- Generating new photos with AI.
- Changing existing templates' ids or geometry.
- The AI layout planner (M-EDIT-17).
- Running the seed on staging or production.

---

## Engineering / PR

- **Runtime path:** `canvasTemplatesApi.getAdminCurated(market)` → `DesignsService.findAdminCuratedTemplates` → `buildListingLayouts` (`listingLayouts.ts`) → `DesignFromListingCard`.
- Template thumbnails use the template's `image` field; give each new template one.
- **Branch:** `feat/tpl/us-tpl-011-4x5-rental-layouts`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-TPL-011-01 | Unit | P0 | On 1080×1350 the 4:5 layouts rank first and need no stretching | 🔲 | |
| TC-TPL-011-02 | Unit | P0 | Rental vs sale listing on the same canvas → different first layout | 🔲 | |
| TC-TPL-011-03 | Unit | P1 | `transactions` reaches the client; templates without it fit both | 🔲 | |
| TC-TPL-011-04 | Unit | P1 | Rental layout shows a "/ month" price and FOR RENT | 🔲 | |
| TC-TPL-011-05 | Manual | P1 | Screenshots of each new layout for owner review | 🔲 | |
| TC-TPL-011-06 | Unit | P1 | Unknown `transactions` value → fits both; seed warns with the template id | 🔲 | |
| TC-TPL-011-07 | Unit | P0 | Seed refuses a non-local `DATABASE_URL` without the owner's explicit flag | 🔲 | |

---

## AI Implementation Prompt

```text
Story US-TPL-011. Read AGENTS.md, STORY.md, TASKS.md, and listingLayouts.ts + premium-templates.data.ts.
Tests first. Design the 4:5 layouts by adapting the existing square ones (same slots and assets), not by scaling. Seed only a local DB.
No paid calls, no AI images. Attach screenshots to the PR. Gate 1 + scope check; PR into main; do not merge.
```
