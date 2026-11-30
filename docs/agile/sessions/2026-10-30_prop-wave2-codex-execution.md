---
title: PROP day-2 Codex execution and deferred Opus review
type: session
domain: PROP
created: 2026-10-30
---

# Authorized execution plan

The product owner authorized Codex QA, independent test author, implementation,
and internal reviewer agents for US-PROP-002 and US-PROP-005 in parallel. This is
a session-specific exception to ADR-004 engine assignments, including Opus-only
migration authorship for 002. Opus independent review and required security review
are deferred until Claude quota is available. No main merge, deploy, seed refresh,
or story closeout is authorized by this implementation session.

## Isolation and dependencies

- `feat/prop/us-prop-002-structured-price`: `.codex-worktrees/prop-002`, based on
  remote M-PROP-01 tip `8d41493` (includes 001).
- `feat/prop/us-prop-005-template-version`: `.codex-worktrees/prop-005`, based on
  remote M-PROP-03 tip `39b4cf0` (includes 004).
- The main checkout and pre-existing uncommitted files are left untouched.
- Existing dependencies are linked into worktrees; no environment files copied.
- The ORION CLI is available through its public executable:
  `node D:/Dinesh/DCloud/GITDrive/Repos/orion-ai-sdlc/bin/orion.mjs`.

## Readiness findings

- Neither story initially had an authoritative hardening lock.
- Both initially lacked an error-path AC required by project defaults.
- ORION emits `per-domain-gap`: PROP has no specific AC coverage configuration;
  certification uses only default happy-path/error-path requirements.
- QA will align 005's stale dependency and refresh instructions with the newer
  runbook: 004 precedes 005, no dependency on 001, real seed refresh after merge.
- Database: use only the additive 002 migration, stop on drift/reset prompts,
  never edit an applied migration or reset the shared dev/staging database.

## Required handoff

Record actual check/test exit codes, manual checks and unresolved work in each
story. Codex internal approval is not Opus approval. Leave story status awaiting
independent review; final delivery still requires CI, Opus, milestone approval,
deployment checks and tracker closeout.

## Results and resume points

- US-PROP-005 saved in six local per-task commits, tip `862f130`, branch
  `feat/prop/us-prop-005-template-version`. Codex internal review APPROVE.
  Gate 1: check exit 0; unit exit 0, 838 backend and 407 client passing, one
  existing skipped client test. Targeted suite 23/23 after independent RED run.
  Live production-loader HTTP checks passed for metadata mapping, provenance
  create/update/get/list, invalid versions and request metadata protection.
  `--refresh --dry-run` previews five version 1 -> 2 updates; no refresh executed.
  File-scope check passed. Awaiting Opus independent/security review.
- US-PROP-002 saved in seven local per-task commits, tip `ccbba28`, branch
  `feat/prop/us-prop-002-structured-price`. Gate 1 check and unit both exit 0:
  919 backend and 375 client passing, one existing skipped client test.
  Targeted parser/locale/prompt/printed suite 137/137 after separate RED run.
  Codex internal review REQUEST CHANGES: `PropertiesService.PROPERTY_FIELDS`
  discards all four new fields. Service and its existing unit spec were outside
  the original file map; scope approval was requested asynchronously and is
  still pending. Do not silently widen scope or mark this story complete.
- The live 002 HTTP check passed invalid/null validation on POST and PUT but
  exited 1 on the known persistence blocker. After scope approval: extend the
  file map, add failing persistence tests via a separate agent, implement the
  allow-list extension, rerun targeted/full gates and HTTP, obtain internal
  re-review, and save a follow-up task commit. No new migration is needed.
- Migration `20261030135830_prop_price_fields` generated and applied successfully
  with Prisma migrate dev, exit 0; additive nullable Property columns only,
  no drift/reset. The applied migration must never be edited.
- All throwaway test users, orgs, properties and designs were cleaned up in their
  verification scripts. Read-only post-check: 191 designs, zero Properties,
  zero linked designs, five curated templates still without stored metadata.
- Local API processes started for verification were stopped. No pushes, PRs,
  milestone merges, production deployment, live seed refresh or closeout occurred.
- Evidence logs and executable HTTP probes: main checkout `.agent-logs/prop-*`.
  They contain no credentials; environment files stayed outside agent worktrees.
- Both story folders include their test scenarios, evidence, scoped runtime map,
  ENV declaration and per-story rules scaffold. ORION locks are local worktree
  state and should be checked again before continuing.

## Resume: Codex implementor and independent Opus review

- User requested continuation with Codex implementing and Opus reviewing.
- Both independent static reviews completed successfully through the installed
  Claude CLI, model `claude-opus-5-5`, with tools disabled. Each reviewer received
  the story contract, full story diff and complete changed source. Reviewers did
  not execute checks. Durable reports are `OPUS-REVIEW.md` in each story folder
  in its existing `.codex-worktrees/prop-002` or `prop-005` checkout; raw evidence
  is under `.agent-logs/opus-review-prop-002` and `opus-review-prop-005`.
- US-PROP-005: Opus APPROVE, security PASS, no blocking findings. Non-blocking
  suggestions are recorded without changing production scope. Post-merge seed
  refresh and live curated-data assertions remain deferred; story is not Done.
- US-PROP-002: Opus REQUEST CHANGES solely for the known PropertiesService
  allowlist blocker; additive migration and security review passed. Explicit
  approval to add the service and its existing unit spec was requested again
  through the asynchronous user question. No answer has arrived yet; no service
  or test changes made while that decision is pending. Once approved, follow the
  separate test-author RED, implementation, gates, live HTTP and Opus re-review
  sequence above. Never modify the already-applied migration.
- No push, PR, milestone merge, production deploy, live seed refresh or closeout
  performed during this resume. Main checkout's unrelated changes retained.

US-PROP-005 resume Gate 1: npm run check exit 0; npm run test:unit exit 0 (838 backend, 407 client passed, one existing client skip). Review and gate evidence recorded in the story checkout. US-PROP-002 scope approval remains pending.

## Approved persistence follow-up completed

- User explicitly approved PropertiesService changes and the requested unit spec extension. T8 added four allowlist keys; independent RED 4 failed /34 passed, service GREEN 38/38; three generation-service contract cases also added to the already-scoped parser spec (58/58).
- Final check exit 0; final unit exit 0: 928 backend, 375 client passed, one existing skip. Live authenticated POST/PUT/GET, direct DB persistence, omitted-field preservation, zero amount and invalid/null validation passed. Cleanup and API stop passed; post-check retained 191 designs, zero Properties and zero linked designs.
- Final independent Opus review APPROVE/security PASS, no blocking findings. Durable OPUS-REVIEW-T8.md in US-PROP-002 folder; original failed review retained as history. No migration edits, push/PR/merge, production deploy, seed refresh or closeout.
- Remaining: original T7 browser sender/legacy request evidence, CI, staging migration deployment/BL-50 and milestone review/merge. US-PROP-006/007 begin after 002 merges into its milestone per the runbook.

Saved T8 follow-up commit: 409762c on feat/prop/us-prop-002-structured-price. File-scope check exit 0: all 24 changed files in the full story diff are in scope. Story worktree clean after commit; no push performed.
