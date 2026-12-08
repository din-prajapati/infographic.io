---
title: Story Card — US-PAY-122
type: story
tags: [orion, pay, fair-use, quick-edit, ask, assistant-panel, frontend]
updated: 2026-12-08
---

# Story Card — US-PAY-122

> **Status:** ✅ Done (milestone branch) — in the M-PAY-06 milestone PR
> **Feature:** — (feature level not used in this epic)
> **Epic:** [EPIC-PAY-06](../../EPIC.md)
> **Milestone:** [M-PAY-06-usage-ledger-fair-use](../../milestones/M-PAY-06-usage-ledger-fair-use.md)
> **Linear:** —
> **Size:** S
> **Created:** 2026-12-08 | **Closed:** 2026-12-08

---

## Story

*As* an agent editing a design
*I want* a clear message when I've used today's free AI actions, telling me when they come back
*So that* I'm not left with silent failures, and I know paid actions and manual editing still work.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When a run returns 429 `daily_limit`, the Quick edit preview bar
      (`client/src/components/editor/v3/assistant/quick-edit/PreviewBar.tsx`) shows "Daily limit reached · resets at
      midnight IST" and the free AI options in `QuickEdit.tsx` are disabled until `resetsAt`.
- [x] **AC2 [happy-path]:** The same message replaces the error on the Ask card
      (`client/src/components/editor/v3/assistant/asks/AskCard.tsx`), and further asks in a Run N batch that hit the
      limit show it instead of a generic failure.
- [x] **AC3 [happy-path]:** The Assistant panel (`V3AssistantPanel.tsx`) shows the message above the composer and
      disables sending free requests until `resetsAt`.
- [x] **AC4 [happy-path]:** On editor load, a new hook `useFairUse` reads `GET /api/v1/assistant/fair-use`; when
      `remaining` is 0 the three surfaces start in the limit state without the user first hitting an error.
- [x] **AC5 [happy-path]:** In the limit state, local presets (Bolder, Lighter, Fit to box, Brighten, Warmer tone), paid
      options (which still show their credit confirm) and all manual editing stay enabled.
- [x] **AC6 [rate-limit]:** A 429 `burst_limit` shows "Too many requests — try again in a moment" for
      `retryAfterSeconds`, then re-enables the options; it never shows the daily-limit message.
- [x] **AC7 [edge-case]:** When `resetsAt` passes while the editor is open, the surfaces leave the limit state without a
      reload.
- [x] **AC8 [happy-path]:** Approved copy (2026-12-08, mockup canvas "Fair-use limit mockups"), exactly:
      - Quick edit, under the limit message: "Bolder, Lighter, Fit to box and paid actions still work."
      - Ask card, under the limit message: "Your ask is saved. Bolder still works, and you can edit the text yourself."
        Reply box placeholder: "Free AI replies are back at midnight IST".
      - Assistant panel, under the limit message: "Paid skills and manual editing still work." Composer placeholder:
        "Free AI requests are back at midnight IST".
      - Run N asks footer when some asks hit the limit: "Asks 1–3 keep their results. 4 and 5 stay on the design as
        drafts; run them after midnight IST." (numbers follow the batch).

---

## Out of Scope

- Server-side counting and endpoints (US-PAY-121)
- Upgrade prompts or plan comparisons in the message (M-PAY-07)
- Showing "N of 20 left today" counters
- Credit balances (M-PAY-07)

---

## Engineering / PR

- **Branch:** `feat/pay/m-06-usage-ledger-fair-use`
- **PR:** milestone PR
- **Primary files touched:**
  - `client/src/components/editor/v3/assistant/assistantAdapter.ts` — parse 429 `daily_limit` / `burst_limit`
  - `client/src/components/editor/v3/assistant/useFairUse.ts` — new hook (React Query)
  - `client/src/components/editor/v3/assistant/quick-edit/PreviewBar.tsx`, `QuickEdit.tsx` — limit state
  - `client/src/components/editor/v3/assistant/asks/AskCard.tsx`, `askRunner.ts` — limit state
  - `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` — limit state
  - `client/src/components/editor/v3/assistant/__tests__/*.spec.tsx`, `e2e/editor/v3-assistant-fair-use.spec.ts` (new) — tests

