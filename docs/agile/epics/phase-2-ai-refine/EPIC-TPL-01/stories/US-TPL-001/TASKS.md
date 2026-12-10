---
title: PR Task List — US-TPL-001
type: tasks
tags: [orion, tasks, tpl]
updated: 2026-12-08
---

# PR Task List — US-TPL-001 — Seed curated templates with real photos in one step

> **Story:** [STORY.md](./STORY.md)
> **Epic branch:** `feat/tpl/epic-tpl-01-market-templates`
> **PR:** #_____ (milestone PR)
> **Status:** Planned — scoped by the US-TPL-001 implementation brief.

---

## Four Pillars Pre-flight

- [x] **Brain** — STORY.md filled: ACs, out-of-scope, AI Implementation Prompt
- [x] **Muscle** — T1..Tn below (one per AC × file) + exact test commands
- [x] **Map** — [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd)
- [x] **Env** — [ENV.yaml](../../ENV.yaml)

---

## Task Breakdown

> One task = one file change = one commit: `{type}(tpl): T{n} {summary} — US-TPL-001`

- [x] T1 — AC1–AC4 × `api/tests/templates/seed-template-images.spec.ts`: write exact validator, shipped-path and deterministic image-field contracts first (20m). Test: `cd api && npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose` (expected red before T2/T3).
- [x] T2 — AC3/AC4 × `api/scripts/lib/template-images.ts`: implement validation and shared image-field projection without Prisma or import side effects (15m). Test: `cd api && npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose -t "validator|AC4"`.
- [x] T3 — AC1/AC2 × `api/scripts/data/premium-templates.data.ts`: apply the 13 exact US/shared paths and five photo thumbnails; remove dead SVG helpers/constants only (15m). Test: `cd api && npx vitest run tests/templates/seed-template-images.spec.ts --reporter=verbose`.
- [x] T4 — AC2 × `api/tests/canvas/premium-templates-seed-data.spec.ts`: replace only the old thumbnail assertion with the asset-path contract (5m). Test: `cd api && npx vitest run tests/templates tests/canvas --reporter=verbose`.
- [ ] T5 — AC1/AC3/AC4 × `api/scripts/seed-premium-templates.ts`: validate before DATABASE_URL/Prisma calls; use shared fields on create/refresh; preserve scope/version/proven/user designs and update one-step instructions (20m). Test: `cd api && npx vitest run tests/templates tests/canvas --reporter=verbose`.
- [ ] T6 — AC5 × `api/scripts/update-template-images.ts`: delete obsolete second script (5m). Test: `cd api && npx vitest run tests/templates tests/canvas --reporter=verbose` plus `git diff --check`.
- [ ] T7 — AC5 × `docs/agile/runbooks/production-promotion.md`: change step 6 only to seed refresh preview then refresh (5m). Test: `git diff --check`; inspect step 6 diff for the two commands.
- [ ] T8 — AC1/AC2/AC3 × `STORY.md` Implementation Notes only: record approved data/validator module deviations, chosen Market Report thumbnail and verification evidence (15m plus Gate 1 runtime). Test: `npm run test:unit` then `npm run check`.

Task status updates accompany each task commit. No database seed, .env creation, branch changes, push or story/AC status updates are authorized.

Gate 2/manual DB flow is not run under the no-database scope. Gates 3/4 are not triggered: no UI/CSS, API runtime, DI or schema changes.

---

## Verification

```bash
npm run check
npm run test:unit
```
