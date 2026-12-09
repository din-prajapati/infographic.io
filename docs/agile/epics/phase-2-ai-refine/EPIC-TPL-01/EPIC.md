---
title: EPIC-TPL-01 — Market-Ready Templates
type: epic
tags: [orion, epic, tpl, templates, locale, market, phase-2]
updated: 2026-12-08
---

# EPIC-TPL-01 — Market-Ready Templates

> **Phase:** Phase 2 — Kits & Asset Quality. **Runs first in Phase 2, before [EPIC-KIT-01](../EPIC-KIT-01/EPIC.md)**: a kit is a set of proven templates applied to a Property, so kit quality is capped by template quality.
> **Status:** 🔲 Not Started
> **Absorbs:** US-MKT-001 and US-MKT-002 from [EPIC-MKT-01](../../phase-4-backlog/EPIC-MKT-01/EPIC.md) (→ US-TPL-002, US-TPL-003; closes [BL-05](../../../BACKLOG.md)), and the scope of [EPIC-AI-09](../../phase-4-backlog/EPIC-AI-09/EPIC.md) (first slice → US-TPL-006).
> **Branch:** one epic branch, `feat/tpl/epic-tpl-01-market-templates` — owner's choice (2026-12-08) for a single Codex worktree; deviates from the milestone-branch default in `.orion/rules/AGILE.md`. One commit per task; one PR per milestone *into `main`* is still preferred, rebased from the epic branch.
> **Linear Project:** LIN-EPIC-TPL-01
> **Target date:** TBD
> **Owner:** Dinesh

---

## Goal

**Outcome:** An agent opens the template gallery and sees real, market-appropriate sample photos and wording — an Indian agent sees an Indian home, "₹1.2 Cr", "3 BHK" and a RERA line; a UK agent sees a British home, "£750,000", "3 bed" — and every template a kit needs (including WhatsApp) exists.

**Why now:** Canva's templates ship with real images; ours ship SVG placeholders unless an operator remembers a second script (BL-25: 17 days blank on production). The photos for India and Europe were generated and committed (`client/public/template-assets/in/`, `eu/`) but nothing points at them. EPIC-KIT-01 needs ≥4 proven templates per market, including a WhatsApp card that does not exist today.

**Success metric:** On staging, after one seed command: every curated template shows a real photo thumbnail and real image slots; a single-market agent sees only their market with no switcher; a multi-market agency can switch; a listing's country sets its photos, price/area/room wording and registration label; a Dubai listing by an Indian agent never shows the Indian RERA number, and Export and the Assistant flag it if it would; WhatsApp Post and Status templates exist for every market.

## Market model (decided 2026-12-09)

| User | Behaviour |
|---|---|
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
| F-TPL-01 | Real sample images, one-step seed | US-TPL-001 | 🔲 |
| F-TPL-02 | Market data layer + saved markets + Property market | US-TPL-002, US-TPL-003, US-TPL-007 | 🔲 |
| F-TPL-03 | Market-aware templates (photos, wording, compliance) | US-TPL-004, US-TPL-005 | 🔲 |
| F-TPL-04 | Template library expansion | US-TPL-006 | 🔲 |
| F-TPL-05 | Cross-market compliance (licence per market, Export checks, Assistant card) | US-TPL-008, US-TPL-009, US-TPL-010 | 🔲 |

---

## Milestones

| Milestone | Scope | Target | Status |
|-----------|-------|--------|:------:|
| [M-TPL-01-market-foundation](milestones/M-TPL-01-market-foundation.md) | Real images in one seed step · MarketProfile (IN/US/GB/CA/AE/EU) · primary + extra markets · Property country sets the market · market tag, regional photo sets, switcher for multi-market orgs | TBD | 🔲 |
| [M-TPL-02-market-content](milestones/M-TPL-02-market-content.md) | Market wording + registration label on templates · WhatsApp Post/Status templates for every market | TBD | 🔲 |
| [M-TPL-03-cross-market-compliance](milestones/M-TPL-03-cross-market-compliance.md) | Licence number per market · compliance checks in Export review · Assistant card for cross-market licences | TBD | 🔲 |

---

## Stories in this Epic

