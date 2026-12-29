---
title: Story Card — US-EDIT-051
type: story
tags: [orion, story, phase-1.5, ai-assistant, generation, credits]
updated: 2026-12-16
---

# Story Card — US-EDIT-051 — Generate a background: three text-free backdrops, text untouched

> **Status:** ✅ Done — merged to `main` in [PR #126](https://github.com/din-prajapati/infographic.io/pull/126) (2026-12-17); paid-run fixes in [PR #127](https://github.com/din-prajapati/infographic.io/pull/127) (2026-12-28). Live checks with approved paid runs 2026-12-19/20 (TC-EDIT-051-07 report on `test/edit/m-13-paid-run`).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-13-generate-background](../../milestones/M-EDIT-13-generate-background.md)
> **Size:** M
> **Depends on:** US-EDIT-062 (server backdrop path), US-EDIT-063 (5-credit charge and `creditsCharged`) · already merged: US-EDIT-045, 023, 046, 008, 058
> **Author / reviewer:** Claude Opus (spends credits, ADR-004) / Codex
> **Created:** 2026-12-01 | **Re-scoped:** 2026-12-14 | **Closed:** —
> **Source:** [Spec 2026-11-15 §4 calls 13–14](../../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) · mockup v4 scene 4 · original US-EDIT-023 AC4 (background never changes linked text) · BL-66 · `shared/credits.ts`

---

## What changed in the re-scope (2026-12-14)

| Before (M-EDIT-08) | Now (M-EDIT-13) |
|---|---|
| 1 credit from the monthly design quota | **5 credits** (`background-image`), charged on success by the server (US-EDIT-063) |
| Client sent the listing photo URL; the endpoint rejected URLs | Client sends `backdrop: { propertyId, mood, requestId }`; the server finds and stages the photo (US-EDIT-062) |
| No idempotency, so the client never retried a paid start | Every press gets one `requestId`; a retry of the same press reuses it and is never charged twice |
| Progress from the socket only | Progress from `GET /:id/status` (`step`, `stepLabel`, `progress`) |
| Mood dropped during extraction | `mood` reaches the text-free prompt |

The client work and Codex round-1 fixes live on `feat/edit/us-edit-051-generate-background` (`503e413`, `b01d8d8`,
`5dcd476`, `01a6f1b`, `fd73a6a`). That branch shares no history with `main`: re-apply or cherry-pick, never merge it.

---

## Story

*As* an agent who likes their layout but wants a fresher look or a festival mood
*I want* the Assistant to generate new backdrops that match my listing photo
*So that* the poster looks new while every fact and word stays exactly as it was

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** The **Generate a background** pill (shows "5 credits") or a routed message such as
  "a Diwali backdrop" runs `generate-background`. The server action turns the user's words into a short `mood`
  (≤200 chars, no listing facts) and returns it; the client starts `POST /infographics/generations` with
  `backdrop: { propertyId, mood, requestId }` and follows `GET /:id/status` (showing `stepLabel` as each step arrives)
  and `GET /:id/variations`. `GENERATE_BACKGROUND_ENABLED` is removed and the pill shows on the panel home.
- [x] **AC2 [happy-path]:** Up to three backdrops preview through `ResultCard`, each with a name (e.g. "Warm dusk",
  "Diya glow"). Each candidate changes only the background layer; the card lists "Changed: Backdrop" and
  "Not touched: photo, wording, facts". Keep goes through `v3AssistantApply` as one undo step.
- [x] **AC3 [contract]:** Every text element (linked and free) is byte-identical before and after Keep (TC-03). Contrast
  is kept by the existing text colours or by a scrim layer the candidate adds directly below the lowest text element.
- [x] **AC4 [cost]:** Before anything starts, the paid confirm (US-EDIT-058) shows **5 credits** from
  `CREDIT_COSTS['background-image']`. One press = one `requestId`; a network retry of that press reuses it, and
  remounting the panel never starts a new run. After the backdrops arrive the card shows
  "5 credits used · N left", with `creditsCharged` from the variations response and N from the usage quota endpoint.
- [x] **AC5 [error-path]:** 402 `out_of_credits` → "Not enough credits · See plans", with no preview and no fabricated
  result. A failed run → "The backdrops didn't finish. Your design is unchanged. No credits were used." (true by
  US-EDIT-063 AC2).
- [x] **AC6 [edge-case]:** A design with no saved Property (no `propertyId`) → the card asks the user to save the listing
  first and starts nothing. A Property with no usable photo still runs text-free (US-EDIT-062 AC2); the card says the
  backdrop was made without a photo. No URL or `data:` image is ever sent from the browser.

- [x] **AC7 [label, owner decision 2026-12-17, ADR-007 §2a]:** The card trusts the server's `backdropUsedPhoto`, never a
  browser guess. Photo-based → the backdrop carries `aiLabel { kind: 'illustrative', on: true, auditId }` ("Illustrative
  image"); removing it goes through the existing confirm and audit events, and exports carry the XMP metadata. A
  photo-based result without an `auditId` is not shown (failure message). No photo → no label, the "made without a
  photo" note, and a label on the replaced backdrop is dropped.

---

## Out of Scope

- Server changes to the generation start, pricing or charging (US-EDIT-062, US-EDIT-063)
- Paid photo actions: remove background, upscale, day-to-dusk, sky (M-EDIT-14)
- Full AI posters with baked-in text (the "AI design" path)
- More than three backdrops, HD backdrops, or picking which listing photo to use
- BL-71 Assistant edge cases

---

## Engineering / PR

- **Branch:** `feat/edit/m-13-generate-background` (milestone branch; the old branch is reference only) · **PR:** #_____
- **Primary files touched:** see [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-051 — Generate a background in the Assistant (M-EDIT-13). Requires US-EDIT-062 and US-EDIT-063
merged into feat/edit/m-13-generate-background.
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-051/.
VERIFIED CONTEXT (2026-12-14, main @ 50700e8):
- Stubs to replace: api/src/modules/assistant/actions/generate-background.action.ts (yields 'unavailable') and
  client/src/components/editor/v3/assistant/resolvers/background.ts (unavailableResult()).
- Flag to remove: GENERATE_BACKGROUND_ENABLED = false in client/.../assistant/assistantFeatures.ts; the pill is
  rendered twice in V3AssistantPanel.tsx (~1057, ~1072). Routing regex already maps "background|backdrop" in
  assistantCost.ts; action args schema in shared/assistant.ts ({prompt?, instruction?}); cost already wired to
  CREDIT_COSTS['background-image'].
- Server contract (from US-EDIT-062/063): POST /infographics/generations with backdrop {propertyId, mood?, requestId};
  status returns step/stepLabel/progress; variations returns creditsCharged; 402 out_of_credits.
- Old client work to re-apply: git show 503e413 b01d8d8 5dcd476 01a6f1b fd73a6a (branch
  feat/edit/us-edit-051-generate-background). Drop its "never auto-retry" workaround in favour of requestId reuse.
- Placement: build a candidate that swaps only the background layer; Keep via v3AssistantApply (US-EDIT-046).
Rules: touch only mapped files; tests first; gates; one real paid run (TC-07) only with owner approval;
report ≤10 lines. If the server contract differs from the above, STOP and ask.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-051-01 | Unit | P0 | Action returns a `mood` with no listing price/contact strings; never a photo URL | ✅ | |
| TC-EDIT-051-02 | Unit | P0 | Resolver sends `backdrop {propertyId, mood, requestId}`; no `photoReference`, URL or `data:` | ✅ | |
| TC-EDIT-051-03 | Unit | P0 | Candidate vs committed: all text elements deep-equal; only the background layer (and optional scrim) differs | ✅ | |
| TC-EDIT-051-04 | E2E | P0 | Pill → confirm 5 credits → 3 backdrops (mocked) → Keep → Undo | ✅ | |
| TC-EDIT-051-05 | E2E | P1 | 402 → "See plans", no preview | ✅ | |
| TC-EDIT-051-06 | Unit | P1 | Retry of the same press reuses `requestId`; remount starts nothing | ✅ | |
| TC-EDIT-051-07 | Manual | P1 | One real paid backdrop run on local dev; balance drops by 5 (owner approves the spend) | ✅ | 2026-12-16, owner-approved, no-photo path (no R2 locally). Run 1: charge correct (250 → 245, one ledger row, one charge, repeat `requestId` free) but 1 of 3 images had "Diwali REAL ESTATE" in it. Fixed in `5706ebd`; run 2 (owner-approved): same charge results, all 3 images text-free. Photo-remix path not run (needs R2). |
| TC-EDIT-051-08 | Unit | P1 | No saved Property → "save the listing first", no request | ✅ | |
| TC-EDIT-051-09 | Unit + E2E | P0 | Photo-based → Illustrative label with the run's audit id on the backdrop only; kept on Keep | ✅ | |
| TC-EDIT-051-10 | Unit + E2E | P0 | No photo → no label, note shown, an old label on the replaced backdrop dropped | ✅ | |
| TC-EDIT-051-11 | Unit | P1 | Features the server left out of the mood → the card says which and why | ✅ | Found 2026-12-19 before the photo-path paid run: the list was stored and audited but never returned or shown. |
| TC-EDIT-051-12 | Unit | P1 | Each option shows its own picture; the start sends the canvas orientation | ✅ | Owner feedback 2026-12-19 |
| TC-EDIT-051-13 | Unit | P0 | A feature the Listing lacks → one question before anything starts; a listed feature is never asked about | ✅ | Owner decision 2026-12-19 (ADR-007 §2a) |
| TC-EDIT-051-14 | Component | P0 | The question is answered by a chip or a typed yes/no as the same request plus the choice; other text is a new request | ✅ | |
| TC-EDIT-051-15 | Unit | P0 | A kept unlisted feature → Illustrative label and a note, even without a photo; no audit id → not shown | ✅ | |
| TC-EDIT-051-16 | Unit | P1 | "Generate a background: …" is not part of the mood; alone it means no mood | ✅ | |
| TC-EDIT-051-17 | Unit | P0 | A typical home made from words → Illustrative label and "not your property" note | ✅ | Owner decision 2026-12-20 |
| TC-EDIT-051-18 | Component | P1 | After Keep, the card highlights the option that was kept | ✅ | Found in the 2026-12-20 paid run |
| TC-EDIT-051-19 | Unit | P1 | A 4:5 canvas sends `shape: 4x5`; other canvases send none | ✅ | Owner decision 2026-12-20 |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 + Assistant e2e ✅ · TC-07 done with owner approval *(pending)*
- [ ] Reviewed by Codex; squash-merged into `feat/edit/m-13-generate-background`

---

*Story hardened: 2026-12-01 · re-scoped for M-EDIT-13: 2026-12-14*
