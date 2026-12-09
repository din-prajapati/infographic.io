---
title: M-TPL-03-multi-market-on-hold — Multi-market (on hold)
type: milestone
tags: [orion, milestone, tpl, market, on-hold]
updated: 2026-12-09
---

# M-TPL-03-multi-market-on-hold — Multi-market (on hold)

> **Epic:** [EPIC-TPL-01](../EPIC.md)
> **Feature:** F-TPL-05
> **Status:** ⏸ On hold (owner, 2026-12-09) — not for Codex. Needs a brainstorm, then a re-plan.
> **Target date:** —

---

## Why on hold

M-TPL-01/02 deliver country behaviour from the listing's property country alone. Agencies that sell in several
countries, saved organization markets and licences per market are a bigger change with open questions. Ship the
property-country version first, learn from real agents, then decide.

## Open questions for the brainstorm

1. Does an organization need a saved primary market, or is "property country + gallery filter" enough?
2. Who sees a market switcher, and where (gallery, editor, My Designs)?
3. Licence numbers: one per market on the agent profile, one per listing, or both? Which markets require one, and in what format?
4. Should Export and the Assistant check for a number from the wrong market, and how sure must we be before warning?
5. What do multi-country agencies (India + UAE is the known case) actually post, and how often?

## Parked stories (kept as written; re-check every AC before un-parking)

| Story | Title | Size | Status |
|-------|-------|:----:|:------:|
| [US-TPL-003](../stories/US-TPL-003/STORY.md) | Primary market and extra markets per organization *(was US-MKT-002, BL-05)* | M | ⏸ |
| [US-TPL-008](../stories/US-TPL-008/STORY.md) | Licence numbers per market | M | ⏸ |
| [US-TPL-009](../stories/US-TPL-009/STORY.md) | Cross-market compliance checks in Export review | S | ⏸ |
| [US-TPL-010](../stories/US-TPL-010/STORY.md) | Assistant card for cross-market licences | M | ⏸ |

Mockups for these: page "On hold — multi-market" of [Template Markets Mockups](https://claude.ai/artifact/LSq33636qY9L6nS443TgeF).

## Un-parking checklist

- [ ] Brainstorm held; answers recorded as an ADR in `docs/agile/decisions/`
- [ ] Stories re-hardened against the code as it is after M-TPL-01/02 (they were written before it)
- [ ] Status flipped to 🔲 here, in EPIC.md, AGILE_INDEX.md and PHASE_TRACKER.md

---

*Milestone created: 2026-12-09 · put on hold: 2026-12-09*
