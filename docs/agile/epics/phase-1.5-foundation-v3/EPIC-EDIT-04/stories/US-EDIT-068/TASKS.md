---
title: Tasks — US-EDIT-068
type: tasks
tags: [orion, ai, assistant]
updated: 2026-12-15
---

# Tasks — US-EDIT-068

> **Story:** [US-EDIT-068](./STORY.md) · **Branch:** `feat/edit/us-edit-068-design-from-listing` · **PR:** #_____
> **PR scope:** V3 "Design from my listing": photo-first choice, three-question card, acknowledgement on Generate, labelled results, Replace with real photo.

## Four-Pillars Pre-flight

- [x] **Brain** — ADR-007 §3; STORY.md ACs; mockup screen for this flow.
- [x] **Muscle** — US-EDIT-066 and 067 merged; generation mocked locally.
- [x] **Map** — `V3AssistantPanel.tsx`, `ResultCard.tsx`, `resolvers/`, `useAssistantQuota.ts`, `V3ListingPanel.tsx`, `api.ts` generate, `loadAiVariationToCanvas`.
- [x] **Env** — `npm run dev`; API Prisma generated; both health checks passed on approved Neon `tc-068-09`; TC-09 attempts 1–2 on 2026-12-16 failed (see reports); attempt 3 on 2026-12-17 passed on a throwaway local Postgres.

## Tasks

### T1 — Entry and photo-first choice
- [x] Home pill with cost; saved-Property check; Upload / Generate instead.
**Effort:** S
### T2 — Question card
- [x] Three one-tap questions, Listing pre-fill, feature chips from Listing only, note with live unlisted-feature check and Add to Listing, Skip.
**Effort:** M
### T3 — Generate and results
- [x] Acknowledgement line + cost on the button; request; status follow; 3 options with `aiLabel`; Keep/Undo; errors.
**Effort:** M
### T4 — Replace with real photo
- [x] Toolbar action on generated property images.
**Effort:** S
### T5 — Verify
- [x] TC-EDIT-068-01…08 (unit + e2e)
- [x] TC-EDIT-068-09 executed on local dev — ❌ [first attempt](../../../../../../testing/reports/2026-12-tc-edit-068-09/REPORT.md) socket hang up; separately [owner-authorized second attempt](../../../../../../testing/reports/2026-12-tc-edit-068-09/ATTEMPT-2.md) generated 3 images but stalled before preview. One click each; provider cost of attempt two unverified. **Attempt 3 (2026-12-17, separately owner-approved): ✅ PASS** — [evidence](../../../../../../testing/reports/2026-12-tc-edit-068-09/ATTEMPT-3.md); one open finding (number plates) recorded in US-EDIT-067 AC10.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T1 | edit |
| `client/src/components/editor/v3/assistant/DesignFromListingCard.tsx` | T2, T3 | new |
| `client/src/components/editor/v3/assistant/resolvers/designFromListing.ts` | T3 | new |
| `client/src/components/editor/v3/assistant/resolvers/index.ts` | T3 | edit |
| `client/src/lib/api.ts` | T3 | edit (request type) |
| `client/src/components/editor/v3/V3ElementToolbar.tsx` | T4 | edit |
| `client/src/components/editor/v3/assistant/__tests__/designFromListing.spec.tsx` | T5 | new |
| `e2e/editor/v3-design-from-listing.spec.ts` | T5 | new |
| `client/src/components/editor/v3/assistant/v3-design-from-listing.css` | T2 | new (card styles; reported 2026-12-15) |
| `api/src/modules/ai-generation/utils/crop-to-orientation.ts`, `client/src/lib/canvasState.ts` | T3 | edit (2026-12-20: 4:5) |
| `api/tests/ai-generation/infographic-prompt.builder.spec.ts`, `api/tests/ai-generation/ideogram.service.spec.ts`, `api/tests/ai-generation/ai-orchestrator.textfree-trigger.spec.ts`, `api/tests/ai-generation/ai-orchestrator.textfree-fallback.spec.ts` | T5 | edit (2026-12-20: photo prompt contract) |

## Test Commands

```bash
npm run check && npm run test:unit
npm run test:module -- editor --e2e
```

## Anti-patterns for this story

- **Do not generate before the agent chooses.** Photo-first is the whole point.
- **Do not offer features the Listing doesn't have as chips.** A feature typed in the note that the Listing lacks is left out of the image (server) and explained (card and result), never silently dropped.
- **Do not show Replace with real photo during the preview.** Only after Keep.
- **Do not call the result a photo** anywhere in the UI.

*Tasks created: 2026-12-15*
