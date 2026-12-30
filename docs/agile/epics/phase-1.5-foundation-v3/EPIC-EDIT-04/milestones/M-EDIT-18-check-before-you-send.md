---
title: M-EDIT-18-check-before-you-send — the Assistant checks a design before the agent sends it
type: milestone
tags: [orion, milestone, assistant, export]
updated: 2026-12-30
---

# M-EDIT-18-check-before-you-send — the Assistant checks a design before the agent sends it

> **Epic:** [EPIC-EDIT-04](../EPIC.md)
> **Status:** ✅ Done — merged into `main` on 2026-12-30 in [#138](https://github.com/din-prajapati/infographic.io/pull/138); 9/9 stories complete
> **Milestone branch:** `feat/edit/m-18-check-before-you-send` (from `main`); one PR into `main` (rebase-and-merge)
> **Source:** browser QA 2026-12-29, QA-11 to QA-15 (`docs/agile/sessions/2026-12-29_chrome-qa-findings.md`, owner's
> checkout), and the clickable mockup "Check before you send" the owner approved on 2026-12-29 (claude.ai artifact
> `19c5c709-b28d-407f-a11f-1b938d12e079`, `project/Main.dc.html`).

## Goal

Today the AI Assistant is an action launcher with a chat skin: nothing visible happens while it works, its "smart"
free action ignores the listing, and anything off-menu ends in "I can't do that here yet."

An Indian agent who posts to WhatsApp does not want a chat. They want a **check before they send**: wrong facts and
leftover placeholders first, then layout, each with a one-tap fix. This milestone makes that the Assistant's first
card, runs the same check when the agent presses **Review & export**, shows live progress while any run works, and
never ends in a dead end.

> **Evidence:** this is still a guess until 2–3 real agents confirm it (questions in the mockup's note). The owner
> approved building it on 2026-12-29 anyway. Validation with agents is a release task, not a story.

## Design decisions (2026-12-29)

- **Facts and problems come from code; only the wording comes from the model.** The server compares the design's
  text with the saved listing it loads itself, finds placeholders, and orders the problems. One Gemini 2.5 Flash
  call (through `assistant-llm.service.ts`) writes a title and one sentence per problem. If that call fails, times
  out or returns something unusable, the check still answers with fixed wording. A design with no problems makes
  no model call.
- **Layout findings that need the rendered canvas stay in the browser.** Overflow and text size are measured
  where the canvas is drawn (`v3ExportReview.ts`) and sent with the request as codes and element ids, never as
  free text for the prompt.
- **Fixes reuse what exists**: listing-linked rewrites go through the listing confirmation (commit `37f26eff`),
  overflow uses Fit to box, out-of-date facts use Apply, missing images open Agent, Brand or Uploads.
- **Free.** The check costs 0 credits and counts toward fair use like every other Assistant run.

## Stories

| # | Story | Title | Size | Status |
|---|---|---|---|---|
| 1 | [US-EDIT-080](../stories/US-EDIT-080/STORY.md) | The design check: listing facts, placeholders and layout, worded in one AI request | M | ✅ #138 |
| 2 | [US-EDIT-081](../stories/US-EDIT-081/STORY.md) | Check before you send in the panel: numbered problems, canvas dots, one-tap fixes | L | ✅ #138 |
| 3 | [US-EDIT-082](../stories/US-EDIT-082/STORY.md) | Live progress while the Assistant works, and no dead ends | S | ✅ #138 |
| 4 | [US-EDIT-083](../stories/US-EDIT-083/STORY.md) | Design ideas that fit the listing, not the first three templates | S | ✅ #138 |
| 5 | [US-EDIT-084](../stories/US-EDIT-084/STORY.md) | An applied listing leaves no sample text behind (QA 2026-12-29) | M | ✅ #138 |
| 6 | [US-EDIT-085](../stories/US-EDIT-085/STORY.md) | Typing in a listing-linked text shows at once (QA 2026-12-29) | S | ✅ #138 |
| 7 | [US-EDIT-086](../stories/US-EDIT-086/STORY.md) | Results say what changed, in plain words; the panel reads as actions, not a chat (QA 2026-12-29) | S | ✅ #138 |
| 8 | [US-EDIT-087](../stories/US-EDIT-087/STORY.md) | The text toolbar keeps clear of nearby text, and opening the Assistant keeps the zoom (QA 2026-12-29) | S | ✅ #138 |
| 9 | [US-EDIT-088](../stories/US-EDIT-088/STORY.md) | Template gallery and saved properties: no duplicate tags, no false empty state, no gap (QA 2026-12-29) | S | ✅ #138 |

Order: 080 → 081 (081 renders 080's result). 082 and 083 are independent of both.

## Acceptance (milestone)

- [x] Every story's ACs pass and its TASKS.md is ticked.
- [x] Gate 1 green: `npm run check` + `npm run test:unit`.
- [x] Walked once in the browser pane on localhost: the free paths, plus at most one owner-approved paid run, with
      its `UsageLedger` row checked afterwards.
- [x] PR into `main` with the stories' evidence.

## Out of scope

- Typed "check my design" messages routed by the model (the check runs from its card and from Review & export).
- Posting or sharing to Instagram/WhatsApp from the app.
- Writing captions.
- Template metadata in the database (US-EDIT-083 keeps its fit table in code; no seed or migration).

## QA findings added 2026-12-29 (US-EDIT-084 to 088)

From `docs/agile/sessions/2026-12-29_chrome-qa-findings.md` in the owner's checkout (not committed):

| Finding | Story |
|---|---|
| QA-02, QA-03, QA-04 | US-EDIT-084 |
| QA-01 | US-EDIT-085 |
| QA-12, QA-14 | US-EDIT-086 |
| QA-05, QA-06 | US-EDIT-087 |
| QA-07, QA-08, QA-10 | US-EDIT-088 |
| QA-09 | not in M-EDIT-18: template previews are template data; proposed as a template story after US-TPL-011 |

None of these stories edits `api/scripts/data/premium-templates.data.ts`, which `feat/tpl/us-tpl-011-4x5-rental-layouts` is changing.

## Closeout — 2026-12-30

- 9/9 stories merged in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (rebase-and-merge, 34 commits, `main` @ `f6302eef`).
- Browser walk on localhost: free paths for US-EDIT-080 to 088 plus two owner-approved paid checks (one per wording version), each with its `UsageLedger` row checked. Walk fixes landed in the PR: a set zoom reset by panel changes; designs from a template without `sourceTemplateId`; the dialog badge repeated as a tag; model titles that could reverse their meaning (titles now fixed in code, owner decision 2026-12-30); the export review asking for a headline built from facts.
- QA findings fixed: QA-01 to 08, 10 to 13 and 15 (QA-14 improved, panel not redesigned). Still open: QA-09 (template data).
- Seen in the walk, not fixed: the narrow footer address breaks mid-word; the Design ideas preview clips a long headline.
- Agent validation (see Evidence above) remains a release task. Production promotion is an owner operation.
