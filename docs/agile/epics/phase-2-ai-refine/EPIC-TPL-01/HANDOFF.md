---
title: EPIC-TPL-01 — Codex hand-off
type: handoff
tags: [orion, tpl, handoff, codex]
updated: 2026-12-08
---

# EPIC-TPL-01 — Codex hand-off

Everything an agent needs to work this whole epic on one branch, in its own worktree, without re-reading the chat it
was planned in.

## 1. Start

```bash
git fetch origin main
git worktree add -b feat/tpl/epic-tpl-01-market-templates ../infographic-tpl origin/main
cd ../infographic-tpl
npm ci
npx prisma generate --schema=api/prisma/schema.prisma
npm run check && npm run test:unit      # baseline must be green before T1
```

- Without worktrees: `git checkout -b feat/tpl/epic-tpl-01-market-templates origin/main`.
- Unit tests are mock-based (no DB). Seed scripts and US-TPL-003's migration need `DATABASE_URL` in a root `.env`
  pointing at a **dev** Neon branch — never staging or production.

## 2. Read first (in order)

1. `CLAUDE.md` / `AGENTS.md` (project rules: Wouter, Prisma canonical, NestJS canonical, no AI attribution trailers).
2. `.orion/rules/AGILE.md` — commit format `{type}(tpl): T{n} {summary} — US-TPL-00N`, one commit per task,
   "Out-of-Scope is law", "Test is truth".
3. [EPIC.md](./EPIC.md) — especially *Constraints we must respect* 1–6.
4. The story's `STORY.md`, then its `TASKS.md`.
5. For US-TPL-002/003: `docs/agile/epics/phase-4-backlog/EPIC-MKT-01/EPIC.md` (design constraints, MarketProfile shape).
6. For US-TPL-006: `docs/agile/epics/phase-4-backlog/EPIC-AI-09/EPIC.md` (template shape, tag rules).

## 2a. UI mockups

[Mockups/epic-tpl-01/index.html](../../../../../Mockups/epic-tpl-01/index.html) — open it in a browser from the repo
(it loads the real photos from `client/public/template-assets/`). Seven screens, each tagged with its story; dashed
outlines and NEW tags mark additions, everything else exists today. Use the market and theme switches at the top to
check every market in light and dark. Match layout and copy; take colours from existing theme tokens. Gate 2 compares
the running app against these screens.

## 3. Order of work

| Step | Story | Notes |
|:-:|---|---|
| 1 | US-TPL-001 and US-TPL-002 | Independent; either order |
| 2 | US-TPL-003 | Needs `MarketId` from US-TPL-002. Adds a Prisma migration |
| 3 | US-TPL-004 | Needs 001's validator and 002's `MARKETS` |
| — | **M-TPL-01 PR** | Open `[M-TPL-01] Real photos and market foundation` into `main` once 001–004 are green |
| 4 | US-TPL-005, US-TPL-006 | Either order |
| — | **M-TPL-02 PR** | `[M-TPL-02] Market wording, compliance and WhatsApp templates` |

Per story: `TASKS.md` is a stub. Fill T1..Tn first (ORION `/new-story US-TPL-00N` harden, or by hand: one task per
AC × file, exact test commands), then implement T1 → Tn, committing per task. Close with `/close-story`.

## 4. Gates

```bash
npm run check          # Gate 1
npm run test:unit      # Gate 1
npm run test:e2e       # Gate 3 — US-TPL-004 gallery filter
curl -fsS http://localhost:3001/api/v1/health   # Gate 4 — after npm run dev, for US-TPL-003/004
```

Gate 2 (visual): open `/templates` and the V3 editor Templates panel in light and dark, markets IN / US / EU.

## 5. Facts found in the code (2026-12-08, `main` @ `b99c34e`)

- **Templates** are `Infographic` rows with `aiModel: 'canvas-template'`; content in
  `propertyData.canvasDesign` (`name`, `thumbnail`, `canvasData.elements[]`, `tags`, `badge`, `version`, `proven`).
  Gallery reads `canvasDesign.thumbnail`, not `imageUrl` — set both.
- **Seed:** `api/scripts/seed-premium-templates.ts` (520 lines). Writes SVG data-URL placeholders today; `--refresh`
  bumps `version`; `--dry-run` exists. Tags from `BADGE_TO_FORMAT_TAG`.
