---
title: Story Card — US-TPL-006
type: story
tags: [orion, story, tpl, templates]
updated: 2026-12-08
---

# Story Card — US-TPL-006 — WhatsApp Post and Status templates for every market

> **Status:** ✅ Done (2026-12-14) — Gate 1 green on the combined tree; Gates 2–4 and the manual checks at the M-TPL-02 milestone review
> **Feature:** F-TPL-04 — Template library expansion
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-02-market-content](../../milestones/M-TPL-02-market-content.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** 2026-12-14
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

- [x] **AC1 [happy-path]:** `api/scripts/seed-premium-templates.ts` adds 2 curated templates: "WhatsApp Listing Post" (1080×1080, format tag `whatsapp-post`) and "WhatsApp Listing Status" (1080×1920, format tag `whatsapp-status`), `markets` = all, `proven: true`, `version: 1`.
- [x] **AC2 [happy-path]:** Both use the binding contract (US-PROP-004): slots `property.heroImage`, `property.intent`, `property.price`, `property.facts`, `property.location`, `agent.name`, `agent.phone`, `agent.rera`, `brand.logo` — every text element has a slot id so facts fill in on apply.
- [x] **AC3 [happy-path]:** Photo sets use `warm-daytime-square.jpg` (post) and `luxury-portrait-alt.jpg` / `twilight-cover-landscape.jpg` cropped portrait (status) from `us/`, `in/`, `eu/` — the files `docs/design/*_PHOTO_PROMPTS.md` already name "Used by: WhatsApp Business Post".
- [x] **AC4 [regression]:** The US-TPL-001 validator passes (no SVG photos, all files exist); tags follow the `BADGE_TO_FORMAT_TAG` rule (no raw ratios as tags).
- [x] **AC5 [happy-path]:** `FormatPickerDialog.tsx` / V3 Templates panel filtered to WhatsApp → Post and Status each show ≥1 template.
- [x] **AC6 [edge-case]:** Status template keeps all text inside the 1080×1420 safe area (top 250px and bottom 250px free for WhatsApp UI overlays).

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
| TC-TPL-006-01 | Unit | P0 | Seed data contains whatsapp-post and whatsapp-status templates with markets = all | ✅ | `premium-templates-seed-data.spec.ts` US-TPL-006 block — both templates, badges, format tags, all six markets; `seed-template-images.spec.ts` exact photo sets |
| TC-TPL-006-02 | Unit | P0 | Every text element in both has a slot id | ✅ | `premium-templates-seed-data.spec.ts` AC2/US-EDIT-052 — exactly ten slots once each, all eight texts bound (incl. `property.status`, T7) |
| TC-TPL-006-03 | Manual | P0 | Apply Status template to an IN listing → ₹ price, BHK, RERA line, real photo | ⏸ Milestone | Unit-covered (bindings, IN `RERA` label via US-TPL-005, `in` photo set); browser check with Gate 2 at the M-TPL-02 review |
| TC-TPL-006-04 | Manual | P1 | Status text inside safe area | ⏸ Milestone | Unit-covered: `premium-templates-seed-data.spec.ts` safe-area test keeps every Status text inside y 250..1670; visual check at the M-TPL-02 review |

---

## Definition of Done

- [x] All ACs ✅ · tests recorded · Gate 1 passes · [ ] Gate 2 at the M-TPL-02 review
- [x] EPIC-AI-09 updated: WhatsApp formats done here
- [ ] PR merged · [x] [TASKS.md](./TASKS.md) checked · [x] status ✅ Done

**Reviewer Gate 1 (2026-12-14, combined M-TPL-02 tree @ `a8847bc4` = epic tip + US-TPL-005 + US-TPL-006 + UK/UAE photo sets + R5):** backend `Test Files 94 passed (94)`, `Tests 1920 passed (1920)`; client `Test Files 117 passed (117)`, `Tests 1779 passed | 1 skipped (1780)` (pre-existing skip); `npm run check` exit 0. T29 (`25d97125`, European digit grouping) landed after that run: targeted API 413 and client 143 passed, `npm run check` exit 0; full Gate 1 is re-run at the M-TPL-02 milestone review.

**Follow-up landed in this story (T7, 2026-12-14):** both templates carry the `property.status` badge required by the US-EDIT-052/053 contract for every premium listing template; the frozen baselines were extended with exact values. UK and UAE now use their own photo sets (US-TPL-004 R5).

---

## Implementation Notes

Implemented through T6 (2026-12-11). The reviewer approved T5: Status content is inside the safe area, both templates have nine slots, and the five original templates are untouched. Story status, acceptance checkboxes and Definition of Done remain unchanged pending milestone verification and merge.

- **D1 — Element ids:** Post uses `wp-`, Status uses `ws-`, including `wp-hero` / `ws-hero` and `wp-logo` / `ws-logo`. Tests pin prefixes and global element-id uniqueness. Template ids are `premium-whatsapp-listing-post` and `premium-whatsapp-listing-status`.
- **D2 — Photos:** Exact sources are recorded below. Each photo set has only `thumbnail` and its template's hero id. Template `image` and hero `src` default to the US value. Hero images use the existing `img` helper's cover crop; Status uses the same (0, 0, 1080, 1152) frame as `ps-hero` on a portrait canvas. Both logos use `/template-assets/logo-placeholder.svg` with contain fit and stay outside photoSets. The approved US `ps-hero.jpg` fallback supersedes AC3's unavailable US alternatives.
- **D3 — Registration format:** Both new `agent.rera` elements store `slotFormat: "{label} {}"` and placeholder `RERA [Your RERA number]`. Tests assert these stored values only, independently of US-TPL-005's resolver. Existing templates' registration elements were not edited here.
- **D4 — Binding contract:** Each template has exactly seven text elements, bound once each to `property.intent`, `property.price`, `property.facts`, `property.location`, `agent.name`, `agent.phone` and `agent.rera`; hero and logo bind once each to `property.heroImage` and `brand.logo`. No decorative text or `property.specs`. Plain values need no fixed-label format; registration carries the label token. Shapes use `frameOf` rather than duplicating text slots.
- **D5 — Badges and tags:** Badges are `WhatsApp Post` and `WhatsApp Status`. The only seed-script edits add lowercase badge-map entries to `whatsapp-post` and `whatsapp-status`. Existing format labels already support both. Category is `project-launch`, premium/proven are true, version is 1, and ordered markets are `IN, US, GB, CA, AE, EU`. Tests verify actual extracted buildTags output is exactly category plus mapped format, including trim/case normalization; no ratio tags.
- **D6 — Safe area:** Status canvas is 1080×1920; every text rectangle satisfies x >= 0, x + width <= 1080, y >= 250 and y + height <= 1670. Shipped text extents are y=440..1628; the logo backing starts at y=280. Post is 1080×1080 and all text rectangles remain within it. Tests iterate every text element, including positive width/height checks.
- **D7 — Format filtering:** FormatPickerDialog chooses dimensions only; its taxonomy already has WhatsApp Status and Business Post. V3Panels merges curated/personal rows and searches name, category and tags via a lowercase substring match. No production UI changes were required. The existing V3Panels spec projects curated metadata from the two shipped templates and the seed map, then uses native input/change events: `whatsapp-post` yields exactly `['WhatsApp Listing Post']`; `whatsapp-status` yields exactly `['WhatsApp Listing Status']`.
- **D8 — Exact-list regressions:** Extended existing thumbnail expectations from five to seven, image-source rows from 13 to 17, photoSets cases from five to seven, and the exact seven-name inventory/length. The ordered six-market assertions now cover both new entries. Original expected values and validator `[]` assertions were retained; no assertions weakened or tests skipped.
- **D9 — Scope:** Two definitions appended only at the end of the import-free data array; the five originals and helpers are unchanged. No seed (including dry-run), organization/billing reads, Prisma changes, legacy TemplatesPanel edits, config changes, dependency installations, branch operations, staging, commits or push. No other epic/status files updated under this story's authorized scope.

| Template | Set | Exact thumbnail and hero source |
|---|---|---|
| WhatsApp Listing Post (`wp-hero`) | us | `/template-assets/us/warm-daytime-square.jpg` |
| WhatsApp Listing Post (`wp-hero`) | in | `/template-assets/in/warm-daytime-square.jpg` |
| WhatsApp Listing Post (`wp-hero`) | eu | `/template-assets/eu/warm-daytime-square.jpg` |
| WhatsApp Listing Status (`ws-hero`) | us | `/template-assets/us/ps-hero.jpg` |
| WhatsApp Listing Status (`ws-hero`) | in | `/template-assets/in/luxury-portrait-alt.jpg` |
| WhatsApp Listing Status (`ws-hero`) | eu | `/template-assets/eu/luxury-portrait-alt.jpg` |

Source audit: definitions live in `api/scripts/data/premium-templates.data.ts`, statically imported by the seed. Helpers are `box(id, name, x, y, width, height, fillOrOpts, opts)`, `text(id, name, content, x, y, width, height, fontSize, color, opts)` and `img(id, name, src, x, y, width, height, opts)`; there is no line helper. Image fit defaults to cover. The seed validates files before database work and projects `image` to thumbnail/imageUrl. `resolveTemplateForMarket` in `api/src/modules/designs/services/template-market.ts` consumes API-shaped thumbnail/photoSets/canvasData and resolves by element id with per-key US fallback. The IN Status test explicitly projects `thumbnail: template.image`, pins the IN thumbnail/ws-hero sources and verifies unchanged US input. Both photo-prompt documents name warm-daytime-square for WhatsApp Business Post. The US-TPL-001 validator and US-TPL-004 regional metadata contracts remain intact. Tests read the seed through AST; only the pure badge/tag declarations are evaluated, without seed module import or Prisma/main execution.

Final targeted verification (T6, 2026-12-11), all exited 0:

- From `api/`: `npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose --no-cache` — 87 passed, including shipped validator `[]`, exact photo sets and IN Status resolution.
- From `api/`: `npx vitest run tests/canvas/premium-templates-seed-data.spec.ts --reporter=verbose --no-cache` — 23 passed, including metadata, slots, stored registration format, tags and safe areas.
- From `client/`: `npx vitest run src/components/editor/v3/__tests__/V3Panels.spec.tsx --reporter=verbose --no-cache` — 31 passed, including both WhatsApp tag searches and all prior panel contracts.

Gate 1 is **pending**: the reviewer will run it on the combined epic branch after US-TPL-005 lands. No full unit suite or type check was run here. Gate 2 visual review and the manual IN listing apply/export flow remain unperformed; passing geometry/data/component tests does not establish visual crop quality or combined country-wording behavior. Existing Vite CJS, Browserslist, Tailwind and React act/ref warnings remain unsuppressed. Gates 3/4 were not run for this static-data and badge-map scope; no backend endpoint or production UI code changed. No seed or merge has occurred.
