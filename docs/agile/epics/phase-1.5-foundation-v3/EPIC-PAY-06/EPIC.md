---
title: EPIC-PAY-06 — Credits & Usage Metering
type: epic
tags: [orion, pay, credits, billing, usage-ledger, fair-use]
updated: 2026-12-07
---

# EPIC-PAY-06 — Credits & Usage Metering

> **Phase:** Phase 1.5 — Property Foundation & V3 Editor (billing foundation for paid AI actions)
> **Status:** 🔲 Not Started — epic and first milestone created 2026-12-07; story cards to be written and refined
> **Linear Project:** —
> **Target date:** — (set when the M-PAY-06 story cards are sized)
> **Owner:** Dinesh
> **Source:** research "real-estate-ai-workflow-and-economics", section 7 "Strategic SaaS Pricing & Profit Margin
> Analysis (Revised, v5)" (not in the repo), and the pricing decisions recorded in
> [M-EDIT-12](../EPIC-EDIT-04/milestones/M-EDIT-12-assistant-quick-edit-v2.md) and US-EDIT-058 / 059 / 061.

---

## Goal

**Outcome:** Credits become the only thing Buildographic bills. Every AI call is recorded with its real cost, free AI
actions are protected by a fair-use cap, and paid actions charge credits from one monthly allowance.

**Why now:** The editor already quotes credit costs before paid actions (US-EDIT-058) and records every Assistant run
(including Asks, US-EDIT-059), but nothing is charged, the server still counts "AI designs", and free actions have no
limit. Paid photo actions (image milestone) and the v5 prices both need a working meter first.

**Success metric:** Every AI call, free or paid, appears in the usage ledger with its provider cost; free actions stop at
the fair-use cap with a clear message; after M-PAY-07, a paid action deducts credits on success and refunds on failure,
and the balance the UI shows matches the ledger.

---

## Root Cause / Pre-Story Analysis

- **Observed problem:** Three meters disagree. `PLAN_CONFIG` counts AI designs per month plus a separate
  `editableLimit`; `shared/credits.ts` prices actions in credits; the research's v5 plan sells credit allowances at new
  prices. Free AI actions (Quick edit, Ask, panel wording) are unlimited and unmetered.
- **Underlying cause:** Billing was built around one product (AI posters), before the editor's AI actions existed. There
  is no usage ledger, so actual cost per plan is unknown and margins in the research are estimates.
- **Constraints we must respect:**
  - `shared/credits.ts` is the only place credit costs live (US-EDIT-058).
  - Razorpay Plan objects cannot change price; new prices need new Plan objects (a dashboard task for the owner).
  - Ledger rows hold ids, amounts, costs and outcomes only — never prompt text, listing facts or element text
    (same rule as `AssistantRun`; security and observability rules in `CLAUDE.md`).
  - Usage limits are per organization today (`org.monthlyLimit`); fair-use caps are per user.
- **What success looks like:** One number for customers ("credits left"), one ledger the team can trust for margins, and
  no free-action path that can cost more than the plan earns.

---

## Decisions already taken (2026-12-04 → 2026-12-07)

- Credits are the only billing meter. No listing quota, no asset generation limit, no separate editable-version cap.
- Credit costs (provisional until 4–6 weeks of ledger data): AI design 10 · regenerate 10 · first "make editable" per
  design 0 · extra editable version 5 · background image 5 · photo pixel action (upscale, remove background, sky,
  remove object, stage a room) 5 · listing kit 20 · premium design 85.
- Free within fair use: Assistant text actions and Quick edits (shorter, translate, fit to box, brighten, re-centre,
  colours, layout). Paid, with one confirm: actions that create or change pixels.
- Credits reset each billing cycle and **do not roll over**; annual plans get credits monthly.
- Charge only on success; a failed or aborted action charges nothing.
- Fair use: 10 free AI actions a day on Free, 50 a day per user on paid plans, plus a burst limit of 20 a minute. Local
  browser actions (Bolder, Lighter, Fit to box, Brighten, Warmer tone) are not counted.
- v5 plans: Free ₹0 / 30 credits · Starter ₹999 / 120 · Solo ₹2,999 / 400 · Pro ₹5,999 / 1,000; Team 2,200 and Agency
  4,800 on hold until ledger data; API/Enterprise metered, on request.
- **Brokerage is on hold** (not shown on the production pricing page) and gets no credit allowance.
- No existing subscribers, so no migration or grandfathering work.
- Pricing pages advertise "≈ N AI designs" until kits ship and the ledger confirms a listings estimate.

## Decisions still open (needed before M-PAY-07's story cards)

