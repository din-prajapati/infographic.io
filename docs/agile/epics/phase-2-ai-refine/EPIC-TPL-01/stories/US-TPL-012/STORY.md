---
title: Story Card — US-TPL-012
type: story
tags: [orion, story]
updated: 2027-01-02
---

# Story Card — US-TPL-012 — Just Listed templates for India and the US

> **Status:** 🔄 In review — built and tested locally, committed on the M-EDIT-19 branch. Seeded to the shared dev and staging database on 2027-01-02 with the owner's approval, with the four US-TPL-011 layouts that were missing there. Production not seeded.
> **Epic:** [EPIC-TPL-01](../../EPIC.md) · **Milestone:** M-TPL-02 · **Size:** M · **Created:** 2027-01-02
> **Depends on:** US-TPL-011, US-EDIT-090 (Studio wall)

## Story

*As an* agent announcing a new listing
*I want* several finished Just Listed designs made for my country
*So that* the Studio wall and the Templates gallery offer a real choice.

## Context

Owner request 2027-01-01: fill the wall and gallery by category and country, starting with Just Listed, five each for
India and the US. The designs are original. Canva's Just Listed results were studied for what works (one large photo, a big
title, few facts, a clear price); no Canva artwork, text, photo or layout was copied.

## Acceptance Criteria

- [x] **AC1 [happy-path]:** Five `markets: ['IN']` and five `markets: ['US']` proven templates in `premium-templates.data.ts`, in posts, squares, stories, WhatsApp formats and a print flyer. Existing templates are unchanged.
- [x] **AC2 [regression]:** Only photos already in `/template-assets/`, and each country shows its own or a shared one. No paid images.
- [x] **AC3 [happy-path]:** Studio has a "Just listed" type; its wall leads with the country's five.
- [x] **AC4 [error-path]:** "Just Listed" is a claim, so Studio and "Design from my listing" only put such a layout first when the request or the listing's status says so. Asked for SOLD or RENTED, the title changes to that.
- [x] **AC5 [happy-path]:** Gallery cards and the preview window show the finished design instead of only its background photo (QA-09).

## Out of Scope

- Other categories and countries (next rounds).
- Seeding production: the owner decides.

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-TPL-012-01 | Unit | P0 | Slots, artboard, contrast, frames and placeholders of all ten | PASS | `api/tests/templates`, `api/tests/canvas` |
| TC-TPL-012-02 | Unit | P0 | One market each, photos exist and belong to that country | PASS | `seed-template-images.spec.ts` |
| TC-TPL-012-03 | Unit | P0 | Title not repeated as a label; SOLD takes its place | PASS | `studioRules.spec.ts` |
| TC-TPL-012-04 | Unit | P0 | Ranked first only when the status says just listed | PASS | `listingLayouts.spec.ts` |
| TC-TPL-012-05 | E2E mocked | P1 | Type tile → wall → gallery for India and the US → preview | PASS | `studio-to-editor.spec.ts` |

## Screenshots

![India](screenshots/india.png)
![US](screenshots/us.png)

## Fix 2027-01-02 — a template opened in the editor with blank lines (owner report)

- Cause: linked text was filled from the editor's listing, which is empty until one is chosen. The gallery fills it from a sample home.
- Now the editor opens with the same sample home as the gallery card (`client/src/lib/sampleListing.ts`). Sample text is recorded in `v3Listing.samples`, reported by export review (`sample-text`), and sent to the design check as a placeholder.
- Typed facts replace samples one by one. Applying a saved listing removes every sample.
- Designs already saved with blank lines are not changed.
- A template is now saved only when the user presses Save (US-EDIT-022 T8).

**Primary files touched:**
- `api/scripts/data/premium-templates.data.ts`
- `api/tests/canvas/premium-templates-seed-data.spec.ts`
- `api/tests/templates/*`
- `client/src/components/pages/TemplatesPage.tsx`
- `client/src/lib/sampleListing.ts`
- `client/src/lib/v3TemplateWorkflow.ts`
- `client/src/lib/v3ExportReview.ts`
- `client/src/lib/v3ListingWorkflow.ts`
- `client/src/hooks/useV3ListingWorkflow.ts`
- `client/src/components/editor/v3/assistant/designCheck.ts`
- `client/src/components/editor/v3/assistant/resolvers/listingLayouts.ts`
