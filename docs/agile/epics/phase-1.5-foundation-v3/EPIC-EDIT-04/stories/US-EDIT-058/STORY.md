---
title: Story Card — US-EDIT-058
type: story
tags: [orion, story, phase-1.5, ai-assistant, quick-edit, credits]
updated: 2026-12-07
---

# Story Card — US-EDIT-058 — Paid confirm, credit cost table, linked style actions, skill effect labels

> **Status:** ✅ Done — merged to `main` in [PR #114](https://github.com/din-prajapati/infographic.io/pull/114) on 2026-12-05 (finished on the milestone branch 2026-12-04)
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-12-assistant-quick-edit-v2](../../milestones/M-EDIT-12-assistant-quick-edit-v2.md)
> **Size:** M
> **Depends on:** US-EDIT-057 (preview bar)
> **Pricing basis:** "Buildographic — Credits, Pricing & Margin" (proposal, 2026-12-04). Credits are the only meter;
> the numbers are a proposal until 4–6 weeks of usage-ledger data, so they live in one table and nowhere else.
> **Created:** 2026-12-04 | **Closed:** 2026-12-04

---

## Story

*As* an agent using AI on one element
*I want* a paid action to tell me its cost and ask once before it runs, linked facts to offer the style changes they
allow, and skills to say whether they change this design
*So that* nothing costs me credits by surprise and I know what a skill will do before I run it

---

## Acceptance Criteria

- [x] **AC1 [happy-path] Credit cost table:** `shared/credits.ts` exports one table of credit costs — AI design 10,
  regenerate 10, make editable 5, background image 5, photo pixel actions (upscale, remove background, sky, remove
  object, stage a room) 5, listing kit 20, premium design 85 — and `ASSISTANT_CREDITS` is derived from it
  (`generate-background` = background image = 5; every other Assistant action 0). No other file hardcodes a credit cost.
  Tests that pinned "1 credit" for the background change with the contract and say so.
- [x] **AC2 [happy-path] One confirm for a paid option:** choosing a Quick edit option whose action costs credits does
  not run it. The floating bar shows the quote: the action name, "Uses N credits", an optional detail line, and
  **Run** + **Cancel**. Run (or Enter) starts it and the bar continues as in US-EDIT-057; Cancel (or Esc) closes the bar
  and nothing is sent. The bar shows the cost only, never a balance ("credits before → after" waits for the credits
  migration, since the server still counts designs).
- [x] **AC3 [happy-path] Large costs read in designs:** a cost of more than two designs adds "about N designs' worth"
  (N = floor(cost ÷ design cost)); 85 credits reads "about 8 designs' worth". Smaller costs show no such line.
- [x] **AC4 [error-path] Allowance used up:** when the server reports 0 remaining (and the count is fresh), the quote
  shows "Your plan's AI allowance is used up · See plans" in place of Run. Free options are never blocked. An unknown
  allowance blocks nothing.
- [x] **AC5 [happy-path] Free options never ask:** options that cost nothing (all of today's options) run on click
  exactly as in US-EDIT-057. Paid behaviour is tested with a stub paid option, since no paid option ships yet.
- [x] **AC6 [happy-path] Linked text style actions:** a linked fact's ⋯ list gains a **Style** group with **Bolder**
  and **Lighter**, run locally (no AI, free). Each previews on the canvas with Keep / Discard; at the heaviest or
  lightest weight it shows "Already the boldest weight" / "Already the lightest weight". The value is never changed.
  Kept or discarded decisions are recorded as local runs (`bolder`, `lighter`).
- [x] **AC7 [happy-path] Skill effect label:** every skill says what it does to the design: **Changes this design**
  or **Creates a copy**. The `/` list shows it on each row and the detail card has a **Result** line. Today's skills all
  change this design, so the four version skills stop saying "A copy of this design…".
- [x] **AC8 [regression] Allowance wording:** the panel's allowance texts say what the server counts: "N of M AI
  designs left", "Unlimited AI designs", "No AI designs left · See plans", and the not-enough card reads "Your plan's
  AI allowance is used up". Tests that pinned "credits" in these texts change with the contract and say so.
- [x] **AC9 [regression]** Gate 1 green; assistant and quick-edit e2e green (updated only where this card changes
  text).

---

## Out of Scope

- Moving `PLAN_CONFIG` to credits, a credit balance from the server, charging, the usage ledger (billing milestone)
- Server fair-use caps on free actions and a "daily limit reached" state (billing milestone)
- Any real paid Quick edit action — upscale, remove background and the rest (image milestone)
- "Make it stand out" and "Match brand colour" for linked facts (need the layout-edit action, next milestone)
- Make editable at 5 credits and the "Image only · 10 / Editable design · 15" choice (generation flow)
- Settings → Usage wording ("design credits") — outside the editor
- Updating mockup C2-3 to the cost-only quote (design follow-up)

---

## Engineering / PR

- **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## Implementation Update

- 2026-12-04 — Card written after the pricing decision (credits are the only meter); implementation started.
- 2026-12-04 — Implemented. `shared/credits.ts` is the only place credit costs live; `ASSISTANT_CREDITS` reads it, so
  the (flag-off) background now quotes 5 credits. Paid Quick edit options open a quote in the preview bar (cost only,
  designs' worth above two designs, See plans at 0); tested with `rewrite-text` stubbed as paid. Linked text gets
  Bolder / Lighter (local, free, recorded as `bolder` / `lighter`; the server records them with no photo action).
  Skills carry a required `effect`; the version skills and the "Make a version" card no longer say "a copy", since
  they change the open design. Allowance texts say "AI designs". Tests that pinned "1 credit" or "credits" changed
  with the contract and say so. Gate 1 green: `npm run check`; unit 1366 backend + 1436 client (1 skipped,
  pre-existing). Mocked editor e2e 272/272.
- 2026-12-07 — Merged to `main` in PR #114 (2026-12-05), with the milestone; closeout recorded.
