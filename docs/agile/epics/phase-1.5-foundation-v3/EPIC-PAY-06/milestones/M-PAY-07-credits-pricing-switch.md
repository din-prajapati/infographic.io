---
title: M-PAY-07-credits-pricing-switch — Credits pricing switch
type: milestone
tags: [orion, milestone, phase-1.5, pay, credits, pricing, razorpay, quality-tiers]
updated: 2026-12-09
---

# M-PAY-07-credits-pricing-switch — Credits pricing switch

> **Epic:** [EPIC-PAY-06](../EPIC.md)
> **Status:** ✅ Done — merged to `main` in [#117](https://github.com/din-prajapati/infographic.io/pull/117) on 2026-12-10 (rebase-and-merge); owner setup in HUMAN_TASKS #10
> **Target date:** — (set when the stories are sized)
> **Milestone branch:** `feat/pay/m-07-credits-pricing-switch` (stacked on `feat/pay/m-06-usage-ledger-fair-use`, PR #116)

---

## Goal

Customers buy and spend **credits**: the agreed plans (Free 30 · Starter 100 · Solo 250 · Pro 550 · Team 950 shared /
5 seats · Agency 2,000 shared / 10 seats) replace "AI designs per month"; a paid action charges credits only when it
succeeds and refunds on failure; the balance the UI shows matches the server; quality tiers (Standard / HD / Ultra) are
priced and plan-checked on the server; Free exports carry a watermark; the pricing page sells the new plans as "Launch
pricing", reviewed once at week 6 against M-PAY-06's ledger.

---

## Stories in this Milestone

> Candidate scope, to be confirmed and refined into story cards (from US-PAY-125). See EPIC-PAY-06 "Decisions taken".
>
> - **Plans v2 in `PLAN_CONFIG`** — credits, prices, annual prices, seats; new Starter tier; Brokerage retired (not
>   sellable, existing rows mapped); daily caps per plan unchanged (5 Free / 20 paid).
> - **Credit balance** — monthly grants per billing cycle (no rollover; annual plans monthly), shared per organization,
>   balance derived from append-only credit entries; paid actions refused with a clear code when the balance is short;
>   replaces the "AI designs per month" quota in `UsageLimitService`.
> - **Charge on success, refund on failure** — AI design / regenerate / make editable / extra editable / background /
>   paid Assistant actions charge their tier's credits once, idempotently; regenerate makes 3 images like a new design.
> - **Tier credit costs and server-side tier checks** — `shared/credits.ts` tier table (10 / 20 / 40, make editable 2,
>   extra editable 6, premium design dropped); HD / Ultra allowed by plan with monthly trials; the quality picker shown.
> - **Credits in the UI** — "N credits left · ≈ M designs" replaces "N of M AI designs left"; balance in the paid
>   confirm, Assistant panel and Usage page; out-of-credits state.
> - **Razorpay plans and checkout** — new plan ids per tier and interval (owner dashboard task), GST at checkout, annual
>   plans behind a feature flag.
> - **Pricing page v2** — the six plans, "≈ N designs", tier and feature matrix, "+18% GST", "Launch pricing" and the
>   terms note.
> - **Watermark on Free exports** — removed on every paid plan.

| Order | Story | Title | Size | Blocked By | Status | PR |
|:-----:|-------|-------|:----:|------------|:------:|:--:|
| 1 | [US-PAY-125](../stories/US-PAY-125/STORY.md) | Plans v2 in PLAN_CONFIG — credits, prices, seats, Starter, Brokerage retired | M | — | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 2 | [US-PAY-126](../stories/US-PAY-126/STORY.md) | Credit balance — monthly grants per organization, short balance refused | M | US-PAY-125 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 2 | [US-PAY-132](../stories/US-PAY-132/STORY.md) | Watermark on Free exports | S | US-PAY-125 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 2 | [US-PAY-130](../stories/US-PAY-130/STORY.md) | Razorpay plans and checkout — GST, annual plans behind a flag | M | US-PAY-125 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 3 | [US-PAY-127](../stories/US-PAY-127/STORY.md) | Charge on success, refund on failure for every paid action | M | US-PAY-126 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 3 | [US-PAY-128](../stories/US-PAY-128/STORY.md) | Tier credit costs and server-side plan checks with HD trials | M | US-PAY-126 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 4 | [US-PAY-129](../stories/US-PAY-129/STORY.md) | Credits in the UI — "N credits left · ≈ M designs", out of credits | S | US-PAY-126 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |
| 4 | [US-PAY-131](../stories/US-PAY-131/STORY.md) | Pricing page v2 — six plans, ≈ N designs, +18% GST, launch pricing | S | US-PAY-125, US-PAY-130 | ✅ Done | [#117](https://github.com/din-prajapati/infographic.io/pull/117) |

> **Decided with the split (2026-12-09):** one credit pool per organization (Team / Agency seats share it) in a new
> append-only `CreditEntry` table — the usage ledger stays the record of provider cost; Standard and HD launch, Ultra
> stays off until spike US-PAY-124 picks its model (HD and Ultra both render on V4 Quality today); the business is
> GST-registered, so checkout charges price + 18% with the GSTIN (env `BUSINESS_GSTIN`) on receipts.

---

## Acceptance (Milestone Done When…)

- [x] `PLAN_CONFIG` holds the agreed plans (credits, prices, annual prices, seats); Starter exists; Brokerage is not sellable
- [x] Each organization's credit balance is granted per billing cycle and derived from append-only entries; no rollover
- [x] A paid action charges its credits once on success and nothing on failure; a short balance refuses it before any provider call
- [x] HD / Ultra are allowed only by plan (with trials) and priced from `shared/credits.ts`; the browser still never picks a model
- [x] The UI shows "N credits left · ≈ M designs" and the out-of-credits state; it matches the server balance
- [x] New Razorpay plans checkout with GST; annual plans hidden behind a feature flag
- [x] The pricing page shows the six plans as launch pricing; Free exports are watermarked, paid exports are not
- [x] All stories ✅ Done; Gate 1, payments unit tests and the assistant / pricing / export e2e pass
  (2026-12-10: Gate 1 1,562 + 1,550; full mocked e2e 364/365 on the combined branch — the one failure, settings-dialog
  "Escape … close and reopen", also fails on the base branch and is not from this milestone)

---

## Notes / Blockers

- **Builds on M-PAY-06** (PR #116, in review): the ledger, quality tiers and fair use. This branch is stacked on it.
- **Owner tasks:** create the new Razorpay Plan objects (Plan prices are immutable) and add their ids to env; confirm GST
  registration before GST is charged.
- **API / Brokerage plans are a future phase** (2026-12-10): no HD or credit decisions for them here.
- **Price review:** re-check launch prices around week 6 from the cost dashboard (`GET /usage/costs`).
- **Spike US-PAY-124** decides Ultra's model (and whether Standard can move off V4 Default). Until then HD and Ultra
  both render on V4 Quality.
- No existing subscribers, so no migration or grandfathering.

---

*Milestone created: 2026-12-09*
