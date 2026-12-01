---
title: Tasks — US-EDIT-045
type: tasks
tags: [orion, ai-assistant, backend, streaming]
updated: 2026-12-01
---

# Tasks — US-EDIT-045

> **Story:** [US-EDIT-045](./STORY.md) — Assistant run endpoint
> **Branch:** `feat/edit/us-edit-045-assistant-run-endpoint` · **PR:** #_____
> **PR scope:** One authenticated SSE endpoint, the shared contract, an LLM router and five stub actions.

---

## Four-Pillars Pre-flight

- [ ] **Brain** — read spec 2026-11-15 §3.1, §4 and "What the assistant will not do"; UX spec §7 (state contract) and §8.2–8.4.
- [ ] **Muscle** — confirm `GEMINI_API_KEY` or `OPENAI_API_KEY` is set locally; with neither, the router must fall back to a deterministic demo route (tests mock the model anyway).
- [ ] **Map** — read `openai.service.ts` (routing), `properties` module (ownership scoping), `proxy-aware-throttler.guard.ts`.
- [ ] **Env** — `npm run dev`; backend changes need a full restart (no API hot reload).

---

## Tasks

### T1 — Shared contract
- [x] `shared/assistant.ts`: action ids, request schema (`designId?`, `propertyId?`, `request: {kind:'message',text} | {kind:'action',actionId,args}`, `selection: {id,type,slot?,text?}[]` capped at 20, `idempotencyKey`), event union, `ASSISTANT_CREDITS` table, per-action args schemas.
**Effort:** S

### T2 — Module, controller, guards
- [x] `assistant.module.ts`, `assistant.controller.ts` (`POST /assistant/runs`, JWT guard, `@Throttle` 20/min, SSE headers, abort on `req.on('close')`), register in `app.module.ts`.
**Effort:** S

### T3 — Service, LLM router, registry
- [x] `assistant.service.ts`: load Property/Design by id with the properties module's ownership rule; build the context; dispatch.
- [x] `assistant-llm.service.ts`: `route(text, context)` → JSON validated against the shared schema; `streamText(prompt, signal)` async iterator. Tier routing copied from `openai.service.ts`.
- [x] `actions/registry.ts` + five stub handler files, each emitting `error{code:'unavailable'}`.
**Effort:** M

### T4 — Verify
- [x] Unit specs TC-01…08, TC-10, TC-11 (40/40 green 2026-12-01).
- [ ] Manual TC-09 with `curl -N` through :5000 — pending (orchestrator).
**Effort:** S

---

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `shared/assistant.ts` | T1 | new |
| `api/src/modules/assistant/assistant.module.ts` | T2 | new |
| `api/src/modules/assistant/assistant.controller.ts` | T2 | new |
| `api/src/app.module.ts` | T2 | register module |
| `api/src/modules/assistant/assistant.service.ts` | T3 | new |
| `api/src/modules/assistant/assistant-llm.service.ts` | T3 | new |
| `api/src/modules/assistant/actions/registry.ts` | T3 | new |
| `api/src/modules/assistant/actions/design-ideas.action.ts` | T3 | new stub |
| `api/src/modules/assistant/actions/make-version.action.ts` | T3 | new stub |
| `api/src/modules/assistant/actions/rewrite-text.action.ts` | T3 | new stub |
| `api/src/modules/assistant/actions/photo-adjust.action.ts` | T3 | new stub |
| `api/src/modules/assistant/actions/generate-background.action.ts` | T3 | new stub |
| `api/tests/assistant/assistant.controller.spec.ts` | T4 | new |
| `api/tests/assistant/assistant.service.spec.ts` | T4 | new |
| `api/tests/assistant/assistant.http.spec.ts` | T4 | new (review follow-up: real HTTP 200/401/429) |
| `api/tests/assistant/assistant-llm.service.spec.ts` | T4 | new (security hardening: prompt budget, Gemini output cap) |

---

## Test Commands

```bash
npm run check
npm run test:unit
cd api && npx vitest run tests/assistant --reporter=verbose
curl -N -X POST http://localhost:5000/api/v1/assistant/runs -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"request":{"kind":"message","text":"three design ideas"},"selection":[],"idempotencyKey":"t1"}'
```

---

## Anti-patterns for this story

- **Do not trust body facts.** Price/specs/contact come from Prisma by id, never from the request.
- **Do not execute model output.** Only allowlisted action ids with zod-valid args are dispatched.
- **Do not log prompts.** PR #89 removed raw prompt logging for PII; keep it gone here.
- **Do not edit the registry later.** Each action story owns one stub file; that is what lets lanes run in parallel.

---

*Tasks created: 2026-12-01*
