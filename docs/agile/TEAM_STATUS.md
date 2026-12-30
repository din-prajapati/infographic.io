# Team Status Board — InfographicAI

> **Closeout — 2026-12-30:** M-EDIT-18 Check before you send (US-EDIT-080 to 088) is Done and merged into `main` in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (rebase, `f6302eef`). The Assistant checks listing facts, placeholders and layout before export, with one-tap fixes, live progress and design ideas that fit the listing; QA findings 01–08, 10–13 and 15 from 2026-12-29 are fixed (QA-14 improved, QA-09 open as template data). EPIC-EDIT-04: **64/68 Done**; open: US-EDIT-026 and M-EDIT-17 (US-EDIT-077 to 079). Two owner-approved paid checks on localhost, $0.0009 in total, 0 credits. On staging via `main`; production promotion remains an owner operation.

> **Closeout — 2026-12-29:** US-OBS-006 ([#134](https://github.com/din-prajapati/infographic.io/pull/134)), US-OBS-007 ([#135](https://github.com/din-prajapati/infographic.io/pull/135)) and US-TPL-011 ([#136](https://github.com/din-prajapati/infographic.io/pull/136)) are Done and merged into `main`. OBS: **2/7 Done, 5 remaining**; M-OBS-01/02 remain open, including US-OBS-005 T5 / BL-34. TPL: **7/7 active stories Done, 4 on hold**; M-TPL-02 is complete at **3/3**. Four reviewed portrait/rental screenshots and the plain-text invitation change are in US-TPL-011. Staging/production template seeding and production promotion remain owner operations. No paid calls.

> **Update — 2026-12-29 (later):** US-EDIT-065 to 070 verified — their acceptance criteria are covered by passing tests (unit, plus the mocked browser tests TC-EDIT-066-04, 068-05 and 068-08) and the US-EDIT-070 findings. M-EDIT-15 is done; EPIC-EDIT-04 is at 55/56 stories Done. One gap is recorded, not hidden: the user-delete cascade integration test TC-EDIT-065-07 was never written (the cascade is in the schema).

> **Update — 2026-12-29:** EPIC-EDIT-04: M-EDIT-13 (Generate a background) and M-EDIT-16 (Design from my listing makes finished designs) are done — merged to `main` in [PR #127](https://github.com/din-prajapati/infographic.io/pull/127) (with #128, rebase) on 2026-12-28 and live on staging (`dad75c4`). M-EDIT-15 is merged; US-EDIT-065 to 070 still need their acceptance criteria verified. EPIC-EDIT-04 is at 49/56 stories Done. Open: Ideogram 4.6 for photo designs stays switched off until its price with a photo is confirmed; production is not yet promoted.

> **Update — 2026-12-15:** EPIC-TPL-01 (Market-Ready Templates) is done at its current scope. M-TPL-01 (real photos, the market data layer, the listing country setting the market, regional photo sets and country tags: US-TPL-001, 002, 004, 007) merged to `main` in [#121](https://github.com/din-prajapati/infographic.io/pull/121) and [#122](https://github.com/din-prajapati/infographic.io/pull/122). M-TPL-02 (market wording and the registration label, plus WhatsApp Post and Status templates: US-TPL-005, 006) merged in [#123](https://github.com/din-prajapati/infographic.io/pull/123). The visual review and E2E were deferred by the owner, to be run later on the V3 editor. M-TPL-03 (multi-market) stays on hold.

> **Update — 2026-12-10:** EPIC-PAY-06 (Credits & Usage Metering): M-PAY-06 — usage ledger, quality tiers, fair use, cost monitoring (US-PAY-117 to 123) — merged to `main` in [#116](https://github.com/din-prajapati/infographic.io/pull/116), and M-PAY-07 — credits per organization, plans v2 (Starter added, Brokerage retired), charge on success, HD by plan with trials, GST at checkout, pricing page v2, Free watermark (US-PAY-125 to 132) — merged in [#117](https://github.com/din-prajapati/infographic.io/pull/117). Before the new plans can be sold the owner creates ten GST-inclusive Razorpay Plans and sets their ids (HUMAN_TASKS #10); until then checkout answers 503 `plan_not_configured`. Open: spike US-PAY-124 (Ultra's model). API and Brokerage plans are a future phase.

> **Update — 2026-12-07:** M-EDIT-12 (Quick edit v2, ✦ Ask, message storage — US-EDIT-054 to 061) merged to `main` in [PR #114](https://github.com/din-prajapati/infographic.io/pull/114) on 2026-12-05, after M-EDIT-11 assistant mockup parity ([PR #113](https://github.com/din-prajapati/infographic.io/pull/113)) and with the Node 22 boot fix ([PR #115](https://github.com/din-prajapati/infographic.io/pull/115)). ADR-005 accepted. Next: EPIC-PAY-06 Credits & Usage Metering (M-PAY-06, stories being refined).

> **Update — 2026-12-01:** the V3 editor + Listing Workspace merged to `main` in [PR #91](https://github.com/din-prajapati/infographic.io/pull/91) (2026-11-30). Phase 1.5 now has **28/42 stories Done** (EDIT 21/25 · PROP 7/12 · OBS 0/5); US-PROP-005 closed 2026-12-01 after its staging seed refresh. **Staging** deploys from `main`; **production is paused on `release/production` @ `4334eab`** and is promoted only through [BL-57](BACKLOG.md). Staging acceptance sweep [BL-56](BACKLOG.md): automated parts passed 2026-12-01; your UI/font fidelity review and an independent code review remain. Next: M-PROP-02 Brand profile · M-EDIT-08 AI Assistant · M-EDIT-10 · M-OBS-01.


> **Audience:** Engineering leads and domain teams  
> **Purpose:** Per-domain view of what's in progress, what's next, and what's blocked — mapped to epics and stories.  
> **Update cadence:** When a story status changes (start / block / complete).  
> **Last updated:** 2026-12-30 — M-EDIT-18 closeout (PR #138); older dated domain history remains below.
> places: it called EPIC-PAY-05 "scaffolded, not started" when 11 of its 12 stories are
> code-complete, and it showed INFRA at "Task 3 next" when M-INFRA-01's three stories shipped
> 2026-08-31. Refreshed against the actual story cards, not against this board's own history.
>
> **The pattern worth naming:** almost every 🟡 on this board is code-complete and open on a
> *manual* check — a real checkout, a real inbox, a staging spot-check. The queue is not
> engineering-bound; it is bound on a handful of human verifications, several of which have been
> outstanding for weeks. See BL-29 for the one place that has become a live risk.

---

## V3-only update — 2026-11-07

V3 work is committed on isolated branches, not merged to main. Current candidate: `codex/v3-arrange-opus`; protected checkpoint:b69074b; Arrange reference styling:3b8a150. M-EDIT-11 has13 locally verified story cards, with Arrange tracked under the approved no-new-card exception. Arrange review repairs `7ae0fe0` are independently approved; fresh type/unit/build checks pass, and133 browser cases are covered across the full run and a Preview rerun (one initial timeout retained). US-EDIT-027 remains7/8 ACs because same-document navigation confirmation is missing. No formal milestone/story closure or deployment. Other domain rows below retain their earlier dated status; this update does not claim a new cross-domain audit. Current checklist/draft review package: `Mockups/approved-v3-editor/V3_DELIVERY_PACKET.md`.

## Recently Closed — 2026-12-30

| Story | PR | Closed |
|---|---|---|
| US-EDIT-080 — design check server action | [#138](https://github.com/din-prajapati/infographic.io/pull/138) | 2026-12-30 |
| US-EDIT-081 — check result in the panel | [#138](https://github.com/din-prajapati/infographic.io/pull/138) | 2026-12-30 |
| US-EDIT-082 — live progress, no dead ends | [#138](https://github.com/din-prajapati/infographic.io/pull/138) | 2026-12-30 |
| US-EDIT-083 — design ideas fit the listing | [#138](https://github.com/din-prajapati/infographic.io/pull/138) | 2026-12-30 |
| US-EDIT-084 — applied listing leaves no sample text | [#138](https://github.com/din-prajapati/infographic.io/pull/138) | 2026-12-30 |
| US-EDIT-085 — linked edits show at once | [#138](https://github.com/din-prajapati/infographic.io/pull/138) | 2026-12-30 |
| US-EDIT-086 — plain "Changed" lines, action rows | [#138](https://github.com/din-prajapati/infographic.io/pull/138) | 2026-12-30 |
| US-EDIT-087 — toolbar placement, zoom kept | [#138](https://github.com/din-prajapati/infographic.io/pull/138) | 2026-12-30 |
| US-EDIT-088 — template tags, loading, saved list gap | [#138](https://github.com/din-prajapati/infographic.io/pull/138) | 2026-12-30 |

## Recently Closed — 2026-12-29

| Story | PR | Closed |
|---|---|---|
| US-OBS-006 — generation log privacy | [#134](https://github.com/din-prajapati/infographic.io/pull/134) | 2026-12-29 |
| US-OBS-007 — actual image request size | [#135](https://github.com/din-prajapati/infographic.io/pull/135) | 2026-12-29 |
| US-TPL-011 — portrait/rental layouts | [#136](https://github.com/din-prajapati/infographic.io/pull/136) | 2026-12-29 |

## Board Summary (All Domains)

> **Rewritten 2026-10-29** after Phase 1 closed and Phase 1.5 opened ([ADR-003](decisions/ADR-003-phase-1-close-and-phase-1.5.md)). The domain sections below keep their history; each now
> starts with a dated "2026-10-29" line giving the current state.

| Domain | Active Epic | Status | Blocked | Upcoming |
|--------|-------------|--------|---------|----------|
| [Property (PROP)](#-property--brand-prop) | [EPIC-PROP-01](epics/phase-1.5-foundation-v3/EPIC-PROP-01/EPIC.md) — Phase 1.5 | 🟡 7/12 Done — M-PROP-01 and M-PROP-03 closed (US-PROP-005 verified on staging 2026-12-01) | M-PROP-02 Brand profile not started | Start M-PROP-02 (all 5 stories hardened) |
| [Canvas Editor (EDIT)](#-canvas-editor-edit) | [EPIC-EDIT-04](epics/phase-1.5-foundation-v3/EPIC-EDIT-04/EPIC.md) — Phase 1.5 | 🟡 64/68 Done (2026-12-30) — M-EDIT-03/06/07/09/11 (PR #91), M-EDIT-08 merged (PR #110, demo pending), M-EDIT-12 (PR #114), M-EDIT-18 (PR #138) | Production promotion gated by BL-56 / BL-57 | M-EDIT-08 AI Assistant (harden US-EDIT-023 first) · M-EDIT-10 |
| [Infrastructure (INFRA)](#-infrastructure-infra) | [EPIC-OBS-00](epics/phase-1.5-foundation-v3/EPIC-OBS-00/EPIC.md) — Phase 1.5 Wave 0 | 🟡 2/7 Done (5 remaining; #134, #135) — US-OBS-005 merged; US-OBS-002/003 partly built outside their cards | **US-OBS-005 T5 (HUMAN)** — closes **BL-34 (P1)** | Reconcile US-OBS-002/003 · US-OBS-001 · BL-35/36/37/48 |
| [AI Generation (AI)](#-ai-generation-ai) | none in flight | ✅ Phase 1 AI work closed (EPIC-AI-02, EPIC-AI-06) | — | AI Assistant + refine chips live in EPIC-EDIT-04 (Phase 1.5); EPIC-AI-03 asset quality (Phase 2) |
| [Payments (PAY)](#-payments-pay) | none in flight | ✅ EPIC-PAY-05 closed at Phase 1 scope (V1) | M-PAY-05 ⏸ on hold by decision (backlog B-24) | EPIC-PAY-02/03 placeholders (Phase 2) |
| [Launch Readiness (LAUNCH)](#-launch-readiness-launch) | none in flight | ✅ EPIC-LAUNCH-01 15/15 — beta live, revenue on | — | US-LAUNCH-016/017 moved to EPIC-PROP-01 (M-PROP-02) |
| [Design (DESIGN)](#-design--frontend-design) | none in flight | ✅ EPIC-DESIGN-01 closed 2026-10-28 | — | V3 editor visuals are EDIT-04 work · EPIC-DESIGN-03 (backlog) |
| [Auth (AUTH)](#-auth-auth) | none | ✅ Done | — | Full invite flow → backlog B-04 |
| [Organization (ORG)](#-organization--team-org) | [EPIC-ORG-01](epics/phase-3-ai-advanced/EPIC-ORG-01/EPIC.md) — Phase 3 | 🔲 0/1 | — | After Phase 2 |
| Kits (KIT) | [EPIC-KIT-01](epics/phase-2-ai-refine/EPIC-KIT-01/EPIC.md) — Phase 2 | 🔲 0/6 | ⚠️ Re-scope on Property + proven templates before implementing | After the Phase 1.5 gate |

---

## 💳 Payments (PAY)

**Epic lead:** Dinesh  
**Active epic:** [EPIC-PAY-05](epics/phase-1-ai-core/EPIC-PAY-05/EPIC.md) — Pricing Relaunch (Founding Customer Launch)  
**Phase:** 1 (Revenue Strategy) — ✅ closed 2026-10-29

### Now (In Progress)
> **2026-10-29 — current state:** no PAY work in flight. EPIC-PAY-05 is closed at Phase 1 scope (V1); M-PAY-05 (founding promo) stays on hold by decision and is tracked as backlog B-24. The updates below are history.
>
> **Update 2026-10-21 (later) — EPIC-PAY-05's V1 scope is COMPLETE.** All four V1 milestones are
> ✅ closed: M-PAY-01 (6/6), M-PAY-02 (7/7), M-PAY-03 (6/6), M-PAY-04 (8/8). The two founding items
> were carried into a new V2 milestone, [M-PAY-05](epics/phase-1-ai-core/EPIC-PAY-05/milestones/M-PAY-05-founding-promo-activation.md),
> held until the product shows traction in payments — holding two milestones open on a settled
> business decision made the tracker report "blocked" when nothing was. [[BL-28]] was fixed the same
> day, so Gate 4 runs repo-wide again (19 tests / 3 files).
>
> **Earlier update 2026-10-21 — M-PAY-01 and M-PAY-04 are closed.** All twelve stories are
> code-complete and merged; **no implementation work remains anywhere in EPIC-PAY-05.** M-PAY-04
> (8/8) closed on a mobile + desktop visual pass against deployed staging and production; M-PAY-01
> (6/6) closed on the same pass plus story traceability. M-PAY-02 (5/7) and M-PAY-03 (4/6) are each
> held by exactly two things, neither of them payments work: **founding pricing is ⏸ on hold by
> decision**, and **Gate 4 is ⏸ blocked by [[BL-28]]** across the whole repo. Plan objects were
> re-audited against both deployed environments — production 8/8 LIVE, staging 8/8 TEST.
>
> **Correction 2026-09-08 — EPIC-PAY-05 is not "not started".** 11 of its 12 stories are
> code-complete and merged to `main`; US-PAY-108 was superseded and closed 2026-08-27. All four
> milestones sit 🟡 for the same reason: manual verification and PRs, not code. US-PAY-109's live
> Razorpay Plans were re-audited against production 2026-09-08 — 8/8 exist in LIVE mode at the
> correct amounts and cadences (`npm run audit:razorpay-plans`). The paragraph below is the
> original 2026-08-21 scaffolding note, kept for the decisions it records.
>
> **EPIC-PAY-05 scaffolded 2026-08-21, not started.** Full feasibility analysis done first (real
> production cost data + real Railway metrics, not assumptions) before roadmap generation — see the
> epic's own "Feasibility" section. 4 milestones, 12 stories (US-PAY-102 to US-PAY-113). Two
> decisions locked before story-writing: campaigns (Founding/festival) are a separate, reusable
> `PricingCampaign` system from the standing always-on annual discount; editable-design limits keep
> the shipped US-LAUNCH-015 mechanism (relabeled, not reversed). Should ship before US-LAUNCH-005
> AC6's real ₹ transaction runs against the *new* prices, not the old beta ones.

### Done — MVP Payments (EPIC-PAY-01)
| Story | Title | PR | Closed |
|-------|-------|-----|--------|
| US-PAY-001 | RazorPay checkout (SOLO + TEAM × M/A) | — | 2026-04-10 ✅ |
| US-PAY-002 | Subscription state machine (PENDING→ACTIVE) | — | 2026-02-28 ✅ |
| US-PAY-003 | Webhook handling (charged, cancelled, failure path) | — | 2026-04-10 ✅ |
| US-PAY-004 | Plan enforcement (usage limits per tier) | — | ✅ |

### Blocked / Deferred
| Issue | Description | Unblocked by |
|-------|-------------|--------------|
| PT-06 | BROKERAGE plan IDs not configured in RazorPay | Resolution scheduled: [US-LAUNCH-007](epics/phase-1-ai-core/EPIC-LAUNCH-01/stories/US-LAUNCH-007/STORY.md) gates the tier behind "Contact us"; plan creation deferred to first brokerage demand |

### Next (Phase 2 — separate placeholders, not part of EPIC-PAY-05)
| Epic | Story | Focus |
|------|-------|-------|
| EPIC-PAY-02 | US-PAY-101 | Payment method management UI |
| EPIC-PAY-03 | — | Stripe activation + billing portal |
| EPIC-PAY-04 | — | API-tier volume pricing (Phase 3) |

---

## 🎨 Design / Frontend (DESIGN)

**Epic lead:** Dinesh  
**Active epic:** none in flight — [EPIC-DESIGN-01](epics/phase-0-mvp/EPIC-DESIGN-01/EPIC.md) ✅ closed 2026-10-28  
**Phase:** 0 (MVP) ✅ · **Last updated:** 2026-10-29

### Now
> **2026-12-07:** M-EDIT-12 ✅ merged in PR #114 (2026-12-05) — 8/8 stories (US-EDIT-054 to 061).
>
> **2026-10-29 — current state:** no DESIGN epic is active. The V3 editor's visual work (Design tab, AI Assistant, export dialog) is tracked in [EPIC-EDIT-04](epics/phase-1.5-foundation-v3/EPIC-EDIT-04/EPIC.md); component polish stays in EPIC-DESIGN-03 (backlog). The table below is history.
>

| Story | Title | Status | Unblocked by |
|-------|-------|--------|--------------|
| [US-DESIGN-003](epics/phase-0-mvp/EPIC-DESIGN-01/stories/US-DESIGN-003/STORY.md) | AI Generation flow UX states | ✅ Done 2026-10-28 | — |
| [US-DESIGN-004](epics/phase-0-mvp/EPIC-DESIGN-01/stories/US-DESIGN-004/STORY.md) | Global typography + nav consistency | ✅ Done 2026-10-28 | — |

**Ship gate:** ✅ passed — both stories closed on staging 2026-10-27/28.

### Done (Phase 0)

| Story / Milestone | Title | Closed | PR |
|-------------------|-------|--------|----|
| M-DESIGN-01 | Theme & Global QA (35 auto-tests) | 2026-04-13 | — |
| [US-DESIGN-001](epics/phase-0-mvp/EPIC-DESIGN-01/stories/US-DESIGN-001/STORY.md) | Theme toggle + human QA · 3 bugs fixed | 2026-04-29 | — |
| [US-DESIGN-002](epics/phase-0-mvp/EPIC-DESIGN-01/stories/US-DESIGN-002/STORY.md) | Editor + AI chat design tokens | 2026-04-17 | [PR #1](https://github.com/din-prajapati/infographic.io/pull/1) |
| M-DESIGN-03 | Token Foundation (Blue/Amber/Warm-Cream) | 2026-04-22 | — |
| [US-DESIGN-005](epics/phase-0-mvp/EPIC-DESIGN-02/stories/US-DESIGN-005/STORY.md) | New color scheme in globals.css | 2026-04-22 | — |
| [US-DESIGN-006](epics/phase-0-mvp/EPIC-DESIGN-02/stories/US-DESIGN-006/STORY.md) | Outfit display font integration | 2026-04-22 | — |
| M-DESIGN-04 | Domain Color System | 2026-04-23 | — |
| [US-DESIGN-007](epics/phase-0-mvp/EPIC-DESIGN-02/stories/US-DESIGN-007/STORY.md) | Real estate category color token migration | 2026-04-23 | — |
| [US-DESIGN-008](epics/phase-0-mvp/EPIC-DESIGN-02/stories/US-DESIGN-008/STORY.md) | Template badge tier token migration | 2026-04-23 | — |
| UI hover consistency | 14 blue→primary fixes · ai-accent token · Danger Zone | 2026-04-29 | — |

### Deferred to Phase 4

| Item | Reason |
|------|--------|
| M-DESIGN-05 / [EPIC-DESIGN-03](epics/phase-4-backlog/EPIC-DESIGN-03/EPIC.md) | TemplatesPage, Editor, AI Chat component polish — after Phase 3 AI Advanced |

---

## 🔐 Auth (AUTH)

**Epic lead:** Dinesh  
**Active epic:** EPIC-AUTH-01 — MVP Auth  
**Phase:** 0 (MVP) ✅ Done

### Now
> No active development.

### Done
| Area | Status |
|------|--------|
| JWT local login + Google OAuth | ✅ |
| User registration + plan assignment | ✅ |
| Organization membership (add/remove members) | ✅ |
| User limit enforcement per plan tier | ✅ |
| Auth unit tests (15 tests) | ✅ |

### Next (Post-MVP — Phase 1+)

| Feature | Phase | Backlog ref |
|---------|-------|-------------|
| Full org invite flow (token link, new users, transactional email) | Post-MVP | [ORGANIZATION_INVITE_FLOW.md](../roadmap/ORGANIZATION_INVITE_FLOW.md) |
| Session management UI | Phase 2 | POST_MVP_BACKLOG.md §2 |

---

## 🖼️ Canvas Editor (EDIT)

**Epic lead:** Dinesh  
**Active epic:** [EPIC-EDIT-04](epics/phase-1.5-foundation-v3/EPIC-EDIT-04/EPIC.md) — V3 Editor Simplification  
**Phase:** 1.5 (Property Foundation & V3 Editor) — EPIC-EDIT-01 (Phase 0) ✅ · EPIC-EDIT-03 (Phase 1) ✅ closed at Phase 1 scope

### Now
> **2026-10-29 — current state:** EPIC-EDIT-04 opened 2026-10-29 — **1/11: M-EDIT-03 ✅ closed 2026-10-29** (US-EDIT-009, after BL-26) (US-EDIT-024–027 added the same day: V3 shell in light and dark, Property/Contact tabs, autosave, Edit Elements review). US-EDIT-009 (M-EDIT-03, moved in from EPIC-EDIT-03) has its code merged and waits on BL-26; M-EDIT-06 (link inspector, export review), M-EDIT-07 (Design tab) and M-EDIT-08 (AI Assistant, refine chips, quota badge) are drafted. Order: Wave 0 M-EDIT-03 → Wave 2 M-EDIT-06 → Wave 3 M-EDIT-07 → Wave 4 M-EDIT-08. The updates below are history.
>
> **Update 2026-10-26 — [EPIC-EDIT-03](epics/phase-1-ai-core/EPIC-EDIT-03/EPIC.md) is the active EDIT epic (it was missing from this board).** 10/14 stories Done. M-EDIT-05 (one source of truth for listing facts: one input per fact, canvas edits reach the field, listing saved with the design, one fact per template element) merged in #73 and deployed 2026-10-26; M-EDIT-04 (AI composition over a template, BL-27) closed 2026-10-25. Open: US-EDIT-009 / M-EDIT-03 on BL-26, M-EDIT-02 not started. The note below is the Phase 0 history.
>
> No active development. Editor + AI chat token pass shipped on **US-DESIGN-002** ([PR #1](https://github.com/din-prajapati/infographic.io/pull/1) merged 2026-04-17); follow-ups under EPIC-DESIGN-01.

### Done
| Area | Status |
|------|--------|
| Canvas renderer (`canvasUtils.ts`, `shapeRenderers.ts`) | ✅ |
| Drag-resize (`react-rnd`) | ✅ |
| Text / Shape / Image elements | ✅ |
| My Designs CRUD | ✅ |
| Export (PNG) | ✅ |

### Known Issue (Not a Bug — Deferred)
> **Theme:** US-DESIGN-002 merged — primary editor chrome + AI chat use design tokens. AI Chat is grep-clean for common gray/white utilities; **editor** still has **residual** gray/white Tailwind in secondary UI — see [M-DESIGN-02](epics/phase-0-mvp/EPIC-DESIGN-01/milestones/M-DESIGN-02-editor-tokens.md).

### Next
| Feature | Phase | Story |
|---------|-------|-------|
| Linked-element inspector + export review | 1.5 | [US-EDIT-020](epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-020/STORY.md), [US-EDIT-021](epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-021/STORY.md) |
| V3 shell (light + dark) · Property/Contact tabs · autosave | 1.5 | US-EDIT-024, US-EDIT-025, US-EDIT-027 |
| Edit Elements review | 1.5 | US-EDIT-026 |
| Design tab simplification | 1.5 | [US-EDIT-022](epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-022/STORY.md) |
| AI Assistant (Create design / Generate Background) | 1.5 | [US-EDIT-023](epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-023/STORY.md) |
| Progressive generation UI · batch CSV upload | Backlog B-25 | — |
| PDF export | Post-MVP | POST_MVP_BACKLOG.md §3 |
| Template sharing | Post-MVP | POST_MVP_BACKLOG.md §1 |

---

## 🤖 AI Generation (AI)

**Epic lead:** Dinesh  
**Active epic:** EPIC-AI-01 (MVP, Phase 0) + [EPIC-AI-00](epics/phase-0.5-foundation/EPIC-AI-00/EPIC.md) (Foundation Fixes, Phase 0.5)  
**Phase:** 0 (MVP) ✅ Done · 0.5 ✅ Done (closed 2026-07-03) · 1 ✅ closed 2026-10-29

### Now
> **2026-10-29 — current state:** no AI epic in flight. Phase 1's AI work is closed (EPIC-AI-02, EPIC-AI-06). The next AI-facing work is the **AI Assistant** and **refine chips** inside [EPIC-EDIT-04](epics/phase-1.5-foundation-v3/EPIC-EDIT-04/EPIC.md) (Phase 1.5), then EPIC-AI-03 asset quality (Phase 2) and EPIC-AI-04 Campaign Mode (Phase 3). The conversational core (EPIC-AI-01) moved to the backlog. The notes below are history.
>
> **EPIC-AI-06 ✅ fully closed 2026-08-15 — both milestones, no open stories left.** M-AI-18 (editable overlay): all 10 stories Done or resolved-superseded. M-AI-17 (real-photo composition, US-AI-031/031b): credit was topped up same day and both stories' last gated AC1 live-verified — a real photo survives recognizably into the composition, and canonical listing values render correctly over it (via the layout-engine fallback; extraction itself found 0 blocks on this run, a real finding, not a failure — see US-AI-031b's STORY.md). Next domain-level pick: EPIC-KIT-01 (listing kits, not started). Full closure arc in Session log below.

### Done — M-AI-18 (Editable Text Overlay), closed 2026-08-15
> All 10 stories Done or resolved-superseded, live-verified throughout. US-AI-032 (editable canvas core), US-AI-043 (layout engine), US-AI-044 (LLM planner, built but intentionally unwired — see its Notes), US-AI-045 (closed superseded by extraction-led composition), US-AI-046/047 (canvas wiring + shared render-mode, retroactive cards), US-AI-048 (compose cache, 2.97s cached vs 15-90s real), US-AI-049 (font mapping — caught and fixed a real regression, BL-08), US-AI-050 (progress affordance), US-AI-051 (text-free real-photo background). Two real bugs found and fixed along the way, not just verified: BL-08 (text boxes wrapped when font-mapping fell back to Inter) and confirmation that BL-09 (export "parity gap") had already been fixed by prior work — the actual remaining task was removing a dead, unreachable html2canvas code path. One new latent finding logged, not fixed: BL-10 (crop coordinate-space mismatch, unreachable — no crop tool exists yet).

### Done — Generation delivery fixes (EPIC-AI-07 + Task 2 QA)
> **PT-09 ✅ Fixed & verified on staging 2026-07-09** ([US-AI-034](epics/phase-0-mvp/EPIC-AI-07/stories/US-AI-034/STORY.md), [PR #14](https://github.com/din-prajapati/infographic.io/pull/14) `9eed346`). Generation completed server-side but never rendered — REST fallback poll was gated behind the socket's `onError` (never fires on silent non-delivery) + timer-throttled in background tabs. Fix: always-on REST poll + `visibilitychange` catch-up + completion guard in `AIChatBox.tsx`. [US-AI-035](epics/phase-0-mvp/EPIC-AI-07/stories/US-AI-035/STORY.md) superseded.
>
> **PT-10 ✅ Fixed & verified on staging 2026-07-11** ([PR #15](https://github.com/din-prajapati/infographic.io/pull/15) `6494d88`, direct QA fix — no orion story). The *error-path* twin: a failed generation stayed frozen on "Generating…" with no error (found in Task 2 I-10). `handleGenerationFailed` now rewrites the bubble to a styled red `Error: <message>` + fails closed on poll timeout — `AIChatBox.tsx`.
>
> **PT-11 ✅ Fixed 2026-07-11** ([PR #15](https://github.com/din-prajapati/infographic.io/pull/15), direct QA fix — no orion story). Model-opacity (Rule #5): `/usage` showed raw `ideogram-4`. New `client/src/lib/modelLabels.ts` maps ids → friendly tier labels; wired into `UsageDashboardPage.tsx` + `UsageScreen.tsx`.
>
> **PT-12 ✅ Fixed 2026-07-12** (`5b38ebd`). **NestJS API un-bootable on `main`** — `EmailService` (US-LAUNCH-002, parallel wave) injected `ConfigService` (not in this app's DI graph) → boot crash since `ec166fb`; passed `tsc` + 7 mocked unit tests but crashed at real startup. Fixed to read `process.env`. **Prevention:** new `npm run smoke:boot` gate (Gate 4a) — boots the real app so a "compiles + unit-passes but won't start" bug can't reach `main`. Found during US-LAUNCH-003 Path-A walkthrough; concrete proof of the wave's skipped runtime/test-story gate.

### Done — Phase 0 (EPIC-AI-01)
| Area | Status |
|------|--------|
| GPT-4o layout orchestration | ✅ |
| Ideogram image generation | ✅ |
| Socket.io progress streaming | ✅ |
| AI chat conversation history | ✅ |
| Usage enforcement per plan tier | ✅ |
| AI model selector (ideogram-turbo vs ideogram-2, later V3/V4 tiers under EPIC-GEN-01) | ✅ |

### Done — Phase 0.5 (EPIC-AI-00, closed 2026-07-03, PRs #7–#10)
| Area | Status |
|------|--------|
| Socket.io gateway wired into AppModule (US-AI-001) | ✅ |
| GPT model ID fixed: gpt-5 → gpt-4o (US-AI-002/002a) | ✅ |
| FREE/SOLO/TEAM LLM text calls routed to Gemini 2.5 Flash, BROKERAGE stays GPT-4o (US-AI-003/004 — scope pivoted from a planned Nano Banana *image* swap; Ideogram remains the image engine, see [M-AI-02-model-swap](epics/phase-4-backlog/EPIC-AI-08/milestones/M-AI-02-model-swap.md)) | ✅ |
| Extraction persisted to DB (US-AI-005) | ✅ |
| Conversations wired to backend API, localStorage removed (US-AI-006) | ✅ |

### Done — AI Chat Panel audit + hardening (2026-07-07, PT-08)
> Full code audit of `client/src/components/ai-chat/` (26 files) found 7 working features, 3 dead-end stubs, 1 active bug, and 6 orphaned files. Fixed/cleaned this session:

| Area | Status |
|------|--------|
| Paperclip double-trigger (native file picker *and* styled panel opened together) | ✅ Fixed |
| Image Upload panel rendering off-screen (wrong anchor edge for a left-side button) | ✅ Fixed |
| Conversation delete/favorite — backend existed, no UI trigger after history-view redesign | ✅ Restored |
| Quick Actions + Style Presets icons — `console.log`-only stubs, never applied to generation | ✅ Removed (deferred to Phase 2 / EPIC-AI-01, not rebuilt now) |
| 6 dead/orphaned files (`SmartSuggestionsRow`, `ConversationToolbar`, `GenerationSettingsBar`, `ConversationHistoryPanel`, `QuickActionsPanel`, `StylePresetsPanel`) | ✅ Deleted |
| Image Upload → real backend wiring (no DTO field exists yet) | 🔲 Not done — folded into [US-AI-010](epics/phase-1-ai-core/EPIC-AI-02/stories/US-AI-010/STORY.md), not fixed in isolation |
| EnhancedSuggestionsPanel — fully built, still has no trigger | 🔲 Left dormant — deferred to Phase 2 / EPIC-AI-01 |

### AI Generation UX QA (in progress under DESIGN)
> US-DESIGN-003 (EPIC-DESIGN-01) handles the visual UX QA for generation flow states.  
> TC-DS-003-03 to 08 need live Ideogram API — blocked until staging deploy.

### Next (see PHASE_TRACKER.md for full sequencing)

| Feature | Phase | Story/Epic |
|---------|-------|-------|
| AI Assistant — Create design / Generate Background | 1.5 | US-EDIT-023 |
| Refine chips (re-scoped) | 1.5 | US-AI-015 |
| Auto-Fill from a listing message | 1.5 | US-PROP-003 |
| Background removal · print upscale · element edit | 2 | EPIC-AI-03 |
| Campaign Mode backend · mockups · outpainting · photo cleanup | 3 | EPIC-AI-04 |
| Caching · AI cost optimization | Backlog | B-25 · B-13 |

---

## 🏗️ Infrastructure (INFRA)

**Epic lead:** Dinesh  
**Active epic:** [EPIC-OBS-00](epics/phase-1.5-foundation-v3/EPIC-OBS-00/EPIC.md) — Structured Observability (Phase 1.5, Wave 0) · EPIC-INFRA-01 ✅ Done 2026-10-29 · EPIC-INFRA-02 ✅ · EPIC-DEPLOY-01 ✅ closed at Phase 1 scope  
**Phase:** 1.5

> **2026-10-29 — current state:** EPIC-OBS-00 moved into Phase 1.5 as Wave 0. US-OBS-005 (uptime) is merged and waits on its T5 operator step, which closes **BL-34 (P1)**. Sentry is already partly wired (`instrument.ts`, `SentryGlobalFilter`, client `Sentry.init` + `ErrorBoundary`, source maps verified 2026-07-26), so the first job is reconciling US-OBS-002/003 against the code. The open EPIC-DEPLOY-01 stories moved to EPIC-DEPLOY-02 (backlog B-22). The notes below are history.

> **Update 2026-10-26 — this section below is Phase 0 history.** Production is live at `app.buildographic.com`; staging and production both deploy from `main` and report the running commit at `/api/health`. EPIC-INFRA-02 (durable asset storage, R2) closed 2026-10-19 with all runtime checks verified on production. US-DEPLOY-004 (migrations as `preDeployCommand`, BL-33) closed 2026-10-01. Open: **BL-34 (P1, no outage alerting)** → US-OBS-005 T5 is a HUMAN step; BL-48 (close-story workflow runs a missing script).

### Phase 0 deploy — ✅ all 3 tasks signed off (2026-10-29)

| Task | Owner | Status | Reference |
|------|-------|--------|-----------|
| Task 1 — Critical-path manual QA | HUMAN | ✅ PASS 2026-06-20 | [testing/PHASE_0_HUMAN_QA_CHECKLIST.md](../testing/PHASE_0_HUMAN_QA_CHECKLIST.md) |
| Task 2 — Staging smoke test (Railway) | HUMAN | ✅ PASS 2026-07-11 (incl. live Ideogram I-05/I-06, I-10 error state; 2 bugs fixed PT-10/PT-11) | [testing/PHASE_0_HUMAN_QA_CHECKLIST.md](../testing/PHASE_0_HUMAN_QA_CHECKLIST.md) |
| Task 3 — Production go-live + Sentry verify | HUMAN | ✅ PASS 2026-10-29 (production smoke test §3D completed the same day; Sentry 2026-07-26; OAuth 2026-07-30) | Same |

### Done
| Area | Status |
|------|--------|
| Railway project + GitHub deploy secrets | ✅ |
| CI/CD `.github/workflows/deploy.yml` | ✅ |
| Sentry DSN in `.env.example` | ✅ |
| Express + NestJS + Vite 3-server topology | ✅ |
| Neon PostgreSQL (serverless) | ✅ |
| Prisma schema + migrations | ✅ |

### Next

| Feature | Phase | Where |
|---------|-------|------|
| Sentry reconcile + TelemetryService + uptime alert proof | 1.5 | EPIC-OBS-00 / M-OBS-01 |
| AI generation metrics + alerting | 1.5 (after M-OBS-01) | US-OBS-004 |
| CI gate · preview envs · feature flags · canary | Backlog | EPIC-DEPLOY-02 (B-22) |
| Admin dashboard · performance | Backlog | B-11 · B-12 |
| Security audit · load testing | Backlog | B-14 |

---

## 🚀 Launch Readiness (LAUNCH)

**Epic lead:** Dinesh
**Active epic:** [EPIC-LAUNCH-01](epics/phase-1-ai-core/EPIC-LAUNCH-01/EPIC.md) — Go-Live & Revenue Readiness
**Phase:** 1 (Revenue Strategy) ✅ closed 2026-10-29

> **2026-10-29 — current state:** EPIC-LAUNCH-01 is ✅ Done — 15/15 in scope. Both milestones closed 2026-10-19 (beta live; revenue on after a real ₹5,499 charge, webhook verified, refunded). US-LAUNCH-016/017 (onboarding) moved to EPIC-PROP-01 / M-PROP-02. Everything below is history from 2026-08-15.

**Created:** 2026-07-07 · **Section rewritten 2026-08-15 — was showing M-LAUNCH-01 as "none deployed" and all stories blocked on Phase 0, both stale by weeks**

### Status — 2026-08-15

**M-LAUNCH-01 (public beta gate): all 7 stories ✅ Done** (US-LAUNCH-001/002/003/004/009/010/011, closed 2026-08-04) — **but the milestone itself stays formally open**, per its own STORY.md, pending Phase 0 Task 3 (production go-live), a HUMAN deploy checkbox tracked at milestone level, not a story acceptance criterion. Not independently re-verified this pass whether that checkbox has since been ticked in reality — see the Phase 0 staleness flag in `PHASE_TRACKER.md`.

**M-LAUNCH-02 (revenue-on gate): 🟡 6/7 Done — one story from closing.**

| Story | Title | Status |
|-------|-------|--------|
| [US-LAUNCH-005](epics/phase-1-ai-core/EPIC-LAUNCH-01/stories/US-LAUNCH-005/STORY.md) | RazorPay live-mode activation | 🟡 AC1–4 done (live-mode approved, plans created, Railway env vars set); AC5 unconfirmed, AC6 (real ₹ txn) intentionally not run — **the only open item in this whole epic** |
| [US-LAUNCH-006](epics/phase-1-ai-core/EPIC-LAUNCH-01/stories/US-LAUNCH-006/STORY.md) | Payment receipt email | ✅ Done |
| [US-LAUNCH-007](epics/phase-1-ai-core/EPIC-LAUNCH-01/stories/US-LAUNCH-007/STORY.md) | BROKERAGE tier gate (PT-06) | ✅ Done |
| [US-LAUNCH-008](epics/phase-1-ai-core/EPIC-LAUNCH-01/stories/US-LAUNCH-008/STORY.md) | Metering policy guard (1 gen = 1 credit) | ✅ Done — amended 2026-08-15 for editable-compose metering (US-LAUNCH-015) |
| [US-LAUNCH-012](epics/phase-1-ai-core/EPIC-LAUNCH-01/stories/US-LAUNCH-012/STORY.md) | Payment-failed (dunning) email | ✅ Done |
| [US-LAUNCH-013](epics/phase-1-ai-core/EPIC-LAUNCH-01/stories/US-LAUNCH-013/STORY.md) | Subscription renewal reminder email | ✅ Done |
| [US-LAUNCH-015](epics/phase-1-ai-core/EPIC-LAUNCH-01/stories/US-LAUNCH-015/STORY.md) | Editable-design monetization (FREE trial gate + extra-compose credits) | ✅ **Closed 2026-08-15** — live-verified (`[201, 402]`), see Session log |

**Also in this epic:** US-LAUNCH-009 (env/secrets convention) and US-LAUNCH-010 (config hardening) — both ✅ Done, not part of either numbered milestone above. US-LAUNCH-011 (Buildographic rebrand) — ✅ Done. **US-LAUNCH-014 — 🔲 Not Started**, backlog.

### Blocked
| Item | Blocked by |
|------|-----------|
| ~~Revenue-on flip (`BETA_MODE=false`)~~ | ✅ Unblocked and done — US-LAUNCH-005 AC5/6 closed 2026-10-19. (Was: US-LAUNCH-005 AC5/6 only.) |

---

## 👥 Organization / Team (ORG)

**Epic lead:** Dinesh  
**Active epic:** [EPIC-ORG-01](epics/phase-3-ai-advanced/EPIC-ORG-01/EPIC.md) — Organization Access Control (not started)  
**Phase:** 3

### Now
> **2026-10-29 — current state:** EPIC-ORG-01 (created 2026-08-31) moved from Phase 1 to Phase 3 on 2026-10-29 — team operations follow agency demand. The transactional-email blocker below is gone (US-LAUNCH-002 shipped). Team workspace, invites and brand-kit sync stay in the backlog (B-03, B-04, B-05, B-07).
>
> No active development. Org management UI is partially done (Account → Organization).

### Partial (shipped in Phase 0)
| Feature | Status | Notes |
|---------|--------|-------|
| Add/remove org members by email | ✅ | Existing users only |
| Seat meter (slots used / available) | ✅ | Account → Organization |
| Per-plan user limits enforcement | ✅ | Backend + API |

### Blocked / Missing
| Feature | Blocked by | Spec |
|---------|------------|------|
| Full invite flow (token link, new users, transactional email) | ~~No transactional email provider~~ — email shipped (US-LAUNCH-002); now just unscheduled (B-04) | [ORGANIZATION_INVITE_FLOW.md](../roadmap/ORGANIZATION_INVITE_FLOW.md) |
| Multi-agent workspace view | Design + backend epic needed | POST_MVP_BACKLOG.md §2 |
| Shared template library (org-level) | Template sharing backend not built | POST_MVP_BACKLOG.md §1 |

### Next (Post-MVP — Phase 1+)

| Feature | Phase | Epic (to create) |
|---------|-------|------|
| Organization roles + permissions | 3 | EPIC-ORG-01 (US-ORG-001) |
| Full org invite flow | Backlog | B-04 |
| Multi-agent workspace · shared assets | Backlog | B-03 · B-05 |

---

## 🏠 Property & Brand (PROP)

**Epic lead:** Dinesh
**Active epic:** [EPIC-PROP-01](epics/phase-1.5-foundation-v3/EPIC-PROP-01/EPIC.md) — Property & Brand Foundation
**Phase:** 1.5 · **Domain added:** 2026-10-29 ([ADR-003](decisions/ADR-003-phase-1-close-and-phase-1.5.md))

### Now
> **2026-10-30 — current state:** 0/12. Hardened 2026-10-29 by /new-story; an Opus review on 2026-10-30 found 6 blockers, all fixed in PR #83 (US-PROP-002 split into 002 + new US-PROP-007; US-AI-028 owns the one profile write endpoint). Wave 1 starts with M-PROP-01 (US-PROP-001 Property record backend → 002 structured price → 006 client ∥ 007 intent + price in the editor →
> 003 Auto-Fill with review) in parallel with M-PROP-03 (US-PROP-004 binding types from day 1; US-PROP-005 template version + proven flag after 001). M-PROP-02
> (Brand profile: US-AI-028, US-LAUNCH-016/017, US-EDIT-006/007 — all moved in) follows in Wave 2. Every card is hardened; US-LAUNCH-016 still needs a split (4–7 h).

| Milestone | Stories | Wave |
|-----------|---------|:----:|
| [M-PROP-01-property-record](epics/phase-1.5-foundation-v3/EPIC-PROP-01/milestones/M-PROP-01-property-record.md) | US-PROP-001, 002, 003 | 1 |
| [M-PROP-03-template-contract](epics/phase-1.5-foundation-v3/EPIC-PROP-01/milestones/M-PROP-03-template-contract.md) | US-PROP-004, 005 | 1 |
| [M-PROP-02-brand-profile](epics/phase-1.5-foundation-v3/EPIC-PROP-01/milestones/M-PROP-02-brand-profile.md) | US-AI-028, US-LAUNCH-016, 017, US-EDIT-006, 007 | 2 |

---

## How to Read This Board

- **Now** = in progress this week — a story branch exists or is about to be created
- **Blocked** = cannot proceed without something external (API access, decision, dependency)
- **Next** = planned, story card exists or needs to be written before next session
- **Done** = shipped and closed in this epic

### When to Update

| Event | Update |
|-------|--------|
| Story branch created | Move story to "Now" in domain section |
| Story blocked | Move to "Blocked", note reason |
| Story PR merged | Move to "Done", note PR number |
| Epic closed | Update domain header "Active epic" → next epic |
| Phase gate passes | Update [PHASE_TRACKER.md](PHASE_TRACKER.md) and this board's summary table |

---

*See also: [PHASE_TRACKER.md](PHASE_TRACKER.md) · [AGILE_INDEX.md](AGILE_INDEX.md) · [../MVP_LAUNCH_TRACKER.md](../MVP_LAUNCH_TRACKER.md)*

<!-- ai-sdlc:session-log -->
**2026-07-08 13:11** · branch: `main`
  - Last commit: a19cdd5 chore: migrate InfographicEditor to ORION v0.4.1

<!-- ai-sdlc:session-log -->
**2026-07-08 13:17** · branch: `main`
  - Last commit: a19cdd5 chore: migrate InfographicEditor to ORION v0.4.1

<!-- ai-sdlc:session-log -->
**2026-07-08 13:31** · branch: `main`
  - Last commit: a19cdd5 chore: migrate InfographicEditor to ORION v0.4.1

<!-- ai-sdlc:session-log -->
**2026-07-08 13:34** · branch: `main`
  - Last commit: 9e009a5 docs: restore webhook/plan-enforcement and template-management keywords to PAY/EDIT domain scopes

<!-- ai-sdlc:session-log -->
**2026-07-08 13:36** · branch: `main`
  - Last commit: 9e009a5 docs: restore webhook/plan-enforcement and template-management keywords to PAY/EDIT domain scopes

<!-- ai-sdlc:session-log -->
**2026-07-08 15:22** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-08 15:26** · branch: `main`
  - Last commit: 3848f33 chore: remove .claude/hooks stub — superseded by orion doctor fix (orion-ai-sdlc@8387a66)

<!-- ai-sdlc:session-log -->
**2026-07-08 16:01** · branch: `main`
  - Last commit: 97ec629 chore: remove docs superseded by existing archive + 3 empty dirs

<!-- ai-sdlc:session-log -->
**2026-07-08 16:18** · branch: `main`
  - Last commit: 3ab211b fix: revert over-eager archive of live-referenced docs

<!-- ai-sdlc:session-log -->
**2026-07-08 16:26** · branch: `main`
  - Last commit: 3ab211b fix: revert over-eager archive of live-referenced docs

<!-- ai-sdlc:session-log -->
**2026-07-08 17:00** · branch: `main`
  - Last commit: 3ab211b fix: revert over-eager archive of live-referenced docs

<!-- ai-sdlc:session-log -->
**2026-07-08 17:06** · branch: `main`
  - Last commit: 3ab211b fix: revert over-eager archive of live-referenced docs

<!-- ai-sdlc:session-log -->
**2026-07-08 17:09** · branch: `main`
  - Last commit: 3ab211b fix: revert over-eager archive of live-referenced docs

<!-- ai-sdlc:session-log -->
**2026-07-08 17:13** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-08 17:56** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-08 18:02** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-08 18:13** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-08 19:56** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-08 19:57** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-08 20:22** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-08 23:57** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 12:36** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 15:32** · branch: `main`
  - Last commit: b0fd7a3 chore(agents): add missing orion agent personas

<!-- ai-sdlc:session-log -->
**2026-07-09 15:40** · branch: `main`
  - Last commit: b0fd7a3 chore(agents): add missing orion agent personas

<!-- ai-sdlc:session-log -->
**2026-07-09 15:56** · branch: `main`
  - Last commit: b0fd7a3 chore(agents): add missing orion agent personas

<!-- ai-sdlc:session-log -->
**2026-07-09 16:14** · branch: `main`
  - Last commit: b0fd7a3 chore(agents): add missing orion agent personas

<!-- ai-sdlc:session-log -->
**2026-07-09 16:18** · branch: `main`
  - Last commit: b0fd7a3 chore(agents): add missing orion agent personas

<!-- ai-sdlc:session-log -->
**2026-07-09 16:20** · branch: `main`
  - Last commit: b0fd7a3 chore(agents): add missing orion agent personas

<!-- ai-sdlc:session-log -->
**2026-07-09 16:34** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 16:35** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 17:04** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 17:23** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 17:33** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 17:43** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 17:46** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 17:58** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 18:02** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 18:09** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 18:41** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 19:59** · branch: `main`
  - Last commit: 9eed346 Merge pull request #14 from din-prajapati/fix/ai-us-ai-034-generation-progress-delivery

<!-- ai-sdlc:session-log -->
**2026-07-09 20:09** · branch: `main`
  - Last commit: 9eed346 Merge pull request #14 from din-prajapati/fix/ai-us-ai-034-generation-progress-delivery

<!-- ai-sdlc:session-log -->
**2026-07-09 20:19** · branch: `main`
  - Last commit: 9eed346 Merge pull request #14 from din-prajapati/fix/ai-us-ai-034-generation-progress-delivery

<!-- ai-sdlc:session-log -->
**2026-07-09 22:50** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-09 23:15** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 13:22** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 15:59** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 16:00** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 16:11** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 16:16** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 16:20** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 16:28** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 16:32** · branch: `main`
  - Last commit: 6494d88 [QA] Fix /usage model opacity + generation error bubble (#15)

<!-- ai-sdlc:session-log -->
**2026-07-11 16:35** · branch: `main`
  - Last commit: 6494d88 [QA] Fix /usage model opacity + generation error bubble (#15)

<!-- ai-sdlc:session-log -->
**2026-07-11 16:43** · branch: `main`
  - Last commit: 7ba96d1 docs(testing): sign off Task 2 — staging PASS (I-06 + I-10 verified)

<!-- ai-sdlc:session-log -->
**2026-07-11 17:13** · branch: `main`
  - Last commit: 7ba96d1 docs(testing): sign off Task 2 — staging PASS (I-06 + I-10 verified)

<!-- ai-sdlc:session-log -->
**2026-07-11 17:20** · branch: `main`
  - Last commit: 7ba96d1 docs(testing): sign off Task 2 — staging PASS (I-06 + I-10 verified)

<!-- ai-sdlc:session-log -->
**2026-07-11 17:50** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 17:55** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 18:07** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 18:11** · branch: `main`
  - Last commit: f627272 docs(agile): log PT-10/PT-11, Task 2 sign-off, add US-LAUNCH-009/010

<!-- ai-sdlc:session-log -->
**2026-07-11 18:27** · branch: `main`
  - Last commit: b1d174b docs(testing): make Task 3 go-live fill-in-the-blank (domain decision + prod var worksheet)

<!-- ai-sdlc:session-log -->
**2026-07-11 18:30** · branch: `main`
  - Last commit: b1d174b docs(testing): make Task 3 go-live fill-in-the-blank (domain decision + prod var worksheet)

<!-- ai-sdlc:session-log -->
**2026-07-11 19:32** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-11 19:33** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-12 10:35** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-12 10:39** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-12 10:56** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-12 11:05** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-12 11:22** · branch: `main`
  - Last commit: ec166fb feat(email): US-LAUNCH-002 — transactional email foundation (EmailService)

<!-- ai-sdlc:session-log -->
**2026-07-12 11:26** · branch: `main`
  - Last commit: 2e05e7c docs(agile): reconcile tracker — US-LAUNCH-009/002 implemented ahead of milestone

<!-- ai-sdlc:session-log -->
**2026-07-12 12:02** · branch: `main`
  - Last commit: 2e05e7c docs(agile): reconcile tracker — US-LAUNCH-009/002 implemented ahead of milestone

<!-- ai-sdlc:session-log -->
**2026-07-12 12:07** · branch: `main`
  - Last commit: 2e05e7c docs(agile): reconcile tracker — US-LAUNCH-009/002 implemented ahead of milestone

<!-- ai-sdlc:session-log -->
**2026-07-12 12:11** · branch: `main`
  - Last commit: 2e05e7c docs(agile): reconcile tracker — US-LAUNCH-009/002 implemented ahead of milestone

<!-- ai-sdlc:session-log -->
**2026-07-12 12:17** · branch: `main`
  - Last commit: 6459130 docs(agile): reconcile tracker — US-LAUNCH-001 landed; M-LAUNCH-01 now 3/6

<!-- ai-sdlc:session-log -->
**2026-07-12 13:57** · branch: `main`
  - Last commit: 2e1a361 docs(agile): US-LAUNCH-003 implemented — M-LAUNCH-01 now 4/6

<!-- ai-sdlc:session-log -->
**2026-07-12 14:01** · branch: `main`
  - Last commit: 2e1a361 docs(agile): US-LAUNCH-003 implemented — M-LAUNCH-01 now 4/6

<!-- ai-sdlc:session-log -->
**2026-07-12 14:16** · branch: `main`
  - Last commit: fc17bd2 test(launch): harden 001/002/004/009 (AC types) + E2E for legal pages

<!-- ai-sdlc:session-log -->
**2026-07-12 14:30** · branch: `main`
  - Last commit: fc17bd2 test(launch): harden 001/002/004/009 (AC types) + E2E for legal pages

<!-- ai-sdlc:session-log -->
**2026-07-12 16:02** · branch: `main`
  - Last commit: 25b8f3b test(auth): E2E for US-LAUNCH-003 password-reset pages (4 run + 1 skip-until-deploy)

<!-- ai-sdlc:session-log -->
**2026-07-12 16:20** · branch: `main`
  - Last commit: 25b8f3b test(auth): E2E for US-LAUNCH-003 password-reset pages (4 run + 1 skip-until-deploy)

<!-- ai-sdlc:session-log -->
**2026-07-12 16:35** · branch: `main`
  - Last commit: 25b8f3b test(auth): E2E for US-LAUNCH-003 password-reset pages (4 run + 1 skip-until-deploy)

<!-- ai-sdlc:session-log -->
**2026-07-12 16:57** · branch: `main`
  - Last commit: 25b8f3b test(auth): E2E for US-LAUNCH-003 password-reset pages (4 run + 1 skip-until-deploy)

<!-- ai-sdlc:session-log -->
**2026-07-12 17:13** · branch: `main`
  - Last commit: 48cefbe docs(auth): US-LAUNCH-003 TC-05 verified live (full reset flow)

<!-- ai-sdlc:session-log -->
**2026-07-12 17:20** · branch: `main`
  - Last commit: 04a91bd chore(gates): add boot smoke-check + log PT-12 (prevent un-bootable main)

<!-- ai-sdlc:session-log -->
**2026-07-12 17:22** · branch: `main`
  - Last commit: 04a91bd chore(gates): add boot smoke-check + log PT-12 (prevent un-bootable main)

<!-- ai-sdlc:session-log -->
**2026-07-12 17:29** · branch: `main`
  - Last commit: 04a91bd chore(gates): add boot smoke-check + log PT-12 (prevent un-bootable main)

<!-- ai-sdlc:session-log -->
**2026-07-13 08:36** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 08:46** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 10:51** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 11:01** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 11:08** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 12:16** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 12:34** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 12:57** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 18:00** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 18:03** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 18:48** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 19:09** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 19:33** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-13 19:53** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-14 10:43** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-14 13:07** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-14 13:37** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-14 13:41** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-14 16:17** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-14 16:25** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-14 16:31** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-14 22:04** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-14 22:14** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-15 12:16** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-15 15:51** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-15 15:54** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-15 16:01** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-15 16:02** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-15 16:07** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-16 18:57** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-16 18:59** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-16 19:01** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-16 19:06** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-16 19:08** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-16 19:10** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-16 19:26** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-16 19:31** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-16 19:32** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-17 12:45** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-17 12:47** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-17 12:49** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-17 17:14** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-17 17:27** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-17 17:31** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-17 17:35** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-17 17:37** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-17 17:56** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-17 18:07** · branch: `main`
  - Last commit: 3c0726a docs: garbled-text debug log, AI image model comparison, flow1 QA report

<!-- ai-sdlc:session-log -->
**2026-07-17 18:09** · branch: `main`
  - Last commit: 3c0726a docs: garbled-text debug log, AI image model comparison, flow1 QA report

<!-- ai-sdlc:session-log -->
**2026-07-17 18:12** · branch: `main`
  - Last commit: 3c0726a docs: garbled-text debug log, AI image model comparison, flow1 QA report

<!-- ai-sdlc:session-log -->
**2026-07-17 18:15** · branch: `main`
  - Last commit: 3c0726a docs: garbled-text debug log, AI image model comparison, flow1 QA report

<!-- ai-sdlc:session-log -->
**2026-07-18 18:05** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-18 18:35** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: b4dce52 docs(brand): tick US-LAUNCH-011 tasks/ACs + epic log — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-20 16:50** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 23ca54c docs(brand): record E2E + manual sweep results for US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-20 17:19** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 23ca54c docs(brand): record E2E + manual sweep results for US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-20 17:30** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 23ca54c docs(brand): record E2E + manual sweep results for US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-20 18:09** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: add9eed feat(legal): rebuild legal pages on a JSON-driven section architecture

<!-- ai-sdlc:session-log -->
**2026-07-20 18:17** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 97d51cc feat(legal): add contact card to all four legal pages

<!-- ai-sdlc:session-log -->
**2026-07-20 18:22** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 0557e45 fix(auth): move Back to login to top of card on forgot/reset password

<!-- ai-sdlc:session-log -->
**2026-07-20 18:25** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 0557e45 fix(auth): move Back to login to top of card on forgot/reset password

<!-- ai-sdlc:session-log -->
**2026-07-20 18:33** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 0557e45 fix(auth): move Back to login to top of card on forgot/reset password

<!-- ai-sdlc:session-log -->
**2026-07-20 18:47** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 304118a docs(brand): record PR #16 for US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-20 19:07** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 304118a docs(brand): record PR #16 for US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-20 19:11** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 304118a docs(brand): record PR #16 for US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-20 19:25** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 304118a docs(brand): record PR #16 for US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-20 19:31** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 304118a docs(brand): record PR #16 for US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-20 19:47** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-20 19:52** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-20 19:58** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-20 19:59** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-20 20:05** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-20 20:27** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-21 10:55** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-21 11:29** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-21 11:52** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 88afc38 feat(brand): logo exploration for US-LAUNCH-011 — 8 candidates, live iteration

<!-- ai-sdlc:session-log -->
**2026-07-21 12:23** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: c5da0e4 feat(brand): finalize logo choice — Option 6 (recolored) — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-21 15:34** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-21 15:45** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-21 15:49** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-21 15:56** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-21 15:59** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 5487bb7 feat(brand): propagate Option 6 logo site-wide — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-21 16:00** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 5487bb7 feat(brand): propagate Option 6 logo site-wide — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-21 16:04** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 5487bb7 feat(brand): propagate Option 6 logo site-wide — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-21 16:08** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 5487bb7 feat(brand): propagate Option 6 logo site-wide — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-21 16:16** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 5487bb7 feat(brand): propagate Option 6 logo site-wide — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-21 16:19** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: c390479 feat(brand): consistent stacked logo lockup site-wide — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-21 16:48** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: c390479 feat(brand): consistent stacked logo lockup site-wide — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-21 16:59** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: c390479 feat(brand): consistent stacked logo lockup site-wide — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-21 17:05** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: c390479 feat(brand): consistent stacked logo lockup site-wide — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-21 17:08** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: c390479 feat(brand): consistent stacked logo lockup site-wide — US-LAUNCH-011

<!-- ai-sdlc:session-log -->
**2026-07-21 17:20** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 4fe4c56 feat(brand): rename VITE_STORAGE_PREFIX from infographicai to buildographic

<!-- ai-sdlc:session-log -->
**2026-07-21 17:42** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 4fe4c56 feat(brand): rename VITE_STORAGE_PREFIX from infographicai to buildographic

<!-- ai-sdlc:session-log -->
**2026-07-21 17:56** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 4fe4c56 feat(brand): rename VITE_STORAGE_PREFIX from infographicai to buildographic

<!-- ai-sdlc:session-log -->
**2026-07-21 17:59** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 4fe4c56 feat(brand): rename VITE_STORAGE_PREFIX from infographicai to buildographic

<!-- ai-sdlc:session-log -->
**2026-07-21 18:05** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: c4541c2 docs(launch): sync stale status docs — Task 3 in-progress, M-LAUNCH-01 slipping, record ADR-001

<!-- ai-sdlc:session-log -->
**2026-07-21 18:27** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: c4541c2 docs(launch): sync stale status docs — Task 3 in-progress, M-LAUNCH-01 slipping, record ADR-001

<!-- ai-sdlc:session-log -->
**2026-07-21 18:37** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: d1f13db docs(env): point CLIENT_URL/BASE_URL/VITE_CLIENT_URL prod templates at buildographic.com

<!-- ai-sdlc:session-log -->
**2026-07-21 18:46** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: d1f13db docs(env): point CLIENT_URL/BASE_URL/VITE_CLIENT_URL prod templates at buildographic.com

<!-- ai-sdlc:session-log -->
**2026-07-21 18:50** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: fad0341 docs(launch): record Task 3A/3B progress — Neon confirmed, BASE_URL/CLIENT_URL bug found+fixed on both envs

<!-- ai-sdlc:session-log -->
**2026-07-21 19:22** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: fad0341 docs(launch): record Task 3A/3B progress — Neon confirmed, BASE_URL/CLIENT_URL bug found+fixed on both envs

<!-- ai-sdlc:session-log -->
**2026-07-21 19:25** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: fad0341 docs(launch): record Task 3A/3B progress — Neon confirmed, BASE_URL/CLIENT_URL bug found+fixed on both envs

<!-- ai-sdlc:session-log -->
**2026-07-21 19:28** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: fad0341 docs(launch): record Task 3A/3B progress — Neon confirmed, BASE_URL/CLIENT_URL bug found+fixed on both envs

<!-- ai-sdlc:session-log -->
**2026-07-21 19:32** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: fad0341 docs(launch): record Task 3A/3B progress — Neon confirmed, BASE_URL/CLIENT_URL bug found+fixed on both envs

<!-- ai-sdlc:session-log -->
**2026-07-21 19:34** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 9906d4c docs(launch): re-verify reset link against production + confirm HTTPS — US-LAUNCH-003

<!-- ai-sdlc:session-log -->
**2026-07-21 19:35** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 9906d4c docs(launch): re-verify reset link against production + confirm HTTPS — US-LAUNCH-003

<!-- ai-sdlc:session-log -->
**2026-07-21 19:36** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 07d21c3 docs(launch): sync session log — TEAM_STATUS.md

<!-- ai-sdlc:session-log -->
**2026-07-21 19:36** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 07d21c3 docs(launch): sync session log — TEAM_STATUS.md

<!-- ai-sdlc:session-log -->
**2026-07-21 19:38** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 07d21c3 docs(launch): sync session log — TEAM_STATUS.md

<!-- ai-sdlc:session-log -->
**2026-07-21 19:45** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 07d21c3 docs(launch): sync session log — TEAM_STATUS.md

<!-- ai-sdlc:session-log -->
**2026-07-21 19:53** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: 07d21c3 docs(launch): sync session log — TEAM_STATUS.md

<!-- ai-sdlc:session-log -->
**2026-07-22 12:57** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 13:09** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 13:12** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 13:24** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 13:28** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 13:30** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 13:33** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 13:37** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 13:43** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 13:58** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 14:08** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 14:08** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 15:23** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 15:23** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 15:26** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 15:33** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 15:41** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 15:44** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 16:03** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 16:05** · branch: `feat/launch/us-launch-011-rebrand-buildographic`
**2026-07-22 16:55** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:00** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:04** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:07** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:09** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:10** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:13** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:14** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:19** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:22** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:26** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:27** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 17:32** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 18:10** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 18:15** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 18:18** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 18:22** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 19:19** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-22 19:42** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-23 17:16** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-23 17:21** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-23 17:21** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-23 17:22** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-23 19:05** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 12:30** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 12:32** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 12:41** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 12:45** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 12:46** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 12:50** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 12:53** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 12:55** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 12:56** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 12:58** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 13:00** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 13:02** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 13:04** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 13:08** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 13:14** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 13:16** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 13:17** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 13:25** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 13:28** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 13:52** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 13:56** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: 26a4c07 feat(infra): buildographic.com domain go-live (Cloudflare DNS/WAF fix) + reusable Terraform onboarding scaffold — EPIC-INFRA-01

<!-- ai-sdlc:session-log -->
**2026-07-24 17:21** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 17:23** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 17:27** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 17:29** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 17:32** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 17:34** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 17:40** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 17:45** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 17:51** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 17:57** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:00** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:01** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:07** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:12** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:18** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:21** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:28** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:31** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:32** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:35** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:38** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:41** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:44** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 18:45** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 19:41** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 19:42** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 19:47** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 19:48** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 19:51** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 19:55** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 19:57** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-24 20:10** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-25 04:47** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-25 04:59** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-25 05:04** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-25 05:09** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-25 05:31** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-25 05:34** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-25 05:37** · branch: `feat/infra/task-3-production-go-live`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-25 19:06** · branch: `feat/launch-us-launch-004-beta-mode`
  - Last commit: 8690844 docs(launch): record PR #18 — US-LAUNCH-004

<!-- ai-sdlc:session-log -->
**2026-07-25 19:09** · branch: `feat/launch-us-launch-004-beta-mode`
  - Last commit: 8690844 docs(launch): record PR #18 — US-LAUNCH-004

<!-- ai-sdlc:session-log -->
**2026-07-25 19:10** · branch: `feat/launch-us-launch-004-beta-mode`
  - Last commit: 8690844 docs(launch): record PR #18 — US-LAUNCH-004

<!-- ai-sdlc:session-log -->
**2026-07-25 23:35** · branch: `main`
  - Last commit: e4bb116 fix(ci): correct cascade-close-story.sh path + milestone glob

<!-- ai-sdlc:session-log -->
**2026-07-25 23:39** · branch: `main`
  - Last commit: e4bb116 fix(ci): correct cascade-close-story.sh path + milestone glob

<!-- ai-sdlc:session-log -->
**2026-07-25 23:41** · branch: `main`
  - Last commit: e4bb116 fix(ci): correct cascade-close-story.sh path + milestone glob

<!-- ai-sdlc:session-log -->
**2026-07-25 23:47** · branch: `main`
  - Last commit: 07de873 docs(testing): reconcile Task 3 env-var worksheet + flag prod boot-abort risk

<!-- ai-sdlc:session-log -->
**2026-07-25 23:54** · branch: `main`
  - Last commit: 07de873 docs(testing): reconcile Task 3 env-var worksheet + flag prod boot-abort risk

<!-- ai-sdlc:session-log -->
**2026-07-25 23:59** · branch: `main`
  - Last commit: 7996719 docs(testing): verify Task 3E Sentry live via browser automation

<!-- ai-sdlc:session-log -->
**2026-07-26 12:17** · branch: `main`
  - Last commit: 27df58b test(sentry): remove temp throw button, record confirmed P-24 failure

<!-- ai-sdlc:session-log -->
**2026-07-26 12:33** · branch: `main`
  - Last commit: 4519951 test(sentry): remove re-verify button, record real root cause (403 on token)

<!-- ai-sdlc:session-log -->
**2026-07-26 13:28** · branch: `main`
  - Last commit: 4519951 test(sentry): remove re-verify button, record real root cause (403 on token)

<!-- ai-sdlc:session-log -->
**2026-07-26 13:31** · branch: `main`
  - Last commit: 4519951 test(sentry): remove re-verify button, record real root cause (403 on token)

<!-- ai-sdlc:session-log -->
**2026-07-26 15:27** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-26 16:01** · branch: `main`
  - Last commit: d2b7a21 test(sentry): re-verify source-map fix with new-scoped auth token

<!-- ai-sdlc:session-log -->
**2026-07-26 16:31** · branch: `main`
  - Last commit: 72c86cf test(sentry): P-24 fixed and verified — Task 3E fully done

<!-- ai-sdlc:session-log -->
**2026-07-26 16:33** · branch: `main`
  - Last commit: 72c86cf test(sentry): P-24 fixed and verified — Task 3E fully done

<!-- ai-sdlc:session-log -->
**2026-07-26 17:43** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-26 17:56** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-26 18:11** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-26 18:17** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-26 18:34** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-26 22:32** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-26 22:38** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-26 23:00** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 00:09** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 12:25** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 12:30** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 12:34** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 12:36** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 13:48** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 14:03** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 14:07** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 15:27** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 15:38** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 15:51** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 15:58** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 16:03** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 16:05** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 16:55** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 16:59** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 17:02** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 17:04** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 17:25** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 17:37** · branch: `main`
  - Last commit: 204634e test(agile): harden AC-type coverage for 17 Phase-1 stories

<!-- ai-sdlc:session-log -->
**2026-07-27 18:12** · branch: `main`
  - Last commit: 204634e test(agile): harden AC-type coverage for 17 Phase-1 stories

<!-- ai-sdlc:session-log -->
**2026-07-27 18:20** · branch: `main`
  - Last commit: 204634e test(agile): harden AC-type coverage for 17 Phase-1 stories

<!-- ai-sdlc:session-log -->
**2026-07-27 18:23** · branch: `main`
  - Last commit: 204634e test(agile): harden AC-type coverage for 17 Phase-1 stories

<!-- ai-sdlc:session-log -->
**2026-07-27 18:37** · branch: `main`
  - Last commit: aaf3aef feat(launch): metering policy guard (1 generation = 1 credit) — US-LAUNCH-008

<!-- ai-sdlc:session-log -->
**2026-07-27 19:19** · branch: `main`
  - Last commit: aaf3aef feat(launch): metering policy guard (1 generation = 1 credit) — US-LAUNCH-008

<!-- ai-sdlc:session-log -->
**2026-07-27 19:25** · branch: `main`
  - Last commit: fa1d345 feat(launch): payment emails + BROKERAGE gate cluster — US-LAUNCH-006/012/013/007

<!-- ai-sdlc:session-log -->
**2026-07-27 19:42** · branch: `main`
  - Last commit: fa1d345 feat(launch): payment emails + BROKERAGE gate cluster — US-LAUNCH-006/012/013/007

<!-- ai-sdlc:session-log -->
**2026-07-27 19:52** · branch: `main`
  - Last commit: 5c52dc0 test(launch): close TC-05 gap — FREE-tier exclusion test for US-LAUNCH-013

<!-- ai-sdlc:session-log -->
**2026-07-27 20:08** · branch: `main`
  - Last commit: 8e89038 chore(sentry): finalize temp test-page deletion; docs: record Razorpay hold

<!-- ai-sdlc:session-log -->
**2026-07-27 22:18** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 23:19** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 23:25** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-27 23:58** · branch: `main`
  - Last commit: f387967 docs(ai): correct stale file paths for US-AI-010/011 ahead of Track B

<!-- ai-sdlc:session-log -->
**2026-07-28 00:14** · branch: `main`
  - Last commit: f387967 docs(ai): correct stale file paths for US-AI-010/011 ahead of Track B

<!-- ai-sdlc:session-log -->
**2026-07-28 12:02** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 12:05** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 12:15** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 12:35** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 12:44** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 12:50** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 12:55** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 13:41** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 13:47** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 13:53** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 14:04** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 14:28** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 16:29** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 16:37** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 17:05** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 17:08** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 18:33** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 18:49** · branch: `main`
  - Last commit: eb69927 feat(ops): surface deployed version + commit SHA on health check and site

<!-- ai-sdlc:session-log -->
**2026-07-28 19:00** · branch: `main`
  - Last commit: eb69927 feat(ops): surface deployed version + commit SHA on health check and site

<!-- ai-sdlc:session-log -->
**2026-07-28 19:07** · branch: `main`
  - Last commit: eb69927 feat(ops): surface deployed version + commit SHA on health check and site

<!-- ai-sdlc:session-log -->
**2026-07-28 20:01** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-28 20:38** · branch: `main`
  - Last commit: 5cf25cc docs(deploy): add US-DEPLOY-006 approval governance story to EPIC-DEPLOY-01

<!-- ai-sdlc:session-log -->
**2026-07-28 20:42** · branch: `main`
  - Last commit: 5cf25cc docs(deploy): add US-DEPLOY-006 approval governance story to EPIC-DEPLOY-01

<!-- ai-sdlc:session-log -->
**2026-07-28 20:59** · branch: `main`
  - Last commit: cb0facd docs(agile): record P-03 N/A resolution, session log trail, prior go-live session

<!-- ai-sdlc:session-log -->
**2026-07-28 21:00** · branch: `main`
  - Last commit: cb0facd docs(agile): record P-03 N/A resolution, session log trail, prior go-live session

<!-- ai-sdlc:session-log -->
**2026-07-29 12:50** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-29 13:45** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-29 13:47** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-29 14:03** · branch: `main`
  - Last commit: b2687ce docs(launch): reconcile M-LAUNCH-02 docs with actual RazorPay live-mode state

<!-- ai-sdlc:session-log -->
**2026-07-29 14:08** · branch: `main`
  - Last commit: b2687ce docs(launch): reconcile M-LAUNCH-02 docs with actual RazorPay live-mode state

<!-- ai-sdlc:session-log -->
**2026-07-29 14:15** · branch: `main`
  - Last commit: 8400229 chore(tooling): commit cross-tool agent config (Codex, generic AGENTS.md, VS Code)

<!-- ai-sdlc:session-log -->
**2026-07-29 14:29** · branch: `main`
  - Last commit: 8400229 chore(tooling): commit cross-tool agent config (Codex, generic AGENTS.md, VS Code)

<!-- ai-sdlc:session-log -->
**2026-07-29 14:42** · branch: `main`
  - Last commit: 8400229 chore(tooling): commit cross-tool agent config (Codex, generic AGENTS.md, VS Code)

<!-- ai-sdlc:session-log -->
**2026-07-29 14:55** · branch: `main`
  - Last commit: 12e9914 docs(launch): close US-LAUNCH-006/007/008/012/013 per ORION close-story protocol

<!-- ai-sdlc:session-log -->
**2026-07-29 15:39** · branch: `main`
  - Last commit: 12e9914 docs(launch): close US-LAUNCH-006/007/008/012/013 per ORION close-story protocol

<!-- ai-sdlc:session-log -->
**2026-07-29 15:51** · branch: `main`
  - Last commit: 12e9914 docs(launch): close US-LAUNCH-006/007/008/012/013 per ORION close-story protocol

<!-- ai-sdlc:session-log -->
**2026-07-29 16:09** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-29 16:16** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-29 16:21** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-29 16:30** · branch: `main`
  - Last commit: 00ca2fd docs(ai): draft US-AI-036/037/038, superseding US-AI-011

<!-- ai-sdlc:session-log -->
**2026-07-29 16:44** · branch: `main`
  - Last commit: 446879a docs(ai): persist template-workflow design doc, link from US-AI-036/037/038

<!-- ai-sdlc:session-log -->
**2026-07-29 16:52** · branch: `main`
  - Last commit: 446879a docs(ai): persist template-workflow design doc, link from US-AI-036/037/038

<!-- ai-sdlc:session-log -->
**2026-07-29 16:57** · branch: `main`
  - Last commit: 446879a docs(ai): persist template-workflow design doc, link from US-AI-036/037/038

<!-- ai-sdlc:session-log -->
**2026-07-29 17:01** · branch: `main`
  - Last commit: 446879a docs(ai): persist template-workflow design doc, link from US-AI-036/037/038

<!-- ai-sdlc:session-log -->
**2026-07-29 17:32** · branch: `main`
  - Last commit: 8b7df1b docs(ai): fold premium-template DB migration into US-AI-037

<!-- ai-sdlc:session-log -->
**2026-07-29 17:34** · branch: `main`
  - Last commit: 8b7df1b docs(ai): fold premium-template DB migration into US-AI-037

<!-- ai-sdlc:session-log -->
**2026-07-29 17:50** · branch: `main`
  - Last commit: 471d876 docs(ai): record two-track implementation sequencing for EPIC-AI-02

<!-- ai-sdlc:session-log -->
**2026-07-29 18:12** · branch: `main`
  - Last commit: 471d876 docs(ai): record two-track implementation sequencing for EPIC-AI-02

<!-- ai-sdlc:session-log -->
**2026-07-29 18:13** · branch: `main`
  - Last commit: 471d876 docs(ai): record two-track implementation sequencing for EPIC-AI-02

<!-- ai-sdlc:session-log -->
**2026-07-29 18:24** · branch: `main`
  - Last commit: ae4b091 docs(ai): harden US-AI-038 — add missing error-path AC, lock story

<!-- ai-sdlc:session-log -->
**2026-07-29 19:09** · branch: `main`
  - Last commit: 81cfbef test(deploy): harden AC-type coverage for M-DEPLOY-01 (US-DEPLOY-001..006)

<!-- ai-sdlc:session-log -->
**2026-07-29 19:16** · branch: `main`
  - Last commit: 81cfbef test(deploy): harden AC-type coverage for M-DEPLOY-01 (US-DEPLOY-001..006)

<!-- ai-sdlc:session-log -->
**2026-07-29 19:26** · branch: `main`
  - Last commit: 216c3ef feat(ai): US-AI-037 save as template + premium-template DB migration

<!-- ai-sdlc:session-log -->
**2026-07-29 19:49** · branch: `main`
  - Last commit: 216c3ef feat(ai): US-AI-037 save as template + premium-template DB migration

<!-- ai-sdlc:session-log -->
**2026-07-29 19:55** · branch: `main`
  - Last commit: 216c3ef feat(ai): US-AI-037 save as template + premium-template DB migration

<!-- ai-sdlc:session-log -->
**2026-07-29 20:03** · branch: `main`
  - Last commit: 42c3c72 feat(ai): US-AI-038 format picker for New Design / New Template

<!-- ai-sdlc:session-log -->
**2026-07-30 15:28** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-30 15:48** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-30 16:51** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-30 17:09** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-30 17:35** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-30 17:50** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-30 18:08** · branch: `main`
  - Last commit: 79b08ea docs(agile): sync agile docs to verified reality, defer US-AI-012/013/014 to backlog

<!-- ai-sdlc:session-log -->
**2026-07-30 19:15** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-30 21:14** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:10** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:16** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:18** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:22** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:24** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:24** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:29** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:35** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:35** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:37** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:43** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:44** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:44** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:53** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 19:58** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 20:03** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 20:07** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 20:11** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-07-31 20:17** · branch: `feat/ai-us-ai-039-format-picker-reorg`
  - Last commit: 03fd20f feat(ai): T1-T4 Canva-style two-pane format picker reorg — US-AI-039

<!-- ai-sdlc:session-log -->
**2026-07-31 20:26** · branch: `main`
  - Last commit: 6bc0d71 docs(ai): close US-AI-039 — tick ACs, update TASKS, append EPIC log

<!-- ai-sdlc:session-log -->
**2026-07-31 20:39** · branch: `main`
  - Last commit: 04b56ef feat(ai): richer format-picker UI — thumbnail cards, rail icons, dialog centering

<!-- ai-sdlc:session-log -->
**2026-07-31 20:45** · branch: `main`
  - Last commit: 04b56ef feat(ai): richer format-picker UI — thumbnail cards, rail icons, dialog centering

<!-- ai-sdlc:session-log -->
**2026-07-31 20:47** · branch: `main`
  - Last commit: 04b56ef feat(ai): richer format-picker UI — thumbnail cards, rail icons, dialog centering

<!-- ai-sdlc:session-log -->
**2026-07-31 20:47** · branch: `main`
  - Last commit: 04b56ef feat(ai): richer format-picker UI — thumbnail cards, rail icons, dialog centering

<!-- ai-sdlc:session-log -->
**2026-07-31 20:50** · branch: `main`
  - Last commit: 04b56ef feat(ai): richer format-picker UI — thumbnail cards, rail icons, dialog centering

<!-- ai-sdlc:session-log -->
**2026-08-01 19:30** · branch: `main`
  - Last commit: 0ec64e5 feat(ai): US-AI-039 format picker — Canva-faithful tokens, gradient thumbnails, tint rail

<!-- ai-sdlc:session-log -->
**2026-08-01 19:42** · branch: `main`
  - Last commit: e1dcfad fix(ai): US-AI-039 format picker centering — override sm:max-w-lg from base dialog, remove gap-4

<!-- ai-sdlc:session-log -->
**2026-08-01 19:55** · branch: `main`
  - Last commit: e1dcfad fix(ai): US-AI-039 format picker centering — override sm:max-w-lg from base dialog, remove gap-4

<!-- ai-sdlc:session-log -->
**2026-08-01 19:59** · branch: `main`
  - Last commit: e1dcfad fix(ai): US-AI-039 format picker centering — override sm:max-w-lg from base dialog, remove gap-4

<!-- ai-sdlc:session-log -->
**2026-08-01 20:07** · branch: `main`
  - Last commit: e1dcfad fix(ai): US-AI-039 format picker centering — override sm:max-w-lg from base dialog, remove gap-4

<!-- ai-sdlc:session-log -->
**2026-08-01 20:14** · branch: `main`
  - Last commit: e1dcfad fix(ai): US-AI-039 format picker centering — override sm:max-w-lg from base dialog, remove gap-4

<!-- ai-sdlc:session-log -->
**2026-08-01 20:25** · branch: `fix/ui/dialog-centering-and-template-entry`
  - Last commit: b880073 feat(ui): rename Create Blank to New Template on the gallery — US-AI-038

<!-- ai-sdlc:session-log -->
**2026-08-01 23:36** · branch: `fix/ui/dialog-centering-and-template-entry`
  - Last commit: 6ce6466 feat(editor): template selection in the left rail

<!-- ai-sdlc:session-log -->
**2026-08-01 23:50** · branch: `fix/ui/dialog-centering-and-template-entry`
  - Last commit: bd7d170 feat(ui): real-estate format taxonomy — For you, WhatsApp, Printables

<!-- ai-sdlc:session-log -->
**2026-08-01 23:57** · branch: `fix/ui/dialog-centering-and-template-entry`
  - Last commit: 8ee01bd refactor(editor): move Layers to the bottom of the rail

<!-- ai-sdlc:session-log -->
**2026-08-01 23:59** · branch: `fix/ui/dialog-centering-and-template-entry`
  - Last commit: 8ee01bd refactor(editor): move Layers to the bottom of the rail

<!-- ai-sdlc:session-log -->
**2026-08-02 00:05** · branch: `fix/ui/dialog-centering-and-template-entry`
  - Last commit: 7dc955a docs(ai): close US-AI-041 — superseded by layout-wireframe previews

<!-- ai-sdlc:session-log -->
**2026-08-02 00:30** · branch: `feat/ai-us-ai-040-template-preview-tags`
  - Last commit: 7dc955a docs(ai): close US-AI-041 — superseded by layout-wireframe previews

<!-- ai-sdlc:session-log -->
**2026-08-02 12:03** · branch: `feat/ai-us-ai-040-template-preview-tags`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-08-02 12:25** · branch: `feat/ai-us-ai-040-template-preview-tags`
  - Last commit: 368a625 feat(ui): template preview modal + tag-based filters — US-AI-040

<!-- ai-sdlc:session-log -->
**2026-08-02 12:48** · branch: `feat/ai-us-ai-040-template-preview-tags`
  - Last commit: 90723fc docs(ai): close out US-AI-040 — correct AC4, record results

<!-- ai-sdlc:session-log -->
**2026-08-03 12:33** · PR #19 merged · closed: US-AI-037 US-AI-038 US-AI-039 US-AI-040 US-AI-042 

<!-- ai-sdlc:session-log -->
**2026-08-03 18:07** · branch: `main`
  - Last commit: 8307000 docs(ai): close US-AI-039/040/042 after PR #19 merge

<!-- ai-sdlc:session-log -->
**2026-08-03 18:10** · branch: `main`
  - Last commit: 8307000 docs(ai): close US-AI-039/040/042 after PR #19 merge

<!-- ai-sdlc:session-log -->
**2026-08-03 19:36** · branch: `test/ai-close-open-test-cases`
  - Last commit: 1148b1e test(ai): close US-AI-042 TC-05 and TC-08 — item #6 complete

<!-- ai-sdlc:session-log -->
**2026-08-03 19:43** · branch: `test/ai-close-open-test-cases`
  - Last commit: 1148b1e test(ai): close US-AI-042 TC-05 and TC-08 — item #6 complete

<!-- ai-sdlc:session-log -->
**2026-08-03 19:52** · branch: `test/ai-close-open-test-cases`
  - Last commit: 3de517f fix(ai): badge carries the format name, not the aspect ratio — US-AI-040

<!-- ai-sdlc:session-log -->
**2026-08-03 20:12** · branch: `test/ai-close-open-test-cases`
  - Last commit: 4ab0c31 feat(ai): show size in the preview modal; retire stale tier-badge tests

<!-- ai-sdlc:session-log -->
**2026-08-03 23:30** · branch: `test/ai-close-open-test-cases`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-08-04 11:00** · PR #20 merged · closed: US-DESIGN-012
  - ⚠️ **Corrected by hand.** The line above is auto-written by `cascade-close-story.sh`, which
    scrapes every `US-*` id out of the PR body. PR #20 did **not** close US-DESIGN-012 — it
    *retired three stale tier-badge test cases belonging to* that story, which was already
    ✅ Done. No story status was changed by the bot (it only appends here), so nothing needed
    reverting, but the claim is false as written. Same defect flagged during PR #19.
    Fix is tracked below under "Known tooling defects".

**2026-08-04** · PR #20 merged (rebase, 10 commits) · repo cleanup pass
  - Closed for real: M-AI-06 test-coverage backfill (US-AI-039/040/042 TCs), stale
    `m-design-04` specs retired with rationale, 4 worktree-orphaned E2E specs rescued.
  - **Held open on purpose:** `TC-AI-010-02` (US-AI-010, AC3) — blocked on an Ideogram
    credit top-up, retest with a real photo from `public/assets/`. See the story's
    "Open verification" block. Do not let a cascade run mark this ✅.

---

## Known tooling defects

> The row below previously read `🔲 Open`. A cascade run on PR #21 rewrote it to
> `✅ Open` — the tool corrupted the note describing the tool, because it swapped status
> glyphs on **any** line mentioning a story id, prose included. Repaired by hand and fixed
> at the source on 2026-08-04.

| Defect | Where | Impact | Status |
|---|---|---|---|
| **ERE escaping bug — the cascade never worked at all.** `sed -E`/`grep -E` treat `\>` as GNU's *end-of-word anchor*, not a literal `>`, so `'^(\> \*\*Status:\*\*).*$'` matched **no line in any file, ever** | `.orion/hooks/cascade-close-story.sh` | Every `✅ Done` in every STORY.md was typed by a human. Any story whose closer forgot stayed open forever — the true cause of US-AI-005/006 sitting at "Not Started" for a month behind merged PRs | ✅ **Fixed** 2026-08-04 — unescaped `>`; verified flipping a real status for the first time |
| **Epic path rebuilt instead of derived.** Used `$EPICS_DIR/$PARENT_EPIC/EPIC.md`, which assumes epics sit directly under `docs/agile/epics/`. This repo nests them under a phase folder | same | EPIC.md and milestone rollups silently no-opped for the entire history of the repo | ✅ **Fixed** — now walks up from the story to the nearest `EPIC-*` ancestor; works for both layouts |
| **Referenced ≠ closed.** The workflow scraped every `US-*` id out of the whole PR body and treated each as closed | `.github/workflows/close-story-on-merge.yml` | Reported US-DESIGN-012 as closed by PR #20 (it only retired stale tests); named superseded US-AI-041 on PRs #19 and #21 | ✅ **Fixed** — only the PR **title** or an explicit `Closes:`/`Fixes:`/`Resolves:` line closes a story |
| **No terminal-status guard.** Story writer stamped `✅ Done` over any status | `.orion/hooks/cascade-close-story.sh` | Would have resurrected superseded US-AI-041 as shipped once the ERE bug above was fixed | ✅ **Fixed** — Superseded/Moved/Deferred/Cancelled are skipped with a log line |
| **Prose rewritten as if it were a table row.** `gsub(/🔲|🟡/,"✅")` ran on any line containing the id | same | Corrupted this very table (`🔲 Open` → `✅ Open`) | ✅ **Fixed** — restricted to markdown table rows (`^\s*\|`) |

All five verified with an integration fixture covering the phase-nested layout, a
superseded story, a genuinely-closable story, a prose mention, and a defect-table row.

---

## Session log

<!-- ai-sdlc:session-log -->
**2026-08-04 11:44** · PR #21 merged · closed: US-AI-041 US-DESIGN-012
  - ⚠️ False on both counts — neither story was closed by that PR. See the defect table above.

**2026-08-04** · Backlog reconciliation after a `/standup` audit
  - **Closed:** US-AI-005, US-AI-006 (shipped 2026-07-03 via PRs #7/#8, five days *before*
    the auto-close workflow existed); US-LAUNCH-001, 002, 003, 009 (direct commits
    2026-07-12, no PR, so `on: pull_request` could never fire). M-AI-03 → ✅ Done.
    M-LAUNCH-01 now reads 7/7 stories done; the milestone stays open on Phase 0 Task 3.
  - **Deliberately NOT closed**, against the initial audit's own recommendation:
    - `US-AI-003` / `US-AI-004` — PR titles name them, but the delivered scope is **narrower
      than the cards**. They specify an *image*-model swap to Nano Banana; what shipped is
      Gemini for *LLM/text* calls. `nano-banana-pro` is an alias for `ideogram-4`, and image
      generation still runs through `IdeogramService`. Marked 🟡 partial with evidence.
    - `US-DESIGN-003` / `US-DESIGN-004` — every AC checkbox is ticked, but both status lines
      record open **HUMAN** verification (live-Ideogram fidelity + real usage increment; a
      staging visual spot-check). Checkbox counts alone would have closed them wrongly. 

**2026-08-04** · Priority decision — image-model swap deferred
  - `US-AI-003` / `US-AI-004` and their milestone `M-AI-02-model-swap` moved from
    **EPIC-AI-00 (Phase 0.5)** to **EPIC-AI-08 (Phase 4 Backlog)**, registered as **B-17**.
    Deferred on priority, not blocked — other phases are ahead of it.
  - Consequence: **EPIC-AI-00 is now ✅ Done** (6/6). Phase 0.5 has no open stories.
  - Half of this work already shipped and must not be restarted: PRs #9/#10 delivered the
    **LLM/text** routing to Gemini 2.5 Flash. Only the **image** path remains. `nano-banana-pro`
    is currently an alias for `ideogram-4`, so the name exists in the codebase but the
    migration does not. Recorded on both story cards and in the B-17 backlog entry.
  - Also corrected while here: EPIC-AI-00's own tables still showed US-AI-001/002/002a and
    milestones M-AI-01/M-AI-03 as 🔲 despite all being complete — more fallout from the
    cascade hook that never worked (see Known tooling defects).

<!-- ai-sdlc:session-log -->
**2026-08-05 15:07** · branch: `feat/ai/us-panel-01-brand-generation`
  - Last commit: a9a048f test(panel): T5-T6 pin the no-brand contract end to end — US-PANEL-01

<!-- ai-sdlc:session-log -->
**2026-08-05 15:45** · branch: `feat/ai/us-panel-01-brand-generation`
  - Last commit: 85688ad feat(editor): T8 add an explicit "None Selected" brand tile — US-PANEL-01

<!-- ai-sdlc:session-log -->
**2026-08-05 16:59** · branch: `feat/ai/us-panel-01-brand-generation`
  - Last commit: 41bbc16 fix(editor): T9 derive canvas background by luminance, restore it on clear — US-PANEL-01

<!-- ai-sdlc:session-log -->
**2026-08-05 17:03** · branch: `feat/ai/us-panel-01-brand-generation`
  - Last commit: 41bbc16 fix(editor): T9 derive canvas background by luminance, restore it on clear — US-PANEL-01

<!-- ai-sdlc:session-log -->
**2026-08-05 17:06** · branch: `feat/ai/us-panel-01-brand-generation`
  - Last commit: e89b7b8 docs(agile): record D7 — D1 reaching the chat generation path is intended — US-PANEL-01

<!-- ai-sdlc:session-log -->
**2026-08-05 13:26** · PR #26 merged · closed: US-PANEL-01

### 2026-08-05 — US-PANEL-01 closed · 🎉 M-AI-06 and EPIC-AI-02 complete

**[US-PANEL-01](epics/phase-1-ai-core/EPIC-AI-02/stories/US-PANEL-01/STORY.md) ✅ Done** — PR #26
squash-merged. This was M-AI-06's last open story, so the milestone **and** EPIC-AI-02 (its only
milestone) both close with it.

**What the story actually turned out to be.** Written 2026-06-16 against a Phase 0.5 codebase, it
had drifted badly. Hardening found its premise broken: `RightSidebar.tsx` force-selected "Luxury
Gold" on mount, so a palette was *always* active. Every generation silently carried charcoal
black / gold / white for agents who never opened the Design tab, and the server-side omission
logic shipped in US-AI-002a could never fire from the UI. The story's own AC1 empty-state branch
and AC2 were therefore **unreachable** — it could have been implemented, reviewed and merged
while proving nothing. Three further claims in the story were simply false (the button reads
"Quick Generate", not "Generate Template"; the hardcoded `#1F448B` fallback does not exist).

**Two defects found by owner review, both pre-existing:**
- `applyBrandPalette` took `colors[colors.length - 1]` as the canvas background, commented
  "usually the lightest color". Five of six built-ins end in `#FFFFFF`; Luxury Gold ends in
  `#8B7355`, so exactly one palette painted the canvas brown while the rest looked right — the
  shape of bug that survives review indefinitely. Background is now derived by WCAG luminance.
- Clearing a brand left that background stranded on the canvas. Reversed the initial decision;
  the pre-brand background is now captured and restored.

**Verification:** `tsc` clean · 164 unit tests · 8 E2E. 11 of 13 TCs exercised at runtime.
TC-10 (needs a real generation) and the broader E2E regression sweep are deferred to **Phase 0
HUMAN Task 3, rows P-25–P-28** — tracked, not dropped.

**Known tooling defect — the close-cascade hook is still not milestone-aware.** `orion-bot`'s
auto-close commit `f870714` wrote `✅ In Progress` into AGILE_INDEX (naive emoji substitution),
left the US-PANEL-01 PR column blank in EPIC.md, left PHASE_TRACKER prose saying "only
US-PANEL-01 open" under a ✅, and **did not touch M-AI-06 at all** — the milestone file did not
even list the story. All corrected by hand here. CLAUDE.md's warning still stands: run the
closeout manually and treat the hook's output as a draft.

**Milestone honesty note.** M-AI-06's acceptance list was written around the never-built
US-AI-011 design. Two criteria were closed as *superseded* rather than ticked: the "4 format
options" wording (the Format Picker shipped with a different taxonomy via US-AI-038/039), and
per-conversation format persistence (US-AI-039 persists last-used format per browser; the
picker now precedes canvas creation, making the original criterion obsolete). Left unticked with
the reason recorded rather than counted as done.

<!-- ai-sdlc:session-log -->
**2026-08-05 13:34** · PR #27 merged · closed: US-PANEL-01

<!-- ai-sdlc:session-log -->
**2026-08-05 19:28** · branch: `main`
  - Last commit: eee26c5 [docs] Defer the Nano Banana image-model swap to the Phase 4 backlog (B-17) (#25)

<!-- ai-sdlc:session-log -->
**2026-08-06 11:13** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-08-06 16:46** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-08-06 16:52** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-08-06 17:07** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-08-06 17:14** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-08-06 17:32** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-08-06 18:26** · branch: `feat/gen/us-gen-003-locale-aware-output`
  - Last commit: baa96e9 feat(gen): locale-aware output formatting — US-GEN-003

<!-- ai-sdlc:session-log -->
**2026-08-06 18:35** · branch: `feat/gen/us-gen-003-locale-aware-output`
  - Last commit: baa96e9 feat(gen): locale-aware output formatting — US-GEN-003

<!-- ai-sdlc:session-log -->
**2026-08-06 18:38** · branch: `feat/gen/us-gen-003-locale-aware-output`
  - Last commit: baa96e9 feat(gen): locale-aware output formatting — US-GEN-003

<!-- ai-sdlc:session-log -->
**2026-08-06 18:47** · branch: `feat/gen/us-gen-003-locale-aware-output`
  - Last commit: 815702f docs(agile): add M-GEN-02 milestone; park the org-default question as BL-05

<!-- ai-sdlc:session-log -->
**2026-08-06 18:53** · branch: `feat/gen/us-gen-003-locale-aware-output`
  - Last commit: 815702f docs(agile): add M-GEN-02 milestone; park the org-default question as BL-05

<!-- ai-sdlc:session-log -->
**2026-08-06 19:33** · branch: `feat/gen/us-gen-003-locale-aware-output`
  - Last commit: 0a3c7ef docs(agile): record the currency-input design question and two unverified gaps

<!-- ai-sdlc:session-log -->
**2026-08-06 14:39** · PR #28 merged · closed: US-GEN-003

<!-- ai-sdlc:session-log -->
**2026-08-06 20:12** · branch: `main`
  - Last commit: 6745804 chore(orion): close US-GEN-003 after PR #28 merge

### 2026-08-07 — US-GEN-003 closed · M-GEN-02 complete · Phase 0.5 down to one checkbox

**[US-GEN-003](epics/phase-0.5-foundation/EPIC-GEN-01/stories/US-GEN-003/STORY.md) ✅ Done** —
PR #28 squash-merged. **M-GEN-02-output-localisation ✅ closed.**

**What shipped.** Every infographic printed a `$`. An agent entering ₹85,00,000 advertised their
85-lakh flat as **"$8.5M"** — wrong symbol and, to a dollar reader, an ~85× overstatement
rasterised into the image. The exact-text verify layer then confirmed "$8.5M" rendered faithfully,
so our correctness machinery was certifying the error. Price, area and room vocabulary now follow
the listing's market (`en-IN` → ₹85 Lakh / 3 BHK; `en-US` byte-identical to before).

**The design rule is passthrough, not a better default.** When no locale resolves we echo the
currency the agent typed; when they typed none we print no symbol at all. That makes the locale
table an *enhancement rather than a gate* — `AED 1,200,000` renders correctly with zero table
entries, so a global user is never blocked. Locale also never reads billing: a Dubai agent pays
₹2,999 through the single INR gateway, so billing currency reports the wrong market, and will keep
doing so after Stripe. A guard test pins the separation.

**Harden earned its keep again.** The story as drafted put currency parsing in the prompt builder.
Tracing the real path showed the extraction contract types `price` as a bare `number`
(`prompt-extractor.service.ts:10,64,76`), so the symbol is destroyed two layers earlier — the story
would have compiled, passed, and changed nothing for any non-USD user. Same failure shape as
US-PANEL-01. Resolution moved client-side, where the raw string still exists.

**EPIC-GEN-01 deliberately NOT closed.** Both its milestones are now ✅, but the epic DoD item
*"Verified on staging environment"* remains unchecked. It pre-dates M-GEN-02 and is not that
milestone's to satisfy. **That one box is now the entire remainder of Phase 0.5** — EPIC-AI-00 and
EPIC-DESIGN-04 are both done. Ticking it without evidence would have been exactly the trap
TEAM_STATUS already warns about, so it stays open.

**Three findings carried out of the story rather than buried:**
- **[BL-05](BACKLOG.md)** — the locale org-default rung is plumbed and unit-tested but nothing
  persists it. Three options costed in
  [docs/research/2026-08-06-LOCALE-ORG-DEFAULT-OPTIONS.md](../research/2026-08-06-LOCALE-ORG-DEFAULT-OPTIONS.md),
  deliberately undecided — a Prisma migration is poorly timed while production is still undeployed.
- **[BL-06](BACKLOG.md) (P1)** — `prompt-extractor.service.ts:104` hardcodes `gpt-4o` while only the
  *headline* call routes to Gemini for free/solo/team. Extraction runs on every generation, so an
  empty OpenAI balance fails generation for **all** tiers, including those PRs #9/#10 were believed
  to have migrated off OpenAI. Found when the local key returned `429 no credits` and extraction
  died with no fallback. Now a Task 3 pre-deploy row (**P-29**).
- **`₹85 lakh` (word magnitudes) is UNVERIFIED** — depends on the LLM extractor returning 8500000
  rather than 85. Attempted verification was blocked by the same 429. Recipe left in the research doc.

**Repo hygiene:** branches 8 → 3. Four verified-landed branches deleted (each confirmed on `main` by
commit subject first), four more auto-pruned at merge. `origin/feat/epic-design-02-ui-redesign` and
`origin/railway/fix-deploy-93f113` were **kept** — each holds one genuinely unmerged commit. The
railway one is a two-line `railway.json` fix (devDependencies + builder) that never landed, which is
worth a look before Task 3 given Task 3 *is* the production deploy.

**Hook note:** the close-cascade hook behaved this time (`6745804` touched only TEAM_STATUS and the
TASKS PR field, no corrupted cells as on #26) — but it still did not cascade. Milestone, epic and
tracker updates were all done by hand. The defect logged on 2026-08-05 stands.

<!-- ai-sdlc:session-log -->
**2026-08-07 10:07** · PR #29 merged · closed: US-GEN-003

<!-- ai-sdlc:session-log -->
**2026-08-07 14:23** · PR #31 merged · closed: US-AI-033

<!-- ai-sdlc:session-log -->
**2026-08-10 09:30** · PR #33 merged · closed: US-AI-033

<!-- ai-sdlc:session-log -->
**2026-08-12 to 2026-08-14** · Editable canvas: built, broken, found, fixed, proven live, shipped to staging

Four days of work on EPIC-AI-06 / M-AI-18 (editable canvas). The short version: everything
looked individually correct and was, in aggregate, completely unusable — three separate,
independent bugs each made the feature unreachable or non-functional in a way no unit test
could see, because each bug was about the *wiring between* correct pieces, not the pieces
themselves.

**2026-08-12 — mechanism pivot.** [OQ-2](../research/oq2-image-weight-2026-08-12/FINDINGS.md) and
a pure-canvas spike killed the original Remix-based approach (image_weight cannot preserve
the source photo *and* compose a design; the LLM can reason about a photo but cannot place
pixels). New architecture: a deterministic layout engine computes geometry; text bakes onto
the composition; extraction recovers it later. US-AI-043 (layout engine, 154 tests) and
US-AI-044 (LLM intent planner, GPT-4o Vision) shipped same-day on separate branches.

**2026-08-13 — first live browser run, three root causes found and fixed same session:**
1. Both surfaces (`RightSidebar`, `AIChatBox`) null their generation id at completion —
   correct, it tears down the WS subscription — but the editable path read the same state at
   click time, so it was always null. `planVariationLoad` degraded to flat on 100% of clicks.
2. `layerize-text` (US-AI-031b, shipped weeks earlier) had never once worked: the endpoint
   accepts only `multipart/form-data`, the service sent JSON, every call 415'd since the story
   shipped, silently swallowed into the "no text detected" degraded path. Fixed to multipart;
   found 6 real text blocks on the very next call.
3. Quick Generate's headline was prose-only, never sent as the structured field, so the
   editable canvas got an empty headline slot.

Also inverted the engine-vs-extraction precedence (extraction leads when it detects text —
more faithful than a re-layout) and shipped US-AI-046 through 051 (wiring, cache, font
mapping, latency affordance, text-free background variant) same day, all with live
verification, not just unit tests.

**2026-08-14 — fourth bug, found while writing the live E2E test for US-AI-051:** editable
mode was reachable in the codebase and unreachable in practice. `AIChatBox` has two
mutually-exclusive render branches; the edit button and render-mode toggle existed only in
the branch that can never show results (a conversation starts the instant a message is sent,
before results exist, so the app always renders through the other branch). Fixed by wiring
`onEditVariation` into `ConversationMessages`/`MessageBubble`. Verified live end-to-end
against staging: real photo upload → generate → toggle → second generate → edit click → real
compose call → `blocksDetected: 0` confirmed → layout-engine canvas elements present.

Also found and fixed in passing: `.env`'s `PLAYWRIGHT_BASE_URL` points every
`npx playwright test` invocation at deployed staging by default, not localhost — cost real
debugging time chasing browser-engine theories before this was noticed. Now documented at the
top of the affected spec.

**US-AI-044 merge (2026-08-14):** `feat/ai/us-ai-044-layout-planner` sat unmerged for two days
while 046–051 shipped directly to `main`. Looked destructive on a raw diff (82 files, 4300+
deletions) — was not: the real 3-way merge found exactly 2 conflicts, both doc bookkeeping.
`LayoutPlannerService` (GPT-4o Vision → PlannerIntent, 49 tests) merged clean, additive,
untouched. It is not wired to anything — US-AI-045 (the story that would connect it) is
explicitly left re-scope-pending: it was written before extraction-led composition proved to
be the higher-fidelity default, and whether the planner step is still the intended path is a
product call, not something resolved in the merge.

**Repo hygiene same session:** main reconciled with a stale `origin/main` (1 commit apart,
60+ commits the other way — main had never been pushed); 19 merged branches deleted (12 story
branches + 7 orphaned `worktree-agent-*` pointers from subagent runs); `origin/dev` deleted
(309 behind main, 0 ahead, also violated the repo's own "main only" git standard);
`.orion-migration-backup/` and local `test-results/` cleared.

**State at end of session:** `main` and `origin/main` in sync at `11b1f40`. Gate 1 green
throughout (330 backend / 216 client tests, tsc clean). Staging verified live on the actual
deployed environment, not just health-checked. Open: US-LAUNCH-015 (editable pricing —
currently free and uncapped in cost), US-AI-045 re-scope decision,
`origin/feat/epic-design-02-ui-redesign` (1 unmerged commit, still undecided), 3 deferred
live-verify ACs on US-AI-048/049/050 (same shape as what closed 051, cheap whenever).

**2026-08-15 — every item the previous entry left open, closed same day. M-AI-18 fully done; revenue-on gate down to one story.**

Worked the prior session's own "Open" list top to bottom, plus everything it surfaced along the way:

1. **BL-06** (extraction hardcoded to `gpt-4o`, no tier routing) — fixed. `OpenAiService.extractStructuredData()` now routes identically to the headline call (Gemini 2.5 Flash for free/solo/team, GPT-4o for brokerage). Confirmed `GEMINI_API_KEY` is genuinely set on both Railway environments, so this had real, not theoretical, impact.
2. **US-AI-045 re-scope** — resolved. Closed as superseded by extraction-led composition (`88db72d`); the planner's narrower remaining job (photo-aware template selection for the real-photo fallback, since `connectLayout.ts` always defaults to a fixed template) deferred to **BL-07**, not built — a deliberate call, not an oversight.
3. **`origin/feat/epic-design-02-ui-redesign`** — resolved. Its one commit (a build-SHA indicator) turned out to already be shipped on `main`, independently, with more functionality (Sentry release wiring included). Branch deleted as redundant.
4. **US-AI-049/050/032's three deferred live-verify ACs** — all closed with new Playwright E2E specs (`e2e/us-ai-049-*`, `e2e/us-ai-050-*`, `e2e/us-ai-032-*`). US-AI-050 and (eventually) US-AI-032 passed clean. **US-AI-049's live run found a real, still-live regression**: the price block still wrapped to two lines ("₹1.9 Cr" → "₹1.9" / "Cr") — filed as **BL-08**. Root cause: `canvasState.ts` sizes each text box from the extraction's raw measured geometry, with zero adjustment for the *actually-resolved* font's glyph metrics. Fixed by re-measuring against the resolved font and widening (never narrowing) the box when it doesn't fit; reused `connectLayout.ts`'s existing measurer rather than writing a second one. Live re-verified: `lineCount: 1`.
5. **BL-09 (export pixel parity, US-AI-032 AC5)** — investigated to actually build it, found it was **already fixed** by a prior commit (`ee64aa5`, with 21 unit tests from `fffb9b3`) that never made it back into the story card. Real remaining work turned out to be: confirm which of two competing export functions is live (only `canvasExport.ts` — the html2canvas alternative had zero callers, removed, ~110 dead lines gone), and live-verify the result (a real template's export matched its preview screenshot-for-screenshot). One genuine new finding along the way, filed separately as **BL-10**: `ImageElement.tsx`'s crop math and the export's crop math disagree on coordinate space — currently unreachable, since no crop tool exists to ever set `element.crop`.
6. **US-AI-032 AC6** (malformed geometry → safe default) — built cheaply as asked: extracted the inline safe-geometry logic into a pure `computeSafeTextGeometry` function (matching this repo's own documented canvas-testing strategy) with 9 new unit tests. Closed the story — all 7 ACs.
7. **US-DEPLOY-007** — closed properly, not rubber-stamped. Its own EPIC.md log had claimed AC5 ("gate actually fails on a broken test") was "confirmed" back on 2026-08-12, but no PR was ever opened, so no transcript existed anywhere to check that claim against — the same "checked but never independently verified" pattern this repo has hit before. Re-ran both proofs live: deliberately broke one assertion → `npm run test:unit` exit 1, backend suite ran independently and still passed; pointed the client vitest config at a non-matching glob → `"No test files found, exiting with code 1"`. Both reverted immediately, tree confirmed clean.
8. **US-AI-043 / US-AI-044** — closed after the same live-vs-trust discipline. Both had sat at "Implementation complete (pre-PR)" since 2026-08-12/13, flagged across three consecutive standups. Re-ran both suites live (132 + 49 tests) rather than trusting the existing checkmarks — all still pass. US-AI-044's planner stays intentionally unwired; that was never its own scope, always the next story's.
9. **US-LAUNCH-015** (editable-design monetization) — **built from scratch**, not just verified: FREE tier gets one lifetime editable-compose trial (org-wide, derived from existing `composedDesigns` data, no schema migration), then 402 `EDITABLE_REQUIRES_UPGRADE`, checked *before* extraction fires so a blocked request never spends the $0.09. Paid tiers get the first distinct compose per generation free, extras cost a credit, same monthly-limit check the generate path already uses. Client shows an upgrade toast (402) or reuses the existing limit toast (403) — design always still loads flat, never a dead end. 18 new backend tests + 4 new client tests. **Live-verified**: real generation, compose responses `[201, 402]`, upgrade toast confirmed, canvas stayed loaded.

**Result: M-AI-18 (EPIC-AI-06) is fully Done** — all 10 stories, every Definition of Done item checked, US-LAUNCH-015 was its last open gate. **M-LAUNCH-02 (revenue-on) is 6/7 Done** — only US-LAUNCH-005 AC5/6 (a real ₹ transaction) remains, intentionally not run without an explicit go-ahead.

**Phase tracker reconciliation (same session):** `PHASE_TRACKER.md` had shown Phase 1 at "🔲 Not Started, 0%" since 2026-07-07 despite weeks of shipped work underneath it. A full story-status sweep across EPIC-AI-02/06, EPIC-LAUNCH-01, EPIC-DEPLOY-01, EPIC-OBS-00, EPIC-KIT-01 found the real number: **33/54 Phase 1 stories Done (61%)**. Updated `PHASE_TRACKER.md`, `AGILE_INDEX.md`, `PROJECT_CONTEXT.yaml` (also fixed a real, pre-existing gap: the `DEPLOY` domain — in use since EPIC-DEPLOY-01, 2026-07-13 — was never registered in `domains:`/`counters:`), and this board's Launch Readiness section (was still describing M-LAUNCH-01 as "none deployed," several weeks stale).

**Addendum, same day — US-AI-031/031b closed, EPIC-AI-06 now fully done.** The Ideogram account was topped up with credit later the same session. Live-verified both stories' last gated AC1 with a real photo (`client/src/assets/images/carousel/property-1.jpg`, an existing product asset — a distinctive kitchen interior): the composition is unmistakably the same kitchen (cabinets, counters, skylights, wine rack, bar stools all match), and canonical values (`$475K`, `456 Oak Avenue, Austin TX`) rendered correctly as editable elements over it. Real finding along the way: extraction itself found `blocksDetected: 0` on this photo-backed composition — not a bug, the same "real photos often carry no AI-legible baked text" pattern US-AI-051 already established, and the layout-engine fallback (built for exactly this case) carried the canonical values correctly regardless. One test-authoring mistake caught and fixed before the real assertion could run: `handleEditVariation` only triggers the compose/extraction path when `renderMode==='editable'` AT CLICK TIME, not at generate time — the first attempt generated flat and never toggled Editable, so the click silently landed on an unrelated canvas element instead of erroring. New spec: `e2e/us-ai-031-real-photo-composition.spec.ts`. **EPIC-AI-06 has no open stories or milestones left.**

**State at end of session:** 20+ commits sit locally on `main`, none pushed to `origin` yet. Gate 1 green throughout (backend 368/368, client 229/229). Open: US-LAUNCH-005 AC5/6 (real-money go-ahead needed), BL-07/BL-10 (both deliberately deferred, low urgency), EPIC-KIT-01 (not started), Phase 0's "3 HUMAN deploy tasks" claim in `PHASE_TRACKER.md` looks itself stale given live staging/production evidence throughout this session — flagged, not independently re-verified this pass.

<!-- ai-sdlc:session-log -->
**2026-08-18 17:27** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-08-18 17:30** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-08-18 17:34** · branch: `main`
  - Last commit: (no commits this session)

<!-- ai-sdlc:session-log -->
**2026-08-18 17:52** · branch: `main`
  - Last commit: (no commits this session)