- **Image fix:** `api/scripts/update-template-images.ts` — `ELEMENT_SRC` (13 element ids) and `THUMBNAIL_BY_NAME`
  (4 names). This is what US-TPL-001 folds into the seed.
- **API:** `GET /api/v1/canvas-templates?visibility=admin_curated` →
  `designs.service.ts findAdminCuratedTemplates()` (line ~180). Client: `canvasTemplatesApi.getAdminCurated()` in
  `client/src/lib/api.ts`, used by `TemplatesPage.tsx`, `editor/v3/V3Panels.tsx` (and legacy `TemplatesPanel.tsx` —
  leave legacy alone).
- **Locale:** `shared/locale.ts` — `LocaleId = 'en-US' | 'en-IN'`, `LOCALES`, `resolveLocale()` with precedence
  override → typed symbol → `orgDefault` → timezone → none. `orgDefault` is never populated (BL-05).
- **Slots:** `client/src/lib/slotIds.ts` (has `agent.rera`), binding map in `client/src/lib/listingBindings.ts`,
  listing → slot values in `client/src/lib/v3ListingWorkflow.ts` (`'FOR RENT' : 'FOR SALE'`, `agent.rera: a.license`).
  Templates use a per-line format such as `"RERA {}"` (see `canvasTypes.ts`).
- **Org settings:** `GET /api/v1/users/organization` exists, no PATCH. UI: `client/src/features/settings/panes/OrganizationPane.tsx`,
  search registry `settingsRegistry.ts`. No user roles exist yet.
- **Property:** `Property.locale` exists; `properties.service.ts` maps `en-US`/`en-GB`/`en-CA`/USD/GBP/CAD → country,
  else IN.

## 6. Photo mapping (US-TPL-004 starting point)

Files present: `client/public/template-assets/us/` (ps-hero, sq-hero, oh-hero, ml-hero, warm-daytime-square,
celebratory-sold-square, professional-market-square, neighborhood-community), `in/` and `eu/` (warm-daytime-square,
celebratory-sold-square, professional-market-square, twilight-cover-landscape, bright-living-room,
luxury-portrait-alt, neighborhood-community). Shared: `agent-1..3.jpg`, `ml-gallery.jpg`, `logo-placeholder.svg`.

| Template (seed name) | Element | `us` (today) | `in` / `eu` (proposed) |
|---|---|---|---|
| Premium Listing — Story (9:16) | `ps-hero` | `us/ps-hero.jpg` | `luxury-portrait-alt.jpg` |
| Luxury Home Showcase (1:1) | `sq-hero` | `us/sq-hero.jpg` | `warm-daytime-square.jpg` |
| Open House Flyer — Print Ready | `oh-hero` | `us/oh-hero.jpg` | `twilight-cover-landscape.jpg` |
| MLS Listing Sheet | `ml-hero` | `us/ml-hero.jpg` | `twilight-cover-landscape.jpg` |
| MLS Listing Sheet | `ml-gallery` | `ml-gallery.jpg` | `bright-living-room.jpg` |
| Market Report — Email Header | thumbnail | *(SVG today)* | `neighborhood-community.jpg` (all sets) |
| all | agent photos / logo | `agent-N.jpg`, `logo-placeholder.svg` | unchanged |

Check each crop against the element's frame (aspect) in Gate 2; swap within the same set if a crop looks wrong and
record it in the story's Implementation Notes. GB → `eu`, AE → `us` until `gb/` / `ae/` folders exist (owner task).

## 7. Things that are not yours to do

- Run the seed against staging/production, Railway changes, Razorpay, or promotion (`release/production`) — owner.
- Generate new photos — owner (prompts may be added as docs).
- Anything in EPIC-KIT-01, EPIC-MKT-01 (US-MKT-003..006), EPIC-PAY-06/07.

## 8. When the epic is done

Status cascade (manual until the hook is milestone-aware): STORY.md → milestone → EPIC.md → `docs/agile/AGILE_INDEX.md`
→ `docs/agile/PHASE_TRACKER.md` → `docs/agile/epics/phase-2-ai-refine/README.md`. Then tell the owner EPIC-KIT-01 can
be re-scoped on top of it (US-KIT-006 uses US-TPL-005's compliance slot; kits pick proven templates per market).
