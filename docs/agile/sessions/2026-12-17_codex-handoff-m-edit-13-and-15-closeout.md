---
title: Codex handoff — M-EDIT-15 closeout and M-EDIT-13 finish (incl. paid run)
type: session-handoff
tags: [orion, handoff, codex, m-edit-13, m-edit-15, adr-007]
updated: 2026-12-17
---

# Codex handoff — 2026-12-17

Written by the planning session. Read [CLAUDE.md](../../../CLAUDE.md) first: its rules apply. In particular:
no AI/tool attribution lines in commits or PR bodies, and the commit format is
`{type}({scope}): T{n} {summary} — {US-ID}`.

> **UPDATE 2026-12-17 (later):** M-EDIT-13 is now MERGED to `main` too: PR #126, merge commit `27b4af8`.
> All checks were green. It includes main, M-EDIT-15 and the ADR-007 option-A note.
> So in Task B, skip steps 1 and 4 (the merge and the PR). Do the review (step 2) and the ONE paid run (step 3)
> on `main`, on a branch `test/edit/m-13-paid-run`. Then close out M-EDIT-13 the same way as Task A
> (US-EDIT-062, 063 and 051 set to Done; the milestone; the EPIC; TEAM_STATUS; ROADMAP). Any fix found goes to a
> `hotfix/edit/<slug>` branch and PR.

## Where things stand

- **M-EDIT-15 (AI design without a photo) is MERGED to `main`:** PR #125, merge commit `cedfc7e`, 2026-12-17.
  - It contains US-EDIT-065…073 and ADR-007.
  - The full security review found nothing at confidence ≥ 8 (`milestones/M-EDIT-15-SECURITY-REVIEW.md`).
  - Paid test TC-EDIT-068-09 passed on attempt 3 (`docs/testing/reports/2026-12-tc-edit-068-09/ATTEMPT-3.md`).
  - Rebase-and-merge was not possible because the branch contains merge commits, so a merge commit was used. Every task commit is still on `main`.
- **M-EDIT-13 (Generate a background) is BUILT but NOT merged:** branch `feat/edit/m-13-generate-background`.
  - It contains US-EDIT-062, 063 and 051. Gate 1 was green on the branch.
  - It was built on the M-EDIT-15 branch, so it is about 158 commits behind `main`.
  - It has never had a real run of the listing-photo path, which needs R2 storage.
- **One planning commit is not on `main` yet:** `b0a634a` on `claude/happy-carson-vlbojm`. It is ADR-007 §2a, the "option A" note.

Paths below are relative to `docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/` unless they start with `docs/` or a code folder.

## Owner decisions already made (do not reopen)

### Labels and image content (ADR-007)

- **Background made with the listing photo as a style reference** is a NEW image (option A). It gets
  `aiLabel {kind:'illustrative', on:true, auditId}` and opens an audit record per run.
- **Background without a photo** is decorative and never shows a house. It gets no label.
- The server returns `backdropUsedPhoto`. The browser must not guess it.
- Editing the real photo ("Digitally enhanced") belongs to M-EDIT-14, which is not planned yet.
- Every text-free image request uses a non-DESIGN style and a negative prompt against text, letters, numbers,
  signage, watermarks, number plates, license plates and vehicle registration. The prompt has no "real estate",
  "marketing" or "design" framing.
- A parking feature is drawn as an empty parking area with no vehicles. This is done for illustrative images; for
  backgrounds it is done through the negative prompt.

### Server choices on 062 (accepted)

- Only photos in our own bucket (`design-media/<org or user>/`) are staged.
- No photo gives a decorative background, never a house.
- The mood text gets the deception check before credits. Unlisted features are removed and returned as
  `backdrop.leftOutFeatures`. Digits, contact details and names are stripped.

### Access

- Ownership: status, variations, compose and regenerate return 404 for anyone outside the design's organization.
  This came from M-EDIT-15 and is already merged into the M-EDIT-13 branch.

## Task A — M-EDIT-15 closeout (docs only, small)

On a branch `docs/edit/m-15-closeout` from `main`:

