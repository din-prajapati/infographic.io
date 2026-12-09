# InfographicAI — Project Context

> **Single source of truth for all AI sessions.**
> Load this file at the start of every agile planning or implementation session.
> Updated after each `/prd-to-roadmap` run, phase gate decision, or domain addition.

---

## Product Identity

| Field | Value |
|-------|-------|
| **Product** | InfographicAI — AI-powered real estate infographic SaaS |
| **Root** | `D:/Dinesh/DCloud/GITDrive/Work/Products/InfographicEditor-Unified` |
| **Current Phase** | Phase 1 (Revenue Strategy) — 61% (33/54 stories), reconciled 2026-08-15. Revenue-on gate is one story away (US-LAUNCH-005 AC5/6, real ₹ txn). Phase 0's "~99%, 3 human deploy tasks remain" claim predates this update and was not independently re-verified — see [PHASE_TRACKER.md](PHASE_TRACKER.md) |
| **Target Users** | Solo real estate agents, small brokerages, PropTech API teams |
| **Primary Market** | India (RazorPay/INR); international secondary |

---

## Tech Stack

| Layer | Technology | Version | Notes |
|-------|-----------|---------|-------|
| Frontend | React + Vite | 18 / 5 | Port 5000 (served by Express proxy) |
| API | NestJS | 11 | Port 3001, reverse-proxied via `/api/*` |
| DB ORM | Prisma | 6 | Schema: `api/prisma/schema.prisma` (canonical) |
| Database | PostgreSQL via Neon | — | Serverless; can auto-pause |
| Auth | JWT + Google OAuth | Passport.js | JWT stored in localStorage |
| Payments | RazorPay (primary) | — | INR; Stripe secondary (disabled by default) |
| AI — Text | OpenAI GPT-4o | — | $0.004/request; prompt orchestration |
| AI — Image | Ideogram | turbo / v2 | $0.025–$0.080/image |
| Real-time | Socket.io | — | Generation progress streaming |
| UI Framework | Tailwind CSS v3 + shadcn/ui | — | Radix primitives; lucide-react icons |
| Router | Wouter | — | NOT React Router — never switch |
| State | Zustand + React Query | — | Canvas state + server data |
| Canvas | Custom renderer | — | `client/src/lib/canvasUtils.ts` + `shapeRenderers.ts` |
| Testing | Vitest (unit/integration) + Playwright (E2E) | — | `api/tests/` |
| Deploy | Railway | — | CI/CD configured; auto-deploy on main |
| Monitoring | Sentry | — | DSN configured; frontend + backend |

---

## Three-Server Topology

```
npm run dev starts:
  Express proxy     :5000  ← user-facing entrypoint
    ├─ /api/v1/*           → NestJS :3001 (reverse proxy)
    ├─ /api/proxy-image    → CORS bypass for Ideogram/OpenAI images
    ├─ /api/health         → Express health check
    └─ /*                  → Vite dev server (development) / static files (production)

  NestJS API        :3001  ← all business logic lives here
  Vite dev server          ← embedded in Express via setupVite()
```

**Rule:** Never add business logic to the Express layer. NestJS is canonical backend.

---

## NestJS Modules

| Module | Responsibility |
|--------|---------------|
| `auth` | JWT + Google OAuth + local Passport strategies |
| `payments` | RazorPay/Stripe subscriptions, webhook handling, plan enforcement |
| `infographics` | AI-generated infographic records + usage enforcement |
| `ai-generation` | OpenAI GPT-4o (prompt orchestration) + Ideogram (image generation) |
| `designs` | Canvas editor designs — CRUD using `Infographic` with `aiModel: 'canvas-editor'` |
| `templates` | Seed/static templates; canvas templates use `aiModel: 'canvas-template'` |
| `conversations` | AI chat conversation history |
| `users` | User profile, org membership, per-plan user limits |
| `health` | `/api/v1/health` — DB ping |

---

## Plan Tiers & Limits

| Tier | Limit/mo | Price | Notes |
|------|----------|-------|-------|
| FREE | 3 | — | Default for all new users |
| SOLO | 50 | — | |
| TEAM | 200 | ₹6,999/mo | 699900 paise; RazorPay verified |
| BROKERAGE | 1,000 | — | Plan IDs not configured; tier gated behind Contact-us CTA (PT-06 resolved US-LAUNCH-007) |
| API_STARTER | 5,000 | — | B2B tier |
| API_GROWTH | 20,000 | — | B2B tier |
| API_ENTERPRISE | unlimited | — | B2B tier |

