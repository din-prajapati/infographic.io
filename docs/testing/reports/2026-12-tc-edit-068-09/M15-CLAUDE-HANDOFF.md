# Claude handoff — M-EDIT-15 generation resilience hotfix

Prepared 2026-12-16. The owner corrected the destination: **M-EDIT-15**, not M-EDIT-13. No M-EDIT-13 integration was performed.

## Task

Review and prepare the already-implemented **US-EDIT-073** repair for integration into parent milestone **M-EDIT-15 — AI design without a photo**. Reuse the existing fix; do not reimplement it or treat it as a production hotfix.

Repository: `din-prajapati/infographic.io`.

- Source branch (pushed): `hotfix/edit/generated-image-processing`.
- Runtime/tests commit: `206dc649` — `fix(edit): T1 bound image processing and preserve provider spend — US-EDIT-073`.
- Story/evidence/package commit: `9b3b0571` — `docs(edit): T2 record generation hotfix verification — US-EDIT-073`.
- Original base: `f2081fba` on `feat/edit/m-15-ai-design-without-photo`.
- Correct parent/target: `feat/edit/m-15-ai-design-without-photo`.
- Refreshed parent at handoff: `ec15cbd68e3de2bb7e391e7f6367e96c1d593eb0`. The only change since the hotfix base is the new M-EDIT-15 security-review document. Preserve it.
- Current local worktree: `D:\Dinesh\DCloud\GITDrive\Work\Products\IE-wt\tc-068-09`, checked out on the hotfix branch. Do not force-switch or discard anyone's working changes.

No PR has been opened; no merge into the parent or main, and no deployment has occurred. This handoff file is published in a subsequent documentation commit on the same source branch; the two commits above contain the repair and its verification package.

## Read first

- `AGENTS.md`, `CLAUDE.md`, `.orion/orion.yaml` and applicable workflow/rules.
- `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-073/{STORY.md,TASKS.md,scaffold.json}` from the source branch.
- `docs/testing/reports/2026-12-tc-edit-068-09/HOTFIX.md` (full evidence and review limitations).
- `REPORT.md` and `ATTEMPT-2.md` beside that report.
- Parent `milestones/M-EDIT-15-ai-design-without-photo.md` and the new `milestones/M-EDIT-15-SECURITY-REVIEW.md`.

The existing security review covers US-EDIT-065–072; it does not by itself review the new US-EDIT-073 patch. US-EDIT-073 received a separate code review approving the scoped fix.

## What was fixed

The second paid TC-EDIT-068-09 attempt generated three images in about eight seconds, then stayed in processing for over seven minutes during rehosting. Cost recording was deferred behind that work.

- Shared `generated-image-storage.ts`: one **20-second total per-image deadline** for fetch headers, body read and upload. AbortSignal reaches fetch and the storage SDK. A timeout retains the provider URL and successful siblings in order. Late results cannot overwrite the fallback; late uploads are logged as orphans.
- `StorageService.isConfigured()`: unconfigured local storage skips image download/upload entirely.
- Orchestrator and legacy processor use the same bounded rehosting contract.
- Provider spend is upserted into the existing unique-per-infographic `UsageRecord` **before rehosting**, with `creditsUsed: 0`. Successful delivery promotes it to `1`; no schema change.
- Submitted provider calls settle as a batch so partial successes retain their incurred cost if another image fails.
- The final `UsageLedger` remains append-only and one row per generation. Customer credits/trials are consumed only on successful delivery, once.
- Quota/billing readers preserve zero usage; usage-alert counts omit cost-only receipts.

No frontend, prompt, model-price, dependency or schema changes. US-EDIT-073 is already allocated; the source docs advance the EDIT story counter to **74**. Do not reuse 073 or lower a newer counter during integration.

## Suggested integration procedure

Refresh refs, inspect status and compare the parent with the source before editing. Use a clean integration branch based on the newest parent; keep the original source branch intact. For example:

