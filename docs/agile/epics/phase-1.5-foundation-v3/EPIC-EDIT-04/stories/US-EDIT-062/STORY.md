---
title: Story Card — US-EDIT-062
type: story
tags: [orion, story, phase-1.5, ai-assistant, generation, backdrop]
updated: 2026-12-16
---

# Story Card — US-EDIT-062 — Backdrop generation path on the server: listing photo, mood, idempotent start, progress on status

> **Status:** ✅ Done — merged to `main` in [PR #126](https://github.com/din-prajapati/infographic.io/pull/126) (2026-12-17); prompt, completion-order and 4:5 changes in [PR #127](https://github.com/din-prajapati/infographic.io/pull/127) (2026-12-28).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-13-generate-background](../../milestones/M-EDIT-13-generate-background.md)
> **Size:** M
> **Depends on:** — (first story of the milestone)
> **Author / reviewer:** Claude Opus (touches the paid generation start, ADR-004) / Codex
> **Created:** 2026-12-14 | **Closed:** —
> **Source:** [BL-66](../../../../../BACKLOG.md) items 1–3 · [BL-63](../../../../../BACKLOG.md) (backdrop path only) · [US-EDIT-051](../US-EDIT-051/STORY.md) review round 1 (2026-12-02)

---

## Story

*As* an agent pressing **Generate a background** on a saved listing
*I want* the server to start a text-free backdrop from my listing's own photo and the mood I asked for
*So that* the Assistant can show real backdrops without my browser uploading or exposing photo URLs, and a network retry never starts a second paid generation

---

## Acceptance Criteria

- [x] **AC1 [happy-path, listing photo]:** `POST /infographics/generations` accepts an optional `backdrop` object
  `{ propertyId: string, mood?: string (≤200 chars), requestId: string (UUID v4) }`. With it, the server loads the
  property (owned by the caller's organization), takes its first durable listing photo (the same `isListingMedia`
  filter `properties.service.ts` uses), stages it as an uploaded-photo reference, and starts the generation with
  `composition: 'background'` stored on the row. The browser sends no photo URL, `data:` URL or `photoReference`.
- [x] **AC2 [contract, text-free]:** A backdrop run always uses the text-free background prompt
  (`infographic-prompt.builder.ts`, US-AI-051) and stores `composition: 'background'`, even when the property has no
  usable photo. The prompt includes `mood` when given and never includes the listing's price, address, phone, email,
  agent name or brokerage (unit test asserts each string is absent).
- [x] **AC3 [idempotency]:** A second request from the same user with the same `backdrop.requestId` returns the first
  request's generation `id` with HTTP 200/201 and starts no second provider call and no second credit check. The key is
  stored on the infographic row (or a unique index on `(userId, requestId)`) and survives an API restart.
- [x] **AC4 [progress on status]:** `GET /infographics/generations/:id/status` returns the last progress the run
  reached as additive fields `step`, `stepLabel`, `progress` (0–100), persisted where `emitProgress` is called today.
  Fields are absent for rows created before this change. Labels contain no provider or model names (ADR-006 rule 9).
- [x] **AC5 [error-path]:** A `propertyId` the caller's organization does not own → 404 with no generation row created.
  A `mood` over 200 characters or a `requestId` that is not a UUID → 400 from DTO validation. A `backdrop` request that
  also sends `photoReference` → 400 (`photoReference` and `backdrop` are mutually exclusive).
- [x] **AC6 [regression]:** A request without `backdrop` behaves exactly as before: same composition rule
  (`resolveAiComposition`), same prompt, same pricing, same response shape (existing generation specs stay green
  unchanged).

- [x] **AC7 [labels, owner decision 2026-12-17, ADR-007 §2a]:** A backdrop made with the listing photo uses it as a
  **style reference** on the V3 generate call (a new image modelled on the photo, never a remix). Before any provider call
  the server opens an AI image audit (`kind: 'background'`, structured answers only: `usedListingPhoto`, `leftOutFeatures`);
  if it can't be written the run does not start (400 `generation_not_started`, nothing charged). `GET /:id/variations`
  returns `backdropUsedPhoto` (from the run) on every backdrop run and, for a photo-based one, its `auditId`.
- [x] **AC8 [no text, owner decision 2026-12-17]:** Every backdrop request (with or without a photo) sends a non-design
  style (`GENERAL`) and a negative prompt against text, and its prompt carries no "real estate", "marketing" or "design"
  framing. Other callers of `generateImage` are unchanged.


**Owner decision 2026-12-17 — accepted as built (no code change):**
1. Only photos in this app's storage under `design-media/<caller org or user-id>/` are staged; anything else runs
   text-free without a photo.
2. No photo → a decorative prompt, never a house.
3. Mood: the deception check runs before credits; features the Listing lacks are removed and returned as
   `backdrop.leftOutFeatures`; digits, contact details and names are stripped.
4. (Merged from M-EDIT-15 `17fa0ad`, US-EDIT-067 AC9) status, variations and compose are scoped to the caller's
   organization; backdrop runs inherit the 404 (tested in `backdrop-generation.spec.ts`), and the bounded image copy
   (US-EDIT-073) re-hosts backdrop images too.
5. **Option A stays** (owner decision 2026-12-17): with a listing photo, the V3 generate call uses the photo as a style
   reference — a new image modelled on the photo, labelled "Illustrative image" with an audit record (AC7). The earlier
   V4 remix of the photo (`9835981`) was **replaced on purpose** in `486591d` and does not come back. Editing the real
   photo (keep the house; change sky, light and décor → "Digitally enhanced") belongs to M-EDIT-14 Restyle photo.

---

## Out of Scope

- The backdrop **price** and charge (5 credits): US-EDIT-063. This story keeps whatever the start charges today.
- The Assistant action, client resolver, canvas preview and pill: US-EDIT-051
- Idempotency for the poster path (requests without `backdrop`): BL-63 stays open for it
- Moving uploaded photos from the temp directory to R2 / the storage module
- Choosing a photo other than the first one, or several photos per backdrop
- HD or Ultra backdrops

---

## Engineering / PR

- **Branch:** `feat/edit/m-13-generate-background` (milestone branch; no per-story branch) · **PR:** #_____
- **Primary files touched:** see [TASKS.md](./TASKS.md)
  - `api/src/modules/infographics/dto/generate-from-chat.dto.ts`
  - `api/src/modules/infographics/services/generations.service.ts`
  - `api/src/modules/ai-generation/services/ai-orchestrator.service.ts`
  - `api/src/modules/ai-generation/services/infographic-prompt.builder.ts`
  - `api/prisma/schema.prisma` + a migration (only if the request id gets its own column; TBC)

---

## AI Implementation Prompt

```
Story: US-EDIT-062 — Backdrop generation path on the server (M-EDIT-13)
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-062/.
VERIFIED CONTEXT (2026-12-14, main @ 50700e8):
- Start: POST /infographics/generations → generations.controller.ts generateFromChat (JWT + EmailVerifiedGuard)
  → generations.service.ts generateFromChat. Credits are checked there with assertCanSpend(creditsFor('ai-design')).
- photoReference must match a UUID filename (.jpg/.jpeg/.png) in os.tmpdir()/ai-infographic-uploads
  (generate-from-chat.dto.ts @Matches; written by infographics.controller.ts POST upload-photo; read by
  ideogram.service.ts). A listing photo must be staged into that directory server-side, never sent from the browser.
- Property photos: Property.photoRefs (schema.prisma), filtered with isListingMedia in properties.service.ts
  (legacy refs can be generation ids — skip them).
- Composition: resolveAiComposition(photoReference) in ai-generation/types/ai-composition.types.ts; the text-free
  prompt is built in infographic-prompt.builder.ts (~line 407) and chosen in ai-orchestrator.service.ts (~line 286).
  A backdrop run must force 'background' even with no photo.
- Progress: emitProgress(...) in generations.service.ts and ai-orchestrator.service.ts sends {step, stepLabel,
  progress} on the socket only; getStatus returns {id, status, errorMessage}. Persist the last progress and return it.
- Idempotency today: the only key is the infographic id the server creates (ledger + charge use it). Add a
  user-scoped requestId for backdrop runs.
Rules: tests first; touch only mapped files; a schema change needs a migration (CI checks it); never log prompt
text or listing facts (ids and sizes only); /security-review required (new ownership check on propertyId).
Report ≤10 lines. If staging a listing photo needs network access the API does not have, STOP and ask.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-062-01 | Unit | P0 | `backdrop` with an owned property → generation starts with a staged UUID `photoReference` and `composition: 'background'` | ✅ | |
| TC-EDIT-062-02 | Unit | P0 | Backdrop prompt contains `mood`; contains none of price, address, phone, email, agent name, brokerage | ✅ | |
| TC-EDIT-062-03 | Unit | P0 | Same user + same `requestId` twice → same id returned, provider and credit check called once | ✅ | |
| TC-EDIT-062-04 | Unit | P0 | Property of another organization → 404, no row created | ✅ | |
| TC-EDIT-062-05 | Unit | P1 | Property with no durable photo → text-free run without a reference, `composition: 'background'` | ✅ | |
| TC-EDIT-062-06 | Unit | P1 | Status returns `step`/`stepLabel`/`progress` after an emit; absent on an old row | ✅ | |
| TC-EDIT-062-07 | Unit | P1 | DTO: bad `requestId`, long `mood`, `backdrop` + `photoReference` → 400 | ✅ | |
| TC-EDIT-062-08 | Unit | P1 | Request without `backdrop` → unchanged composition, prompt and response (regression) | ✅ | |
| TC-EDIT-062-09 | Unit | P0 | Photo-based run opens a `background` audit before the provider call; a failed audit write stops the run | ✅ | |
| TC-EDIT-062-10 | Unit | P0 | Variations return `backdropUsedPhoto` and, when true, `auditId` | ✅ | |
| TC-EDIT-062-11 | Unit | P1 | Variations return `leftOutFeatures` on a backdrop run (empty list when nothing was left out) | ✅ | Found 2026-12-19: stored and audited, but not returned |
| TC-EDIT-062-12 | Unit | P1 | The mood leads the photo-based prompt, an occasion is spelled out, no default brand colours; people and unlisted features are in the negative prompt, never named in the prompt | ✅ | Owner feedback on the 2026-12-19 paid run |
| TC-EDIT-062-13 | Unit | P0 | `acceptedFeatures` keeps only the accepted unlisted features; `addedFeatures` is audited, with or without a photo | ✅ | Owner decision 2026-12-19 (ADR-007 §2a) |
| TC-EDIT-062-14 | Unit | P0 | `completed` is written only after all options are saved and the charge is recorded; if it can't be written the charge is given back | ✅ | `generation-resilience.spec.ts`; found by the 2026-12-19 paid run |
| TC-EDIT-062-15 | Unit | P0 | With a mood: one scene per option from country, home type and visible features; no photo, no other fact; audited and returned as showing a home | ✅ | Owner decisions 2026-12-20 (ADR-007 §2a); replaces the photo-led mood prompt of TC-EDIT-062-12 |
| TC-EDIT-062-16 | Unit | P1 | A 4:5 canvas asks V3 for `resolution: 896x1120` instead of an aspect ratio; other canvases unchanged | ✅ | Owner decision 2026-12-20. Size is in Ideogram's V3 reference; not yet seen on a real image |
| TC-EDIT-062-02b | Unit | P0 | Both backdrop paths: `GENERAL` style + text negative prompt, no real estate/marketing/design wording | ✅ | |

---

## Definition of Done

- [x] All ACs ✅ · Gate 1 (`npm run check`, `npm run test:unit`) · security review (manual) · migration check (local empty Postgres)
- [ ] Reviewed by Codex; squash-merged into `feat/edit/m-13-generate-background`
- [x] BL-63 note updated: backdrop path de-duplicated by `requestId`; poster path still open

---

*Story created: 2026-12-14*
