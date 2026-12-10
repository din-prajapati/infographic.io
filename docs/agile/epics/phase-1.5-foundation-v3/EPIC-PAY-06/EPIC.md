---
title: EPIC-PAY-06 — Credits & Usage Metering
type: epic
tags: [orion, pay, credits, billing, usage-ledger, fair-use, quality-tiers]
updated: 2026-12-08
---

# EPIC-PAY-06 — Credits & Usage Metering

> **Phase:** Phase 1.5 — Property Foundation & V3 Editor (billing foundation for paid AI actions)
> **Status:** 🟡 In Progress — M-PAY-06 ✅ ([#116](https://github.com/din-prajapati/infographic.io/pull/116)) and M-PAY-07 ✅ ([#117](https://github.com/din-prajapati/infographic.io/pull/117)) merged 2026-12-10; open: spike US-PAY-124 (Ultra model) and owner setup (HUMAN_TASKS #10)
> **Linear Project:** —
> **Target date:** — (set when the M-PAY-06 story cards are sized)
> **Owner:** Dinesh
> **Source:** pricing review 2026-12-04 → 2026-12-08 (third revision; supersedes v5 from research
> "real-estate-ai-workflow-and-economics" section 7, which is not in the repo), the provider rates in
> `api/src/config/ai-models.config.ts`, and the decisions in
> [M-EDIT-12](../EPIC-EDIT-04/milestones/M-EDIT-12-assistant-quick-edit-v2.md) and US-EDIT-058 / 059 / 061.

---

## Goal

**Outcome:** Credits become the only thing Buildographic bills. Every AI call is recorded with its quality tier, model
and real cost; free AI actions are protected by a fair-use cap; paid actions charge credits from one monthly allowance,
and every paid plan keeps about 80% margin even when a customer uses everything (about 90% at typical use).

**Why now:** The editor already quotes credit costs before paid actions (US-EDIT-058) and records every Assistant run
(including Asks, US-EDIT-059), but nothing is charged, the server still counts "AI designs", free actions have no limit,
and nobody knows the real cost per plan. Paid photo actions and the new prices both need a working meter first.

**Success metric:** Every AI call, free or paid, appears in the usage ledger with tier, model and provider cost; free
actions stop at the fair-use cap with a clear message; after M-PAY-07, a paid action deducts credits on success and
refunds on failure, the balance the UI shows matches the ledger, and actual margin per plan is visible every week.

---

## Root Cause / Pre-Story Analysis

- **Observed problem:** Three meters disagree. `PLAN_CONFIG` counts AI designs per month plus a separate
  `editableLimit`; `shared/credits.ts` prices actions in credits; the agreed plans sell credit allowances at new prices.
  Free AI actions (Quick edit, Ask, panel wording) are unlimited, unmetered and run on GPT-4o.
- **Underlying cause:** Billing was built around one product (AI posters), before the editor's AI actions existed. There
  is no usage ledger, so actual cost per plan is unknown; every pricing revision so far has been an estimate (real
  volume in August 2026 was ~34 generations a month).
- **Cost facts found in the code (2026-12-07):**
  - Generation defaults to `ideogram-4` at $0.06 an image (`api/src/config/image-generation.config.ts` maps
    `ideogram-turbo` and `nano-banana-pro` to it), and a request may ask for 1–5 variations
    (`generate-from-chat.dto.ts`). At today's default an editable design costs ~₹24, not the ₹16 the plans assume.
  - "Nano Banana" is a label only: it routes to Ideogram on both server and client.
  - Make editable uses Ideogram Layerize Text (beta, $0.09 per image, `layer-extraction.service.ts`); it accepts images
    from any model but is untested on non-Ideogram images.
  - The generate API takes a `model` field from the browser and never checks the plan.
  - Free AI actions call GPT-4o (`assistant-llm.service.ts`), ~₹0.34 each.
  - `UsageRecord` already stores `costUsd` and `creditsUsed` per generation, next to `AssistantRun` for Assistant runs.
  - CLAUDE.md's model prices are stale (ideogram-turbo is $0.05 in the config, not $0.025).
- **Constraints we must respect:**
  - `shared/credits.ts` is the only place credit costs live (US-EDIT-058).
  - Razorpay Plan objects cannot change price; new prices need new Plan objects (a dashboard task for the owner).
  - Ledger rows hold ids, amounts, costs and outcomes only — never prompt text, listing facts or element text
    (same rule as `AssistantRun`; security and observability rules in `CLAUDE.md`).
  - Provider and model names never reach the customer (UI, pricing page, emails, errors).
  - Usage limits are per organization today (`org.monthlyLimit`); fair-use caps are per user.
- **What success looks like:** One number for customers ("credits left", shown as "≈ N designs"), one ledger the team
  can trust for margins, and no AI path that can cost more than the plan earns.

---

## Decisions taken (final, 2026-12-08)

### Pricing rules

- **Credits are the only billing meter.** No listing quota, no asset generation limit, no separate editable cap.
- **Margin floor: about 80% on every paid plan at full use** (revised 2026-12-08 from 85%, when Standard stayed on
  Ideogram V4 Default to keep today's poster text quality) when a customer uses every credit (on editable Standard designs) and
  every free action every day. Typical use (40%) lands at ~93%. Payment fees (2% Razorpay, 3% global) are included;
  hosting and support are not.
- **Quality tiers: Standard, HD, Ultra.** Customers buy a tier and its credit cost, never a model. The model behind each
  tier is a server-side setting and can change without changing prices.
- **Standard is Ideogram V4 Default** (the text quality customers get today). V4 Turbo (a 2026-07-03 test found its
  poster text weaker) and Nano Banana move into Standard only after passing a test on 10–20 real posters: text
  sharpness, and make editable working on their images. HD and Ultra use V4 Quality until M-PAY-07 picks Ultra's model.
- **Ultra is gated with trials** (see the access table). It launches only after spike US-PAY-124 picks its model; M-PAY-07
  launches Standard and HD (decided 2026-12-09).
- **Credits are one pool per organization**, stored as append-only `CreditEntry` rows (grant, charge, refund, trial),
  separate from the usage ledger (decided 2026-12-09).
- **Credits per action follow cost**, so every action costs us at most ~₹2.00 per credit and plan margins hold whatever
  mix of tiers a customer uses.
- Credits reset each billing cycle and **do not roll over**; annual plans get credits monthly.
- **Charge only on success**; a failed or aborted action charges nothing.
- **GST:** prices exclude GST; 18% is added at checkout. The business is GST-registered (confirmed 2026-12-09); the GSTIN
  is configuration (`BUSINESS_GSTIN`), shown on receipts.
- **Watermark:** Free plan exports carry a watermark; every paid plan exports without one.
- **Brokerage is retired.** API plans stay out of this epic (they need metered billing).
- **API and Brokerage/Enterprise work is a future phase** (decided 2026-12-10): on hold until the six self-serve plans
  bring in revenue. Questions parked until then, not open blockers: whether API plans include HD, and their credit and
  quality rules.
- No existing subscribers, so no migration or grandfathering work.
- Pricing pages show "≈ N designs", with credits underneath.

### Plans (prices exclude 18% GST)

| Plan | India / month | Annual (~20% off) | Global / month | Credits / month | ≈ designs (editable) | Seats | Free AI actions | Provider cost at full use | Margin at full use (India) | Margin at full use (global) | Margin at typical 40% use |
|---|---:|---:|---:|---:|---|---:|---|---:|---:|---:|---:|
| Free | ₹0 | — | $0 | 30 | 3 (2) | 1 | 5 a day | ~₹75 | marketing cost | — | — |
| Starter | ₹1,499 | ₹14,399 | $19 | 100 | 10 (8) | 1 | 20 a day | ₹260 | 80.7% | 80.9% | 91% |
| Solo | ₹2,999 | ₹28,799 | $49 | 250 | 25 (20) | 1 | 20 a day | ₹560 | 79.3% | 83.6% | 90% |
| Pro | ₹5,999 | ₹57,599 | $99 | 550 | 55 (45) | 1 | 20 a day | ₹1,160 | 78.7% | 83.2% | 90% |
| Team | ₹11,999 | ₹1,15,199 | $199 | 950, shared | 95 (79) | 5 | 20 a day each | ₹2,200 | 79.7% | 84.0% | 91% |
| Agency | ₹24,999 | ₹2,39,999 | $399 | 2,000, shared | 200 (166) | 10 | 20 a day each | ₹4,600 | 79.6% | 83.4% | 91% |

- Plus a burst limit of 20 AI actions a minute on every plan. Local browser presets (Bolder, Lighter, Fit to box,
  Brighten, Warmer tone) are not counted.
- **Annual plans are built and sellable from day one, hidden behind a feature flag**; turning the flag on shows them
  with no code change.
- Global USD prices need Stripe (`STRIPE_ENABLED=false`) and ship in their own milestone.
- Team and Agency cost more per credit than Pro (₹12.5–12.6 against ₹10.9): sell them as "seats plus a shared pool",
  not cheaper credits.

### What credits buy

| AI action | Standard | HD | Ultra |
|---|---:|---:|---:|
| AI design (3 options) / regenerate | 10 | 20 | 40 |
| Make editable (with a design) | +2 | +2 | +2 |
| Extra editable version | 6 | 6 | 6 |
| Background image / photo action (upscale, remove background, sky, remove object) | 5 | — | — |
| HD photo (stage a room, premium edit) | — | 10 | — |
| Listing kit (6 formats) | 20 | — | — |
| Text actions (Quick edit, Ask, rewrite, translate…) | free within the daily cap, every plan | | |

- Extra editable version rises from 5 to 6 credits (84% → 86% at Pro). "Premium design, 85 credits" is dropped; Ultra
  replaces it.

### Which tiers each plan can use

| | Free | Starter | Solo | Pro | Team / Agency |
|---|:-:|:-:|:-:|:-:|:-:|
| Standard design | ✓ | ✓ | ✓ | ✓ | ✓ |
| HD design | 1 trial | ✓ | ✓ | ✓ | ✓ |
| Ultra design | — | 1 trial a month | 3 trials a month | ✓ | ✓ |
| Make editable | ✓ | ✓ | ✓ | ✓ | ✓ |
| Photo actions | — | ✓ | ✓ | ✓ | ✓ |
| HD photo (staging) | — | — | ✓ | ✓ | ✓ |
| Listing kits | — | — | ✓ | ✓ | ✓ |
| Watermark-free export | — | ✓ | ✓ | ✓ | ✓ |

### Internal cost model (never shown to customers)

| Tier / action | Model today | Provider cost | Margin at Pro (₹10.9 per credit) |
|---|---|---:|---:|
| Standard design + editable (12 credits) | Ideogram V4 Default ×3 + Layerize | ~₹24 | 80% |
| HD design + editable (22) | Ideogram V4 Quality ×3 + Layerize | ~₹34 | 84% |
| Ultra design + editable (42) | Ideogram V4 Quality ×3 + Layerize (model to be chosen in M-PAY-07) | ~₹34 | 91% |
| Extra editable version (6) | Layerize | ₹7.65 | 86% |
| Background image / photo action (5) | V4 Default / photo tool | ~₹1–5.1 | 89%+ |
| HD photo (10) | to be chosen | ~₹11.4 | 87.5% |
| Listing kit (20) | V4 Default remix ×6 | ~₹31 | 84% |
| Free text action | small model (Gemini Flash / GPT-4o-mini class) | ~₹0.10 | covered by the plan |

Assumptions: $1 = ₹85; photo-tool, staging and Nano Banana prices are estimates; the ₹0.10 text cost needs the small-
model switch; the ₹24 design cost needs generation fixed at 3 images per design (done in US-PAY-119). Both are
M-PAY-06 scope. Moving Standard to V4 Turbo (~₹16) would restore ~85% at full use once it passes the poster test.

### Room to change models (the breathing window)

1. Customers are promised a tier and its credit cost; the model per tier is a server setting.
2. The server checks every tier against the plan; the browser no longer chooses the model.
3. The ledger records tier, model and provider cost on every call; margins are read weekly.
4. Alert thresholds, agreed in advance:

   | Alert | Response |
   |---|---|
   | Any tier above ₹2.30 per credit for a week (≈15% over the expected ₹2.00) | Swap the model |
   | Free actions above ₹0.15 each | Swap the text model |
   | Any plan below 80% margin at actual usage | Price review |

5. The pricing page says "Launch pricing"; the terms say models and credit costs may change with 30 days' notice, that
   credits already granted for a cycle are kept, and that we use third-party AI models.
6. **Launch order:** the ledger ships first; the plans above then launch as provisional launch prices, reviewed **once**
   at week 6 against the ledger (cost per credit by tier, free-action cost per user, allowance use, Free → paid
   conversion, which tier drives upgrades). Then one change.

### Market context (2026-12-08, third-party sources, approximate)

- Canva Pro India ~₹500 a month; Predis.ai $19–40; US real-estate tools (Xara, Tenably) $24–129.
- Freelancers in India ₹300–1,500 per static post; studios ₹1,500–6,000; retainers ₹15,000–35,000 a month.
- Virtual staging: human editors ~$24–30 a photo; AI tools ~$0.5–3.
- Buildographic is ₹109–150 a design: position against freelancers ("cheaper and faster than a freelancer, editable"),
  not against Canva.
- Against today's production plans the new plans are ~45% cheaper per month with ~50% fewer designs; price per design
  is flat to +15%. The pitch is a lower monthly price, editable designs without a separate cap, and quality tiers — not
  cheaper designs.

### Deferred

- One-off watermark removal (~₹149 per export) — needs a one-time Razorpay payment, same category as top-up packs.
- Nano Banana or V4 Turbo as the Standard model — only after the real-poster test, spike US-PAY-124 (M-PAY-07,
  before tiers go live).
- "Background image + canvas text" — generate only the background and draw headline, price and contact as canvas text
  from the layout JSON; poster text is exact on any model and make editable no longer needs layerize. Backlog B-26.
- Bria Ad Delayer as a second make-editable provider — trial behind `layer-extraction.service.ts` (backlog B-17).

---

## Milestones

| Milestone | Scope | Target | Status |
|-----------|-------|--------|:------:|
| [M-PAY-06-usage-ledger-fair-use](milestones/M-PAY-06-usage-ledger-fair-use.md) | Usage ledger (tier, model, provider cost) for every AI call; fair-use caps; free actions on a small model; generation fixed at 3 images per design on V4 Default; cost and margin monitoring with alerts; ADR-006. Prices unchanged. | — | ✅ Done ([#116](https://github.com/din-prajapati/infographic.io/pull/116)) |
| [M-PAY-07-credits-pricing-switch](milestones/M-PAY-07-credits-pricing-switch.md) | Plans, credits and seats in `PLAN_CONFIG`; tier credits in `shared/credits.ts`; server-side tier and trial checks; annual plans behind a feature flag; Razorpay plans; charge on success, refund on failure; balance in the UI; watermark on Free exports; pricing page; GST; retire Brokerage | — | ✅ Done ([#117](https://github.com/din-prajapati/infographic.io/pull/117)) |

---

## Stories in this Epic

| Order | Story ID | Title | Feature | Milestone | Size | Blocked By | Status | PR |
|:-----:|----------|-------|---------|-----------|:----:|------------|:------:|:--:|
| 1 | [US-PAY-117](stories/US-PAY-117/STORY.md) | Usage ledger for Assistant runs + ADR-006 | — | M-PAY-06 | M | — | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 1 | [US-PAY-119](stories/US-PAY-119/STORY.md) | Quality picker (Standard / HD / Ultra) routed on the server; Standard = V4 Default × 3 | — | M-PAY-06 | M | — | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 2 | [US-PAY-118](stories/US-PAY-118/STORY.md) | Generations and make editable into the ledger | — | M-PAY-06 | S | US-PAY-117, US-PAY-119 | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 2 | [US-PAY-120](stories/US-PAY-120/STORY.md) | Free AI actions on a small model, with token cost | — | M-PAY-06 | S | US-PAY-117 | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 2 | [US-PAY-121](stories/US-PAY-121/STORY.md) | Fair-use caps on free AI actions (server) | — | M-PAY-06 | M | US-PAY-117 | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 3 | [US-PAY-122](stories/US-PAY-122/STORY.md) | "Daily limit reached" in the preview bar, Ask card and panel | — | M-PAY-06 | S | US-PAY-121 | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 3 | [US-PAY-123](stories/US-PAY-123/STORY.md) | Cost and margin monitoring with alerts | — | M-PAY-06 | M | US-PAY-117, 118, 120 | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| — | [US-PAY-124](stories/US-PAY-124/STORY.md) | Spike — real-poster test of V4 Turbo and Nano Banana for Standard (Nano Banana Pro for Ultra) | — | M-PAY-07 (planned) | S | US-PAY-118 (for ledger costs; can start without) | 🔲 | — |
| 1 | [US-PAY-125](stories/US-PAY-125/STORY.md) | Plans v2 in PLAN_CONFIG — credits, prices, seats, Starter, Brokerage retired | — | M-PAY-07 | M | — | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 2 | [US-PAY-126](stories/US-PAY-126/STORY.md) | Credit balance — monthly grants per organization, short balance refused | — | M-PAY-07 | M | US-PAY-125 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 2 | [US-PAY-132](stories/US-PAY-132/STORY.md) | Watermark on Free exports | — | M-PAY-07 | S | US-PAY-125 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 2 | [US-PAY-130](stories/US-PAY-130/STORY.md) | Razorpay plans and checkout — GST, annual plans behind a flag | — | M-PAY-07 | M | US-PAY-125 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 3 | [US-PAY-127](stories/US-PAY-127/STORY.md) | Charge on success, refund on failure for every paid action | — | M-PAY-07 | M | US-PAY-126 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 3 | [US-PAY-128](stories/US-PAY-128/STORY.md) | Tier credit costs and server-side plan checks with HD trials | — | M-PAY-07 | M | US-PAY-126 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 4 | [US-PAY-129](stories/US-PAY-129/STORY.md) | Credits in the UI — "N credits left · ≈ M designs", out of credits | — | M-PAY-07 | S | US-PAY-126 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 4 | [US-PAY-131](stories/US-PAY-131/STORY.md) | Pricing page v2 — six plans, ≈ N designs, +18% GST, launch pricing | — | M-PAY-07 | S | US-PAY-125, 130 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |

## Story Dependency DAG

```mermaid
flowchart LR
  subgraph M["M-PAY-06 — Usage ledger & fair use"]
    US117["US-PAY-117\nUsage ledger + ADR-006"]:::done
    US119["US-PAY-119\nQuality picker"]:::done
    US118["US-PAY-118\nGenerations into ledger"]:::done
    US120["US-PAY-120\nSmall model + token cost"]:::done
    US121["US-PAY-121\nFair-use caps (server)"]:::done
    US122["US-PAY-122\nDaily-limit UI"]:::done
    US123["US-PAY-123\nCost monitoring + alerts"]:::done
  end

  US117 --> US118
  US119 --> US118
  US117 --> US120
  US117 --> US121
  US121 --> US122
  US118 --> US123
  US120 --> US123

  classDef ready    fill:#1e3a5f,stroke:#2563eb,color:#eff6ff;
  classDef blocked  fill:#3b2a0b,stroke:#a16207,color:#fef9c3;
  classDef done     fill:#0b3b2e,stroke:#14532d,color:#ecfdf5;
```

---

## Files touched (inventory)

> Expected areas; confirmed as stories land.

| File / Module | Owner Story | Layer | Status |
|---------------|-------------|-------|:------:|
| `api/prisma/schema.prisma` (usage ledger model or `UsageRecord` / `AssistantRun` extension, migration) | M-PAY-06 | db | 🔲 |
| `api/src/modules/assistant/assistant.service.ts`, `assistant-llm.service.ts` (record cost, enforce fair use, small model for free actions) | M-PAY-06 | backend | 🔲 |
| `api/src/modules/infographics/services/*`, `api/src/modules/ai-generation/services/*` (generations into the ledger) | M-PAY-06 | backend | 🔲 |
| `api/src/config/ai-models.config.ts`, `api/src/config/image-generation.config.ts` (provider rates, tier → model, 3 images per design) | M-PAY-06 | backend | 🔲 |
| `shared/credits.ts`, `shared/assistant.ts` (fair-use constants; tier credits in M-PAY-07) | M-PAY-06 / 07 | shared | 🔲 |
| `client/src/components/editor/v3/assistant/**` (daily-limit state in preview bar, Ask card, panel) | M-PAY-06 | frontend | 🔲 |
| `shared/schema.ts` `PLAN_CONFIG`, `api/src/modules/payments/**`, `api/src/modules/infographics/dto/generate-from-chat.dto.ts` (server-side tier check), export watermark, `client/src/pages/PricingPage.tsx` | M-PAY-07 | full stack | 🔲 |

---

## Architecture Notes (inline)

- **Entry points:** `POST /api/v1/assistant/runs` (Assistant, Quick edit, Ask — surface `panel` | `quick-edit` | `ask`),
  `POST /assistant/runs/local` (browser presets, free), the AI design generation endpoints in the `infographics` and
  `ai-generation` modules, and make editable (`layer-extraction.service.ts`).
- **What exists to build on:** `AssistantRun` rows record user, organization, design, surface, action, element, outcome,
  `credits`, latency and `idempotencyKey` for every Assistant run; `UsageRecord` records `aiModel`, `costUsd` and
  `creditsUsed` per generation; `shared/credits.ts` holds the cost table; `useAssistantQuota` reads the monthly
  allowance; `UsageLimitService` enforces design counts per organization; text-model routing by plan already exists
  (`GEMINI_TIERS`).
- **Missing today:** provider cost and model on Assistant calls, quality tier on any call, a `listing_id` (Property) on
  calls, one ledger covering both generations and Assistant runs, fair-use enforcement, server-side tier checks, and an
  append-only ledger a balance can be derived from.
- **Patterns to follow:** append-only rows, idempotent on the client's key; ids and amounts only in rows and logs;
  credit costs read from `shared/credits.ts`; provider rates and tier → model mapping server-side only; Prisma via
  `import { prisma } from '../../database/prisma.client'`.
- **Decision record:** ADR-006 for the ledger, charging and tier rules, written with the first story.

For the visual diagram see [ARCHITECTURE.mmd](./ARCHITECTURE.mmd).
For environment variables see [ENV.yaml](./ENV.yaml).

---

## Out of Scope (Epic Level)

- Credit top-up packs and one-off watermark removal (one-time payments)
- Global USD pricing via Stripe (own milestone)
- API / Enterprise metered billing
- Founding / promo pricing (EPIC-PAY-05 M-PAY-05, on hold)
- Building the paid features themselves: photo actions, staging, listing kits, HD / Ultra rendering pipelines (their own
  epics); this epic prices and meters them
- Replacing Ideogram (Nano Banana, Bria) — deferred until make editable is tested
- Rewriting the research document (a document task, not code)

---

## Definition of Done (Epic)

- [ ] All milestones closed
- [ ] All stories have PR merged and STORY.md status = ✅ Done
- [ ] Verified on staging environment
- [ ] All verification gates pass (see PROJECT_CONTEXT.yaml.gates)
- [ ] PHASE_TRACKER.md updated
- [ ] AGILE_INDEX.md epic row updated to ✅ Done

---

## Implementation Update (log)

### 2026-12-10 — hotfix: the missing database migration
- M-PAY-06 and M-PAY-07 changed `schema.prisma` without a migration file, assuming deploy runs `prisma db push`.
  It runs `prisma migrate deploy` (Railway `preDeployCommand: npm run db:deploy`), so staging got the code but not the
  `UsageLedger` / `CreditEntry` tables, the STARTER value or the GST columns — the credit check before every AI
  design would fail there. Migration `20261210000000_credits_and_usage_ledger` adds them (additive, re-runnable);
  verified locally with `prisma migrate deploy` on Postgres 16 — every migration applies, no drift from the schema,
  a second run changes nothing.

### 2026-12-10 — M-PAY-06 and M-PAY-07 merged to `main`
- **M-PAY-06** (usage ledger, quality tiers, fair use, cost monitoring) merged in [#116](https://github.com/din-prajapati/infographic.io/pull/116); **M-PAY-07** (credits, plans
  v2, charging, HD by plan, GST checkout, pricing page v2, watermark) merged in [#117](https://github.com/din-prajapati/infographic.io/pull/117), both by rebase-and-merge.
- **Open:** spike US-PAY-124 (Ultra's model); owner setup before selling the new plans (HUMAN_TASKS #10 — ten
  GST-inclusive Razorpay Plans, `RAZORPAY_PLAN_V2_…`, `BUSINESS_GSTIN`, `OPS_ADMIN_USER_IDS`); ADR-006 acceptance;
  staging walkthrough. API and Brokerage plans are a future phase.

### 2026-12-10 — US-PAY-131 done (squash-merged from `feat/pay/us-pay-131-pricing-page`)
- **Story:** the pricing page shows Free, Starter, Solo, Pro, Team, Agency (Brokerage gone) with price "+18% GST",
  credits and "≈ N designs", seats (Team / Agency "seats + shared pool"), free AI actions a day, quality tiers (Ultra
  hidden while off), watermark-free export and the make-editable cost — all from one `planCardFacts()` that the
  comparison table also reads. "Launch pricing" label and terms line; FAQ answers in credits; annual toggle only
  when the server enables it.
- **Gates:** typecheck; 1,562 backend + 1,550 client unit tests; pricing-v2 e2e 7/7 (375 / 1440 px, light and dark).

### 2026-12-09 — US-PAY-130 done (squash-merged from `feat/pay/us-pay-130-annual-gst`)
- **Story:** checkout for Starter / Solo / Pro / Team / Agency reads only the v2 Razorpay plan ids
  (`RAZORPAY_PLAN_V2_<TIER>_<MONTHLY|ANNUAL>`); a missing id answers 503 `plan_not_configured` and never falls back to
  an old-price plan (plan changes use the same strict lookup). The charge is the price + 18% GST in integer paise
  (₹1,499 → 176,882); subscription and payment rows keep base, GST and total (new nullable columns). The webhook
  compares against the GST-inclusive total. Receipts and Settings → Billing show price, GST 18%, total and
  `BUSINESS_GSTIN`. Annual checkout sells only with `ANNUAL_PLANS_ENABLED=true` (400 `annual_unavailable` otherwise;
  the pricing toggle hides).
- **Owner:** HUMAN_TASKS #10 — create the ten GST-inclusive Plan objects and set the env vars. The plan-price audit
  scripts still compare against prices without GST and the old env names; they need a follow-up.
- **Gates:** typecheck; 1,562 backend + 1,543 client unit tests; annual-toggle e2e 3/3.

### 2026-12-09 — US-PAY-129 done (squash-merged from `feat/pay/us-pay-129-credits-ui`)
- **Story:** the editor reads GET /usage/credits (`useCredits`): the panel says "N credits left · ≈ M designs"; paid
  confirms say "Uses 10 · 240 left"; a short balance or a 402 reads "Out of credits · refills on <date> · See plans" in
  the preview bar, Ask card, batch confirm and panel, while free actions keep working. Paid Assistant runs are now
  refused with 402 `out_of_credits` before any model call. Settings → Usage shows one credits meter (used of granted,
  left in designs) and the refill date from the organization's cycle.
- **Gates:** typecheck; 1,550 backend + 1,543 client unit tests; targeted mocked e2e 25/26 — the failing
  settings-dialog "Escape … close and reopen" test also fails on the base branch (1 in 3), so it is pre-existing.

### 2026-12-09 — US-PAY-128 done (squash-merged from `feat/pay/us-pay-128-tier-costs`)
- **Story:** tier prices (AI design / regenerate Standard 10 · HD 20 · Ultra 40; HD photo 10; premium design
  removed). Standard and HD on sale, Ultra off (`ULTRA_ENABLED`). The server checks the plan per tier: HD from
  Starter, Ultra from Pro; Free gets 1 HD trial per account, Starter 1 and Solo 3 Ultra trials a month; otherwise 403
  `tier_not_in_plan` before any provider call. A trial is a 0-credit `trial` entry written once the design exists;
  the design is still charged its tier's credits. `GET /usage/quality` feeds the create-bar picker (cost, trials
  left, "Starter plan" when locked).
- **Note:** API plans (API_STARTER / GROWTH / ENTERPRISE) are not in the HD list; say if they should be.
- **Gates:** typecheck; 1,548 backend + 1,534 client unit tests; mocked e2e 353/355 — the two failures (v3 colour
  paints picker, settings dialog Escape) are outside this story and passed on a re-run alone (load-sensitive).

### 2026-12-09 — US-PAY-132 done (squash-merged from `feat/pay/us-pay-132-watermark`)
- **Story:** "Made with Buildographic" (bottom-right, 40%) on Free exports; none on paid plans; the plan comes from the
  server quota response and an unknown plan watermarks; the export review preview shows the same watermark.
- **Review fixes:** design thumbnails (My Designs) are never watermarked; the legacy editor's export passes the plan.
- **Open:** TC-PAY-132-03 (downloaded PNG matches preview) is a manual check on staging.

### 2026-12-09 — US-PAY-127 done (squash-merged from `feat/pay/us-pay-127-charge-refund`)
- **Story:** one `charge` credit entry per successful AI design, regenerate, make editable (2; each further editable
  version 6; cached versions free) and paid Assistant run, linked to its ledger row and idempotent on the action key;
  failed or aborted actions are never charged; `refund()` for a charge written early; `credit_charge_failed` logged
  with ids only. Regenerate now makes 3 images on the original design's tier. Editable versions are checked against
  credits instead of the old design count.
- **Gates:** typecheck; 1,536 backend + 1,511 client unit tests.

### 2026-12-09 — US-PAY-126 done (squash-merged from `feat/pay/us-pay-126-credit-balance`)
- **Story:** `CreditEntry` table (one pool per organization, append-only, signed credits); `CreditsService` with
  the billing-month cycle (annual plans refill monthly; Free on the IST month), a lazy idempotent grant, an upgrade
  top-up with no claw-back, and grants after payment webhooks. Generate and regenerate refuse a short balance with
  402 `out_of_credits` before any provider call and hold an in-flight reservation. `GET /usage/credits`; the old
  quota endpoint now reads credits (designs = credits ÷ 10).
- **Not yet:** nothing is charged until US-PAY-127, so balances stay full; the reservation is in memory (single API
  process, same as fair use).
- **Gates:** typecheck; 1,515 backend + 1,511 client unit tests.

### 2026-12-09 — M-PAY-07 cards written; US-PAY-125 done (milestone branch)
- **Cards:** US-PAY-125 to 132 (credit pool per organization in a `CreditEntry` table; Standard + HD launch, Ultra
  after spike US-PAY-124; GST charged with `BUSINESS_GSTIN`).
- **US-PAY-125:** the v2 plans in `PLAN_CONFIG` (credits, prices, seats, Starter), Brokerage retired; Prisma
  `PlanTier` gains STARTER (additive).

### 2026-12-08 — US-PAY-122 done; M-PAY-06 complete on the branch, milestone PR opened
- **Story:** the daily-limit message in the Quick edit preview bar, Ask card (incl. Run N asks footer) and Assistant
  panel; burst message; limit read at editor load and cleared at reset. Review fixed a server-side gap (the global
  error filter dropped `resetsAt`), disabled the remaining free AI entry points, and rewrote the e2e spec.
- **Gates on the combined branch:** typecheck; 1,473 backend + 1,511 client unit tests; mocked e2e 42/42.

### 2026-12-08 — US-PAY-123 done (squash-merged from `feat/pay/us-pay-123-cost-monitoring`)
- **Story:** admin-only `GET /usage/costs` (day / tier / action / plan; database-side aggregation; INR via
  `USD_INR_RATE`; margin per plan = plan price × active paying orgs, pro-rated) and a daily alert job (03:43 PT) for
  tier cost per credit > ₹2.30, free-action cost > ₹0.15 and plan margin < 80% (warn log + Sentry). New env vars
  `OPS_ADMIN_USER_IDS`, `USD_INR_RATE` (ENV.yaml, `.env.example`). Revenue uses today's org plans, not history.

### 2026-12-08 — US-PAY-121 done (squash-merged from `feat/pay/us-pay-121-fair-use`)
- **Story:** server-side fair-use caps on free AI actions (5 Free / 20 paid per user a day, IST reset, 20 a minute per
  user), `GET /assistant/fair-use`, per-IP throttle on `/runs` relaxed to a 60/min backstop. In-flight and burst
  counts live in process memory (fine for one API process). US-PAY-122 and US-PAY-123 run in parallel on their own
  story branches.

### 2026-12-08 — US-PAY-120 done (milestone branch); prompt-log hotfix
- **Story:** every plan's free AI actions run on Gemini 2.5 Flash (GPT-4o mini fallback); each run's ledger row
  carries real token counts and tokens × rates; photo-adjust's vision call is now metered.
- **Files touched:** `api/src/modules/assistant/{assistant-llm.service,assistant.service}.ts`,
  `api/src/modules/assistant/actions/photo-adjust.action.ts`, `api/src/config/ai-models.config.ts`, tests.
- **Hotfix:** `hotfix/ai/no-prompt-text-in-logs` (from `main`, not merged yet) stops five log lines printing prompt
  text, generated headlines or removed copy; cherry-picked onto the milestone branch.

### 2026-12-08 — US-PAY-118 done (milestone branch)
- **Story:** generations (orchestrator and queue paths), regenerates and make editable write ledger rows with tier,
  model, cost and outcome; failures record what was already spent.
- **Files touched:** `api/src/modules/ai-generation/services/{ai-orchestrator.service,infographic.processor}.ts`,
  `api/src/modules/infographics/services/generations.service.ts`, `api/tests/ai-generation/usage-ledger-generation.spec.ts`.
- **Notes:** regenerate makes 1 image, not 3 (no `variations` passed) — a billing and quality follow-up for M-PAY-07;
  the prompt-text log line in `generations.controller.ts` is still open. Also set up: spike US-PAY-124 and backlog B-26.

### 2026-12-08 — Standard stays on Ideogram V4 Default; margin floor ~80% at full use
- **Decision (product owner):** keep Standard on V4 Default so poster text quality at launch matches production
  (a 2026-07-03 experiment found V4 Turbo text weaker). Accept about 80% margin at full use (about 90% typical) rather
  than cut designs by a third. V4 Turbo and Nano Banana get a 10–20 real-poster test (text, and make editable on their
  images) before Standard moves; the "background image + canvas text" architecture is a candidate epic that removes
  the text risk and the layerize cost on any model. Price check 2026-12-08: Nano Banana ~$0.039 / image, Nano Banana
  Pro $0.134, GPT-image high ~$0.17 (third-party sources).
- **Changed:** `api/src/config/quality-tiers.config.ts` (Standard `ideogram-4`, HD and Ultra `ideogram-4-quality`),
  its test, the plan table's cost and margin columns, the internal cost table, and the tier alert threshold
  (₹1.50 → ₹2.30 per credit).

### 2026-12-08 — US-PAY-117 and US-PAY-119 done (milestone branch)
- **Stories:** US-PAY-117 (usage ledger for Assistant runs and local presets, ADR-006 Proposed); US-PAY-119 (quality
  tiers decide the model on the server; Standard = Ideogram V4 Default ×3; picker hidden while only Standard exists).
- **Files touched:** `api/prisma/schema.prisma`, `api/src/modules/usage/**`, `api/src/app.module.ts`,
  `api/src/modules/assistant/{assistant,assistant-llm,assistant-conversations}.service.ts`, `shared/quality.ts`,
  `api/src/config/quality-tiers.config.ts`, `api/src/modules/infographics/{dto/generate-from-chat.dto,services/generations.service}.ts`,
  `client/src/lib/{aiGenerationSettings,api}.ts`, `client/src/components/ai-chat/{AIChatIconBar,AIChatInputField,AIChatBox}.tsx`,
  `client/src/components/editor/legacy/RightSidebar.tsx`, tests, `docs/agile/decisions/ADR-006-usage-ledger-and-charging.md`.
- **Gates:** Gate 1 green; mocked assistant / quick-edit / Ask e2e 40/40.
- **Notes:** photo-adjust's vision call is not yet metered (US-PAY-120). Standard first shipped on V4 Turbo in the
  branch, then moved back to V4 Default the same day (see the next entry).

### 2026-12-08 — Pricing decisions final
- **Notes:** Third pricing revision closed. 85% floor at full use; Standard / HD / Ultra tiers with provider names
  hidden; Standard on Ideogram V4 Turbo; Ultra gated with trials; Free 30 credits with watermark; extra editable 6
  credits; GST added at checkout; annual plans behind a feature flag; Brokerage retired; ledger first, provisional
  launch prices reviewed at week 6. All four previously open decisions closed; M-PAY-07 unblocked. M-PAY-06 gains the
  small-model switch for free actions and fixing generation at 3 images on V4 Turbo, because the margins depend on both.

### 2026-12-07 — Epic created
- **Notes:** EPIC-PAY-06 and M-PAY-06 created from the pricing review of research section 7 (v5).

---

*Epic created: 2026-12-07 | Last updated: 2026-12-08*