```powershell
git fetch origin
git switch -c hotfix/edit/m-15-generation-resilience origin/feat/edit/m-15-ai-design-without-photo
git cherry-pick 206dc649 9b3b0571
```

If already on a suitable integration branch, reuse it instead of duplicating branches. If either commit is already integrated, do not apply it twice. Resolve conflicts by preserving newer parent changes and the repair contracts; never replace whole files with an older branch version. Review the final diff against the parent, not against main. Do not cherry-pick M-13 backdrop changes into this work.

Follow the story scope and ORION hardening rules for any integration edits. The authoritative lock is local/ignored; a new checkout may need to regenerate it through the documented harden CLI. Do not fabricate or bypass a lock.

## Verification and acceptance

Already completed on the source:

- Type checking passed, including an independent rerun.
- Full backend: **1,717 passed**. Full client: **1,587 passed, one existing skip**. Initial QualityPicker timing failures under overlapping type-check load passed isolated and full reruns unchanged; no worker settings or assertions were weakened.
- Scoped regressions: **85 passed** across seven files, including 14 new resilience and five quota/count contracts.
- A real local HTTP smoke confirmed hung headers and body connections abort, preserve fallback URLs, and start no upload; elapsed 20,312 ms. No provider called.
- Three API health endpoints returned 200 / db connected. Dev servers are stopped.
- Independent scoped code review: **APPROVE**; no correctness/security blocker.

An independent combined unit rerun reported the same passing totals, but its command session lingered after the report and was interrupted. Do not represent that separate invocation as an observed exit 0; the completed backend and client suite runs supply the passing gate evidence.

After integration, run the standard gates **sequentially once** on the final tree; repeat only for a failure or subsequent change:

```powershell
npm.cmd run check
npm.cmd run test:unit
```

For targeted integration diagnostics, from `api/`:

```powershell
npx.cmd vitest run tests/ai-generation/generation-resilience.spec.ts tests/ai-generation/image-persistence.spec.ts tests/ai-generation/usage-ledger-generation.spec.ts tests/storage/storage.service.spec.ts tests/usage/credits-charging.spec.ts tests/ai/metering-policy.spec.ts tests/usage/generation-usage-counts.spec.ts --reporter=dot
```

Verify backend health without starting a generation. No migration check is needed for this schema-unchanged patch. Update parent tracking with actual integration results; keep US-EDIT-073 In Review until parent review/merge is complete. Do not mark the entire milestone or TC-EDIT-068-09 passed based on this repair.

## Limits and spend guard

- **No further paid generation is authorized.** Two earlier attempts were separately authorized and used. Do not click Generate, regenerate, or issue a paid provider request to verify this integration. Obtain fresh explicit owner authorization for any future paid acceptance run; never infer it from the previous extra-attempt approval.
- TC-EDIT-068-09 remains failed/incomplete: generated-image visual inspection, labelled previews, Keep/Undo/Redo, PNG export and label-removal audit were not completed. A future separately authorized end-to-end run is still required to verify those.
- The deadline covers **rehosting only**. Provider-generation requests themselves still have no explicit timeout; a never-settling provider call can block before the early receipt. This is a documented follow-up, not a fixed guarantee.
- Prior failed/processing Neon rows were not repaired. Process-restart recovery and guaranteed metering during DB outage/termination are outside this patch.
- Attempt two's provider fee is unverified because the old stalled code never wrote its cost row. Do not report it as $0.
- Never print, log, stage or commit `.env` values. Do not recreate/copy credentials into the handoff. The previous local test used the approved isolated Neon branch `tc-068-09`; do not assume it still exists. Owner cleanup remains deletion of that branch after evidence review; do not delete it automatically.
- Preserve the existing no-PR instruction: prepare the integration result and report it; do not open a PR, merge, or deploy without a subsequent owner instruction.

## Return to the owner

Report the final branch/commits, parent target, tests and review outcome, conflicts resolved, and remaining acceptance gaps. State explicitly that no additional paid run, PR, merge or deployment was performed.
