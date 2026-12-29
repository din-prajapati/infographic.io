---
title: M-EDIT-15-ai-design-without-photo — AI design without a photo, plus the shared AI image label and audit record
type: milestone
tags: [orion, milestone, phase-1.5, ai, imagery, compliance, audit]
updated: 2026-12-15
---

# M-EDIT-15-ai-design-without-photo — AI design without a photo

> **Epic:** [EPIC-EDIT-04](../EPIC.md)
> **Status:** 🟡 Merged to `main` ([PR #125](https://github.com/din-prajapati/infographic.io/pull/125) 2026-12-17) — US-EDIT-071/072/073 Done; US-EDIT-065 to 070 need an acceptance-criteria verification pass.
> **Milestone branch:** `feat/edit/m-15-ai-design-without-photo` (from `main`)
> **Decision record:** [ADR-007 — AI imagery and listings](../../../../decisions/ADR-007-ai-imagery-and-listings.md)
> **Mockup:** canvas "AI imagery: permissive by default, protective by design" (artifact `320179fd-c97f-4189-89de-151b2ddc4927`)
> **Target date:** TBD — estimate ~6 working days (065 and 067 can run in parallel; 066 after 065; 068 after 066 and 067)

---

## Goal

When an agent wants an AI design and has no listing photo, Buildographic **asks for a photo first**, and only if the
agent chooses, **generates an illustrative image from the Listing and three quick answers**. The image is text-free,
labelled "Illustrative image — not the actual property", and every choice the agent makes is recorded. The label and
audit record built here are the **shared foundation** for M-EDIT-13 (backgrounds) and M-EDIT-14 (photo actions).

Today the no-photo path silently invents a house and writes price and address into the image
(`buildImagePrompt`, `infographic-prompt.builder.ts`), and V3 has no AI design entry point at all (only the legacy
editor calls `POST /infographics/generations`).

---

## Stories in this Milestone

| Order | Story | Title | Size | Blocked By | Status | PR |
|:-----:|-------|-------|:----:|------------|:------:|:--:|
| 1 | [US-EDIT-065](../stories/US-EDIT-065/STORY.md) | AI image audit record: answers, acknowledgements, label changes, export state | M | — | 🔲 | — |
| 1 | [US-EDIT-067](../stories/US-EDIT-067/STORY.md) | No-photo generation on the server: text-free image from listing specs and answers | M | — | 🔲 | — |
| 2 | [US-EDIT-066](../stories/US-EDIT-066/STORY.md) | Shared AI image label: default on, removable with a recorded confirm, listed in Review & export | M | 065 | 🔲 | — |
| 3 | [US-EDIT-068](../stories/US-EDIT-068/STORY.md) | "Design from my listing" in V3: photo first, three-question card, acknowledgement, labelled results | M | 066, 067 | 🔲 | — |
| 4 | [US-EDIT-069](../stories/US-EDIT-069/STORY.md) | Deception refusals and per-market control of labels and features | M | 066, 068 | 🔲 | — |
| 4 | [US-EDIT-070](../stories/US-EDIT-070/STORY.md) | Spike: provenance metadata (Content Credentials) in exported files | S | 066 | 🔲 | — |
| 5 | [US-EDIT-071](../stories/US-EDIT-071/STORY.md) | Old generate endpoint: no invented house | S | 067 | 🔲 | — |
| 5 | [US-EDIT-072](../stories/US-EDIT-072/STORY.md) | "Made with AI" metadata in exported PNGs (unsigned) | S | 066, 070 | 🔲 | — |
| 6 | [US-EDIT-073](../stories/US-EDIT-073/STORY.md) | Hotfix: bound generated-image processing and preserve provider spend | M | 067, 068 | 🟡 In Review — merged into milestone branch at b59580a1; TC-EDIT-068-09 paid re-run pending | — |

Lanes: A = 065 → 066 → 069; B = 067 → 068; 070 any time after 066.

**Order with other milestones:** US-EDIT-065 and US-EDIT-066 should merge before M-EDIT-13's typed-request story
(US-EDIT-064, proposed, not yet written) and before any M-EDIT-14 story, which reuse the label and audit record.

---

## Acceptance (Milestone Done When…)

- [ ] An AI design with no listing photo never produces a property image unless the agent chose "Generate an image instead"
- [ ] The generated image contains no listing facts (price, area, rooms, address, contact) as pixels
- [ ] Every generated property image carries "Illustrative image — not the actual property" by default; removing it needs one confirm and is recorded
- [ ] The per-run acknowledgement, the answers, every label change and the label state at each export are in the audit record with the Terms version
- [ ] Review & export lists every AI image in the design with its label state
- [ ] Requests to pass a generated image off as a photo are refused
- [ ] A market switch can lock labels or turn the feature off without a deploy of new code paths
- [ ] Legacy editor behaviour on the no-photo path is verified or AI design is removed there (US-EDIT-067)
- [ ] Gate 1 green · migration check green · Assistant and editor e2e green · `/security-review` on 065 and 067
- [ ] Owner demo on staging: listing with no photo → Upload or Generate → 3 answers → labelled result → remove label (confirm) → Review & export → download

---

## Out of Scope

- Restyle photo and other photo actions (M-EDIT-14)
- Generate a background (M-EDIT-13)
- "Artist's impression" renders for under-construction projects (after the BL-72 lawyer review)
- Invisible watermarking
- Labelling designs generated before this milestone
- Adding a `propertyType` field to Property (the card asks the type instead)

---

## Notes / Blockers

- TC-EDIT-068-09 found a provider failure on attempt one and a post-generation image-handling stall on the separately approved attempt two. US-EDIT-073 is merged into this milestone branch at `b59580a1` (via `hotfix/edit/m-15-generation-resilience`, 2026-12-16) and is In Review: type checks, 3,304 unit passes (one existing skip), 85 scoped regressions, real HTTP abort smoke and API health pass; code review approves the scoped repair. [Package/evidence](../../../../../testing/reports/2026-12-tc-edit-068-09/HOTFIX.md). Gate 1 re-run on the merged tree: backend 1,717, client 1,587 (one existing skip); API health 200. The TC-EDIT-068-09 paid re-run (full browser acceptance) is still pending owner authorization. No additional paid run was made.
- No Terms version exists in code today; US-EDIT-065 defines one from `client/src/data/legal/terms.json` `effectiveDate`.
- No market or country is stored per organization; US-EDIT-069 adds one (default India).
- Lawyer questions for this milestone are listed in ADR-007 "Open points" and must be added to BL-72.
- Owner decisions 2026-12-15 (after 065–069 build): audit records are readable by their creator only until
  organization roles exist (BL-74); any member can set the market until then; the fixture changes for 067 AC4 are
  accepted; US-EDIT-071 added; regenerate needs a fresh acknowledgement (067 AC7).
- Owner decisions 2026-12-15 (later): TC-EDIT-067-09 waived (the legacy editor will be retired). Designs without a
  listing get the label on the image but no "AI in this design" list in Review & export, accepted for now. The label
  in PDF export is backlog BL-76 (V3 exports PNG only today).
- Owner decision 2026-12-15: fix the pre-existing regenerate ownership bug in this milestone (US-EDIT-067 AC8) and
  delete the unreachable copy of the old generate route (US-EDIT-071 AC5).
- Owner decision 2026-12-15 (US-EDIT-070 findings): ship unsigned XMP metadata now (US-EDIT-072); signed Content
  Credentials (C2PA) only when a portal or regulator asks.

---

*Milestone created: 2026-12-15*
