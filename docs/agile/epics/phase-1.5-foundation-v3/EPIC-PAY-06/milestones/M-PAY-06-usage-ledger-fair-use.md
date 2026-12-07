---
title: M-PAY-06-usage-ledger-fair-use — Usage ledger & fair use
type: milestone
tags: [orion, milestone, phase-1.5, pay, credits, usage-ledger, fair-use]
updated: 2026-12-07
---

# M-PAY-06-usage-ledger-fair-use — Usage ledger & fair use

> **Epic:** [EPIC-PAY-06](../EPIC.md)
> **Status:** 🔲 Not Started — story cards to be written and refined in a separate session
> **Target date:** — (set when the stories are sized)
> **Milestone branch:** `feat/pay/m-06-usage-ledger-fair-use`

---

## Goal

Every AI call — free or paid, from the Assistant, Quick edit, Ask or AI design generation — is recorded with its real
provider cost, and free AI actions stop at a fair-use cap with a clear message. **Prices and plans do not change in this
milestone**; it gives the 4–6 weeks of data the v5 prices depend on and the meter M-PAY-07 charges against.

---

## Stories in this Milestone

> Not written yet. Candidate scope, to be refined into story cards (`/new-story`):
>
> - **Usage ledger** — an append-only record of every AI call: user, organization, design, `listing_id` (Property) when
>   known, surface, action, outcome, credits the action is priced at, provider and provider cost, latency; idempotent
>   on the request key. Ids and amounts only — never prompt or element text. Covers Assistant runs (all surfaces) and AI
>   design generations. Local browser presets are recorded as free with zero cost.
> - **Fair-use caps on free AI actions** — 10 a day on Free, 50 a day per user on paid plans, burst limit 20 a minute;
>   counted on the server from the ledger; "Daily limit reached · resets at midnight IST" in the preview bar, the Ask
>   card and the panel; paid actions and manual editing keep working; Run N asks counts each ask.
> - **Cost monitoring** — credits used and provider cost per day, per action and per plan; margin per plan against the
>   plan price; the view that decides when the provisional credit costs and v5 prices are confirmed.
> - **ADR-006** — ledger and charging rules (append-only, charge on success, refund on failure, ids-only privacy),
>   written with the first story so M-PAY-07 builds on it.

| Order | Story | Title | Size | Blocked By | Status | PR |
|:-----:|-------|-------|:----:|------------|:------:|:--:|
| — | — | *to be written* | — | — | — | — |

---

## Acceptance (Milestone Done When…)

- [ ] Every AI call (Assistant panel, Quick edit, Ask, AI design generation) writes one ledger row with its provider
      cost; local presets write a free, zero-cost row
- [ ] No ledger row or log line contains prompt text, listing facts or element text
- [ ] Free AI actions stop at the daily cap (10 Free / 50 paid per user) and the burst limit, with the limit message in
      the preview bar, Ask card and panel; paid actions and manual editing are unaffected
- [ ] Credits used, provider cost and margin can be read per day, per action and per plan
- [ ] ADR-006 written and accepted
- [ ] All stories above have status ✅ Done
- [ ] Verification gates pass for affected domains (Gate 1; assistant, quick-edit and Ask e2e)

---

## Notes / Blockers

- **No pricing change here.** `PLAN_CONFIG`, the pricing page and the "N of M AI designs left" wording stay as they are
  until M-PAY-07.
- **Builds on M-EDIT-12** (EPIC-EDIT-04): the `ask` run surface, `AssistantRun` decisions and `shared/credits.ts`.
  M-EDIT-12 is on `feat/edit/m-12-assistant-quick-edit-v2`, stacked on PR #113; this milestone branches from `main`
  and should start its code after those merge (or rebase onto them).
- **Open decisions for M-PAY-07** (GST, Free plan editable, Team / Agency while on hold, launch order) do not block this
  milestone — see [EPIC-PAY-06](../EPIC.md#decisions-still-open-needed-before-m-pay-07s-story-cards).
- Credit costs stay provisional until this milestone's monitoring has 4–6 weeks of data.

---

*Milestone created: 2026-12-07*