1. Set US-EDIT-065…073 STORY.md status to ✅ Done (closed 2026-12-17, PR #125). TC-EDIT-067-09 stays
   ⏭️ Waived. The plate fix is verified in Task B's paid run.
2. Set the M-EDIT-15 milestone to ✅ Done.
3. Update the parent tables:
   - `EPIC.md`: the M-EDIT-15 row, story rows 45–53 set to ✅, and the status count set to 49/53;
   - `docs/agile/AGILE_INDEX.md`, `docs/agile/PHASE_TRACKER.md`, `docs/agile/ROADMAP.md` and
     `docs/agile/TEAM_STATUS.md`: record the merge.
4. Add BL-73 as "✅ Done (PR #125)" in `docs/agile/BACKLOG.md`.
5. Commit with `docs(edit): close M-EDIT-15 — US-EDIT-065..073` and open a PR. Squash is fine for docs. Do not merge it
   without the owner.

## Task B — M-EDIT-13 finish

On `feat/edit/m-13-generate-background`:

### 1. Bring it up to date. Merge, never force-push.

```bash
git fetch origin
git checkout feat/edit/m-13-generate-background
git merge origin/main                        # resolve; M-EDIT-15 code is already in both sides
git merge origin/claude/happy-carson-vlbojm  # brings ADR-007 option-A note (b0a634a)
npm run check && npm run test:unit
```

If `npm run check:migrations` can run against an empty Postgres, run it. The branch adds 2 migrations: requestId
and progress.

### 2. Code review against the stories

Review against `stories/US-EDIT-062`, `063` and `051` (STORY.md acceptance criteria and TASKS.md file maps), plus
ADR-007. Check that the changed files are in the TASKS.md maps; CI runs `scripts/check-task-scope.mjs`. Add any
missing, approved file to the right map. Do not use the `scope-override` label.

### 3. ONE paid run of the listing-photo path (TC-EDIT-051-07 photo path)

- **Approval:** ask the owner in this session and wait for an explicit yes before spending. One run, no retry
  without a new approval.
- **Spend:** about 5 credits plus 3 provider images.
- **Needs:** local `npm run dev` with R2 configured (`R2_PUBLIC_URL` and the R2 credentials) and a property that has
  one real photo stored in our bucket.
- **Path:** V3 editor → Assistant → Generate a background → mood such as "Diwali evening, warm lights, with a
  swimming pool" (the property has no pool) → one Generate.

Record:

- three options, no stall (the US-EDIT-073 timeout bound applies);
- `backdropUsedPhoto: true`; every option labelled "Illustrative image"; an audit record opened with an auditId;
- the pool left out and the agent told;
- no text, letters, numbers or number-plate marks in any image (check this explicitly);
- exactly 5 credits charged once; a repeat with the same requestId charges nothing; the provider cost is recorded;
- Keep is one undo step; removing the label shows the confirm and writes a label-removed event; the exported PNG
  carries the XMP (check with exiftool);
- the logs contain no mood, listing or prompt text.

Write the evidence to `docs/testing/reports/2026-12-tc-edit-051-07/PHOTO-PATH.md`. If it fails, stop and report;
do not retry.

### 4. Open the M-EDIT-13 PR

Open it only when Gate 1 is green on the final commit and the paid run has passed, and only after the owner says so.

- **Title:** `[M-EDIT-13] Generate a background`.
- **Body:**
  - the milestone summary;
  - the stories table;
  - the owner decisions above;
  - the Gate 1 results;
  - links to the paid run evidence, both the no-photo run and PHOTO-PATH.md.
- **Merge strategy:** if the branch has merge commits, a merge commit is acceptable, as with #125.
- Do not merge without the owner.

## Not in scope here

US-EDIT-064 (typed background requests; not written), M-EDIT-14 (paid photo actions; not planned) and US-EDIT-026
(M-EDIT-10).

Backlog items stay as backlog: BL-72 (Terms: lawyer review before go-live), BL-74 (organization roles), BL-75, BL-76
and BL-57 (production promotion).