> **Metering policy (US-LAUNCH-008):** Limits count **generations** (the user-facing unit). Each generation writes `creditsUsed: 1` in `UsageRecord`, regardless of how many internal image API calls it makes (V4 multi-variation runs can cost 3× in provider spend while still consuming exactly 1 credit). `costUsd` records the true provider spend for margin analytics — these two numbers are intentionally different. Do not zero or average `costUsd` to match `creditsUsed`.

---

## Domain Prefixes & ID Counters

> **IMPORTANT — Update these after every `/prd-to-roadmap` or `/new-epic` run.**
> Check `docs/agile/AGILE_INDEX.md` for confirmed last-used IDs before assigning new ones.

| Domain | Prefix | Scope | Next Epic # | Next Feature # | Next Story # |
|--------|--------|-------|:-----------:|:--------------:|:------------:|
| Design | DESIGN | UI/UX, design tokens, themes, components | 05 | 03 | 013 |
| Payments | PAY | Subscription, billing, RazorPay/Stripe | 06 | 05 | 114 |
| Auth | AUTH | Login, JWT, OAuth, sessions, API keys | 02 | 01 | 001 |
| Editor | EDIT | Canvas editor, drag-resize, export | 05 | 01 | 044 |
| AI | AI | GPT-4o, Ideogram, generation pipeline, refinement | 10 | 35 | 052 |
| Usage | USAGE | Usage tracking, analytics, limit alerts | 01 | 01 | 001 |
| Infrastructure | INFRA | Railway, Sentry, DB migrations, CI/CD | 03 | 01 | 004 |
| Organisation | ORG | Teams, workspace, multi-user, brand kit | 01 | 01 | 001 |
| API (B2B) | API | REST API, key management, webhooks, portal | 01 | 01 | 001 |
| Testing | TEST | Test infrastructure, coverage, QA automation | 01 | 01 | 001 |
| Mobile | MOBILE | React Native / PWA mobile app | 01 | 01 | 001 |
| Templates | TPL | Curated template library, sample photos, market-aware templates (locales, markets, wording, cross-market compliance) | 02 | 06 | 011 |
| Listing Kits | KIT | Multi-format kits, lifecycle, recurring content, compliance | 02 | 05 | 007 |
| Generation Quality | GEN | Image-generation pipeline quality, prompt engineering, cost control | 02 | 03 | 003 |
| Launch Readiness | LAUNCH | Go-live ops: live payments, transactional email, legal pages, beta gating, metering policy, env/secrets management, signup onboarding | 02 | 09 | 018 |
| Deployment | DEPLOY | Deployment velocity & safety: CI gate, preview envs, feature flags, migrations, progressive delivery | 02 | 01 | 008 |

