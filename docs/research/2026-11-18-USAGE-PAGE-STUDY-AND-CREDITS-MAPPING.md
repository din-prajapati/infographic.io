---
title: "Usage page study (claude.ai) → Buildographic Usage tab and usage-based credits"
type: research
date: 2026-11-18
source: "Live inspection of claude.ai Settings → Usage via Claude in Chrome (desktop, dark theme); Buildographic code in the v3-slice worktree"
status: "study + proposal — credits are NOT scoped or priced"
---

# Usage page study → Buildographic mapping and future usage-based credits

**Bottom line.** claude.ai's Usage page does three jobs:
1. It answers "how much do I have left, and when does it refill?" in the first screenful.
2. It predicts trouble before it happens ("At this pace you'll run out Friday night").
3. It offers a way to keep working past the limit: usage credits with a spend cap.

Buildographic's simplified Usage tab already does job 1. Job 2 can be built today from data we already store. Job 3 needs a credit ledger that does not exist yet. That is the only new backend piece, and it is the one that needs pricing evidence before anyone builds it.

Nothing in §4 has been priced. Per the standing rule on direction churn, the numbers should come from agent evidence, not from this document.

---

## 1. What the claude.ai Usage page contains (top → bottom)

| # | Block | What it shows | Controls | Notes |
|---|---|---|---|---|
| 1 | **Forecast banner** | "Heads up. At this pace you'll run out *Friday night*, before this week's reset." | **Upgrade plan** (primary, light) · **Buy usage credits · Up to 30% off** (secondary) | Only appears when the projection crosses the reset. Turns a meter into a decision. |
| 2 | **Limit meters** | *Current session* (resets at 8:10 PM) · *Weekly limit · All models* (resets Sun 6:30 AM) | — | Row = title + muted reset time on the left, 8 px pill bar (≈408 px) in the middle, "**39% used**" on the right. Bar fill `rgb(37,125,224)`, track the same blue at 12% alpha. `role=progressbar` with value/max. |
| 3 | **Limit resets** | "Full reset ⓘ — Expires Dec 11" | **Reset for free** | Tooltip: "Refills your 5-hour and weekly limits." A one-off promotional refill with an expiry. |
| 4 | **Where you use Claude** | "Share of your requests this week" as a bar per weekday, then one share bar per product (Claude Code 89%, Cowork 11%) | Segmented **By product / By device**; legend rows act as filters (radios) | Ships a hidden data table with a caption for screen readers ("Your usage each day this week by product…"). |
| 5 | **Your week** | *This week*: a 7 × 24 hourly heatmap with a 0 → max legend, plus a one-line insight ("Your heaviest stretch this week was Tuesday afternoon. You usually use the most on Fridays.") | Segmented **This week / Pace**; chart ↔ table toggle | *Pace*: a cumulative line of % of the weekly limit, with "Usual pace" and "Weekly limit" reference lines and "This week 59%" at the latest point. The caption explains the estimation. |
| 6 | **Usage credits** | Balance "$0.00 — Available for any task" | **Buy usage credits** | Credits are a prepaid balance, separate from the plan. |
| 6a | | "Turn on usage credits to keep using Claude if you hit a plan limit." + Learn more | **Switch** (off by default) | Opt-in overflow: nothing is spent unless switched on. |
| 6b | | "$15.00 ⓘ Monthly credit spend limit" | **Adjust limit** | Tooltip: on reaching the limit, credit spend pauses until the limit is raised or the month resets; plan usage carries on. |
| 6c | | "$0.00 spent — Resets Tue, Dec 1" + meter "0% used" | — | Spend tracked against the cap, monthly reset. |
| 6d | | "Auto-reload · Off" | Link → settings | Top up automatically when the balance runs low. |
| 6e | | Footnote: "Credits are spent automatically once you hit a plan limit, and never change when your limits reset." | — | Two rules in one sentence: plan first, then credits; credits don't expire at reset. |
| 7 | **Freshness** | "⟳ Last updated: just now" | **Refresh** (icon button) | Usage can lag; the page says so instead of hiding it. |
| 8 | **Help** | "Learn more about usage limits" | link | |

**Interaction and visual rules worth copying:**
- Every meter is a title with a reset time, a bar, and a percentage, laid out identically.
- Each segmented control switches one view only, never the whole page.
- Every chart has a text or table equivalent.
- Explanations live in ⓘ tooltips, so rows stay one line.
- Money actions (Buy, Adjust limit) are always secondary to "Upgrade plan".

---

## 2. Feature-by-feature mapping to Buildographic

Key:
- ✅ in the simplified Usage tab today
- 🟢 can be built now from existing data
- 🟡 needs a small backend addition
- 🔵 needs the credit ledger (§4)
- ⛔ doesn't apply to us

