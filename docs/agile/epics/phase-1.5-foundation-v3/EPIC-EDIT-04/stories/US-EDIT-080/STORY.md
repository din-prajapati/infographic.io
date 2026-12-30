---
title: Story Card — US-EDIT-080
type: story
tags: [orion, story, assistant]
updated: 2026-12-29
---

# Story Card — US-EDIT-080 — The design check: listing facts, placeholders and layout, worded in one AI request

> **Status:** ✅ Done — merged into `main` on 2026-12-30 in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (milestone M-EDIT-18, rebase-and-merge).
> **Closed:** 2026-12-30
> **Epic:** [EPIC-EDIT-04](../../EPIC.md) · **Milestone:** [M-EDIT-18](../../milestones/M-EDIT-18-check-before-you-send.md) · **Size:** M · **Estimate:** 4 h · **Created:** 2026-12-29

---

## Story

*As an* agent about to send a listing design on WhatsApp
*I want* the Assistant to check it against my saved listing and find anything I forgot to replace
*So that* I never send a wrong price, phone or RERA number, or a "[Your logo]" placeholder.

---

## Context

There is no check action today. `reviewV3Export()` (`client/src/lib/v3ExportReview.ts`) finds export blockers in the
browser, and `ExportCheckCard.tsx` lists them, but nothing compares what the design *says* with the listing, and
nothing explains a problem in plain words. This story adds a free server action, `check-design`, that does the
comparison in code and makes one model call for the wording. US-EDIT-081 renders its result in the panel.

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** When the panel sends `{ kind: 'action', actionId: 'check-design', args }` with a `propertyId` the caller owns, the server streams step events and then one `result` event whose `data` is `{ kind: 'design-check', matched, problems, looked }`. `args` is `{ elements: [{ id, type, slot?, name?, text? }] (≤ 120, text ≤ 500), layout: [{ code, elementId? }] (≤ 60, code one of overflow, small-price, empty-image, sample-photo, pending, stale), templateId? }`, validated in `shared/assistant.ts`. `check-design` is in `ASSISTANT_ACTION_IDS` with `ASSISTANT_CREDITS['check-design'] = 0`. `problems` lists wrong facts first, then placeholders, then layout, numbered from 1, at most 5; each carries `{ n, code, group: 'fact' | 'placeholder' | 'layout', elementId?, title, text, fix }`, where `fix` is a fixed id from code (apply-listing, use-listing-value, shorter-headline, fit-to-box, price-stand-out, open-agent, open-brand, open-uploads, open-listing, show).
- [x] **AC2 [happy-path]:** When an element's text shows the price, the RERA/licence number, the address or the agent phone — because its `slot` is that listing field, or because its text holds a phone number (10–15 digits), an amount with ₹/Cr/Lakh, or a RERA-style id — the server compares it with the saved listing it loaded (`propertyFacts()` in `assistant.service.ts`): equal after normalising digits, spaces and case → the fact is listed in `matched` (keys price, rera, address, phone); different → a `wrong-fact` problem whose text names the listing's value. Text such as `[Your logo]`, "Replace with…", "Your … here" or "Lorem ipsum" is a `placeholder` problem, and so are the `empty-image` and `sample-photo` layout codes.
- [x] **AC3 [edge-case]:** When the check finds at least one problem, it makes exactly one model call through `AssistantLlmService` (Gemini 2.5 Flash, GPT-4o mini fallback), whose prompt holds only problem codes, the fixed titles, element names and the listing facts the server loaded. The model returns one sentence per problem number; titles always stay the fixed ones from code (owner decision 2026-12-30, after the localhost walk showed a model title reversing its meaning). A sentence that is missing, over 160 characters, or holds a number that is not in the listing facts or in the fixed wording is replaced by the fixed wording for that code. The run writes one `UsageLedger` row with `actionId: 'check-design'`, `credits: 0` and `providerCalled: true`, and counts toward fair use.
- [x] **AC4 [error-path]:** When the model call fails, times out (`MODEL_TIMEOUT_MS`) or returns text that is not the expected JSON, the run still ends with the `result` event using fixed wording for every problem, with outcome `ok` and no `model_unavailable` error. When there are no problems, no model call is made (`providerCalled: false`) and the result has `problems: []`.
- [x] **AC5 [security]:** When `propertyId` belongs to another organization or does not exist, the request is answered 404 before any model call. Listing facts come only from the owned Property, never from `args`; element text is cut to its limit before the prompt is built; logs carry ids, counts and durations only, never element text or listing facts.
- [x] **AC6 [null-input]:** When the request has no `propertyId` (no listing applied), the check skips the fact comparison, reports placeholders and layout only, `matched` is empty, and `looked.listing` says no listing was applied. When `args.elements` is empty, the result is `problems: []` with no model call.

