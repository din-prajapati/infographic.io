---
title: Story Card — US-EDIT-047
type: story
tags: [orion, story, phase-1.5, ai-assistant]
updated: 2026-12-07
---

# Story Card — US-EDIT-047 — Design ideas from my listing

> **Status:** ✅ Done — merged to the milestone in [PR #102](https://github.com/din-prajapati/infographic.io/pull/102), to `main` in [PR #110](https://github.com/din-prajapati/infographic.io/pull/110) on 2026-12-03 (reconciled 2026-12-07).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** M
> **Depends on:** US-EDIT-045 (stub `design-ideas.action.ts`), US-EDIT-023 (stub resolver `designIdeas.ts`), US-EDIT-046
> **Author / reviewer:** Codex / Claude Opus
> **Created:** 2026-12-01 | **Closed:** —
> **Source:** [Spec 2026-11-15 §4 call 12](../../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) · mockup v4 scene 3 · runbook decision D4

---

## Story

*As* an agent with a listing open
*I want* three ready designs built from my listing in one click
*So that* I can pick a direction instead of starting from a blank canvas

---

## Acceptance Criteria

- [x] **AC1 [happy-path]:** The **Design ideas from my listing** pill (or a routed message) runs `design-ideas`. The server returns up to three **proven** curated templates matching the current canvas size (fallback: any proven template), each with id and name, plus an `assumed` line (e.g. "a Just Listed post, because the listing is active"). No image generation and no paid call (cost Free).
- [x] **AC2 [happy-path]:** The client resolver loads each template's canvas data, builds a candidate with the existing `createDesignFromTemplate(source, record, listingId, version)` using the **applied** listing record, and shows them in `ResultCard` named by template, with "Changed: Layout, Colours" and "Not touched: your listing facts".
- [x] **AC3 [happy-path]:** **Keep** replaces the canvas with the chosen candidate as one undo step and records the template origin (`setCanvasOrigin({templateId})`); linked elements stay linked to the listing.
- [x] **AC4 [edge-case]:** No listing applied → the result asks one question: "Which listing?" with an **Open Listing** action; no candidates are built from empty facts.
- [x] **AC5 [error-path]:** A template that fails to load is dropped; with zero usable templates the card says so and offers **Pick a template**.

---

## Out of Scope

- AI-generated layouts (layout planner) — later; v1 uses proven templates only (decision D4)
- Backgrounds (US-EDIT-051), versions (US-EDIT-048)
- Changing template data (US-EDIT-052)

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-047-design-ideas` · **PR:** #_____
- **Primary files touched:** [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-047 — Design ideas from my listing (proven templates + applied listing; free)
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-047/.
VERIFIED CONTEXT (2026-12-01):
- Curated templates: designs.service.ts:176-212 queries aiModel 'canvas-template'; `proven` is carried on the
  canvas design. Use the prisma singleton in the action (do NOT edit assistant.module.ts).
- Client: loadTemplateById (client/src/lib/storage.ts), createDesignFromTemplate
  (client/src/lib/v3TemplateWorkflow.ts:36), applied record via useV3ListingStore (snapshot.applied,
  appliedListingId, selectedListingVersion).
- Result rendering: ResultCard + v3AssistantApply from US-EDIT-046; resolver stub created by US-EDIT-023.
Rules: replace only your two stub files + tests; gates; report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-047-01 | Unit | P0 | Action returns ≤3 proven templates; size match preferred; never a non-proven one | ✅ | Server unit gate passed |
| TC-EDIT-047-02 | Unit | P0 | Resolver builds candidates from the applied record; price text equals the listing price | ✅ | |
| TC-EDIT-047-03 | E2E | P0 | Pill → 3 options → pick #2 → Keep → canvas = option 2; Undo → previous design | ✅ | |
| TC-EDIT-047-04 | E2E | P1 | No listing applied → "Which listing?" + Open Listing; no candidates | ✅ | |
| TC-EDIT-047-05 | Unit | P1 | One template load fails → two options shown | ✅ | |

---

## Implementation Update (log)

- 2026-12-02: Completed the remaining review cases using only approved T2 files. Keep now tracks template origins alongside the existing element-array history so Undo/Redo restores provenance; the existing listing workflow restores linked facts and bindings. Equal streamed result payloads resolve once without restarting the preview. Synchronous results render without a loading flash, and empty-template results show one notice with the template-picker action. Existing tests were preserved. Final `npm run check` exited 0 (both TypeScript projects, zero errors); final `npm run test:unit` exited 0: backend 77 files / 1170 tests passed, client 88 files / 1085 tests passed / 1 existing skipped, zero failures. Initial unit verification exposed three story failures, all fixed before the final run. Visual review and full editor-module E2E were not rerun in this pass; no CSS or visual components changed. Backend smoke was not rerun because T1 is unchanged. No environment files were read or created; no commit, push, or PR was made. Review/merge and full DoD remain pending.

- 2026-12-02: Completed Wave C T2 and T3 within the approved file map. The async resolver loads at most three templates, builds and validates independent candidates using the applied listing record/identity/version, drops failed loads, and supplies named ResultCard options with the required change labels and Free cost. Keep uses the existing one-step history operation, installs the chosen listing bindings while preserving pending edits, and records its template origin. Notice actions open the existing Listing or Templates panel. Unmounted/replaced async resolutions cannot start a preview. Added linkage/update and stale-Keep unit coverage; strengthened the existing E2E tests with action navigation and an all-loads-fail case. T1 files remain unchanged.
- 2026-12-02 verification: Initial `npm run check` exited 0; initial `npm run test:unit` exited 0 (backend: 77 files / 1170 tests passed; client: 88 files / 1081 tests passed / 1 existing skipped). Focused resolver suite: 10 passed. The three story E2E scenarios passed against a fresh Vite server for this worktree. The shared port 5181 served an older stub, so E2E used a temporary runner configuration on port 5187 without changing repository configuration. Subsequent standard gate reruns encountered EPERM writing shared node_modules caches; both TypeScript projects also passed with `--incremental false`, and the backend repeated 1170 passing tests with `--no-cache`. No environment files were read or created. Full editor-module E2E and manual visual review were not run; this change reuses existing visual components. Live backend smoke is deferred because T1 is unchanged and no database setup is available. Review, merge, and the full DoD remain pending; no commit, push, or PR was made.

- 2026-12-01: Implemented Wave B T1 only as directed by TASKS.md. The server returns up to three strictly proven curated template ids/names, ranks exact canvas dimensions first, falls back to other proven templates, and supplies an assumed line without a paid generation call. AssistantService loads dimensions only from the caller-owned design; invalid or absent dimensions use fallback selection. Empty results, database failures, malformed metadata, and cancellation have server coverage. AC1 server behavior is implemented; AC2-AC4 and AC5 client behavior await T2 after US-EDIT-023 merges. Story remains open.
- Verification: `npm run check` exited 0 (TypeScript: no errors). `npm run test:unit` reported backend 77 files / 1169 tests passed; client 82 files passed / 1010 tests passed / 1 skipped (existing skip). No tests were weakened or skipped by this change. Visual/E2E gates are deferred with T2; live API/database smoke is not run because this worktree has no environment setup and this wave uses mocked server tests. No schema, DI, or provider registration changes.


## Definition of Done

- [ ] All ACs ✅ · Gate 1 + `npm run test:module -- editor --e2e` · reviewed by Claude Opus · squash-merged

---

*Story hardened: 2026-12-01*

- 2026-12-07 — Reconciled: merged in PR #102 (milestone branch) and PR #110 (`main`, 2026-12-03).
