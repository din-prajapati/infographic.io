# ROADMAP — Path to First Revenue and Beyond

> **Closeout — 2026-12-30:** M-EDIT-18 Check before you send (US-EDIT-080 to 088) is Done and merged into `main` in [#138](https://github.com/din-prajapati/infographic.io/pull/138) (rebase, `f6302eef`). The Assistant checks listing facts, placeholders and layout before export, with one-tap fixes, live progress and design ideas that fit the listing; QA findings 01–08, 10–13 and 15 from 2026-12-29 are fixed (QA-14 improved, QA-09 open as template data). EPIC-EDIT-04: **64/68 Done**; open: US-EDIT-026 and M-EDIT-17 (US-EDIT-077 to 079). Two owner-approved paid checks on localhost, $0.0009 in total, 0 credits. On staging via `main`; production promotion remains an owner operation.

> **Closeout — 2026-12-29:** US-OBS-006 ([#134](https://github.com/din-prajapati/infographic.io/pull/134)), US-OBS-007 ([#135](https://github.com/din-prajapati/infographic.io/pull/135)) and US-TPL-011 ([#136](https://github.com/din-prajapati/infographic.io/pull/136)) are Done and merged into `main`. OBS: **2/7 Done, 5 remaining**; M-OBS-01/02 remain open, including US-OBS-005 T5 / BL-34. TPL: **7/7 active stories Done, 4 on hold**; M-TPL-02 is complete at **3/3**. Four reviewed portrait/rental screenshots and the plain-text invitation change are in US-TPL-011. Staging/production template seeding and production promotion remain owner operations. No paid calls.

> **Update — 2026-12-29 (later):** US-EDIT-065 to 070 verified — their acceptance criteria are covered by passing tests (unit, plus the mocked browser tests TC-EDIT-066-04, 068-05 and 068-08) and the US-EDIT-070 findings. M-EDIT-15 is done; EPIC-EDIT-04 is at 55/56 stories Done. One gap is recorded, not hidden: the user-delete cascade integration test TC-EDIT-065-07 was never written (the cascade is in the schema).

> **Update — 2026-12-29:** EPIC-EDIT-04: M-EDIT-13 (Generate a background) and M-EDIT-16 (Design from my listing makes finished designs) are done — merged to `main` in [PR #127](https://github.com/din-prajapati/infographic.io/pull/127) (with #128, rebase) on 2026-12-28 and live on staging (`dad75c4`). M-EDIT-15 is merged; US-EDIT-065 to 070 still need their acceptance criteria verified. EPIC-EDIT-04 is at 49/56 stories Done. Open: Ideogram 4.6 for photo designs stays switched off until its price with a photo is confirmed; production is not yet promoted.

> **Update — 2026-12-01:** the V3 editor + Listing Workspace merged to `main` in [PR #91](https://github.com/din-prajapati/infographic.io/pull/91) (2026-11-30). Phase 1.5 now has **28/42 stories Done** (EDIT 21/25 · PROP 7/12 · OBS 0/5); US-PROP-005 closed 2026-12-01 after its staging seed refresh. **Staging** deploys from `main`; **production is paused on `release/production` @ `4334eab`** and is promoted only through [BL-57](BACKLOG.md). Staging acceptance sweep [BL-56](BACKLOG.md): automated parts passed 2026-12-01; your UI/font fidelity review and an independent code review remain. Next: M-PROP-02 Brand profile · M-EDIT-08 AI Assistant · M-EDIT-10 · M-OBS-01.


> **Status refreshed:** 2026-10-29 — **Phase 0 and Phase 1 are closed.** Next is Phase 1.5 (Property foundation + V3 editor), then Phase 2 (kits on proven templates + asset quality) — [ADR-003](decisions/ADR-003-phase-1-close-and-phase-1.5.md). Earlier: 2026-10-26, beta live and revenue on.
> **Created:** 2026-07-07, from the launch-readiness assessment (code done, operations not; charging irresponsible until real-photo pipeline ships).
> **Governing principle:** Two launch moments, not one. **Beta live** (free, disclosed limitations) comes as fast as possible; **revenue on** waits for EPIC-AI-06 — you cannot sell real-estate marketing that can't depict the real estate.
> **See also:** [PHASE_TRACKER.md](PHASE_TRACKER.md) (executive view) · [ESTIMATES.md](ESTIMATES.md) (remaining effort by phase, with derivation) · [AGILE_INDEX.md](AGILE_INDEX.md) (epic registry) · [LAUNCH_TIMELINE.md](LAUNCH_TIMELINE.md) (dated timeline: marketable beta in 1–2 days · deploy maturity ~2 wks parallel · revenue ~3–4 wks)

---

## The Ranked Sequence

| Rank | Work item | Why this rank | Effort | Blocks |
|------|-----------|---------------|--------|--------|
| **0** | ✅ **Phase 0 close** — production is live (`app.buildographic.com`). US-DESIGN-003/004 closed 2026-10-28; production smoke test ([HUMAN_TASKS #2](HUMAN_TASKS.md)) complete and Task 3 signed off PASS 2026-10-29. **Phase 0 closed** | Everything else is theoretical without a production URL. | done | — |
| **1** | ✅ **[M-LAUNCH-01-public-beta](epics/phase-1-ai-core/EPIC-LAUNCH-01/milestones/M-LAUNCH-01-public-beta.md)** — legal pages · email · password reset · beta mode — **closed 2026-10-19** | The "can't responsibly have users" gaps. | done | — |
| **1∥** | ➡️ **[M-OBS-01-sentry-integration](epics/phase-1.5-foundation-v3/EPIC-OBS-00/EPIC.md)** — moved to Phase 1.5 as its Wave 0 gate. US-OBS-005 waits on its operator step to close **BL-34 (P1)** | First beta user's bug must arrive via Sentry, not WhatsApp. | ~1–2 days | Phase 1.5 |
| — | 🚀 ✅ **BETA LIVE** — `app.buildographic.com`, M-LAUNCH-01 closed 2026-10-19 | | | |
| **2** | ✅ **[EPIC-AI-02](epics/phase-1-ai-core/EPIC-AI-02/EPIC.md) deps** — US-AI-010 photo upload done (M-AI-06 closed 2026-08-05); US-AI-011 superseded by US-AI-036/037/038 | Hard dependencies of EPIC-AI-06. | done | — |
| **3** | ✅ **[EPIC-AI-06](epics/phase-1-ai-core/EPIC-AI-06/EPIC.md)** — Hybrid Real-Photo Pipeline — **fully closed 2026-08-15, both milestones.** M-AI-18 (editable overlay, 10 stories) and M-AI-17 (real-photo composition, US-AI-031/031b — credit topped up same day, both live-verified) | **The chargeability gate.** Agents must market their actual listing photo, not an AI-invented house with a fake headshot. This is what makes the product defensibly paid. | ~30 h | Revenue |
| **3∥** | ✅ **[M-LAUNCH-02-revenue-on](epics/phase-1-ai-core/EPIC-LAUNCH-01/milestones/M-LAUNCH-02-revenue-on.md)** — **7/7, closed 2026-10-19.** US-LAUNCH-005 AC6: real ₹5,499 SOLO charge on production, webhook verified, refunded and cancelled | — | done | — |
| **3∥∥** | ✅ **[EPIC-INFRA-02](epics/phase-1-ai-core/EPIC-INFRA-02/EPIC.md)** — Durable Asset Storage (Cloudflare R2) — **closed 2026-10-19**, verified on production | Customer deliverables no longer depend on Ideogram's expiring URLs. | done | — |
| **3∥∥∥** | 🟢 **[EPIC-PAY-05](epics/phase-1-ai-core/EPIC-PAY-05/EPIC.md)** — Pricing Relaunch. **V1 COMPLETE — all four V1 milestones closed 2026-10-21**, 12/12 stories merged. V2 (M-PAY-05, founding/promo activation) ⏸ held until payment traction | The real ₹ transaction (US-LAUNCH-005 AC6) should run against the relaunched, feasibility-checked prices — not the old beta prices, which measured 8% worst-case margin with editable usage. | ~4–6 days | Revenue |
| — | 💰 ✅ **REVENUE ON** — all four gates closed: rank 3 (2026-08-15), 3∥ and 3∥∥ (2026-10-19), 3∥∥∥ V1 (2026-10-21). Checkout is live; founding/promo pricing (M-PAY-05) is held by decision | | | |
| **4** | 🟡 **[Phase 1.5 — Property Foundation & V3 Editor](epics/phase-1.5-foundation-v3/README.md)** — Wave 0: M-OBS-01 ∥ M-EDIT-03 ✅ · Wave 1: M-PROP-01 ∥ M-PROP-03 ∥ V3 shell · Wave 2: M-EDIT-06 ∥ M-PROP-02 ∥ autosave · Wave 3: M-EDIT-07 → Property/Contact tabs ∥ M-EDIT-10 · Wave 4: M-EDIT-08 · then M-EDIT-12 ✅ (PR #114, 2026-12-05) · then EPIC-PAY-06 credits: M-PAY-06 ✅ (PR #116) · M-PAY-07 ✅ (PR #117), 2026-12-10 | Kits, campaigns and an AI campaign agent all need a saved Property, a saved Brand profile and a reliable template contract first. | ≈ 30–42 days | Phase 2 |
| **5** | **Phase 2 — Kits & Asset Quality** — ✅ [EPIC-TPL-01](epics/phase-2-ai-refine/EPIC-TPL-01/EPIC.md) Market-Ready Templates (M-TPL-01 #121/#122, M-TPL-02 #123/#136, complete 2026-12-29; multi-market ⏸) · [EPIC-KIT-01](epics/phase-2-ai-refine/EPIC-KIT-01/EPIC.md) re-scoped on Property + proven templates · EPIC-AI-03 (element edit, background removal, print upscale) · EPIC-USAGE-01 / EPIC-PAY-02/03 placeholders | Retention and price justification once the foundation exists. | ~45 h + | — |
| **6** | **Phase 3** — EPIC-AI-04 Campaign Mode backend + asset tools · EPIC-ORG-01 · EPIC-AI-05 (US-AI-029) | The Campaign layer and team operations. | — | — |

---

## Dependency Map

```
Phase 0 deploy (rank 0)
  ├─→ M-LAUNCH-01 public beta (rank 1) ──→ 🚀 BETA LIVE
  │       └─ US-LAUNCH-001 legal pages ──→ RazorPay activation review (US-LAUNCH-005)
  │       └─ US-LAUNCH-002 EmailService ──→ US-LAUNCH-003 reset · US-LAUNCH-006 receipts
  ├─→ M-OBS-01 Sentry (rank 1∥)
  └─→ US-AI-010/011 (rank 2) ──→ EPIC-AI-06 (rank 3) ──┐
          M-LAUNCH-02 prep (rank 3∥) ────────────────────┴─→ 💰 REVENUE ON
                                                                   └─→ Phase 1.5 foundation (rank 4) ──→ Phase 2 kits (rank 5) ──→ Phase 3 campaigns (rank 6)
```

---

## What Is Deliberately NOT Blocking

| Item | Why it doesn't block launch |
|------|------------------------------|
| BROKERAGE live plans | Tier gated behind "Contact us" (US-LAUNCH-007); build when the first brokerage asks |
| GST PDF invoicing | Receipt email suffices for launch; `Invoice` model exists for later |
| Stripe | EPIC-PAY-03, Phase 2 — India-first launch is RazorPay-only |
| Waitlist/invite system | Beta is open; FREE tier limit (3/mo) is the natural throttle |
| Usage dashboard, payment-method UI | Phase 2 — polish follows revenue |
| `brainwave_*` localStorage rename | Post-launch cleanup, invisible to users |

---

## Risk Register (launch-specific)

| Risk | Mitigation |
|------|-----------|
| RazorPay live activation review latency (external, days–weeks) | Start US-LAUNCH-005 KYC the moment legal pages are on production — it runs parallel to EPIC-AI-06 |
| Live plans mis-priced (test-mode PT-05 repeat) | US-LAUNCH-005 AC2 requires re-verifying ₹6,999/699900 paise in **live** dashboard |
| Prod accidentally on test keys after env churn | US-LAUNCH-005 AC4 startup assert fails the boot |
| Beta users publish synthetic-photo infographics for real listings | US-LAUNCH-004 disclaimer on every generation result; EPIC-AI-06 is the real fix |
| Email provider outage breaks auth/webhooks | US-LAUNCH-002 AC4 — EmailService never throws |

---

## Parallel Execution Matrix (added 2026-07-07)

> One Claude Code session per story, each in its own **git worktree** on its own branch. Two stories may run in parallel only if they share **no logical dependency AND no file-collision cluster**.

### File-collision clusters (never parallelize within a cluster — serialize by merge instead)

| Cluster | Shared files | Stories in cluster (merge in this order) |
|---------|-------------|------------------------------------------|
| C1 Pricing/routes | `PricingPage.tsx`, `App.tsx` | US-LAUNCH-001 → US-LAUNCH-004 → US-LAUNCH-007 |
| C2 Payments service | `payments.service.ts`, payments controller | US-LAUNCH-004 (guard) → US-LAUNCH-006 → US-LAUNCH-007 (400 path) |
| C3 Auth/App routes | auth module, `App.tsx`, `AuthPage.tsx` | US-LAUNCH-003 (also crosses C1 via App.tsx — merge after US-LAUNCH-001) |
| C4 AI chat panel | `AIChatBox.tsx`, generation request DTO | US-AI-010 → US-AI-011 |
| C5 Generation pipeline | `ai-orchestrator`, `ideogram.service`, prompt builder | US-AI-031 → US-AI-032 / US-AI-033 |

Safe anywhere (no production-code overlap): US-LAUNCH-002 (new module), US-LAUNCH-005 code part (`main.ts` assert), US-LAUNCH-008 (tests+docs only), US-OBS-001 (new interface).

### Waves — maximum safe parallelism (solo review bandwidth: 3–4 lanes)

| Wave | Lane A (frontend) | Lane B (backend) | Lane C (infra/obs) | Lane D (AI) | HUMAN lane |
|------|-------------------|------------------|--------------------|-------------|------------|
| **1** | US-LAUNCH-001 legal pages | US-LAUNCH-002 email module | US-OBS-001 telemetry interface (+US-LAUNCH-008 tests, tiny) | US-AI-010 photo upload | Phase 0 deploy tasks |
| **2** | US-LAUNCH-004 beta mode *(after 001 merges — C1)* | US-LAUNCH-003 password reset *(needs 002; App.tsx after 001)* | US-OBS-002 Sentry backend + US-OBS-003 Sentry frontend *(need 001-OBS)* | US-AI-011 format selector *(after 010 — C4)* | Submit RazorPay KYC *(needs legal pages live)* · beta QA |
| **3** | US-LAUNCH-007 BROKERAGE gate *(after 004 — C1+C2)* | US-LAUNCH-006 receipt email *(after 004 merges — C2; needs 002)* | US-LAUNCH-005 startup assert (tiny) | US-AI-031 real-photo background *(needs 010; L — the long pole)* | 🚀 Beta live announcement |
| **4** | — | — | US-OBS-004 AI metrics *(needs OBS-002)* | US-AI-032 hybrid render + US-AI-033 synthetic guard *(after 031 — C5; 032∥033 possible if 033 scopes to guard logic only)* | US-LAUNCH-005 ops: live plans, webhook, real ₹ test |
| **5** | US-KIT-002 kit UI *(after KIT-001)* | US-KIT-003 preview/finalize *(after KIT-001)* | — | US-KIT-001 orchestration *(needs AI-011)* → then US-KIT-004/005/006 | 💰 Revenue-on flip *(AI-06 + M-LAUNCH-02 both closed)* |

**Zero-dependency starters (Wave 1):** US-LAUNCH-001, US-LAUNCH-002, US-OBS-001, US-AI-010, US-LAUNCH-008 — five stories can begin the moment Phase 0 deploys, none blocks another.

### Worktree protocol

```bash
git worktree add ../ie-launch-001 -b feat/launch-us-launch-001-legal-pages
git worktree add ../ie-launch-002 -b feat/launch-us-launch-002-email-service
# … one per lane; open one Claude Code session per worktree,
# paste that story's "AI Implementation Prompt" from STORY.md
git worktree remove ../ie-launch-001   # after PR merges
```

Rules: one story = one session = one worktree = one PR · only one `npm run dev` at a time (ports 5000/3001) — other lanes verify via `npm run check` + `npm run test:unit`, manual flow checked serially after merge · rebase a lane before starting if its cluster predecessor merged.

---

*Maintained alongside PHASE_TRACKER.md. Update when a rank closes or the gate criteria change.*