---

## Out of Scope

- Rendering the result in the panel, canvas dots and fix buttons (US-EDIT-081).
- The router choosing `check-design` for a typed message.
- Checking facts other than price, RERA, address and phone (beds, area and features stay in Export review).
- Changing `reviewV3Export()` codes or the Export review dialog.

---

## Engineering / PR

- **Runtime path:** panel → `POST /api/v1/assistant/runs` → `AssistantService.execute` (Rule 0 allowlist) → `check-design.action.ts` → pure helpers in `design-check.ts` → `llm.streamText` once → `result` event.
- The deterministic part (`design-check.ts`) is pure and unit-tested on its own; the action only adds the model wording and the fallback.
- **Branch:** `feat/edit/m-18-check-before-you-send`.

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|---|---|---|---|---|---|
| TC-EDIT-080-01 | Unit | P0 | Linked price, phone, RERA and address equal to the listing → all four in `matched`, no fact problem | ✅ | unit, 2026-12-29 |
| TC-EDIT-080-02 | Unit | P0 | Unlinked text "Call 98765 00000" with listing phone 98989 89898 → `wrong-fact`, text names 98989 89898, numbered 1 before a placeholder | ✅ | unit, 2026-12-29 |
| TC-EDIT-080-03 | Unit | P0 | `[Your logo]` text and an `empty-image` code → two placeholder problems, ordered after facts, before layout | ✅ | unit, 2026-12-29 |
| TC-EDIT-080-04 | Unit | P0 | Problems found → exactly one model call; model wording used; ledger row credits 0, providerCalled true | ✅ | unit, 2026-12-29 |
| TC-EDIT-080-05 | Unit | P0 | Model throws, times out or returns non-JSON → fixed wording, outcome ok, no error event | ✅ | unit, 2026-12-29 |
| TC-EDIT-080-06 | Unit | P1 | Model text with a number not in the listing → that line uses the fixed wording | ✅ | unit, 2026-12-29 |
| TC-EDIT-080-07 | Unit | P0 | Another organization's propertyId → 404, no model call | ✅ | unit, 2026-12-29 |
| TC-EDIT-080-08 | Unit | P1 | No problems → no model call, providerCalled false | ✅ | unit, 2026-12-29 |
| TC-EDIT-080-09 | Unit | P1 | No propertyId → no fact check, `matched` empty, placeholders still found | ✅ | unit, 2026-12-29 |
| TC-EDIT-080-10 | Unit | P1 | 7 problems → 5 returned, numbered 1–5 | ✅ | unit, 2026-12-29 |

---

## AI Implementation Prompt

```text
Story US-EDIT-080. Read CLAUDE.md, the M-EDIT-18 milestone, this STORY.md and TASKS.md, shared/assistant.ts,
api/src/modules/assistant/assistant.service.ts, actions/registry.ts, actions/design-ideas.action.ts and
assistant-llm.service.ts. Add check-design as a free action. Facts and problems from code; one model call for
wording only, with fixed wording as the fallback. Mock the model in every test; no live call.
Gate 1: npm run check + npm run test:unit.
```

## Final closeout — 2026-12-30

- [x] All acceptance criteria pass; every test case in the table above is ✅ (unit, 2026-12-29/30).
- [x] One owner-approved paid check per wording version on localhost (UsageLedger rows `cmy9pve0f000agpj85cuosqqy` and `cmy9s3kxc0002gpl8te0640m9`, gemini-2.5-flash, 0 credits, $0.0004747 and $0.0004632). After the second, titles are the fixed ones from code.
- [x] Gate 1 green on the merged head `64eb0316` (pre-push: API 2746, client 2057 passed / 1 skipped) and in CI (Gate 1, Build & Unit Tests, Prisma migrations, Scope).
- [x] [#138](https://github.com/din-prajapati/infographic.io/pull/138) merged into `main` at `f6302eef` with owner authorization (2026-12-30).
- Production promotion is not part of this closeout; staging deploys from `main`.
