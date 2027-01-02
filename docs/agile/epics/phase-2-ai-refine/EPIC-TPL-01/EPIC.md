---
title: EPIC-TPL-01 — Market-Ready Templates
type: epic
tags: [orion, epic, tpl, templates, locale, market, phase-2]
updated: 2026-12-09
---

# EPIC-TPL-01 — Market-Ready Templates

> **Phase:** Phase 2 — Kits & Asset Quality. **Runs first in Phase 2, before [EPIC-KIT-01](../EPIC-KIT-01/EPIC.md)**: a kit is a set of proven templates applied to a Property, so kit quality is capped by template quality.
> **Status:** ✅ Done at current scope — M-TPL-01 (#121, #122) and M-TPL-02 (#123, #136) merged through 2026-12-29; 7/7 active stories Done, 4 on hold; M-TPL-03 multi-market ⏸ on hold
> **Absorbs:** US-MKT-001 and US-MKT-002 from [EPIC-MKT-01](../../phase-4-backlog/EPIC-MKT-01/EPIC.md) (→ US-TPL-002, US-TPL-003; closes [BL-05](../../../BACKLOG.md)), and the scope of [EPIC-AI-09](../../phase-4-backlog/EPIC-AI-09/EPIC.md) (first slice → US-TPL-006).
> **Branch:** one epic branch, `feat/tpl/epic-tpl-01-market-templates` — owner's choice (2026-12-08) for a single Codex worktree; deviates from the milestone-branch default in `.orion/rules/AGILE.md`. One commit per task; one PR per milestone *into `main`* is still preferred, rebased from the epic branch.
> **Linear Project:** LIN-EPIC-TPL-01
> **Target date:** TBD
> **Owner:** Dinesh

---

## Goal

**Outcome:** An agent opens the template gallery and sees real, market-appropriate sample photos and wording — an Indian agent sees an Indian home, "₹1.2 Cr", "3 BHK" and a RERA line; a UK agent sees a British home, "£750,000", "3 bed" — and every template a kit needs (including WhatsApp) exists.

**Why now:** Canva's templates ship with real images; ours ship SVG placeholders unless an operator remembers a second script (BL-25: 17 days blank on production). The photos for India and Europe were generated and committed (`client/public/template-assets/in/`, `eu/`) but nothing points at them. EPIC-KIT-01 needs ≥4 proven templates per market, including a WhatsApp card that does not exist today.

**Success metric:** On staging, after one seed command: every curated template shows a real photo thumbnail and real image slots; a design's photos, price/area/room wording and registration label follow its listing's property country; every template card and every design card shows a country tag; Export warns (never blocks) when a market that expects a registration number has none; WhatsApp Post and Status templates exist for every market.

## Scope decision (2026-12-09): property country now, multi-market on hold

The owner decided to ship country behaviour **from the listing's property country only**, and to put every multi-market
feature on hold until it has been brainstormed.

| In scope now | On hold — [M-TPL-03](milestones/M-TPL-03-multi-market-on-hold.md), needs a brainstorm before work starts |
|---|---|
| The listing's property country decides a design's market: photos, price/area/rooms, sale/rent words, registration label (US-TPL-007, 004, 005) | A saved primary market and extra markets per organization, Settings row, market switcher (US-TPL-003) |
| Country tag on every template card and design card, and a country filter in the gallery (US-TPL-004) | Licence numbers per market (US-TPL-008) |
| A non-blocking Export warning when the listing's market expects a registration number and none is on the listing (US-TPL-005) | Wrong-market licence checks in Export (US-TPL-009) and the Assistant licence card (US-TPL-010) |

Resolution with no saved market: **listing property country → (gallery only) the country picked in the gallery filter →
time zone (`resolveLocale`) → none (US photos, text as typed).** Nothing reads organization settings or billing.

Known gap while M-TPL-03 is on hold: the listing has one licence field (`agent.license`, prefilled from Agent & Brand).
On a UAE listing an Indian agent's RERA number would print under the "DLD Permit" label. Mitigation in scope: the
Listing panel labels the field with the country ("Registration / licence — UAE · DLD Permit") so the agent sees it
before export. The full fix is US-TPL-008/009.

---|---|
| Single-country agent (most) | One primary market (Settings, or detected from time zone). No switcher anywhere. |
| Multi-country agency | Primary + extra markets. A switcher (with "All markets") appears in the gallery and editor only when extra markets exist. |
| Any design | The Property's country decides the market (US-TPL-007). Resolution: Property → last switcher choice → org primary → time zone → none. |
| Licences | One number per market (US-TPL-008); never shown under another market's label. Export (US-TPL-009) and the Assistant (US-TPL-010) catch missing or wrong-market numbers — warn, never block, no AI cost. |

---

## Root Cause / Pre-Story Analysis

- **Observed problem:**
  - `api/scripts/seed-premium-templates.ts` writes every image slot as an inline SVG data-URL (`imageUrl: tpl.image, // SVG thumbnail data-URL used as imageUrl placeholder`). Real photos only appear after `api/scripts/update-template-images.ts` runs as a second step.
  - That second script maps 13 slots across 5 templates to **US photos only** (`/template-assets/us/*`); "Market Report — Email Header" keeps an SVG thumbnail; logos stay a placeholder.
  - `client/public/template-assets/in/` and `eu/` each hold 7 photos (prompts in `docs/design/SAMPLE_TEMPLATE_PHOTO_PROMPTS.md`, `EU_TEMPLATE_PHOTO_PROMPTS.md`); **no code references them**.
  - Only 5 curated templates exist for 23 formats in `client/src/lib/formatTaxonomy.ts`; WhatsApp, Facebook and LinkedIn have none.
  - `shared/locale.ts` knows only `en-US` and `en-IN`. `resolveLocale()` accepts `orgDefault`, but nothing stores one (BL-05). `properties.service.ts` already maps `en-GB` / `en-CA` / GBP / CAD to a country, so the data model is ahead of the locale table.
- **Underlying cause:** templates were built once as a fixed US-flavoured set (US-AI-037/040) and image wiring was a one-off content fix, not part of the template contract. There is no "market" concept on a template.
- **Constraints we must respect (inherited from EPIC-MKT-01 and US-GEN-003, non-negotiable):**
  1. **Never invent a market.** When resolution fails, show the user's own text, no symbol, and the default photo set.
  2. **Never read billing.** Billing currency is INR for everyone; it must not drive market. Extend the existing guard test, do not weaken it.
  3. **Degrade, never block.** No market check becomes a refusal path.
  4. **Extend `shared/locale.ts`; no parallel market abstraction.**
  5. Template contract from EPIC-PROP-01 stays: `version` + `proven` (US-PROP-005), binding types (US-PROP-004). A seed refresh increments `version`; existing user designs keep their `sourceTemplateVersion`.
  6. Photos are static files under `client/public/template-assets/` (not R2, not the AI pipeline). Unsplash headshots stay under the Unsplash License; generated photos must contain no text, people or watermark.
- **What success looks like:** the template gallery is no longer the weakest screen in the product, and EPIC-KIT-01 can pick "the proven IG Post / Story / WhatsApp / Flyer templates for market X" without inventing any.

---

## Features in this Epic

| Feature ID | Scope | Stories | Status |
|------------|-------|---------|:------:|
| F-TPL-01 | Real sample images, one-step seed | US-TPL-001 | ✅ |
| F-TPL-02 | Market data layer + property country sets the market | US-TPL-002, US-TPL-007 | ✅ |
| F-TPL-03 | Country-aware templates (photos, country tags, wording, registration label) | US-TPL-004, US-TPL-005 | ✅ |
| F-TPL-04 | Template library expansion | US-TPL-006 | ✅ |
| F-TPL-05 | Multi-market (saved markets, licence per market, cross-market checks) — **on hold** | US-TPL-003, US-TPL-008, US-TPL-009, US-TPL-010 | ⏸ |

---

## Milestones

| Milestone | Scope | Target | Status |
|-----------|-------|--------|:------:|
| [M-TPL-01-market-foundation](milestones/M-TPL-01-market-foundation.md) | Real images in one seed step · MarketProfile (IN/US/GB/CA/AE/EU) · property country sets the market · regional photo sets · country tags on templates and designs | TBD | ✅ Done — 4/4 (#121, #122) |
| [M-TPL-02-market-content](milestones/M-TPL-02-market-content.md) | Market wording + registration label · missing-number Export warning · WhatsApp Post/Status templates · portrait and rental layouts | TBD | ✅ Done — 3/3 (#123, #136) |
| [M-TPL-03-multi-market-on-hold](milestones/M-TPL-03-multi-market-on-hold.md) | Primary + extra markets · licence per market · Export cross-market checks · Assistant licence card | — | ⏸ On hold |

---

## Stories in this Epic

| Order | Story ID | Title | Feature | Milestone | Size | Blocked By | Status | PR |
|:-----:|----------|-------|---------|-----------|:----:|------------|:------:|:--:|
| 1 | [US-TPL-001](stories/US-TPL-001/STORY.md) | Seed curated templates with real photos in one step | F-TPL-01 | M-TPL-01 | S | — | ✅ | — |
| 1 | [US-TPL-002](stories/US-TPL-002/STORY.md) | MarketProfile in `shared/locale.ts` — IN, US, GB, CA, AE, EU *(was US-MKT-001)* | F-TPL-02 | M-TPL-01 | M | — | ✅ | — |
| 2 | [US-TPL-007](stories/US-TPL-007/STORY.md) | The listing's property country sets the design's market | F-TPL-02 | M-TPL-01 | S | US-TPL-002 | ✅ | — |
| 3 | [US-TPL-004](stories/US-TPL-004/STORY.md) | Regional photo sets and country tags on templates and designs | F-TPL-03 | M-TPL-01 | M | US-TPL-001, US-TPL-007 | ✅ | — |
| 4 | [US-TPL-005](stories/US-TPL-005/STORY.md) | Market wording, registration label and missing-number warning | F-TPL-03 | M-TPL-02 | M | US-TPL-004 | ✅ | — |
| 4 | [US-TPL-006](stories/US-TPL-006/STORY.md) | WhatsApp Post and Status templates for every market *(first slice of EPIC-AI-09)* | F-TPL-04 | M-TPL-02 | M | US-TPL-004 | ✅ | — |
| — | [US-TPL-003](stories/US-TPL-003/STORY.md) | Primary market and extra markets per organization *(was US-MKT-002, BL-05)* | F-TPL-05 | M-TPL-03 | M | brainstorm | ⏸ | — |
| — | [US-TPL-008](stories/US-TPL-008/STORY.md) | Licence numbers per market | F-TPL-05 | M-TPL-03 | M | brainstorm | ⏸ | — |
| — | [US-TPL-009](stories/US-TPL-009/STORY.md) | Cross-market compliance checks in Export review | F-TPL-05 | M-TPL-03 | S | US-TPL-008 | ⏸ | — |
| — | [US-TPL-010](stories/US-TPL-010/STORY.md) | Assistant card for cross-market licences | F-TPL-05 | M-TPL-03 | M | US-TPL-009 | ⏸ | — |
| — | [US-TPL-011](stories/US-TPL-011/STORY.md) | 4:5 and rental versions of the curated layouts | — | M-TPL-02 | M | US-EDIT-074 | ✅ | [#136](https://github.com/din-prajapati/infographic.io/pull/136) |
| — | [US-TPL-012](stories/US-TPL-012/STORY.md) | Just Listed templates for India and the US | — | M-TPL-02 | M | US-TPL-011 | 🔄 | — |

**Estimate (in scope):** ~24–32h — 7 stories, one Codex session each. On-hold stories are not estimated until re-planned.

---

## Story Dependency DAG

```mermaid
flowchart LR
  subgraph M1["M-TPL-01 — foundation"]
    T1["US-TPL-001
real photos, one seed"]:::ready
    T2["US-TPL-002
MarketProfile"]:::ready
    T7["US-TPL-007
property country → market"]:::blocked
    T4["US-TPL-004
photo sets + country tags"]:::blocked
  end
  subgraph M2["M-TPL-02 — content"]
    T5["US-TPL-005
wording, label, warning"]:::blocked
    T6["US-TPL-006
WhatsApp templates"]:::blocked
  end
  subgraph M3["M-TPL-03 — multi-market (on hold)"]
    T3["US-TPL-003"]:::hold
    T8["US-TPL-008"]:::hold
    T9["US-TPL-009"]:::hold
    T10["US-TPL-010"]:::hold
  end
  T2 --> T7
  T1 --> T4
  T7 --> T4
  T4 --> T5
  T4 --> T6
  T8 --> T9 --> T10
  classDef ready fill:#1e3a5f,stroke:#2563eb,color:#eff6ff;
  classDef blocked fill:#3b2f0b,stroke:#a16207,color:#fefce8;
  classDef hold fill:#374151,stroke:#6b7280,color:#f3f4f6;
```

US-TPL-001 and US-TPL-002 can run in parallel; then US-TPL-007, then US-TPL-004.

---

## Out of Scope (Epic Level)

- Translating the UI or generated copy into non-English languages (Hindi, Arabic…) — English only; markets change conventions, not language.
- Three-axis subject/author/audience model and persona override UI (US-MKT-004/005 stay in EPIC-MKT-01).
- Market context inside AI extraction and the generation orchestrator (US-MKT-003 stays in EPIC-MKT-01).
- A jurisdiction rule database, registry lookups or legal review of compliance defaults — labels are defaults, the agent supplies the number; the product never invents or guesses one.
- A server-side or AI-model compliance action — all compliance detection is deterministic code.
- Kit orchestration and kit UI (EPIC-KIT-01).
- Everything in M-TPL-03 while it is on hold: saved organization markets, a market switcher, licences per market, cross-market checks, Assistant licence card.
- Templates for Facebook, LinkedIn and the remaining print formats — later EPIC-TPL stories once US-TPL-006 proves the per-market pattern.
- Uploading user photos into templates (already handled by the editor), and R2 storage for template photos.

---

## Definition of Done (Epic)

- [ ] All milestones closed
- [ ] All stories have PR merged and STORY.md status = ✅ Done
- [ ] Verified on staging environment (seed `--refresh` run once, data-layer check)
- [ ] All verification gates pass (see PROJECT_CONTEXT.yaml.gates)
- [x] PHASE_TRACKER.md updated
- [x] AGILE_INDEX.md epic row updated to ✅ Done
- [ ] Production promotion runbook (`docs/agile/runbooks/production-promotion.md`) no longer lists `update-template-images.ts` as a separate step

---

## Architecture Notes

See [ARCHITECTURE.mmd](./ARCHITECTURE.mmd). Codex hand-off: [HANDOFF.md](./HANDOFF.md). UI mockups: [Mockups/epic-tpl-01/index.html](../../../../../Mockups/epic-tpl-01/index.html) (offline copy; it still shows the on-hold multi-market screens). **Source of truth for UI:** [Template Markets Mockups](https://claude.ai/artifact/LSq33636qY9L6nS443TgeF) — page "In scope now"; page "On hold — multi-market" is reference only.

Key files relevant to this epic:
```
- api/scripts/seed-premium-templates.ts              (template data, seed + --refresh, tags, version/proven)
- api/scripts/update-template-images.ts              (to be folded into the seed and retired)
- api/src/modules/designs/services/designs.service.ts (findAdminCuratedTemplates → markets)
- shared/locale.ts                                   (LocaleId, LOCALES, resolveLocale → MarketProfile)
- client/src/components/pages/TemplatesPage.tsx, client/src/components/editor/v3/V3Panels.tsx (gallery)
- client/src/lib/listingBindings.ts                  (slot ↔ fact; market wording)
- client/public/template-assets/{us,in,eu}/          (photo sets; add gb/ and ae/)
```

---

*Epic created: 2026-12-08 | Last updated: 2026-12-09 (multi-market put on hold)*

## Implementation Update - US-TPL-011

- **2026-12-29:** four native portrait layouts (including two rental versions), transaction metadata/ranking and local-only idempotent seeding implemented on `feat/tpl/us-tpl-011-4x5-rental-layouts`. Original eight definitions remain unchanged. Four real-editor browser cases and screenshots are recorded in the story for owner design review. Type checks, unit tests and task scope pass. No paid calls or remote seed. Merged in PR #136 after owner design review.

## Final closeout — 2026-12-29

- **US-TPL-011:** closed after [PR #136](https://github.com/din-prajapati/infographic.io/pull/136) merged with owner approval. All ACs and tasks checked; plain-text viewing invitations and four updated screenshots reviewed.
- **M-TPL-02:** complete at expanded scope, 3/3 stories (US-TPL-005, 006, 011). EPIC-TPL-01 remains Done at active scope: 7/7 complete; M-TPL-03 and its four stories remain on hold.
- **Operations:** local seed/idempotency verified; staging/production seed and production promotion remain owner operations.
- **Closed by:** /close-story; ORION lock check passed after deterministic refresh.
