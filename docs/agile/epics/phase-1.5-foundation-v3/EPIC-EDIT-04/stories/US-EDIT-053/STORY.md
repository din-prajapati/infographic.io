---
title: Story Card — US-EDIT-053
type: story
tags: [orion, story, phase-1.5, templates, data, design]
updated: 2026-12-07
---

# Story Card — US-EDIT-053 — Template badge polish: room for long statuses, readable contrast, no doubled "Open house"

> **Status:** ✅ Done — merged to the milestone in [PR #97](https://github.com/din-prajapati/infographic.io/pull/97), to `main` in [PR #110](https://github.com/din-prajapati/infographic.io/pull/110) on 2026-12-03 (reconciled 2026-12-07). The AC checklist on this card was not updated at merge; acceptance is recorded in [M-EDIT-08](../../milestones/M-EDIT-08-ai-assistant.md).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** S
> **Depends on:** US-EDIT-052 (merged, #96)
> **Author / reviewer:** Claude (code-agent, Sonnet) / Codex — swapped 2026-12-01 so it runs beside Codex on US-EDIT-046
> **Created:** 2026-12-01 | **Closed:** —
> **Source:** non-blocking findings 2–4 of the Opus review of PR #96; owner asked on 2026-12-01 to fix them in a follow-up

---

## Story

*As* an agent whose poster shows "OPEN HOUSE · Sun 15 Nov · 4–6 pm" or "FOR SALE"
*I want* the badge text to fit, to be easy to read, and not to repeat what the template already says
*So that* the versions the Assistant makes (US-EDIT-048) look finished on every curated template

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** On every listing template that keeps a status element, a 32-character status (the longest US-EDIT-048 writes, e.g. `OPEN HOUSE · Sun 15 Nov · 4–6 pm`) fits on one line at the element's font size. Fit is estimated as `chars × 0.62 × fontSize ≤ width`, a documented heuristic for bold Inter caps. Boxes that are too narrow get wider (using free space on that row) or move to their own row; nothing overlaps.
- [ ] **AC2 [happy-path]:** Every `property.intent` and `property.status` text colour has a WCAG contrast ratio **≥ 4.5:1** against the fill directly beneath it (the topmost shape under the element's centre, else the canvas background). Today `#0ca0eb` on white or `#f1f5f9` is about 2.6–2.9:1; choose a darker tone of the template's own accent (for example `#0369a1`) rather than a new colour family.
- [ ] **AC3 [happy-path]:** The open-house flyer no longer prints "Open house" twice. Its fixed `OPEN HOUSE` title already states the status, so the flyer's `property.status` element is removed and its intent badge stays. US-EDIT-048 then shows its existing "This design has no status label" message on the flyer (048 AC5), which is the intended behaviour.
- [ ] **AC4 [regression]:** All US-EDIT-052 tests still pass, with only the TC-01 expectation for the flyer updated (status count 0 for the flyer, documented in the test); every other binding is unchanged; the data `version` stays 1 (`seed --refresh` bumps stored rows).
- [ ] **AC5 [error-path]:** A status longer than 32 characters is not silently clipped in a way that hides the date. The status element's box allows the text to wrap to a second line where the row has room; where it doesn't, the test documents the template's real maximum length, so 048 can shorten its text (`OPEN HOUSE · Sun 4–6 pm`).

---

## Out of Scope

- Changing the Assistant's status wording (US-EDIT-048 owns it)
- Re-styling other template text, or contrast fixes outside the two badge slots
- Running the staging/production refresh (operator step after the milestone merges)

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-053-badge-polish` · **PR:** #_____
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-053 — badge polish on curated templates (fit, contrast, flyer duplicate)
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-053/.
VERIFIED CONTEXT (2026-12-01, after #96):
- Data: api/scripts/data/premium-templates.data.ts. New elements from US-EDIT-052:
  ps-intent/ps-status (y 1600, ig story 1080×1920, on dark area), sq-intent/sq-status (y 760, sq-panel #ffffff),
  oh-intent/oh-status (y 276, oh-header #14532d; oh-title "OPEN HOUSE" at y 96), ml-intent/ml-status
  (y 568, inside the MLS spec card #f1f5f9; ml-status is 224 px wide at 18 px ≈ 20 chars).
- Test file to extend: api/tests/templates/premium-templates-slots.spec.ts (keep every existing assertion except the
  flyer status count, which AC3 changes — document it inline).
Rules: touch only mapped files; tests first (another agent writes them); gates; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-053-01 | Unit | P0 | Each kept status element: `32 × 0.62 × fontSize ≤ width` (or 2-line box with room) | 🔲 | |
| TC-EDIT-053-02 | Unit | P0 | WCAG ratio ≥ 4.5 for every intent/status colour vs the fill beneath its centre | 🔲 | |
| TC-EDIT-053-03 | Unit | P0 | Flyer has no `property.status` element; still one `property.intent` | 🔲 | |
| TC-EDIT-053-04 | Unit | P1 | No new overlaps; all other bindings and data version unchanged | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 green · reviewed by Claude Opus · squash-merged into the milestone branch
- [ ] US-EDIT-048 card notes the flyer has no status label (AC3) and any max length from AC5

---

*Story hardened: 2026-12-01*

## Implementation Update — 2026-12-01

- T1 data only (`premium-templates.data.ts`, version stays 1). IG story: intent w 360→220, status x 448→292 w 576→732 (635 px needed).
- Square: intent y 760→740; status moved to its own row x 624 y 776 w 432 (397 needed); both clear the agent card at 824.
- MLS: intent w 160→100; status x 992→924 w 224→292, h 28→44 (two-line box, ends 604 inside the 608 card).
- Flyer: `oh-status` removed; intent badge kept. Colours: intent `#0ca0eb`→`#0369a1` on square and MLS (≥5.9:1); others already ≥4.5.
- Gates: vitest templates + template-version-proven 90/90 green; `npm run check` clean.
- Codex review fix (PR #97): MLS status now one line on its own row, x 816 y 580 w 400 h 24 left-aligned (357 needed); intent x 816 y 554 w 160 h 22.
- AC5 wrap fix: ig ps-status h 56→80 (ends 1680, CTA 1752); square sq-intent y 736, sq-status y 772 h 48 (ends 820, card 824).

- 2026-12-07 — Reconciled: merged in PR #97 (milestone branch) and PR #110 (`main`, 2026-12-03).