| Order | Story ID | Title | Feature | Milestone | Size | Blocked By | Status | PR |
|:-----:|----------|-------|---------|-----------|:----:|------------|:------:|:--:|
| 1 | [US-TPL-001](stories/US-TPL-001/STORY.md) | Seed curated templates with real photos in one step | F-TPL-01 | M-TPL-01 | S | — | 🔲 | — |
| 1 | [US-TPL-002](stories/US-TPL-002/STORY.md) | MarketProfile in `shared/locale.ts` — IN, US, GB, CA, AE, EU *(was US-MKT-001)* | F-TPL-02 | M-TPL-01 | M | — | 🔲 | — |
| 2 | [US-TPL-003](stories/US-TPL-003/STORY.md) | Primary market and extra markets per organization *(was US-MKT-002, closes BL-05)* | F-TPL-02 | M-TPL-01 | M | US-TPL-002 | 🔲 | — |
| 2 | [US-TPL-007](stories/US-TPL-007/STORY.md) | The Property's country sets the design's market | F-TPL-02 | M-TPL-01 | S | US-TPL-002 | 🔲 | — |
| 3 | [US-TPL-004](stories/US-TPL-004/STORY.md) | Template market tag, regional photo sets, switcher for multi-market orgs | F-TPL-03 | M-TPL-01 | M | US-TPL-001, 003, 007 | 🔲 | — |
| 4 | [US-TPL-005](stories/US-TPL-005/STORY.md) | Market wording and registration label on templates | F-TPL-03 | M-TPL-02 | M | US-TPL-004 | 🔲 | — |
| 4 | [US-TPL-006](stories/US-TPL-006/STORY.md) | WhatsApp Post and Status templates for every market *(first slice of EPIC-AI-09)* | F-TPL-04 | M-TPL-02 | M | US-TPL-004 | 🔲 | — |
| 5 | [US-TPL-008](stories/US-TPL-008/STORY.md) | Licence numbers per market | F-TPL-05 | M-TPL-03 | M | US-TPL-005, US-TPL-007 | 🔲 | — |
| 6 | [US-TPL-009](stories/US-TPL-009/STORY.md) | Market compliance checks in Export review | F-TPL-05 | M-TPL-03 | S | US-TPL-008 | 🔲 | — |
| 7 | [US-TPL-010](stories/US-TPL-010/STORY.md) | Assistant card for cross-market licences | F-TPL-05 | M-TPL-03 | M | US-TPL-009 | 🔲 | — |

**Estimate:** ~34–42h (10 stories, one Codex session each).

---

## Story Dependency DAG

```mermaid
flowchart LR
  subgraph M1["M-TPL-01 — market foundation"]
    T1["US-TPL-001
real photos, one seed"]:::ready
    T2["US-TPL-002
MarketProfile"]:::ready
    T3["US-TPL-003
primary + extra markets"]:::blocked
    T7["US-TPL-007
Property country → market"]:::blocked
    T4["US-TPL-004
market tag, photos, switcher"]:::blocked
  end
  subgraph M2["M-TPL-02 — market content"]
    T5["US-TPL-005
wording + label"]:::blocked
    T6["US-TPL-006
WhatsApp templates"]:::blocked
  end
  subgraph M3["M-TPL-03 — cross-market compliance"]
    T8["US-TPL-008
licence per market"]:::blocked
    T9["US-TPL-009
Export checks"]:::blocked
    T10["US-TPL-010
Assistant card"]:::blocked
  end
  T2 --> T3
  T2 --> T7
  T1 --> T4
  T3 --> T4
  T7 --> T4
  T4 --> T5
  T4 --> T6
  T5 --> T8
  T7 --> T8
  T8 --> T9 --> T10
  classDef ready fill:#1e3a5f,stroke:#2563eb,color:#eff6ff;
  classDef blocked fill:#3b2f0b,stroke:#a16207,color:#fefce8;
```

US-TPL-001 and US-TPL-002 can run in parallel; then US-TPL-003 and US-TPL-007.

---

## Out of Scope (Epic Level)

- Translating the UI or generated copy into non-English languages (Hindi, Arabic…) — English only; markets change conventions, not language.
- Three-axis subject/author/audience model and persona override UI (US-MKT-004/005 stay in EPIC-MKT-01).
- Market context inside AI extraction and the generation orchestrator (US-MKT-003 stays in EPIC-MKT-01).
- A jurisdiction rule database, registry lookups or legal review of compliance defaults — labels are defaults, the agent supplies the number; the product never invents or guesses one.
- A server-side or AI-model compliance action — all compliance detection is deterministic code.
- Kit orchestration and kit UI (EPIC-KIT-01).
- Templates for Facebook, LinkedIn and the remaining print formats — later EPIC-TPL stories once US-TPL-006 proves the per-market pattern.
- Uploading user photos into templates (already handled by the editor), and R2 storage for template photos.

---

## Definition of Done (Epic)

- [ ] All milestones closed
- [ ] All stories have PR merged and STORY.md status = ✅ Done
- [ ] Verified on staging environment (seed `--refresh` run once, data-layer check)
- [ ] All verification gates pass (see PROJECT_CONTEXT.yaml.gates)
- [ ] PHASE_TRACKER.md updated
- [ ] AGILE_INDEX.md epic row updated to ✅ Done
- [ ] Production promotion runbook (`docs/agile/runbooks/production-promotion.md`) no longer lists `update-template-images.ts` as a separate step

---

## Architecture Notes

See [ARCHITECTURE.mmd](./ARCHITECTURE.mmd). Codex hand-off: [HANDOFF.md](./HANDOFF.md). UI mockups: [Mockups/epic-tpl-01/index.html](../../../../../Mockups/epic-tpl-01/index.html) (10 screens; switch market, theme, and one-country agent vs multi-market agency). Commentable copy: [Template Markets Mockups](https://claude.ai/artifact/LSq33636qY9L6nS443TgeF).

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

*Epic created: 2026-12-08 | Last updated: 2026-12-08*