> **DEPLOY row added 2026-08-15** — the domain has been in use since EPIC-DEPLOY-01 (2026-07-13, 7 stories) but was never registered in this table or `PROJECT_CONTEXT.yaml`. Real gap, not a routine reconciliation.
>
> **AI Next Epic # corrected 2026-08-20** — was showing `08`, but `EPIC-AI-00` through `EPIC-AI-08` already existed (9 epics), so `08` was already stale before `EPIC-AI-09` (Sample Template Format Expansion, Phase 4 Backlog / B-19) was created. Now `10`.
>
> **PAY counters corrected 2026-08-21** — this table showed `02/01/001`, but the canonical `PROJECT_CONTEXT.yaml` already had `epic:5, feature:1, story:102` (EPIC-PAY-02/03/04 are reserved placeholders in `PHASE_TRACKER.md` for payment-method UI, Stripe, and API volume pricing respectively — none scaffolded yet; `US-PAY-101` is reserved for EPIC-PAY-02's future stub). This doc's mirror was simply never updated. `EPIC-PAY-05` (Pricing Relaunch, 2026-08-21) consumed epic 5, features 1–4, stories 102–113 — now `06/05/114`.
>
> To add a new domain: append a row here, pick an unused 2-6 char UPPERCASE prefix, start all counters at `01` / `001`.

---

## Phase Registry

| Phase | Folder | Release | Status | Business Outcome |
|-------|--------|---------|--------|-----------------|
| Phase 0 | `phase-0-mvp` | v1.0 | 🟡 99% | Working product in production |
| Phase 0.5 | `phase-0.5-foundation` | (parallel) | 🔲 | AI pipeline stability + model swap |
| Phase 1 | `phase-1-ai-core` | v1.1 | 🟡 61% (33/54) | **Revenue strategy** — real-photo hybrid + listing kits (reprioritized 2026-07-03); revenue-on gate one story away as of 2026-08-15 |
| Phase 2 | `phase-2-ai-refine` | v1.2 | 🔲 | Refine loop + conversational polish + usage/payments UI |
| Phase 3 | `phase-3-ai-advanced` | v1.3 | 🔲 | Production tools + intelligence enrichment |
| Phase 4 | `phase-4-backlog` | — | 🔲 Deferred | Promoted by business trigger, not calendar |

> When adding a new phase from a PRD: append a row, use next integer, create `docs/agile/epics/{phase-folder}/`, add to PHASE_TRACKER.md.

---

## Agile Hierarchy & ID Rules

```
Phase  →  Epic  →  Feature  →  Milestone  →  Story  →  Tasks  →  PR
 P0       EPIC       F-         M-           US-        T1…      #NNN
```

| Level | Format | Example | Zero-pad | Scope |
|-------|--------|---------|----------|-------|
| Epic | `EPIC-{DOMAIN}-{NN}` | `EPIC-AI-06` | 2-digit | 3–8 weeks, one business outcome |
| Feature | `F-{DOMAIN}-{NN}` | `F-AI-31` | 2-digit | 1–2 weeks, one cohesive capability area |
| Milestone | `M-{DOMAIN}-{NN}-{slug}` | `M-AI-17-intent-api` | 2-digit | ~1 week, shippable/demonstrable increment |
| Story | `US-{DOMAIN}-{NNN}` | `US-AI-031` | 3-digit | 1 AI session (2–4 h), one user capability |
| Task | `T{N}` (local to TASKS.md) | `T1`, `T2` | none | One file change, one commit |
| PR branch | `feat/{domain}-{story-slug}` | `feat/ai-us-ai-031-intent-api` | — | One branch per Story |
| Linear issue | Title prefixed with story ID | `[US-AI-031] Intent detection API` | — | Sync with AGILE_INDEX.md |

**Numbering rules:**
- Epic and Feature numbers are sequential **per domain** (reset per domain, not global).
- Story numbers are sequential **per domain** across all epics (never reset).
- Milestone numbers are sequential **globally** across all domains (M-AI-17 means the 17th milestone overall, not the 17th AI milestone).
- Task numbers (`T1`, `T2`…) are local to one TASKS.md and reset per story.

---

## Story Sizing Guide

| Size | Effort | Sessions | Definition |
|------|--------|----------|------------|
| XS | < 1 h | < 0.5 | Config change, copy update, minor tweak |
| S | 1–2 h | 0.5–1 | Small component, single endpoint |
| **M** | **2–4 h** | **1** | **Target size — standard story** |
| L | 4–8 h | 2 | Complex feature — split if possible |
| XL | > 8 h | 3+ | **Must split before development starts** |

---

## Critical Implementation Rules

1. **Three Pillars Pre-flight** — Before opening AI chat, TASKS.md must confirm: Brain (STORY.md ACs written) + Muscle (file list + ordered tasks) + Map (ARCHITECTURE.mmd exists) + Env (ENV.yaml loaded).
2. **Test Is Truth** — Never weaken or skip a failing test to make it pass. Fix the code. Never open a PR until all exact test commands in TASKS.md pass or are explicitly marked N/A with a written reason.
3. **Verification Gates** — Gate 1 (typecheck + unit tests) runs before every PR. Gate 2 (visual checklist) for any frontend change. Gate 4 (API smoke) for any backend change.
4. **One PR = One Story** — Each PR maps to exactly one Story ID, except hotfixes (which reference the bug ID).
5. **Model Opacity** — AI model names (GPT-4o, Ideogram, "Nano Banana", Gemini, Flash) **never** appear in any UI label, API response, or user-visible message. Users see: "Quick Generate", "Campaign Quality", "Social", "Print Quality".
6. **Out of Scope is Law** — Anything listed in a Story's "Out of Scope" section is never implemented in that PR, even if it seems helpful.
7. **Prisma is Canonical** — `api/prisma/schema.prisma` is the only schema to update. `shared/schema.ts` is legacy Drizzle — do not touch.
8. **DatabaseModule is Global** — Do not re-provide PrismaService in module-level `providers`. It is already `@Global()`.
9. **No Anti-Patterns** — No backwards-compat hacks, no unused `_vars`, no commented-out code, no `// TODO` without a story ID.

---

## AI Generation Flow (for AI-domain stories)

```
1. Frontend → REST or Socket.io prompt
2. NestJS AiOrchestrator → OpenAI GPT-4o → structured JSON layout
3. Ideogram API → background image
4. Socket.io → progress events back to frontend
5. Result stored in Infographic record
```

Model costs: GPT-4o `$0.004/req` · Ideogram Turbo `$0.025/img` · Ideogram v2 `$0.080/img`

---

## Run Commands (Quick Reference)

```bash
npm run dev              # All three servers (port 5000 + 3001 + Vite)
npm run check            # TypeScript check — Gate 1 mandatory
npm run test:unit        # Vitest unit tests — Gate 1 mandatory
npm run test:e2e         # Playwright E2E — Gate 3
npm run test:integration # Integration tests (requires .env.test with Neon DB)
npx prisma db push       # Sync schema to Neon dev DB
npx prisma studio        # DB browser UI
npm run verify:payment-prereqs  # Payment config smoke test
```

---

## Agile System File Map

| File | Purpose | Update cadence |
|------|---------|----------------|
| `docs/agile/PROJECT_CONTEXT.md` | This file — project-wide context | After PRD runs, domain additions, phase gates |
| `docs/agile/ROADMAP.md` | Master roadmap generated from PRDs | After each `/prd-to-roadmap` run |
| `docs/agile/AGILE_INDEX.md` | Epic registry with status | After each epic created or closed |
| `docs/agile/PHASE_TRACKER.md` | Executive phase progress view | After each milestone or phase gate |
| `docs/agile/TEAM_STATUS.md` | Per-domain board (now/next/blocked) | Weekly or after story close |
| `docs/agile/GIT_STRATEGY.md` | Branch/commit/PR/label conventions | Rarely |
| `docs/agile/PRD/` | Source PRDs that fed roadmap runs | On each new PRD input |

---

## Known Issues & Deferrals

| ID | Status | Summary |
|----|--------|---------|
| PT-01 | ✅ Fixed | RazorPay shortUrl redirect broke checkout |
| PT-02 | ✅ Fixed | VITE_RAZORPAY_KEY_ID was placeholder |
| PT-03 | ✅ Fixed | Old subscription cancelled before upgrade |
| PT-04 | ✅ Fixed | Subscription PENDING until webhook fires |
| PT-05 | ✅ Verified | TEAM plan ₹6,999 / 699900 paise confirmed in RazorPay Dashboard |
| PT-06 | ✅ Resolved | BROKERAGE tier gated behind "Contact us" CTA; empty fallback so checkout blocks cleanly with PLAN_NOT_AVAILABLE 400 — [US-LAUNCH-007](epics/phase-1-ai-core/EPIC-LAUNCH-01/stories/US-LAUNCH-007/STORY.md) |
| PT-07 | ✅ Fixed | Canvas session leak — User 1's "Use This Design" canvas visible to User 2 on same browser. Fixed 2026-06-17: `logout()` now calls `clearUserStorage()` + `useCanvasStore.getState().clearCanvas()` |
| PT-08 | ✅ Fixed | AI Chat Panel audit (2026-07-07): paperclip button opened both the native OS file picker *and* the styled upload panel (stray uncleaned listener); Image Upload panel rendered off-screen behind the editor toolbar (wrong anchor edge for a left-side button); conversation delete/favorite existed on the backend but had no UI trigger after a history-view redesign. All three fixed. Quick Actions and Style Presets icons removed (were `console.log`-only stubs — deferred to Phase 2 / EPIC-AI-01); 6 dead/orphaned files deleted from `client/src/components/ai-chat/` |
| PT-09 | ✅ Fixed & fully verified on staging (foreground + backgrounded tab), 2026-07-09 | **Generation-completion delivery to the browser was unreliable on staging.** Root cause (confirmed 2026-07-09 via code read + live claude-in-chrome pass): the REST-fallback poll in `AIChatBox.tsx` was gated behind the socket's `onError`, which does NOT fire when the socket connects but silently stops delivering events — so nothing caught completion and the UI hung. Even when it did fire, the `setTimeout`-loop poll was throttled by Chrome in background/headless tabs. **Fix:** replaced the error-gated fallback with an always-on REST status poll (runs regardless of socket health) + a `visibilitychange` immediate catch-up + a completion guard — `client/src/components/ai-chat/AIChatBox.tsx`. Locally verified (typecheck, 64/64 unit, mocked E2E 3/3). Still needs deploy to staging + live re-test (foreground **and** backgrounded tab) to close [US-AI-034](epics/phase-0-mvp/EPIC-AI-07/stories/US-AI-034/STORY.md) AC3. [US-AI-035](epics/phase-0-mvp/EPIC-AI-07/stories/US-AI-035/STORY.md) superseded. Blocks Task 2 sign-off → Task 3. |
| PT-10 | ✅ Fixed & verified on staging, 2026-07-11 (PR #15) | **Generation *failures* never surfaced in the UI — the error-path twin of PT-09.** Found during Task 2 I-10 (invalid `IDEOGRAM_API_KEY` on staging): a failed generation stayed frozen on "Generating your infographic…" with no error. Backend was correct (DB `status:'failed'` + friendly `errorMessage`); the frontend `handleGenerationFailed` flipped `isGenerating` off and stored the error in `state.error`, but never rewrote the bubble content, and `state.error` only renders in the default view (not the conversation view). **Fix:** rewrite the failed bubble's `content` to `Error: <message>` (MessageBubble already styles that red) + drop steps, and fail-closed on poll-timeout — `client/src/components/ai-chat/AIChatBox.tsx`. Verified on staging: styled red bubble *"Error: Image generation failed: Access denied. Please verify your API Token is valid."* Not tracked as an orion story (direct QA fix). |
| PT-11 | ✅ Fixed & verified, 2026-07-11 (PR #15) | **Model-opacity violation (Critical Rule #5) on `/usage`.** The Usage Analytics page and Account → Usage rendered the raw model id (`ideogram-4`) directly to users. **Fix:** new shared helper `client/src/lib/modelLabels.ts` (`modelDisplayLabel()`) maps every model id → friendly tier label (turbo → "Quick Generate", default → "Campaign Quality", quality → "Print Quality", text → "Prompt Generation"); unknown/future ids fall back to "AI Generation" so a raw id can never leak. Wired into `UsageDashboardPage.tsx` + `UsageScreen.tsx`. Not tracked as an orion story (direct QA fix). |

---

| PT-12 | ✅ Fixed 2026-07-12 (`5b38ebd`) | **NestJS API un-bootable on `main`.** `EmailService` (US-LAUNCH-002, built in the parallel wave) injected `ConfigService`, which is **not provided** in this app's DI graph (the codebase reads `process.env` directly — 0 `ConfigService` usages). At real startup Nest threw `Cannot read properties of undefined (reading 'get')` and the API failed to boot — `main` had been un-bootable since the wave merged (`ec166fb`), undetected because the API was never restarted. **Passed `tsc` + 7 mocked unit tests but crashed at runtime** — the exact gap a boot/runtime check catches. **Fix:** `EmailService` reads `process.env` directly; test sets env instead of mocking config. **Prevention:** added `npm run smoke:boot` (`scripts/smoke-boot.mjs`) — boots the real app on a scratch port — and made it a mandatory Gate 4a for DI/module changes (see `verification-gates`). Found while running US-LAUNCH-003 Path-A manual walkthrough. |

*Last updated: 2026-08-15 (Phase 1 recalculated from a full story-status sweep — 33/54 stories, 61%, not the stale 0%/Phase-0-only picture this file showed; DEPLOY domain registered, a real pre-existing gap) | Maintained by: Dinesh + Claude Code*
