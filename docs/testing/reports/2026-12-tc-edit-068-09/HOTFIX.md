# TC-EDIT-068-09 repair — US-EDIT-073

Status: ready to package for parent-milestone review; locally verified and code-reviewed. Runtime repair commit: `206dc649`.

Branch: `hotfix/edit/generated-image-processing`, based on `f2081fba` on parent milestone `feat/edit/m-15-ai-design-without-photo` (M-EDIT-15).

The additional paid attempt generated three images in about eight seconds, then stalled for over seven minutes during rehosting. No terminal usage row was written. [Recorded failure](ATTEMPT-2.md).

Repair scope:

- Bound each complete rehosting operation (download, body read, upload) to 20 seconds and cancel network work on timeout.
- Return the provider URL immediately when storage is unconfigured; preserve successful sibling uploads and original ordering on partial failure.
- Persist provider spend before rehosting, independently of customer charging; preserve partial batch costs on provider failure.
- Keep one terminal append-only usage-ledger row and charge only once for a delivered design.
- Preserve zero usage in quota/billing readers and omit cost-only receipts from usage alerts.

Verification:

- New generation-resilience tests: 14 pass (fake timers cover hung headers, bodies, uploads, shared deadline, late body/upload, ordered siblings, partial provider success, early spend, delivery promotion and both entry points).
- New count-compatibility tests: 5 pass; existing usage-limit tests: 31 pass. Four original counter regressions and the missing alert filter were reproduced before correction.
- A separate local HTTP server smoke used real Node fetch against hung headers and a hung response body. Both connections were aborted, both fallback URLs preserved, no upload started; completed in 20,312 ms. No provider called.
- `npm run check`: passed, including an independent rerun. Final scoped regression: 85 pass across seven files. Four old late-create receipt fixtures in `metering-policy.spec.ts` were adapted to assert early cost and final delivery promotion with unchanged cost values.
- Full unit suites: backend 1,717/1,717, client 1,587 passed plus one existing skip (115 backend files, 121 client files), both completed successfully. An independent exact `npm run test:unit` rerun reported the same passing totals; its command session lingered after the final report and was interrupted during cleanup, so a separate exit-0 claim is not made for that rerun. No test weakening or changed worker settings. The initial client run had three QualityPicker timing failures during concurrent type checking; isolated rerun and both subsequent full client test reports passed unchanged.
- Runtime API smoke: HTTP 200 / `status:ok`, `db:connected` at `localhost:5000/api/health`, `localhost:5000/api/v1/health`, and `localhost:3001/api/v1/health`. Servers stopped after smoke.

Gate 2/3: N/A, backend-only repair with no frontend changes. Schema/migration checks: N/A, schema unchanged. No additional paid generation was made. Prior failed/processing test rows were left untouched; restart recovery for pre-existing runs and guaranteed writes during DB outage/process termination are outside this patch. The 20-second deadline bounds rehosting only: provider-generation calls themselves still have no explicit timeout, and a never-settling provider call can still block before the early receipt. That separate transport limit needs follow-up; it was not the stall observed in attempt two.

Independent review: APPROVE for the scoped repair, subject to the full gate and documentation cleanup (now complete). No correctness/security blocker; no schema, dependency, frontend or secret changes.

Package is ready now for M-EDIT-15: branch `hotfix/edit/generated-image-processing` → `feat/edit/m-15-ai-design-without-photo`. Suggested title: `[US-EDIT-073] Bound generated-image processing and preserve provider spend`. Proposed body: “After Ideogram returned three images, image rehosting could hang indefinitely and defer all spend recording. Bound rehosting to 20 seconds with cancellation/provider-URL fallback, record provider spend before rehosting, and charge once only on successful delivery. Partial provider successes retain their costs; zero-use receipts do not consume quota. Validation: type checks, 3,304 unit passes (one existing skip), 85 scoped regressions, real HTTP abort smoke, API health and code review.”

No PR was opened or merged (the earlier no-PR instruction remains). Parent review/merge is the remaining integration step; neither this hotfix nor its mock tests establish that the full paid label/export flow passed. Production deployment is outside this repair. No new paid run was performed; only the two earlier separately authorized attempts exist.

## Integration into M-EDIT-15 (Claude, 2026-12-16)

Followed [M15-CLAUDE-HANDOFF.md](M15-CLAUDE-HANDOFF.md).

- **Integration branch:** `hotfix/edit/m-15-generation-resilience`, cut from `feat/edit/m-15-ai-design-without-photo` at `ec15cbd6` (includes the M-EDIT-15 security review, preserved).
- **Cherry-picked:** `206dc649` → `dbe8ed64` (runtime + tests), `9b3b0571` → `ba04bee2` (story + evidence), `363c949c` → handoff doc. No conflicts. Neither commit was already on the parent. The source branch is untouched. The EDIT story counter stays at 74.
- **Review against the parent (not main):** no blocker.
  - The storage deadline covers fetch, body and upload, aborts on timeout and keeps the provider URL; late uploads are logged as orphans.
  - Spend is upserted before rehosting with `creditsUsed: 0`; finalization only promotes it to 1 (cost not re-added).
  - `allSettled` keeps partial spend.
  - The counters now read 0 as 0 (`?? 1`); no other code path creates a `creditsUsed: 0` row.
  - Logs carry ids and error names only.
  - No schema, dependency or frontend change.
- **Gates, run once on the final tree, sequentially:**
  - `npm run check` passed.
  - `npm run test:unit` passed: backend 1,717/1,717 (115 files), client 1,587 + 1 existing skip (121 files).
  - Targeted diagnostics: 122 passed across 8 files (the 7 listed in the handoff plus `illustrative-property-generation.spec.ts`).
- **Health, no generation:** local NestJS + Express against a throwaway migrated Postgres, with placeholder provider/OAuth keys. `GET /api/health`, `/api/v1/health` (5000) and `/api/v1/health` (3001) all returned 200 with `db: connected`. Servers stopped.
- **Not done:** no paid generation, no PR, no merge, no deployment. US-EDIT-073 stays In Review. TC-EDIT-068-09 remains failed/incomplete and needs a separately authorized end-to-end run. The provider-call timeout is a documented follow-up.
