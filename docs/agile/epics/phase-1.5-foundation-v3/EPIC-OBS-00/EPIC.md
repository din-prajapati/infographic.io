# EPIC-OBS-00 — Structured Observability Pipeline

> **Phase:** Phase 1.5 — Property Foundation & V3 Editor (moved 2026-10-29 from Phase 1; M-OBS-01 is the phase's first gate — [ADR-003](../../../decisions/ADR-003-phase-1-close-and-phase-1.5.md))
> **Status:** 🟡 In Progress — 2/7 stories Done (US-OBS-006 #134, US-OBS-007 #135); US-OBS-005 merged (PR #57), waiting on its T5 operator step (BL-34).
> ⚠️ **Reconcile before implementing:** Sentry is already partly wired outside these cards — `Sentry.init` + `SentryModule`/`SentryGlobalFilter` in `api/` (`instrument.ts`, `app.module.ts`), `Sentry.init` + an `ErrorBoundary` in `client/` (`main.tsx`, `App.tsx`), and source maps verified on production 2026-07-26 (P-21–P-24). Check US-OBS-002/003's ACs against the code and close what is already true; the `TelemetryService` abstraction (US-OBS-001) does not exist yet.
> **Depends on:** EPIC-AI-00 complete (structured logs from `ai-gen-logger.ts` already in place)
> **Linear Project:** LIN-EPIC-OBS-00
> **Target date:** 2026-08-31
> **Owner:** Dinesh

---

## Goal

**Outcome:** Every generation error, latency spike, and unexpected cost event surfaces in Sentry within 60 seconds. The backend structured logs written by `logGen()` are promoted to Sentry transactions and breadcrumbs. The frontend catches and reports uncaught exceptions with readable stack traces via source maps.

**Why now:** Phase 0.5 added structured JSON logging to the AI pipeline (`ai-gen-logger.ts`). That is instrumentation without a sink — it writes to stdout only. Without connecting it to a real observability backend, errors go unnoticed until a user complains. EPIC-OBS-00 adds the sink (Sentry) behind an abstraction layer (TelemetryService) so it can be swapped for Prometheus/Grafana/Datadog in Phase 2–3 without touching caller code.

**Why Sentry first (not Prometheus/Grafana):** Sentry v8+ is OpenTelemetry-native internally. Migrating from Sentry to any OTel-compatible backend later requires only a transport swap — no instrumentation rewrites. Starting with Prometheus would require running a separate scrape server and dashboards before any value is delivered. Sentry gives error tracking + performance tracing + source maps in a single free-tier integration.

**Success metric:**
- A `gen:failed` log event triggers a Sentry error with full context (generationId, textModel, imageModel, durationMs, error message) within 60 seconds
- Browser uncaught exceptions appear in Sentry with readable file names (not bundle hashes)
- P95 generation latency is visible in the Sentry Performance dashboard

---

## Milestones

| Milestone | Scope | Target | Status |
|-----------|-------|--------|--------|
| [M-OBS-01-sentry-integration](milestones/M-OBS-01-sentry-integration.md) | TelemetryService interface + Sentry backend + Sentry frontend | 2026-07-31 | 🔲 |
| [M-OBS-02-ai-metrics](milestones/M-OBS-02-ai-metrics.md) | AI generation performance traces + cost alerts + error rate alerts | 2026-08-31 | 🔲 |

---

## Stories

| Story | Title | Milestone | Size | Status |
|-------|-------|-----------|------|--------|
| [US-OBS-001](stories/US-OBS-001/STORY.md) | TelemetryService abstraction interface | M-OBS-01 | S | 🔲 |
| [US-OBS-002](stories/US-OBS-002/STORY.md) | Sentry NestJS backend integration | M-OBS-01 | M | 🔲 |
| [US-OBS-003](stories/US-OBS-003/STORY.md) | Sentry React frontend integration | M-OBS-01 | S | 🔲 |
| [US-OBS-004](stories/US-OBS-004/STORY.md) | AI generation metrics + alerting | M-OBS-02 | M | 🔲 |
| [US-OBS-005](stories/US-OBS-005/STORY.md) | External availability monitoring (uptime tripwire) | M-OBS-01 | S | 🟡 |
| [US-OBS-006](stories/US-OBS-006/STORY.md) | Generation logs carry no listing text, prompts or signed links | — | S | ✅ Done (#134) |
| [US-OBS-007](stories/US-OBS-007/STORY.md) | The image request log shows the size actually sent | — | XS | ✅ Done (#135) |

---

## Non-Goals (Deferred)

| Item | Phase |
|------|-------|
| Prometheus metrics endpoint (`/metrics`) | Phase 2–3 — only needed when you have external scraping infra |
| Grafana dashboard | Phase 2–3 — follows Prometheus |
| Datadog APM | Phase 3+ — cost-justified at >10k MAU |
| Custom `/admin/metrics` page | Phase 3+ |
| Log aggregation (Loki / CloudWatch) | Phase 3+ |

---

## Architecture Decision — OpenTelemetry as Abstraction

```
logGen() / NestJS Logger
         │
         ▼
TelemetryService (interface)
   ├── event(name, attrs)
   ├── error(err, context)
   ├── gauge(metric, value)
   └── span(name, fn)
         │
         ▼
SentryTelemetryImpl   ← Phase 1 (this epic)
         │
   (future swap)
         ▼
PrometheusTelemetryImpl  ← Phase 2–3
OpenTelemetryImpl        ← Phase 3+
```

Sentry v8+ (`@sentry/nestjs`) is OpenTelemetry-based internally — migrating to a pure OTel exporter later is a provider swap, not a re-instrumentation.

---

*Epic created: 2026-06-17*

## Implementation Update

- **2026-12-29 — US-OBS-006:** implemented on `hotfix/obs/generation-log-privacy`; merged in PR #134. Logs use headline/repair counts, image hostnames, and error names with optional HTTP status. The three-module audit covers 65 changed log calls. Tests-first privacy suite: 30 passed. Gate 1: type checks pass, 2,539 backend and 1,982 client tests pass (one existing client skip). Task scope passes. No paid calls; local API health was unavailable (optional Gate 4).

## Implementation Update - US-OBS-007

- **2026-12-29:** image-size log fix implemented on `hotfix/obs/image-size-log`, merged in PR #135. Exact V3 resolution or actual V2/V3 aspect ratio now appears in start and error events. Tests first, 10 targeted tests pass; type checks, full unit suite and scope pass. No provider payload change or paid call.

## Final closeout — 2026-12-29

- **US-OBS-006:** closed after [PR #134](https://github.com/din-prajapati/infographic.io/pull/134) merged. All ACs and tasks complete; privacy and behavior regression evidence retained in the story.
- **US-OBS-007:** closed after [PR #135](https://github.com/din-prajapati/infographic.io/pull/135) merged. All ACs and tasks complete; request/log size parity evidence retained in the story.
- **Progress:** 2/7 stories Done, 5 remaining. These two stories are outside M-OBS-01/02; both milestones and the epic remain open. US-OBS-005 T5 / BL-34 remains an operator action.
- **Closed by:** /close-story; ORION lock checks passed after deterministic refresh.
