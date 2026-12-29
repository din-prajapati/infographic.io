---
title: Story Card — US-EDIT-065
type: story
tags: [orion, story, phase-1.5, ai, imagery, audit, compliance]
updated: 2026-12-15
---

# Story Card — US-EDIT-065 — AI image audit record: answers, acknowledgements, label changes, export state

> **Status:** ✅ Done — merged to `main` in [PR #125](https://github.com/din-prajapati/infographic.io/pull/125) (2026-12-17); acceptance criteria verified 2026-12-29: TC-EDIT-065-01 to 06 pass; user-delete cascade checked in the schema (integration test TC-EDIT-065-07 not written). Audit records and events also seen live in paid runs 2026-12-20/26.
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-15-ai-design-without-photo](../../milestones/M-EDIT-15-ai-design-without-photo.md)
> **Size:** M
> **Depends on:** —
> **Author / reviewer:** Claude Opus (new table, retention, privacy) / Codex
> **Created:** 2026-12-15 | **Closed:** —
> **Source:** [ADR-007](../../../../../decisions/ADR-007-ai-imagery-and-listings.md) §4.1, §4.5 · ADR-006 rule 5 (no prompt text in the ledger)

---

## Story

*As* Buildographic, when an agent's AI image is ever questioned
*I want* a record of what the agent chose, acknowledged and disclosed for each AI image
*So that* we can show the agent knew the image was generated or altered, chose to use it, and was told to disclose it

---

## Acceptance Criteria

- [x] **AC1 [contract, storage]:** A new Prisma model `AiImageAudit` (one row per AI image run) holds: `id`, `userId`,
  `organizationId`, `designId?`, `propertyId?`, `runId` (generation or assistant run id, unique with `kind`), `kind`
  (`generated-property` | `background` | `photo-action` | `restyle`), `answers` (JSON, structured choices),
  `note` (string ≤ 300, optional free text), `termsVersion`, `createdAt`; and a child model `AiImageAuditEvent`
  (`auditId`, `type`: `acknowledged` | `label-removed` | `label-restored` | `exported`, `labelOn` boolean, `meta` JSON,
  `createdAt`). Added with a migration; `npm run check:migrations` passes.
- [x] **AC2 [contract, separation]:** No answer, note or prompt text is written to `UsageLedger` (ADR-006 rule 5); a
  unit test asserts the ledger write for an AI image run carries ids and amounts only.
- [x] **AC3 [API]:** `AiImageAuditService` exposes `open(run, answers, note)`, `record(auditId, event)` and
  `labelState(auditId)`. `record` is append-only (no update or delete from application code) and idempotent on
  `(auditId, type, clientEventId)`.
- [x] **AC4 [terms version]:** `termsVersion` is read from one server constant derived from
  `client/src/data/legal/terms.json` `effectiveDate` (shared module, e.g. `shared/terms.ts`); a test fails if the two
  differ.
- [x] **AC5 [retention and deletion]:** Deleting a user cascades to their audit rows. A retention job deletes audit rows
  older than `AI_IMAGE_AUDIT_RETENTION_DAYS` (default 1095 = 3 years, configurable; value to be confirmed by the BL-72
  lawyer review). `note` is never logged; logs carry ids only.
- [x] **AC6 [access]:** Audit rows are readable only by the owning organization's admins through an internal endpoint
  `GET /api/v1/ai-image-audits/:id` (JWT, organization-scoped; 404 for others). No UI in this story.
  **Owner decision 2026-12-15:** there is no organization admin role yet, so the endpoint returns only the caller's
  own records within their organization. Admin access waits for organization roles (BL-74).

---

## Out of Scope

- The label UI and Review & export rows (US-EDIT-066)
- Writing audit rows from each feature (each feature's story calls this service)
- A customer-facing download of audit records
- Changing the usage ledger or AssistantRun

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-065-ai-image-audit` · **PR:** #_____
- **Primary files touched:** see [TASKS.md](./TASKS.md)

---

## AI Implementation Prompt

```
Story: US-EDIT-065 — AI image audit record (M-EDIT-15). Read ADR-007 §4 and ADR-006 first.
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-065/.
VERIFIED CONTEXT (2026-12-15, main):
- Prisma schema: api/prisma/schema.prisma; schema changes need a migration (CI checks; see CLAUDE.md).
- Usage ledger (ADR-006): ids and amounts only — do not add answers there.
- Retention precedent: api/src/modules/assistant/assistant-retention.service.ts (daily job).
- No Terms version exists in code; terms.json has effectiveDate.
- DatabaseModule is @Global(); do not re-provide Prisma.
Rules: tests first; touch only mapped files; never log note text; /security-review required (new endpoint, new
personal data). Report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-065-01 | Unit | P0 | `open` + `record` write one audit row and append-only events | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-065-02 | Unit | P0 | Ledger write for the same run contains no answers or note | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-065-03 | Unit | P0 | Repeated event with the same `clientEventId` stored once | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-065-04 | Unit | P0 | Other organization → 404 on the read endpoint | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-065-05 | Unit | P1 | Retention job deletes only rows past the period | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-065-06 | Unit | P1 | `termsVersion` constant equals terms.json `effectiveDate` | ✅ | Passes (verified 2026-12-29, unit) |
| TC-EDIT-065-07 | Integration | P1 | User delete cascades audit rows and events | 🔲 | Not written. The cascade itself is in the schema (`onDelete: Cascade` on AiImageAudit.user and AiImageAuditEvent.audit, migration `20261215000000_ai_image_audit`), checked verified 2026-12-29. |

---

## Definition of Done

- [ ] All ACs ✅ · Gate 1 · migration check · `/security-review`
- [ ] Reviewed by Codex; squash-merged into `feat/edit/m-15-ai-design-without-photo`

---

*Story created: 2026-12-15*