1. **GST:** add 18% at checkout, or show GST-inclusive prices? No GST handling exists in the code today.
2. **Free plan editable:** first "make editable" free on every design (v5), or keep the single lifetime trial
   (US-LAUNCH-015)?
3. **Team and Agency while on hold:** hide them ("Contact us"), or keep selling them at the old design-based prices?
4. **Launch order:** ledger first, then v5 as launch prices reviewed at 6 weeks (recommended), or wait for 4–6 weeks
   of ledger data before switching?

Global USD pricing needs Stripe (`STRIPE_ENABLED=false` by default) and is proposed as its own milestone, outside this
epic, unless decided otherwise.

---

## Milestones

| Milestone | Scope | Target | Status |
|-----------|-------|--------|:------:|
| [M-PAY-06-usage-ledger-fair-use](milestones/M-PAY-06-usage-ledger-fair-use.md) | Usage ledger for every AI call (free and paid) with provider cost; fair-use caps; cost monitoring. Prices unchanged. | — | 🔲 |
| M-PAY-07-credits-pricing-switch *(planned, not created)* | Switch `PLAN_CONFIG` to v5 credits; Starter tier; Razorpay plans; charge on success and refund on failure; balance in the UI; editable through credits; pricing page; GST | — | 🔲 Needs decisions 1–4 |

---

## Stories in this Epic

> Story cards are not written yet. They will be refined in a separate session and added here and to the milestone
> with `/new-story`.

| Order | Story ID | Title | Feature | Milestone | Size | Blocked By | Status | PR |
|:-----:|----------|-------|---------|-----------|:----:|------------|:------:|:--:|
| — | — | *to be written* | — | M-PAY-06 | — | — | — | — |

---

## Files touched (inventory)

> Expected areas; confirmed as stories land.

| File / Module | Owner Story | Layer | Status |
|---------------|-------------|-------|:------:|
| `api/prisma/schema.prisma` (usage ledger model, migration) | M-PAY-06 | db | 🔲 |
| `api/src/modules/assistant/assistant.service.ts` (record provider cost, enforce fair use) | M-PAY-06 | backend | 🔲 |
| `api/src/modules/infographics/services/*` (AI design generations into the ledger) | M-PAY-06 | backend | 🔲 |
| `shared/credits.ts`, `shared/assistant.ts` (cost table, fair-use constants) | M-PAY-06 | shared | 🔲 |
| `client/src/components/editor/v3/assistant/**` (daily-limit state in preview bar, Ask card, panel) | M-PAY-06 | frontend | 🔲 |
| `shared/schema.ts` `PLAN_CONFIG`, `api/src/modules/payments/**`, `client/src/pages/PricingPage.tsx` | M-PAY-07 | full stack | 🔲 |

---

## Architecture Notes (inline)

- **Entry points:** `POST /api/v1/assistant/runs` (Assistant, Quick edit, Ask — surface `panel` | `quick-edit` | `ask`),
  `POST /assistant/runs/local` (browser presets, free), the AI design generation endpoints in the `infographics` and
  `ai-generation` modules.
- **What exists to build on:** `AssistantRun` rows already record user, organization, design, surface, action, element,
  outcome, `credits` and latency for every Assistant run; `shared/credits.ts` holds the cost table;
  `useAssistantQuota` reads the monthly allowance; `UsageLimitService` enforces design counts per organization.
- **Missing today:** provider cost per call, a `listing_id` (Property) on calls, AI design generations in the same
  record, any fair-use enforcement, and an append-only ledger a balance can be derived from.
- **Patterns to follow:** append-only rows, idempotent on the client's key; ids and amounts only in rows and logs;
  costs read from `shared/credits.ts`; Prisma via `import { prisma } from '../../database/prisma.client'`.
- **Decision record:** a new ADR (ADR-006 proposed) for the ledger and charging rules, written with the first story.

For the visual diagram see [ARCHITECTURE.mmd](./ARCHITECTURE.mmd).
For environment variables see [ENV.yaml](./ENV.yaml).

---

## Out of Scope (Epic Level)

- Credit top-up packs and their checkout
- Global USD pricing via Stripe (own milestone)
- API / Enterprise metered billing
- Team and Agency plan launch (on hold until ledger data)
- Brokerage tier (on hold)
- Founding / promo pricing (EPIC-PAY-05 M-PAY-05, on hold)
- Building the paid features themselves: photo pixel actions, listing kits, premium designs (their own epics)
- Rewriting sections 5–6 of the research document (a document task, not code)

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

### 2026-12-07 — Epic created
- **Notes:** EPIC-PAY-06 and M-PAY-06 created from the pricing review of research section 7 (v5). Story cards are to be
  written in a separate session. Decisions still open for M-PAY-07 are listed above.

---

*Epic created: 2026-12-07 | Last updated: 2026-12-07*
