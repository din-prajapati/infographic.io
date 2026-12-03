---
title: M-EDIT-08 — Execution Runbook
type: runbook
domain: EDIT
created: 2026-12-01
---

# M-EDIT-08 — Execution Runbook

Copy-paste steps for each stage. An agent **interrupts only on a decision**, never on a mechanical blocker. Every known blocker has its fix inline.

> **Milestone:** [M-EDIT-08-ai-assistant](./M-EDIT-08-ai-assistant.md)
> **Milestone branch:** `feat/edit/m-08-ai-assistant` (worktree `../IE-wt/m-08-ai-assistant`). Story PRs squash into it; it rebase-merges into `main` after owner approval.
> **Policy:** [ADR-004](../../../../decisions/ADR-004-multi-engine-agent-policy.md): author ≠ reviewer, CI gates, scope check.

---

## 0 · Decisions settled before starting

| | Decision | Answer |
|---|---|---|
| D1 | Streaming or plain request/response for the panel? | **Streaming on assistant-ui** (owner, 2026-12-01). `@assistant-ui/react` pinned at `0.15.38` (peer React ^18 ‖ ^19; we run 18.3.1). Built from headless primitives with `--v3-*` tokens; no CLI scaffolds (they assume Tailwind v4 + shadcn). NestJS SSE endpoint, not WebSocket. |
| D2 | How are paid actions charged? | **Existing monthly generation quota** (owner, 2026-12-01). Generate a background = one generation. No credits ledger. |
| D3 | Open house / Sold / Price improved now or in Phase 2? | **Now** (owner, 2026-12-01); pulled forward from US-KIT-004 as US-EDIT-048. Writes `property.status` as a pending listing edit; never saves the Property itself. |
| D4 | What are "Design ideas" in v1? | Three **proven** curated templates built with the applied listing (`createDesignFromTemplate`). Free, no AI call. The layout planner is later. |
| D5 | Text effects (gold foil, glass, neon)? | **Deferred.** `TextElement` has no effect/shadow fields (`canvasTypes.ts:63-82`); adding them is renderer + export work, not a menu. |
| D6 | One history for Quick edit and panel; selection chips; Fixes it noticed | **Deferred** to a follow-up milestone; not needed for the demo. |
| D7 | Shared-file conflicts between lanes | Foundation stories create **stub files** (backend `actions/*.action.ts`, client `resolvers/*.ts`, Quick edit `menus/*.ts`). Each later story replaces only its own stub; nobody edits a registry after its story merges. |
| D8 | US-EDIT-051 (Generate a background) in this milestone? | **No — moved out** (owner, 2026-12-02). Codex review proved the existing generation pipeline can't serve it: `photoReference` must be an uploaded-file UUID (path-traversal guard), the pipeline needs address + price and discards mood words, and status exposes no steps. The pill is hidden behind a flag until a server-backed 051 ships. The server half (`generate-background.action.ts`) stays merged and inert. US-EDIT-008 AC3 ("1 credit used · N left" receipt) moves with 051. |
| D9 | How far to take Codex's whole-milestone verify? | **Fix the four small milestone-caused findings (A–D), then ship** (owner, 2026-12-03). Verify round 2 surfaced integration edge cases with diminishing returns; E (slow Design ideas result supersedes a newer one), F (collapsing the Assistant mid-preview hides Keep/Discard) and G (Warmer preview/Keep overlay mismatch) go to BL-71; the pre-existing reconnect overwrite stays BL-69. No further full verify loop; Codex (or Opus) reviews the fix PR only. |

---

## 1 · Lanes — re-planned 2026-12-01 for Claude ∥ Codex

Stories that share a file never run at the same time. **Concurrency cap: one Codex job + one Claude job** (a background run was killed for low memory on Day 1).

**Key to the parallelism:** every story's *server* action replaces one stub from US-EDIT-045 and depends on nothing else, so Codex builds those server halves (and 049's pure fit function) on their story branches while Claude builds the panel. The client halves finish once US-EDIT-023 / US-AI-015 land; each story still ships as **one PR** when complete. Tests come first for each half (unit-test-agent).

| Wave | Starts when | Claude (one job) | Codex (one job) | Reviews |
|---|---|---|---|---|
| A | now | US-EDIT-045 round 4 (structural fact guard) → `/security-review` | US-EDIT-046 implement | Codex re-reviews 045 · Claude Opus reviews 046 |
| A′ | Claude slot frees | US-EDIT-053 badge polish (author **swapped to Claude** Sonnet) | — | Codex reviews 053 |
| B | 045 + 046 merged | US-EDIT-023 panel (Opus) | server halves: 047 `design-ideas.action`, 050 `photo-adjust.action`; 049 `v3FitText.ts` | — |
| C | 023 merged | US-EDIT-048 Make a version (whole story) | 047 client resolver → **PR 047** | Codex reviews 023 · Claude Opus reviews 047 |
| D | 048 PR open | US-AI-015 Quick edit text (needs 023 + 046) | review 048; then waits for 015 | Codex reviews 015 |
| E | 015 merged | US-EDIT-008 cost + quota → US-EDIT-051 background (Opus) | 049 menu → **PR 049**; 050 menu → **PR 050** | Claude Opus reviews 049, 050 · Codex reviews 008, 051 |
| F | all merged | Gemini whole-milestone verify → milestone PR → owner | | |