| claude.ai | Buildographic equivalent | Status | What it takes |
|---|---|---|---|
| Limit meters (session, weekly) | **Design credits** and **Editable credits**, monthly, org-wide | ✅ | Built. Shows "12 of 50 used" plus a bar, and an amber/red bar at 80% / 100%. |
| Reset time per meter | "Credits reset on 1 Dec 2026" | ✅ | Built. It shows the **1st of next month**, because the server counts allowances per calendar month (`usage-limit.service` `monthWindow()`), not per billing period. See §5 risk 1. |
| % used label | Count label "12 of 50 used" | ✅ | Counts are clearer than % for small allowances (Free = 3). Keep counts. |
| Forecast banner ("at this pace…") | "At this pace you'll use all 50 design credits by **Dec 9**, 8 days before they reset." | 🟢 | Pure client math: credits used ÷ days elapsed in the period × days remaining. Replaces today's static 80% banner. Show only when the projected date is before the reset. Don't show in the first 3 days, when the rate is noise. |
| Banner CTAs: Upgrade + Buy credits | **Upgrade plan** now; **Buy extra credits** once §4 ships | ✅ / 🔵 | |
| Limit resets ("Reset for free") | Promotional **one-off refill** (e.g. a launch or recovery gesture) | ⛔ for now | We have no session or weekly windows. Reconsider only as a support or retention tool, via an admin grant on the credit ledger (§4). |
| Where you use Claude: by product / device | **By member** (Team/Brokerage) and **by output**: generated design vs editable compose | 🟡 | Needs a `GET /payments/usage/breakdown?by=member\|type` that groups `UsageRecord` by `userId` and by a type flag (editable composes are already metered separately). By member is the brokerage manager's question: who is using our credits? |
| Daily share bars | **Designs per day this period** | 🟡 | The current endpoint is monthly only. Add `?granularity=day`. Low priority: agents work in listing bursts, so monthly is enough for now. |
| Hourly heatmap + insight sentence | — | ⛔ | Engineering-heavy, low value for real estate agents. Skip. |
| Pace chart (cumulative vs usual) | A **cumulative line for this period** vs an even-use reference line | 🟢 later | Data exists (`UsageRecord.createdAt`). Worth it only after the forecast banner proves the use case. |
| Usage credits balance | **Extra credits balance** | 🔵 | Credit ledger. |
| Overflow switch (spend credits after the plan limit) | "Use extra credits when the plan allowance runs out" | 🔵 | Replaces the 402 at exhaustion with a ledger debit. |
| Monthly spend limit + Adjust | **Monthly extra-credit cap** (₹) | 🔵 | Guardrail for brokerages and API tiers. |
| Spent this month meter | "₹X of ₹Y cap used" | 🔵 | |
| Auto-reload | Auto top-up | 🔵 later | Needs saved-card / mandate support on RazorPay; defer. |
| Footnote rules | Same two rules, in our words | 🔵 | See §4 decisions. |
| Last updated + Refresh | "Updated just now ⟳" | 🟢 | `dataUpdatedAt` from React Query plus `refetch()`. Cheap, and honest about webhook lag (PENDING → ACTIVE). |
| Accessible chart tables | Hidden `<table>` with caption behind the monthly bars | 🟢 | Our bars are already a `<ul>` with text values; add a caption for parity. |
| Learn more about usage limits | Help article: "How credits work" | 🟢 | Needs content, not code. |
| — (we have, they don't) | **Download usage report** CSV/JSON | ✅ | Keep. Brokerages reconcile with it. |

---

## 3. Recommended Usage tab after this study (no new backend)

1. **Forecast banner** (replaces the 80% banner): "At this pace you'll use all {limit} design credits by {date}, {n} days before they reset." Buttons: **Upgrade plan** · **Plan & billing**.
2. **This month**: Design credits and Editable credits rows (as today), plus the reset line and "Updated just now ⟳".
3. **Last 6 months**: bars (as today) with an accessible caption.
4. **Download usage report** (as today).

That is one small client change and keeps the tab at the four blocks you asked for. Everything else in §2 waits for evidence that agents want it.

---

## 4. Future: usage-based credits (proposal — needs pricing evidence)

### 4.1 What exists today

| Piece | Where | Behaviour |
|---|---|---|
| Plan allowance | `PLAN_CONFIG[tier].limit` (FREE 3 · SOLO 50 · PRO 100 · TEAM 200 · AGENCY 400 · BROKERAGE 1000 · API 5000/20000/∞) | Monthly, **org-wide** |
| Editable allowance | `PLAN_CONFIG[tier].editableLimit` (SOLO 10 · PRO 25 · TEAM 60 · AGENCY 150 · BROKERAGE 100 · API ∞) | Per billing cycle, credit-charged composes |
| Metering | `UsageRecord { creditsUsed = 1, costUsd, aiModel, organizationId, createdAt }` | One record per generation; `creditsUsed` stays 1 by policy |
| Enforcement | `usage-limit.service.ts` | Sums `creditsUsed` for the org this month; **402** when exhausted |
| Payments | RazorPay subscriptions (`Subscription`, `Payment`, webhooks) | No one-time purchases, no stored balance |

So the meter and the enforcement point exist. What's missing is a **balance** and a **second funding source** at the point where today we return 402.

### 4.2 The model (mirrors claude.ai's rules)

1. **The plan allowance is always spent first.** Extra credits are touched only after the monthly allowance is used up.
2. **Overflow is opt-in.** Off by default; an org admin switches it on. With it off, behaviour is exactly today's: a 402 and an "Upgrade" prompt.
3. **Prepaid packs.** Bought as a one-time RazorPay order, never a subscription change.
4. **Monthly spend cap**, in rupees, owned by the org. Reaching it pauses credit spend only; it never blocks the plan allowance. It resets monthly.
5. **Credits don't reset with the plan.** Whether they expire, and when, is a decision (§4.4).
6. **One unit, priced per action.** Keep `creditsUsed` as the unit: design = 1. An editable compose can cost more if its real cost justifies it. `costUsd` per record already gives the margin evidence.

### 4.3 Data and API sketch (for a future story, not a commitment)

```
CreditLedger  { id, organizationId, delta Int, reason PURCHASE|SPEND|REFUND|GRANT|EXPIRE,
                paymentId?, usageRecordId?, balanceAfter Int, createdAt }       -- append-only
Organization  + creditOverflowEnabled Boolean @default(false)
              + creditMonthlyCapPaise Int?     -- null = no cap
GET  /payments/credits            → { balance, spentThisMonthPaise, capPaise, overflowEnabled }
POST /payments/credits/order      → RazorPay order for a pack (webhook credits the ledger on capture)
PATCH /payments/credits/settings  → { overflowEnabled?, capPaise? }   -- org admin only
```

The enforcement change is local to `usage-limit.service`: at exhaustion, if overflow is on, the balance covers the cost, and this month's spend stays under the cap, then write a `SPEND` ledger row in the same transaction as the `UsageRecord`. Otherwise return 402 as today. The ledger is append-only, so balance disputes are auditable. The webhook path reuses the existing raw-body signature verification.

### 4.4 Decisions needed before this becomes a story

| Decision | Options | Recommendation |
|---|---|---|
| Who wants this? | Brokerages hitting caps mid-month vs solo agents | **Validate with agent evidence first.** Count orgs that hit 402 per month, from `UsageRecord` and 402 logs, before building. |
| Credit expiry | Never · 12 months · end of plan | 12 months: simple, and limits liability on the books. Confirm with accounting. |
| Pack sizes and price | — | **Not set here.** Derive from `costUsd` margin and evidence; GST-inclusive INR. |
| Editable compose cost | 1 credit · more | Start at 1. Change only if `costUsd` data says so. |
| Refunds | None · unused packs within N days | Follow the refund policy page; it needs a clause either way. |
| Who can buy / switch overflow | Any member · org owner | Org owner only. There are no roles today, so this needs an owner concept first (blocker). |

### 4.5 What it would add to the Usage tab

```
Extra credits
  Balance                         140 credits            [Buy credits]
  Use extra credits when the
  plan allowance runs out                               (switch, off)
  Monthly cap                     ₹2,000                 [Adjust]
  Spent this month                ₹400 of ₹2,000  ▓▓░░░░░░
  Credits are used only after your monthly allowance, and don't reset with it.
```

---

## 5. Risks found during the study

1. **Allowance month ≠ billing month.** `usage-limit.service` `monthWindow()` counts per *calendar* month (server time), while paid plans renew on their subscription date. A SOLO plan paid on the 17th gets a fresh allowance on the 1st *and* is charged on the 17th. The Usage tab now states the true reset (1st of next month); whether the allowance should follow the billing period instead is a product decision. Decide it before the forecast banner, which needs a fixed period end.
2. **No org-owner role.** Credits, caps and overflow are money controls; today every member can add and remove members. A "who may spend" rule needs an owner field first.
3. **Model and cost leakage — confirmed.** `usage-analytics.service` `exportUsageDataCsv` / `exportUsageDataJson` write `aiModel` and `costUsd` into the customer's download, and that download sits in the Usage tab. Strip both columns (or map the model to a neutral label) before release (Critical Rule #5, BL-02).
