---
title: Story Card — US-TPL-008
type: story
tags: [orion, story, tpl, compliance, profile]
updated: 2026-12-09
---

# Story Card — US-TPL-008 — Licence numbers per market

> **Status:** ⏸ On hold (owner, 2026-12-09) — multi-market needs a brainstorm first; see [M-TPL-03](../../milestones/M-TPL-03-multi-market-on-hold.md). **Not for Codex.** Re-harden every AC before un-parking.
> **Feature:** F-TPL-05 — Cross-market compliance
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-03-multi-market-on-hold](../../milestones/M-TPL-03-multi-market-on-hold.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-09 | **Closed:** —
> **Blocked by:** US-TPL-005, US-TPL-007
> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screen 9 (Agent & Brand → licences per market).

---

## Story

*As an* Indian agent who also lists Dubai property
*I want* to save my RERA number and my DLD Permit number separately
*So that* a Dubai poster can never show my Indian number under a Dubai label

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `shared/listingWorkflow.ts` agent shape gains `licenses: Partial<Record<MarketId, { number: string }>>`; `license` stays for backward compatibility and is read only by the migration in AC2. `validateListingRecord` accepts `licenses` (max 6 entries, each number ≤ 40 chars, plain text).
- [ ] **AC2 [rollback]:** Reading a saved `ListingProfile` (and an embedded design listing) whose `licenses` is missing maps the old `license` to `licenses[primaryMarket]` in memory (to `licenses.IN` when the org has no primary market, matching the "RERA" label it was shown with until now). The first save writes `licenses`; the old field is kept, so rolling back the release shows the same number as before.
- [ ] **AC3 [happy-path]:** The `agent.rera` binding (`client/src/lib/v3ListingWorkflow.ts`) takes `licenses[designMarket].number`. If there is none, the line is hidden (existing empty-value rule). A number saved for another market is **never** used as a fallback.
- [ ] **AC4 [happy-path]:** Agent & Brand (`client/src/features/agent-brand/AgentBrandPage.tsx`) replaces the single "Licence / disclosure" field with one row per market the organization uses (primary + extra markets), each labelled from `MARKETS[m].compliance.idLabel` ("India — RERA number", "UAE — DLD Permit number"); markets with an empty label (EU, CA) show no row. The V3 Listing panel's "Registration / licence" field (`V3ListingPanel.tsx`) edits the number for the listing's market only, labelled the same way.
- [ ] **AC5 [security]:** The profile endpoint (`PUT /api/v1/listing-profiles`) stores `licenses` only for the caller (`req.user.id`, existing behaviour); licence numbers are never logged (existing redaction) and never sent to the AI Assistant's model calls.
- [ ] **AC6 [regression]:** Existing designs keep their bound text until facts are re-applied; `listingWorkflow` and `listingBindings` tests pass with new per-market cases.

---

## Out of Scope

- Validating a licence against a government registry
- Per-agent licences inside a Team (each user already has their own profile)
- Disclaimer paragraphs (US-KIT-006)

---

## Engineering / PR

- **Branch:** `feat/tpl/epic-tpl-01-market-templates`
- **PR:** #_____ (M-TPL-03 PR)
- **Primary files touched:**
  - `shared/listingWorkflow.ts` (+ tests) — `licenses`, migration helper `licensesOf(agent, primaryMarket)`
  - `api/src/modules/properties/dto/property.dto.ts`, `properties.service.ts` — accept and persist `licenses`
  - `client/src/lib/v3ListingWorkflow.ts` — binding by design market
  - `client/src/features/agent-brand/AgentBrandPage.tsx`, `client/src/components/editor/v3/V3ListingPanel.tsx`

---

## AI Implementation Prompt

```
Story: US-TPL-008 — Licence numbers per market.
No DB migration: ListingProfile.record is JSON. Migrate old `license` in a pure read helper, keep the old field.
Never fall back to another market's number. Touch only listed files. Gates 1, 2, 4.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-TPL-008-01 | Unit | P0 | licensesOf({license:'PR/GJ/1'}, 'IN') → { IN: { number:'PR/GJ/1' } } | 🔲 | |
| TC-TPL-008-02 | Unit | P0 | Bind agent.rera for AE design with only IN saved → line hidden | 🔲 | |
| TC-TPL-008-03 | Unit | P0 | Bind for AE with AE saved → "DLD Permit 71234567" | 🔲 | |
| TC-TPL-008-04 | Unit | P1 | validateListingRecord rejects a 41-char number | 🔲 | |
| TC-TPL-008-05 | Manual | P1 | Agent & Brand for an IN+AE org shows two licence rows | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · tests recorded · Gates 1, 2, 4 pass
- [ ] US-KIT-006 note: reuse `licenses`
- [ ] PR merged · [TASKS.md](./TASKS.md) checked · status ✅ Done
