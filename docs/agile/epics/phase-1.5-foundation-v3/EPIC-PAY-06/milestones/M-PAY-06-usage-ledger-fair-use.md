---
title: M-PAY-06-usage-ledger-fair-use — Usage ledger & fair use
type: milestone
tags: [orion, milestone, phase-1.5, pay, credits, usage-ledger, fair-use]
updated: 2026-12-08
---

# M-PAY-06-usage-ledger-fair-use — Usage ledger & fair use

> **Epic:** [EPIC-PAY-06](../EPIC.md)
> **Status:** ✅ Done — merged to `main` in [#116](https://github.com/din-prajapati/infographic.io/pull/116) on 2026-12-10 (rebase-and-merge)
> **Target date:** — (set when the stories are sized)
> **Milestone branch:** `feat/pay/m-06-usage-ledger-fair-use`

---

## Goal

Every AI call — free or paid, from the Assistant, Quick edit, Ask, AI design generation or make editable — is recorded
with its quality tier, model and real provider cost; free AI actions stop at a fair-use cap with a clear message; and the
two cost assumptions the agreed plans depend on (₹24 per editable Standard design, ~₹0.10 per free action) become true
in the code. **Prices and plans do not change in this milestone**; it gives the 4–6 weeks of data the week-6 review needs
and the meter M-PAY-07 charges against.

---

## Stories in this Milestone

> Not written yet. Candidate scope, to be refined into story cards (`/new-story`, from US-PAY-117):
>
> - **Usage ledger** — an append-only record of every AI call: user, organization, design, `listing_id` (Property) when
>   known, surface, action, quality tier, provider, model, outcome, credits the action is priced at, provider cost,
>   latency; idempotent on the request key. Ids and amounts only — never prompt or element text. Covers Assistant runs
>   (all surfaces), AI design generations and make editable. Local browser presets are recorded as free with zero cost.
>   Decide with the first card: a new ledger table, or extending `UsageRecord` / `AssistantRun` (record in ADR-006).
> - **Fair-use caps on free AI actions** — 5 a day on Free, 20 a day per user on paid plans, burst limit 20 a minute;
>   counted on the server from the ledger; "Daily limit reached · resets at midnight IST" in the preview bar, the Ask
>   card and the panel; paid actions and manual editing keep working; Run N asks counts each ask; local presets are not
>   counted. Decide in the card which outcomes count (e.g. refused / aborted).
> - **Free AI actions on a small model** — move Quick edit, Ask and panel text actions from GPT-4o to a small, cheap
>   model (~₹0.10 a call) behind the existing routing seam, with quality checked on the current assistant e2e suite.
> - **Generation fixed at 3 images on the Standard model** — Standard designs use Ideogram V4 Default with 3 options;
>   the tier → model mapping lives server-side in one config. (The server-side plan check for tiers is M-PAY-07.)
> - **Cost and margin monitoring** — credits used and provider cost per day, per tier, per action and per plan; margin
>   per plan against the plan price; the alert thresholds (any tier above ₹2.30 per credit for a week, free actions above
>   ₹0.15 each, any plan below 80% margin at actual usage). The view the week-6 review reads.
> - **ADR-006** — ledger, charging and tier rules (append-only, charge on success, refund on failure, ids-only privacy,
>   tiers not models, provider names hidden), written with the first story so M-PAY-07 builds on it.

| Order | Story | Title | Size | Blocked By | Status | PR |
|:-----:|-------|-------|:----:|------------|:------:|:--:|
| 1 | [US-PAY-117](../stories/US-PAY-117/STORY.md) | Usage ledger for Assistant runs + ADR-006 | M | — | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 1 | [US-PAY-119](../stories/US-PAY-119/STORY.md) | Quality picker (Standard / HD / Ultra) routed on the server; Standard = V4 Default × 3 | M | — | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 2 | [US-PAY-118](../stories/US-PAY-118/STORY.md) | Generations and make editable into the ledger | S | US-PAY-117, US-PAY-119 | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 2 | [US-PAY-120](../stories/US-PAY-120/STORY.md) | Free AI actions on a small model, with token cost | S | US-PAY-117 | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 2 | [US-PAY-121](../stories/US-PAY-121/STORY.md) | Fair-use caps on free AI actions (server) | M | US-PAY-117 | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 3 | [US-PAY-122](../stories/US-PAY-122/STORY.md) | "Daily limit reached" in the preview bar, Ask card and panel | S | US-PAY-121 | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |
| 3 | [US-PAY-123](../stories/US-PAY-123/STORY.md) | Cost and margin monitoring with alerts | M | US-PAY-117, 118, 120 | ✅ Done | [#116](https://github.com/din-prajapati/infographic.io/pull/116) |

> **Decided with the split (2026-12-08):** new `UsageLedger` table; only runs that called a provider count towards the
> daily cap; monitoring is an admin-only endpoint plus a daily alert job (no admin page); the model picker is replaced
> by a quality picker (Standard / HD / Ultra) with HD and Ultra hidden behind `QUALITY_TIERS_ENABLED` until M-PAY-07;
> the daily reset is midnight IST for every user.

---

## Acceptance (Milestone Done When…)

- [x] Every AI call (Assistant panel, Quick edit, Ask, AI design generation, make editable) writes one ledger row with
      its tier, model and provider cost; local presets write a free, zero-cost row
- [x] No ledger row or log line contains prompt text, listing facts or element text
- [x] Free AI actions stop at the daily cap (5 Free / 20 paid per user) and the burst limit, with the limit message in
      the preview bar, Ask card and panel; paid actions and manual editing are unaffected
- [x] Free AI actions run on the small model, and their recorded cost averages ≤ ₹0.15 a call
- [x] Standard AI designs generate 3 images on Ideogram V4 Default, and their recorded cost matches
- [x] Credits used, provider cost and margin can be read per day, per tier, per action and per plan, and the three alerts
      fire at their thresholds
- [x] No provider or model name reaches the customer (UI, errors, emails)
- [ ] ADR-006 written and accepted — written (Proposed); acceptance is the product owner's sign-off on the milestone PR
- [x] All stories above have status ✅ Done
- [x] Verification gates pass for affected domains (Gate 1; assistant, quick-edit and Ask e2e)

---

## Notes / Blockers

- **No pricing change here.** `PLAN_CONFIG`, the pricing page, credit charging and the "N of M AI designs left" wording
  stay as they are until M-PAY-07.
- **Builds on M-EDIT-12** (EPIC-EDIT-04, PR #114, merged 2026-12-05): the `ask` run surface, `AssistantRun` decisions
  and `shared/credits.ts`. This milestone branches from `main`.
- **Launch order:** this milestone ships first; the agreed plans launch as provisional prices after it, reviewed once at
  week 6 against this milestone's monitoring.
- Credit costs stay provisional until this milestone's monitoring has 4–6 weeks of data.

---

*Milestone created: 2026-12-07 | Updated: 2026-12-08*
