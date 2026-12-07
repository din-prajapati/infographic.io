---
title: Story Card — US-EDIT-045
type: story
tags: [orion, story, phase-1.5, ai-assistant, backend, streaming]
updated: 2026-12-07
---

# Story Card — US-EDIT-045 — Assistant run endpoint: streaming, allowlisted actions, server-loaded context

> **Status:** ✅ Done — merged to the milestone in [PR #95](https://github.com/din-prajapati/infographic.io/pull/95), to `main` in [PR #110](https://github.com/din-prajapati/infographic.io/pull/110) on 2026-12-03 (reconciled 2026-12-07). The AC checklist on this card was not updated at merge; acceptance is recorded in [M-EDIT-08](../../milestones/M-EDIT-08-ai-assistant.md).
> **Epic:** [EPIC-EDIT-04](../../EPIC.md)
> **Milestone:** [M-EDIT-08-ai-assistant](../../milestones/M-EDIT-08-ai-assistant.md) · [Runbook](../../milestones/M-EDIT-08-RUNBOOK.md)
> **Size:** M
> **Depends on:** none — first story of the milestone
> **Author / reviewer:** Claude Opus (auth boundary, ADR-004) / Codex
> **Created:** 2026-12-01 | **Closed:** —
> **Source:** [Spec 2026-11-15 §3–4, §8](../../../../../../research/2026-11-15-LOVART-AI-ASSISTANT-SPEC.md) · [UX spec 2026-11-14 §7–8](../../../../../../research/2026-11-14-LOVART-AI-ASSISTANT-UI-UX-SPEC.md) · decision D1 (streaming, assistant-ui) taken 2026-12-01

---

## Story

*As* the V3 editor (the Assistant panel and Quick edit)
*I want* one authenticated streaming endpoint that turns a request into exactly one allowlisted action
*So that* every AI feature in this milestone shares one contract, one safety boundary and one place where cost is decided

---

## Acceptance Criteria

- [ ] **AC1 [contract]:** `shared/assistant.ts` defines, with zod 3: the action ids (`design-ideas`, `make-version`, `rewrite-text`, `photo-adjust`, `generate-background`), the request body (including `surface: 'panel' | 'quick-edit'`), the stream event union (`step`, `text`, `question`, `result`, `handover`, `cost`, `error`, `done`) and the per-action credit table (`generate-background` = 1, every other action = 0). The server imports this one file and redeclares none of these types; the **client consumer lands in US-EDIT-023** (its AC5 parses events with this schema). *(Scoped 2026-12-01 after the final Codex check: 045 has no client files in its map.)*
- [ ] **AC2 [happy-path]:** `POST /api/v1/assistant/runs` with a valid JWT and body answers `200` with `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `X-Accel-Buffering: no`, emits at least one `step` event, ends with `done`, and every event parses against the AC1 union.
- [ ] **AC3 [security]:** no or invalid JWT → `401` before any stream starts. A `propertyId` or `designId` that the caller's user/organization does not own → `404` (same body as "not found"). Listing facts (price, specs, contact) are loaded **server-side** from Prisma by id; facts sent in the body are ignored. Request-body user/org ids are ignored; `req.user` is the only identity.
- [ ] **AC4 [happy-path]:** A free-text `message` request is routed by a text model to exactly one of: an allowlisted action (with validated args), one clarification `question`, or a `text` refusal. On `surface: 'quick-edit'`, a request that affects the whole design (background, layout, version, design ideas) returns `handover` with the original text instead of running. A request to change a listing fact (price, specs, contact) always gets the refusal that points to Listing (spec "What the assistant will not do"). Model output that fails the zod args schema becomes `error{code:'unsupported'}`; it is never executed.
- [ ] **AC5 [edge-case]:** Every action id resolves to a handler in `actions/registry.ts`. Handlers not yet built (all five in this story) emit `error{code:'unavailable'}` then `done`. Later stories replace one stub file each, without editing the registry.
- [ ] **AC6 [rate-limit]:** The route is limited to 20 requests per minute per client IP via `@Throttle` on the handler; the existing global `ProxyAwareThrottlerGuard` (`APP_GUARD`, `app.module.ts:73`) enforces it and must not be re-added on the controller (that double-counts). Over the limit → HTTP `429` before the stream opens. *(Corrected 2026-12-01: was "per user" with the guard on the controller.)*
- [ ] **AC7 [edge-case]:** If the client disconnects mid-stream, the model call is aborted (AbortSignal), nothing more is written, and no error is logged as a failure.
- [ ] **AC9 [error-path]:** If the model provider fails, times out (30 s) or is unconfigured mid-run, the stream emits `error{code:'model_unavailable', message}` then `done`; no partial `result` is emitted, nothing is dispatched, and the failure is logged without prompt text.
- [ ] **AC8 [observability]:** Logs carry action id, user id, latency and outcome only — never the prompt text, listing facts or element text (PII; same rule as PR #89).

---

## Out of Scope

- Any real action behaviour (US-EDIT-047, 048, 051, US-AI-015, US-EDIT-049/050 each fill one stub)
- Charging or reading quota (US-EDIT-008 / US-EDIT-051)
- Persisting threads or messages server-side (the `conversations` module is untouched)
- Changes to `server/index.ts` — the existing `http-proxy-middleware` streams; if T4 shows buffering, stop and ask
- Changes to `openai.service.ts` — copy its tier routing pattern into `assistant-llm.service.ts`, do not refactor it

---

## Engineering / PR

- **Branch:** `feat/edit/us-edit-045-assistant-run-endpoint` (from `feat/edit/m-08-ai-assistant`)
- **PR:** #_____ (into the milestone branch)
- **Primary files touched:** see [TASKS.md](./TASKS.md) File → Task Map (enforced by CI scope check)

---

## AI Implementation Prompt

```
Story: US-EDIT-045 — Assistant run endpoint (streaming SSE, allowlisted actions, server-loaded context)
Read STORY.md then TASKS.md in docs/agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-045/.

VERIFIED CONTEXT (2026-12-01, do not re-derive):
- Auth: controllers use @UseGuards(AuthGuard('jwt')); req.user.id / req.user.organizationId.
- Throttling: ThrottlerModule.forRoot in api/src/app.module.ts:38; ProxyAwareThrottlerGuard in
  api/src/common/guards/; @Throttle({ default: { limit, ttl } }) example at auth.controller.ts:45.
- LLM routing pattern: api/src/modules/ai-generation/services/openai.service.ts — Gemini 2.5 Flash for
  FREE/SOLO/TEAM, GPT-4o for BROKERAGE, GPT-4o fallback, static demo text when neither key is set.
  Packages: @google/generative-ai ^0.24 (generateContentStream), openai ^6 (stream: true).
- Express proxies /api/v1 to NestJS with http-proxy-middleware (server/index.ts:229), no compression.
- zod ^3.24 is the project's zod (assistant-ui brings its own zod 4 nested; do not import that one).
- Property model + ownership: api/src/modules/properties/ (read how it scopes by user/org and reuse it).

Rules: touch only the File → Task Map files. Out of Scope is law. Tests first (unit-test-agent).
Gates: npm run check && npm run test:unit — quote real output. Final report ≤10 lines.
```

---

## Test Cases

| TC ID | Type | Priority | Scenario | Status | Finding |
|-------|------|:--------:|----------|:------:|---------|
| TC-EDIT-045-01 | Unit | P0 | Valid request → events in order `step…` → `done`; each parses with the shared union | 🔲 | |
| TC-EDIT-045-02 | Unit | P0 | No JWT → 401; other user's propertyId → 404 identical to unknown id | 🔲 | |
| TC-EDIT-045-03 | Unit | P0 | Body contains `price: "1"` → loaded Property price is used, body value ignored | 🔲 | |
| TC-EDIT-045-04 | Unit | P0 | "change the price to 1.2 Cr" → refusal pointing to Listing, no action dispatched | 🔲 | |
| TC-EDIT-045-05 | Unit | P1 | Model returns an unknown action / bad args → `error{code:'unsupported'}`, nothing executed | 🔲 | |
| TC-EDIT-045-06 | Unit | P1 | Each of the 5 stubbed actions → `error{code:'unavailable'}` then `done` | 🔲 | |
| TC-EDIT-045-07 | Unit | P1 | 21st request in a minute → 429 before stream | 🔲 | |
| TC-EDIT-045-08 | Unit | P1 | Client abort → model AbortSignal fired, no write after close | 🔲 | |
| TC-EDIT-045-09 | Manual | P1 | `curl -N` through Express :5000 shows events arriving incrementally (no proxy buffering) | 🔲 | |
| TC-EDIT-045-11 | Unit | P0 | Model throws / times out → `error{code:'model_unavailable'}` then `done`; no `result` event | 🔲 | |
| TC-EDIT-045-10 | Unit | P2 | Log spy: no prompt or listing text in any log line | 🔲 | |

**Status key:** 🔲 Not run · ✅ Pass · ⚠️ Pass with finding · ❌ Fail · ⏸ Blocked

---

## Definition of Done

- [ ] All ACs checked ✅ · all test cases run and recorded
- [ ] Gate 1 passes (`npm run check`, `npm run test:unit`)
- [ ] `/security-review` run (AC3 is `[security]`)
- [ ] Reviewed by Codex (author ≠ reviewer); PR squash-merged into the milestone branch
- [ ] [TASKS.md](./TASKS.md) fully checked · STORY.md status ✅ Done

---

*Story hardened: 2026-12-01*

---

## Implementation Update — 2026-12-01

- New: `shared/assistant.ts`, `api/src/modules/assistant/` (module, controller, service, llm service, registry + 5 stubs); `app.module.ts` registers `AssistantModule`. Not committed.
- `tests/assistant` 38/38 · `npm run check` exit 0 · `npm run test:unit` 980 passed, 1 skipped, but exits 1 because of an unhandled jsdom error that predates this story (`V3ListingPanel.tsx:340` `scrollIntoView`; it reproduces when that spec runs alone).
- Abort: Node 20 emits req `close` as soon as the body is read, so the controller aborts only when the socket is destroyed, and it also listens on res `close`.
- ~~Open: the global `APP_GUARD` plus the controller-level `ProxyAwareThrottlerGuard` (which the spec requires) both increment the same key, so the effective limit is about 10/min. The tracker is the IP, not the user.~~ **Resolved 2026-12-01:** option A — controller-level guard removed; AC6 corrected to per client IP.
- Listing-fact refusal = a regex on the user text that runs after the model, so model refusals still pass through unchanged. `surface` defaults to `panel`. The args schemas are placeholders for the action stories to tighten.
- TC-09 (curl -N through :5000) is still pending.
- Follow-up (decision A): the controller-level throttler guard is removed, so the global guard alone enforces 20/min per client IP. AC9 is in: a route failure or 30 s timeout (a timer raced against the call, with the caller's signal passed through unchanged) emits `error{model_unavailable}` then `done`. `tests/assistant` 40/40, `npm run check` exit 0.
- Review round 2 (PR #95): the route now answers 200 (`@HttpCode` plus `res.status`). The context adds the saved `record.agent` contact and falls back to scalar columns for `record: null` rows. The fact-change check runs before a model refusal is passed through, and a model refusal survives only if it already points to Listing. Args are validated as sent: null or missing gives `unsupported`, and the router prompt now requires `{}`. `tests/assistant` 49/49, `npm run check` exit 0.
- Review round 3: the fact guard is now verb + fact noun, OR any price amount (₹/$/£/€, cr/lakh/lac/k), OR any spec value (N BHK/bed/bath/sq ft/sqm). It runs before any handler lookup. Saved record values, explicit nulls included, are authoritative, and scalar columns are used only when `record` is null. `tests/assistant` 58/58, `npm run check` exit 0.
- Review round 4: the regex guard is replaced by a structural rule. Refuse when (1) rewrite-text, direct or routed, targets an element with a listing slot (`targetId`/`elementId`, else the single selected element), or (2) the message has a change verb plus a new price/phone/email/spec value. A fact that is only mentioned is not refused. The rewrite-text args schema gains `targetId`/`instruction`. `tests/assistant` 67/67, `npm run check` exit 0.
- Security hardening: selection `text` is capped at 500 chars. The router prompt fits an 8000-char budget, cutting selection texts first and then the message tail, on both Gemini and OpenAI, and `streamText` prompts are also capped at 8000. Gemini `maxOutputTokens` is 300. The 30 s timeout now aborts a child signal linked to the caller's signal, so the provider call is cancelled. `tests/assistant` 73/73, `npm run check` exit 0.
- Round 5: the message-level guard now applies only to outcomes that write text (rewrite-text, refusal, question, unsupported). It refuses a change verb plus a new value, or a change verb plus a fact word and any number. Whole-design actions are never refused on wording. `tests/assistant` 82/82, `npm run check` exit 0.
- Round 6: actions are checked in order: (0) validate the id and args, else `unsupported`; (1) an explicit fact change ("<verb> the <fact> to <value>" or "make/set it <value+unit>") is refused for any action on either surface; (2) the structural linked-slot rule; (3) the broad wording check, on rewrite-text only. Then dispatch or handover. `tests/assistant` 102/102, `npm run check` exit 0.
- Final fix: for direct actions, the free-text args (`instruction`, `text`, `prompt`, `adjustment`) are checked against the fact-naming explicit patterns after validation and before dispatch. "make/set it <value>" is excluded there, because "it" is the target element and the slot rule covers it. `tests/assistant` 131/131, `npm run check` exit 0.

### Known limitation

- Message wording is a heuristic. The backstops are the structural rule (rewrite-text on a listing-slot element is always refused) and handlers that never write listing facts.
- Direct `rewrite-text` instructions are re-checked by the real handler (US-AI-015 AC10/AC11). Further phrasing edge cases are tracked as BL-62.

- 2026-12-07 — Reconciled: merged in PR #95 (milestone branch) and PR #110 (`main`, 2026-12-03).
