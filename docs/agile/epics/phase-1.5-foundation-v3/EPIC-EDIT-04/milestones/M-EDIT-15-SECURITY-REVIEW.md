---
title: M-EDIT-15 security review
type: review
tags: [orion, security, milestone, m-edit-15]
updated: 2026-12-16
---

# M-EDIT-15 — security review (full, `/security-review`)

> **Run:** 2026-12-16 18:25 IST (scheduled by the owner) · **Branch:** `feat/edit/m-15-ai-design-without-photo` vs `origin/main`
> **Scope:** US-EDIT-065…072 — api, shared and client changes; docs and test files excluded. Code was read, not run.
> **Bar:** only findings at confidence ≥ 8/10 after a false-positive pass are reported.

## Result

**No vulnerabilities at confidence ≥ 8.** No MEDIUM or HIGH findings were raised.

## What was checked

| Area | Files | Why it holds |
|---|---|---|
| Audit read and events | `ai-image-audit.controller.ts`, `ai-image-audit.service.ts` | Both routes look the audit up by id **and** the caller's organization **and** user (from the JWT); anything else is 404. The events body is parsed strictly: unknown keys rejected, `clientEventId` pattern-checked, `format`/`provenance` enumerated, `acknowledged` is server-only. Label removal is refused (403) where the market locks labels. |
| `auditId` added to `GET /:id/variations` | `generations.service.ts` | That endpoint's missing organization scope is pre-existing. The new id cannot be used by anyone else: both audit routes are user- and organization-scoped (404). The note and agent contact stored on the row are not returned. |
| Illustrative generation | `generations.service.ts` (`loadIllustrativeSource`) | The Property is loaded by id **and** the caller's resolved organization (never null). Chosen features must be the Listing's own; the DTO is typed and length-limited; logs carry ids and counts only. |
| Regenerate | `generations.service.ts`, `generations.controller.ts` | Now scoped to the caller's organization (was id only), refuses non-illustrative rows (422), requires `acknowledged: true`, and records the caller as the run's user. A stricter change than before. |
| Market setting | `users.controller.ts`, `users.service.ts` | Organization from the JWT; only `country` (from the supported list) and `region` (short code) accepted. Any member may set it — owner decision (roles are BL-74). |
| Old generate route | `infographics.service.ts` | Always returns 422 before any data access. |
| Deception refusals, policy, prompt builder | `assistant.service.ts`, `shared/ai-image-policy.ts`, `shared/property-features.ts`, `infographic-prompt.builder.ts` | Text checks and prompt building only; no new sinks. |
| Client | `exportProvenance.ts`, `AiImageLabel.tsx`, `DesignFromListingCard.tsx`, `designFromListing.ts`, `OrganizationPane.tsx`, `api.ts` | The XMP text is built from fixed constants and XML-escaped; no `dangerouslySetInnerHTML`/`innerHTML`. The listing photo goes through the existing `/api/proxy-image` route (unchanged by this branch). |

## Noted, not reported (below the bar or already decided)

- `GET /:id/status`, `GET /:id/variations` and `POST /:id/compose` still read a generation by id without an organization check — **pre-existing**, unchanged by this milestone; worth a separate backlog item.
- A second member of the same organization who regenerates sees the original note in their own audit — within the organization, per the AC8 owner decision.
- Any organization member can change the market — owner decision; admin-only with BL-74.

*No code was changed by this review.*
