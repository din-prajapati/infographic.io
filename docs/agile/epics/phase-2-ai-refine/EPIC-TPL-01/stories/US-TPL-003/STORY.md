---
title: Story Card — US-TPL-003
type: story
tags: [orion, story, tpl, locale]
updated: 2026-12-08
---

# Story Card — US-TPL-003 — Primary market and extra markets per organization

> **Status:** ⏸ On hold (owner, 2026-12-09) — multi-market needs a brainstorm first; see [M-TPL-03](../../milestones/M-TPL-03-multi-market-on-hold.md). **Not for Codex.** Re-harden every AC before un-parking.
> **Feature:** F-TPL-02 — Market data layer + saved default market
> **Epic:** [EPIC-TPL-01](../../EPIC.md)
> **Milestone:** [M-TPL-03-multi-market-on-hold](../../milestones/M-TPL-03-multi-market-on-hold.md)
> **Linear:** LIN-XXX
> **Size:** M
> **Created:** 2026-12-08 | **Closed:** —
> **Supersedes:** US-MKT-002 (EPIC-MKT-01). **Closes:** [BL-05](../../../../BACKLOG.md) (`resolveLocale()` accepts `orgDefault` but nothing stores it).
> **Blocked by:** US-TPL-002

> **Mockup:** [Mockups/epic-tpl-01/index.html](../../../../../../../Mockups/epic-tpl-01/index.html) — screen 1 (Settings → Organization → Market). Match its layout and copy; colours come from the existing theme tokens, not the mockup's literals.
---

## Story

*As an* agency that markets listings in one country
*I want* to set my organization's primary market once in Settings, and add other markets only if I sell there too
*So that* a one-country agent never sees a market choice again, and a multi-country agency can switch when it needs to

---

## Acceptance Criteria

- [ ] **AC1 [happy-path]:** `api/prisma/schema.prisma` adds `Organization.primaryMarket String?` and `Organization.markets String[] @default([])` (extra markets, never containing the primary) with a migration under `api/prisma/migrations/`; existing rows stay `null` / `[]`.
- [ ] **AC2 [happy-path]:** `GET /api/v1/users/organization` returns `primaryMarket` and `markets`; new `PATCH /api/v1/users/organization` with body `{ primaryMarket?: MarketId | null, markets?: MarketId[] }` saves it for **the caller's own organization** (taken from `req.user`, never from the body) and returns the updated value.
- [ ] **AC3 [error-path]:** A value outside `MarketId` returns 400 with `{ message: 'market must be one of IN, US, GB, CA, AE, EU' }`; more than 6 entries or duplicates → 400; the primary is removed from `markets` if sent in both; nothing is written on error.
- [ ] **AC4 [security]:** Unauthenticated requests get 401 (`AuthGuard('jwt')`); a body containing `organizationId` is ignored; the endpoint cannot change `planTier`, `monthlyLimit` or any other column (DTO whitelist).
- [ ] **AC5 [happy-path]:** Settings → Organization (`client/src/features/settings/panes/OrganizationPane.tsx`) shows a "Primary market" select (Detect automatically, India, United States, United Kingdom, Canada, UAE, Europe) and, below it, "Also market listings in" checkboxes for the other markets; it saves on change with a "✓ Saved" confirmation, shows a one-line preview of a sample price and rooms in the chosen market, and the settings search registry lists it under "market", "country", "currency" and "region" (`settingsRegistry.ts`).
- [ ] **AC6 [happy-path]:** Every client `resolveLocale()` call (`PropertyDetailsForm.tsx`, `AIChatBox.tsx`, and the V3 equivalents) passes `orgDefault: localeForMarket(org.primaryMarket)`; precedence stays override → typed symbol → org default → timezone → none.
- [ ] **AC7 [null-input]:** `primaryMarket = null` ("Detect automatically") behaves exactly as today (timezone fallback); `markets = []` means a single-market organization — no switcher anywhere (US-TPL-004).

---

## Out of Scope

- Per-user market override (EPIC-MKT-01 US-MKT-005); the Property's own market is US-TPL-007
- Roles/permissions on who may change org settings (EPIC-ORG-01)
- Changing billing currency

---

## Engineering / PR

- **Branch:** `feat/tpl/epic-tpl-01-market-templates`
- **PR:** #_____ (M-TPL-01 PR)
- **Primary files touched:**
  - `api/prisma/schema.prisma` + new migration folder
  - `api/src/modules/users/users.controller.ts`, `users.service.ts`, new DTO under `api/src/modules/users/dto/`
  - `api/tests/users/organization-market.spec.ts` (new, mock-based)
  - `client/src/lib/api.ts` — `usersApi.updateOrganization`
  - `client/src/features/settings/panes/OrganizationPane.tsx`, `settingsRegistry.ts`
  - `client/src/components/editor/PropertyDetailsForm.tsx`, `client/src/components/ai-chat/AIChatBox.tsx` (and V3 callers found by `grep -rn "resolveLocale(" client/src`)

---

## AI Implementation Prompt

```
Story: US-TPL-003 — Saved default market per organization (supersedes US-MKT-002, closes BL-05).
Org id ALWAYS from req.user; validate against MarketId from shared/locale.ts (US-TPL-002). Prisma via the
singleton import pattern in CLAUDE.md; do not re-provide PrismaService. Add the migration with
npx prisma migrate dev --schema=api/prisma/schema.prisma --name org_markets (or hand-write SQL matching
existing migration style). Touch only listed files. Gate 1 + Gate 4 (API smoke).
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-TPL-003-01 | Unit | P0 | PATCH {primaryMarket:'IN', markets:['AE']} → saved on req.user's org | 🔲 | |
| TC-TPL-003-02 | Unit | P0 | PATCH {primaryMarket:'FR'} → 400, no write | 🔲 | |
| TC-TPL-003-03 | Unit | P0 | PATCH {primaryMarket:'GB', organizationId:'other'} → writes caller's org only | 🔲 | |
| TC-TPL-003-04 | Unit | P1 | resolveLocale with orgDefault en-IN and no symbol → source org-default | 🔲 | |
| TC-TPL-003-05 | Manual | P1 | Settings → Organization → Primary market = UK → new listing price shows £ | 🔲 | |

---

## Definition of Done

- [ ] All ACs ✅ · tests recorded · Gates 1, 2, 4 pass
- [ ] Migration added to the BL-54 production migration check list
- [ ] BL-05 marked closed in BACKLOG.md
- [ ] PR merged · [TASKS.md](./TASKS.md) checked · status ✅ Done