---

## AI Implementation Prompt

```
Project context: see PROJECT_CONTEXT.yaml and CLAUDE.md at repo root.

Story: US-PAY-122 — "Daily limit reached" in the preview bar, Ask card and panel

As an agent, I want a clear message when today's free AI actions are used up, telling me when they return, so that I
know paid actions and manual editing still work.

Acceptance Criteria: see STORY.md AC1–AC7. Depends on US-PAY-121.
Out of Scope: see STORY.md.
Primary files: see STORY.md — touch nothing else.

Rules:
- Exact copy: "Daily limit reached · resets at midnight IST".
- Local presets, paid options and manual editing stay enabled in the limit state.
- React Query for the fair-use read; Tailwind + shadcn/ui; Wouter only.
- Run Gate 1 and the quick-edit / Ask / assistant mocked e2e before declaring done.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-PAY-122-01 | Unit (client) | P0 | Given a 429 `daily_limit`, the preview bar shows the message and free options are disabled; local presets stay enabled | ✅ | |
| TC-PAY-122-02 | Unit (client) | P0 | Given `remaining: 0` on load, the panel composer starts disabled for free requests with the message | ✅ | |
| TC-PAY-122-03 | Unit (client) | P0 | Given a Run N batch where ask 3 hits the limit, ask 3 shows the message, asks 1–2 keep their results | ✅ | |
| TC-PAY-122-04 | Unit (client) | P1 | Given `burst_limit` with 5 s, the short message shows and clears after 5 s | ✅ | |
| TC-PAY-122-05 | Unit (client) | P1 | Given `resetsAt` passes, the limit state clears without reload | ✅ | |
| TC-PAY-122-06 | E2E (mocked) | P1 | With the API mocked to return `daily_limit`, Quick edit shows the message and Bolder still works | ✅ | Asserts Fit to box (plain text has no Bolder chip; Bolder is for linked text) |

---

## Definition of Done

- [ ] All ACs checked ✅
- [ ] All test cases run and recorded
- [ ] Gate 1 passes
- [ ] Gate 2 passes (frontend)
- [ ] Gate 3 passes (assistant, quick-edit, Ask e2e)
- [ ] Manual flow verified
- [ ] [TASKS.md](./TASKS.md) task list fully checked
- [ ] STORY.md status updated to ✅ Done

---

## Implementation Update (log)

### 2026-12-08 — reviewed, completed and squash-merged into the milestone branch
- Built in parallel on `feat/pay/us-pay-122-limit-ui` against the US-PAY-121 contract, then squash-merged.
- **Integration bug found in review (server side, fixed):** the API's global error filter reduced every error to
  `{ statusCode, message, code }`, dropping `resetsAt` / `retryAfterSeconds`; the client needs `resetsAt`, so in the
  real app the limit message would never have shown. `http-exception.filter.ts` now passes `limit`, `used`,
  `remaining`, `resetsAt`, `retryAfterSeconds` (scalars, by name only) when the error has a typed `code`.
- **Completed in review:** AC8's Run N footer (the batch stops at the refused ask; refused and waiting asks are marked
  `limited`; "Asks 1–3 keep their results. 4 and 5 stay on the design as drafts; run them after midnight IST." with
  the batch's numbers); Translate, both AI menus and "↻ Again" are disabled at the limit (only the top chips and the
  describe box were).
- **E2E:** the agent's spec had not been run and could not load the editor (non-cuid design id); rewritten to load the
  editor, check the start-of-session limit state, a browser preset (Fit to box) still working with no request, and a
  run refused with the real 429 body showing the message in the preview bar.
- Gate 1 green on the combined branch (typecheck; 1,473 backend + 1,511 client unit tests). Mocked e2e 42/42.

---

*Story created: 2026-12-08*