Merged so far: **US-EDIT-052** (#96). Estimate to milestone PR: ~4 more working days at the cap above.

Shared hot files and their owners: `V3Editor.tsx` → 023 only · `V3Canvas.tsx` → 046 only · `V3ElementToolbar.tsx` → 015 only · `V3AssistantPanel.tsx` → 023, then 008 (same lane, sequential) · `assistant.module.ts` / `registry.ts` → 045 only.

## 2 · Engine plan

| Story | Size | Tests (Sonnet) | Author | Reviewer (≠ author) | `/security-review`? |
|---|:-:|---|---|---|:-:|
| US-EDIT-045 | M | qa-agent → unit-test-agent | code-agent · **Opus** (auth boundary) | Codex | ✅ |
| US-EDIT-052 | S | unit-test-agent | Codex | Claude reviewer-agent · Opus | — | ✅ merged #96
| US-EDIT-053 | S | unit-test-agent | code-agent · Sonnet (swapped from Codex 2026-12-01) | Codex | — |
| US-EDIT-046 | M | qa-agent → unit-test-agent | Codex | Claude reviewer-agent · Opus | — |
| US-EDIT-023 | M | qa-agent → unit-test-agent + e2e-test-agent | code-agent · **Opus** | Codex | — |
| US-EDIT-047 | M | qa-agent → unit-test-agent | Codex | Claude reviewer-agent · Opus | — |
| US-EDIT-048 | M | qa-agent → unit-test-agent | code-agent · Sonnet | Codex | — |
| US-AI-015 | M | qa-agent → unit-test-agent + e2e-test-agent | code-agent · Sonnet | Codex | — |
| US-EDIT-049 | S | unit-test-agent | Codex | Claude reviewer-agent · Opus | — |
| US-EDIT-050 | M | qa-agent → unit-test-agent | Codex | Claude reviewer-agent · Opus | — |
| US-EDIT-008 | M | qa-agent → unit-test-agent | code-agent · Sonnet | Codex | — |
| US-EDIT-051 | M | qa-agent → unit-test-agent | code-agent · **Opus** (spends quota) | Codex | — |

ORION agents are pinned to Sonnet: Opus runs need an explicit `model: opus` override, and the agent's self-reported model id is recorded in the Implementation Update as proof.

---

## 3 · Per-story steps (repeat for each story, in lane order)

```text
1. qa-agent (Sonnet)          — Given/When/Then cases into STORY.md "Test Cases"; nothing else.
2. unit-test-agent (Sonnet)   — failing tests from the ACs, only in the test files TASKS.md lists.
3. Author                     — Claude:  "Run code-agent on {Opus|Sonnet} for {US-ID} in worktree ../IE-wt/m08-lane-{a|c}"
                                Codex:   scripts/agents/run-engine.sh codex implement {US-ID} \
                                           --branch feat/edit/{us-id}-{slug} --from feat/edit/m-08-ai-assistant
4. Orchestrator               — read the ≤10-line report; run the gates yourself; commit per task:
                                {type}(edit): T{n} {summary} — {US-ID}
5. /agile-pr                  — PR into feat/edit/m-08-ai-assistant. CI runs Gate 1 + the scope check.
6. Reviewer (≠ author)        — Claude: "Run reviewer-agent on Opus for PR #{n}"
                                Codex:  scripts/agents/run-engine.sh codex review {US-ID} \
                                          --branch feat/edit/{us-id}-{slug} --base feat/edit/m-08-ai-assistant
7. Fix BLOCKING findings → back to 3. Approve → squash-merge into the milestone branch.
```

**Prompt rules every author gets:**

- READ FIRST: the story's STORY.md, then TASKS.md. They are the whole contract.
- Touch only the files in the File → Task Map. Need another? Stop and ask.
- Out of Scope is law. Tests are the standard; never weaken or skip one.
- Gates before "done": `npm run check` and `npm run test:unit`. Quote real output.
- Final report ≤10 lines: Files changed · ACs met (file:line) · Gates · Deviations · Questions.

**Context you do not need to rediscover:**

- 045: auth `@UseGuards(AuthGuard('jwt'))`; throttle `@Throttle` + `ProxyAwareThrottlerGuard` (`app.module.ts:38`); LLM tier routing in `openai.service.ts`; Express proxy streams (`server/index.ts:229`).
- 046: element preview `useV3ElementPreview.ts`; history `useCanvasStore.pushToHistory` (:202) / `undo` (:162); canvas render `V3Canvas.tsx:70`.
- 023: current mount `V3Editor.tsx:340` (`AIChatBox`); pill state :106; auth header pattern `api.ts:362`; assistant-ui yields are cumulative, not deltas; confirm the tool-UI API name in the installed package.
- 047: curated templates `designs.service.ts:176-212`; `createDesignFromTemplate` `v3TemplateWorkflow.ts:36`; `loadTemplateById` in `lib/storage.ts`.
- 048: `property.status` is a free string (`shared/listingWorkflow.ts:6`); listing actions `useV3ListingWorkflow.ts:68`; `applyListingSnapshot` is pure (`v3ListingWorkflow.ts:62`); CTA slot `agent.cta`.
- 015: toolbar `V3ElementToolbar.tsx` (responsive `ToolbarGroup` priorities); bindings in the listing snapshot.
- 050: `ImageElement.filters`, `colorOverlay`, `crop`, `aiSourceUrl` (`canvasTypes.ts:106-150`).
- 008: quota `GET /infographics/generations/usage/quota`; client call `api.ts:391`.
- **All action stories (047, 048, 050, 051, US-AI-015):** model calls made *inside* a handler are not covered by US-EDIT-045's 30 s route timeout (handlers get the caller's signal). Wrap handler `streamText`/vision calls with the same child-signal timeout helper from `assistant.service.ts` (export it if needed — it is in 045's file map; coordinate, do not copy). Prompt budget: `assistant-llm.service.ts` caps prompts at 8000 chars.
- 051: `POST /infographics/generations` + `photoReference` → composition `background`; status/variations `api.ts:406-416`.

**Self-service — fix these, do not ask:**

| Blocker | Fix |
|---|---|
| Worktree has no `node_modules` / Prisma client | `npm ci && npx prisma generate --schema=api/prisma/schema.prisma` in that worktree |
| Two dev servers collide | Lane C uses `PORT=5100 API_PORT=3101` |
| Lane forked before an earlier story merged | `git rebase feat/edit/m-08-ai-assistant` |
| A line number in TASKS.md has drifted | locate by symbol, proceed, note it under Deviations |
| Backend change not visible | restart `npm run dev` (no API hot reload) |
| Playwright hits staging | always set `PLAYWRIGHT_BASE_URL` explicitly; editor E2E is Vite + mocked API |
| Staging asleep before Gate 2 (BL-36) | poll `/api/health` until 200, then run one suite at a time |

**Stop and ask — only these:**

- Any change outside the story's file list (scope check will fail anyway).
- Anything that would change what is charged, or write the saved Property.
- A real paid AI call (US-EDIT-051 TC-07; the one real poster check).

---

## 4 · Before the milestone PR

> **2026-12-02:** the Gemini CLI no longer works for individual accounts (`IneligibleTierError` — Google moved it to Antigravity). Whole-milestone verification uses **`codex verify`** instead (same command, `codex` engine); Gemini reviews are replaced by Codex or a Claude Opus reviewer-agent, keeping author ≠ reviewer.

```bash
scripts/agents/run-engine.sh gemini verify M-EDIT-08 --branch feat/edit/m-08-ai-assistant --base main
```

Fix BLOCKING findings, then: `gh pr create --base main --title "[M-EDIT-08] AI Assistant"`.

## 5 · Human approval → merge → Gate 2 → operator steps

- Owner reviews the milestone PR and says "merge". A merge to `main` deploys **staging only** (production deploys from `release/production`, BL-57).
- Rebase-merge. Wake staging, then e2e-test-agent runs Gate 2, one suite at a time.
- **Staging operator steps, one command at a time:** `seed-premium-templates.ts --refresh --dry-run` → `--refresh` → `update-template-images.ts` (US-EDIT-052 template change; the refresh resets images).
- Close-out by hand: STORY → MILESTONE → EPIC → PHASE_TRACKER → AGILE_INDEX → TEAM_STATUS; US-KIT-004 note (048).
- Owner demo on staging, then show it to 3–5 agents; their repeat requests decide Wave 3.

## 6 · Follow-ups recorded (not in this milestone)

- **US-EDIT-051 re-plan (D8):** server-side photo bridge (listing photo → upload-photo ID), a mood/style parameter that reaches image generation, progress steps from the generation status, a contrast scrim; branch `feat/edit/us-edit-051-generate-background` keeps the client work and the Codex findings.
- Text effects (needs `TextElement` effect fields + renderer + export) · one shared history for Quick edit and panel · selection chips · Fixes it noticed · server-persisted Assistant threads · removal of `client/src/components/ai-chat/` once the legacy editor goes · Wave 3 paid image edits · BL-60 compose charge signal.

---

*Runbook created: 2026-12-01*
