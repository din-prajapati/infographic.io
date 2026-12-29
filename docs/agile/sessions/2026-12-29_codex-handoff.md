---
title: Codex handoff — 2026-12-29
type: session
tags: [orion, session, handoff, codex]
updated: 2026-12-29
---

# Codex handoff — 2026-12-29

Codex has been idle for a week. This note is the starting point; read it together with `AGENTS.md`.

## State of `main`

- `main` @ `ff985ce7` (2026-12-29). Merged since Codex last worked: #126 (M-EDIT-13), #127 + #128 (backgrounds, Design from my
  listing with layouts, image storage retry, 4:5 images, Ideogram 4.6 switch), #129 (expired date test), #130 and #131 (close-out docs).
- Staging deploys from `main` and runs `dad75c4` (same code; later commits are docs only). Production deploys from
  `release/production` and has **not** been promoted.
- EPIC-EDIT-04: 55/56 stories Done (US-EDIT-026 not started). M-EDIT-13, 15 and 16 Done. Gate 1 is green on `main`.

## Rules that changed or matter most now

`AGENTS.md` gained a section **Working rules for AI agents** on 2026-12-29. The short version:

1. **No paid provider call without the owner's explicit approval in chat.** Ideogram's `dry_run` billed 8 images on 2026-12-21.
2. `IDEOGRAM_PHOTO_REMIX_MODEL` stays unset (Ideogram 4.6 off) until the owner confirms its price with a photo.
3. Playwright defaults to staging: always set `PLAYWRIGHT_BASE_URL=http://localhost:5000` for local runs.
4. `git add` by exact path; never commit `Mockups/` or `docs/agile/PRD/`; never touch `.vscode/settings.json`.
5. No AI attribution in commits or PRs. Logs: ids, counts, sizes and durations only.

## Assignment closeout — 2026-12-29

Assignments 1–3 are complete and merged: US-OBS-006 #134, US-OBS-007 #135 and US-TPL-011 #136. The story cards, tasks and parent trackers record closure. Assignment 4 (M-EDIT-17 / US-EDIT-077–079) is not included in these PRs and remains pending. Remote template seeds and production promotion remain owner operations. The original assignment instructions below are retained as history.

## Assignments, in order

| # | Story | Size | Branch | Notes |
|---|---|---|---|---|
| 1 | [US-OBS-006](../epics/phase-1.5-foundation-v3/EPIC-OBS-00/stories/US-OBS-006/STORY.md) — logs carry no listing text, prompts or signed links | S | `hotfix/obs/generation-log-privacy` | Privacy fix; do first |
| 2 | [US-OBS-007](../epics/phase-1.5-foundation-v3/EPIC-OBS-00/stories/US-OBS-007/STORY.md) — the image request log shows the size sent | XS | `hotfix/obs/image-size-log` | Touches `ideogram.service.ts` like #1; land #1 first or rebase |
| 3 | [US-TPL-011](../epics/phase-2-ai-refine/EPIC-TPL-01/stories/US-TPL-011/STORY.md) — 4:5 and rental layouts | M | `feat/tpl/us-tpl-011-4x5-rental-layouts` | Seed only a local DB; screenshots for the owner |
| 4 | [M-EDIT-17](../epics/phase-1.5-foundation-v3/EPIC-EDIT-04/milestones/M-EDIT-17-ai-layout-planner.md) — AI layout planner (US-EDIT-077, 078, 079) | 13–18 h | milestone `feat/edit/m-17-ai-layout-planner` | 077 and 078 in parallel, then 079; one live call only with owner approval |

Each story has a TASKS.md with the exact file map (the CI scope check enforces it), the tasks, commit names and test commands.
Every PR goes into `main`, or into the milestone branch for M-EDIT-17; the owner merges.

## Off-limits without the owner

- Merging any PR; deploying or promoting production; Railway or Cloudflare settings (`infra/cloudflare/*.tf`).
- `prisma db push` or seeds against any non-local database; non-GET requests to staging or production.
- Turning on `IDEOGRAM_PHOTO_REMIX_MODEL`; any paid AI call.

## Old Codex worktrees (checked 2026-12-29, nothing changed)

- `.codex-worktrees/v3-slice` (`feat/edit/m-v3-default-editor`, merged): its uncommitted changes are all under `Mockups/` (the owner's drafts). Keep.
- `../IE-wt/codex-us-edit-051-implement` (`feat/edit/us-edit-051-generate-background`): an earlier version of US-EDIT-051 and US-EDIT-008, superseded by what merged in #126. History only; the owner can delete it.
- `.codex-worktrees/bg-hotfix-27b4af8`: a leftover folder, not a registered worktree.

## Known gaps (not assigned)

- TC-EDIT-065-07 (user-delete cascade integration test): the owner chose not to assign it now.
- Ideogram 4.6 price and paid test (owner), production promotion (owner), BL-72 lawyer review for market policies.
