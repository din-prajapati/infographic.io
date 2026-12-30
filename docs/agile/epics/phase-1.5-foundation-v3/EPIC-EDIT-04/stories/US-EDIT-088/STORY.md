---
title: Story Card — US-EDIT-088
type: story
tags: [orion, story, templates, listing]
updated: 2026-12-29
---

# Story Card — US-EDIT-088 — Template gallery and saved properties: no duplicate tags, no false empty state, no gap

> **Status:** ✅ Done — merged into `main` on 2026-12-30 in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (milestone M-EDIT-18, rebase-and-merge).
> **Closed:** 2026-12-30
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-18](../../milestones/M-EDIT-18-check-before-you-send.md) · **Size:** S · **Estimate:** 2 h · **Created:** 2026-12-29

---

## Story

*As an* agent browsing templates and picking a saved property
*I want* clean tags, a loading state that doesn't say "nothing found", and cards right under the count
*So that* the gallery and the picker look finished.

---

## Context

- **QA-07 (P3):** The template detail dialog shows "WhatsApp Status" and "Whatsapp Status", and "India" next to the country tag "IN". "More like this" reads "India India". Tags come straight from `t.tags` in `components/pages/TemplatesPage.tsx:140,168`, and `CountryTag` shows the market as well.
- **QA-08 (P3):** `TemplatesPage.tsx:457` shows "No templates found matching your criteria" with Clear Filters whenever the filtered list is empty, including while `premiumLoading` or `myTemplatesLoading` is still true.
- **QA-10 (P3):** Listing panel → Saved properties: a large gap between "5 properties" and the first card. `.v3-lp-result` has `margin: 14px 0 18px`, and its 157px cover is blank while the photo loads (`v3-listing-panel.css:91–96`).
- **QA-09 (P3), not in this story:** template previews show only the background photo. The preview images are template data (`thumbnail` in the seed), being changed on US-TPL-011. Rendering a real preview needs either new thumbnails in the seed or a renderer for gallery cards. Proposed as a separate template story after US-TPL-011 lands.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When a template's tags are shown (card, detail dialog, More like this), each value appears once, compared without case and spacing, keeping the first spelling. A tag that names the template's own market ("India", "IN", "United States", "US", and so on) is not shown, because the country tag already shows it. Filtering by a tag chip still matches templates whatever the case.
- [x] **AC2 [happy-path]:** When either template list is still loading, the gallery shows only the loading state. "No templates found matching your criteria" and Clear Filters appear only after both lists have loaded and the filtered list is empty.
- [x] **AC3 [error-path]:** When a template list fails to load, the gallery shows its existing error message, not the "No templates found" empty state.
- [x] **AC4 [happy-path]:** When the Saved properties list shows cards, the first card starts no more than 8px below the count line. Each card's cover has a tinted background while its photo loads, so a loading card never looks like a gap.

---

## Out of Scope

- QA-09: rendered template previews (separate template story after US-TPL-011).
- Changing the tags stored in template data.
- New filters or sorting in the gallery.

---

## Engineering / PR

- **Files:** `client/src/components/pages/TemplatesPage.tsx`, a small tag helper (`client/src/lib/templateTags.ts`, new), `client/src/components/editor/v3/V3ListingPanel.tsx` (TBC), `client/src/components/editor/v3/v3-listing-panel.css`.
- **Branch:** `feat/edit/m-18-check-before-you-send`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-088-01 | Unit | P1 | Tags ["WhatsApp Status","Whatsapp Status","India"] on an IN template → shows "WhatsApp Status" once, no "India" | ✅ | unit, 2026-12-29 |
| TC-EDIT-088-02 | Unit | P1 | Loading lists → no empty state text; loaded and empty → empty state with Clear Filters | ✅ | unit, 2026-12-29 |
| TC-EDIT-088-03 | Unit | P1 | List fails → error message, no empty state | ✅ | unit, 2026-12-29 |
| TC-EDIT-088-04 | Unit | P2 | Saved properties: first card's top margin ≤ 8px; cover has a background while loading | ✅ | unit, 2026-12-29 |

---

## AI Implementation Prompt

```text
Story US-EDIT-088. Read the M-EDIT-18 milestone, this STORY.md and TASKS.md, TemplatesPage.tsx (tags, loading, empty
state), CountryTag.tsx, V3ListingPanel.tsx (saved results) and v3-listing-panel.css. Do not edit template seed data.
Gate 1: npm run check + npm run test:unit.
```

## Final closeout — 2026-12-30

- [x] All acceptance criteria pass; every test case in the table above is ✅ (unit, 2026-12-29/30).
- [x] Walked on localhost: chips once, no country chip, the badge not repeated in the dialog (walk fix), saved card 4px under the count.
- [x] Gate 1 green on the merged head `64eb0316` (pre-push: API 2746, client 2057 passed / 1 skipped) and in CI (Gate 1, Build & Unit Tests, Prisma migrations, Scope).
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main` at `f6302eef` with owner authorization (2026-12-30).
- Production promotion is not part of this closeout; staging deploys from `main`.
