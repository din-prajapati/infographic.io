---
title: Story Card — US-TPL-011
type: story
tags: [orion, story]
updated: 2026-12-29
---

# Story Card — US-TPL-011 — 4:5 and rental versions of the curated layouts

> **Status:** ✅ Done — merged into `main` on 2026-12-29.
> **PR:** [#136](https://github.com/din-prajapati/infographic.io/pull/136) — merged into `main`.
> **Closed:** 2026-12-29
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

- [x] **AC1 [happy-path]:** **4:5 layouts:** Two new proven templates at **1080×1350**, adapted (not stretched) from "Luxury Home Showcase" (`premium-square-listing`) and "WhatsApp Listing Post" (`premium-whatsapp-listing-post`): same slots, including `property.heroImage`, same markets and photo sets, readable at the new size. On a 1080×1350 canvas they rank ahead of the square ones.
- [x] **AC2 [null-input]:** **Rental flag:** Template data gains an optional `transactions?: ('sale' | 'rent')[]`, carried through `findAdminCuratedTemplates` to the client `LayoutTemplate`. Templates without it fit both.
- [x] **AC3 [happy-path]:** **Rental layouts:** At least two proven layouts marked `transactions: ['rent']` (for example a rental version of each 4:5 layout): the price reads as rent (e.g. "₹60,000 / month" via the existing `formatListingPrice`), the intent badge says FOR RENT, and the call to action suits renters (e.g. "Book a viewing").
- [x] **AC4 [happy-path]:** **Ranking:** `layoutScore` adds a bonus when a template's `transactions` includes the listing's transaction and a penalty when it lists only the other one. A rental and a sale listing on the same canvas now get different first layouts (tested with the seeded data).
- [x] **AC5 [security]:** **Seed:** `api/scripts/seed-premium-templates.ts` stays idempotent and inserts or updates the new templates by id. It refuses to run unless `DATABASE_URL` points at `localhost`/`127.0.0.1`, or the owner passes an explicit `--allow-remote` flag; the agent runs it only locally, the owner on staging and production.
- [x] **AC6 [regression]:** **No paid images:** Pictures come from the existing `/template-assets/` photo sets; no AI-generated assets.
- [x] **AC7 [regression]:** **Visual check:** Screenshots of each new layout filled with a sample listing (local browser, no paid calls) are attached to the PR for the owner's design review.

- [x] **AC8 [error-path]:** **Bad data:** a template whose `transactions` holds an unknown value is treated as fitting both and the seed script prints a warning naming the template id; the gallery never fails because of it.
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
| TC-TPL-011-01 | Unit | P0 | On 1080×1350 the 4:5 layouts rank first and need no stretching | PASS | Native 1080x1350; exact slot/asset coverage and original eight definition hashes retained. |
| TC-TPL-011-02 | Unit | P0 | Rental vs sale listing on the same canvas → different first layout | PASS | Seeded sale/rent first layouts differ in unit and browser tests. |
| TC-TPL-011-03 | Unit | P1 | `transactions` reaches the client; templates without it fit both | PASS | Valid metadata reaches API/client; absent and malformed metadata remain neutral. |
| TC-TPL-011-04 | Unit | P1 | Rental layout shows a "/ month" price and FOR RENT | PASS | Real editor shows rent per month, FOR RENT and Book a viewing. |
| TC-TPL-011-05 | Manual | P1 | Screenshots of each new layout for owner review | PASS | All four local browser screenshots attached below and in the PR. |
| TC-TPL-011-06 | Unit | P1 | Unknown `transactions` value → fits both; seed warns with the template id | PASS | Unknown metadata is neutral; seed warns with id only and omits bad values. |
| TC-TPL-011-07 | Unit | P0 | Seed refuses a non-local `DATABASE_URL` without the owner's explicit flag | PASS | Local guard, idempotency, rename/refresh and legacy-row tests; actual localhost seed repeated. |

---

## AI Implementation Prompt

```text
Story US-TPL-011. Read AGENTS.md, STORY.md, TASKS.md, and listingLayouts.ts + premium-templates.data.ts.
Tests first. Design the 4:5 layouts by adapting the existing square ones (same slots and assets), not by scaling. Seed only a local DB.
No paid calls, no AI images. Attach screenshots to the PR. Gate 1 + scope check; PR into main; do not merge.
```

## Verification - 2026-12-29

- Required harden lock verified true and matching before implementation; work used the main repository folder and assigned branch from main. The ignored lock is refreshed after evidence changes.
- Tests first: transaction ranking and API projection failures reproduced before T1; missing native portrait/rental definitions reproduced before T2. Seed guard and stable-id tests were also written first. Existing geometry, asset and provenance assertions remain intact; dataset/ranking changes carry owner-decision comments.
- Targeted results: listing layout unit suite **34 passed**; API image/slot/seed-data suites **358 passed**; seed policy/idempotency suite **20 passed**. The one-fact-per-element regression also passes after using a bound price placeholder (the real rent comes from formatListingPrice).
- Gate 1: `npm run check` passed; `npm run test:unit` passed with **2,664 backend** and **2,003 client tests**, plus one pre-existing skipped client test. Max 4/min 1 threads and forks; no timeout increases, removed assertions or added skips.
- Gate 2/3: `PLAYWRIGHT_BASE_URL=http://127.0.0.1:5181 CI=true npx playwright test -c e2e/mocked.config.ts editor/v3-portrait-rental-layouts.spec.ts` - **4 passed**. Real V3 editor, bundled seed-template payload, sale/rent first-choice assertions, pointer selection of every new layout, and zero paid endpoint requests. The browser check exposed overlapping thumbnail cards; their layout rules were corrected rather than forcing clicks.
- All four screenshot PNGs below were captured from the local browser artboard and visually inspected. Existing photos only; the listing/contact details are synthetic review fixtures.
- Actual PostgreSQL verification used a disposable Docker database bound to `127.0.0.1:55432`. Existing migrations applied locally. Baseline seed created 8 rows; new seed created 4/skipped 8; repeat created 0/skipped 12. Refresh updated the same 12 ids. Stored original-eight canvas geometry hashes remained identical. No staging or production seed, and no --allow-remote run.
- Optional API health was not exercised (no Nest API server); actual local DB seed/read smoke and mock-based API tests passed. No schema change.
- Scope command: `node scripts/check-task-scope.mjs --base origin/main --title "US-TPL-011"`; task map expanded before each added file. PR includes only this story's mapped files; unrelated working-folder edits remain uncommitted.
- No paid AI calls, newly generated images, remote database writes, deployment or merge.

## Screenshots for Owner Review

### Luxury portrait - sale
![Luxury portrait](screenshots/luxury-portrait.png)

### WhatsApp portrait - sale
![WhatsApp portrait](screenshots/whatsapp-portrait.png)

### Luxury portrait - rent
![Luxury rental](screenshots/luxury-rental.png)

### WhatsApp portrait - rent
![WhatsApp rental](screenshots/whatsapp-rental.png)

## Owner Design Review - T4, 2026-12-29

- Owner requested that Book a viewing and Arrange a viewing read as text invitations rather than clickable buttons in static artwork.
- Removed the filled CTA rectangles in all four new layouts. Invitations now use smaller, left-aligned slate text immediately above the agent contact area. Their wording and listing bindings remain unchanged.
- Tests first: four new design-contract cases failed on the previous button treatment, then all **195 template geometry/slot tests passed**. Original eight full-definition hashes remain unchanged.
- Gate 1 rerun (max 2/min 1 workers): type checks passed; **2,668 backend / 2,003 client unit tests passed** (one pre-existing client skip).
- The first full backend attempt hit ECONNRESET in an unrelated localhost oversized-request test. That unchanged file passed 6/6 alone; the full backend rerun then passed with lower parallelism. The full client suite also encountered the existing quality-picker cold-import timeout, then passed with one automatic retry per test (--retry=1). No assertions or timeouts changed.
- Local browser rerun: **4/4 passed**, using bundled seed data with mocked API responses. All four screenshot files above were refreshed and visually inspected. No paid endpoint requests or remote seed.
- PR #136 updated for owner review; no merge performed.

## Final closeout — 2026-12-29

- [x] All acceptance criteria and task checklists verified against the recorded implementation evidence.
- [x] Gate 1 passed on the merged implementation PR; existing verification details and limitations above are retained.
- [x] PR #136 merged into `main` with owner authorization.
- [x] ORION typed-AC audit complete; harden lock refreshed and verified matching before closeout.
- [x] Story, task record, parent trackers and team/index/roadmap entries reconciled.
- Owner-approved viewing invitations are plain text; four refreshed screenshots and four passing local browser cases remain linked above.
- Staging/production template seeding and production promotion remain owner operations; they were not performed and are outside this story.
- Earlier verification entries describe the pre-merge state; this dated closeout supersedes their awaiting-merge statements. No paid provider calls or remote database writes.
