---
title: Tasks — US-EDIT-058
type: tasks
tags: [orion, ai-assistant, quick-edit, credits]
updated: 2026-12-04
---

# Tasks — US-EDIT-058

> **Story:** [US-EDIT-058](./STORY.md) · **Branch:** `feat/edit/m-12-assistant-quick-edit-v2` · **PR:** milestone PR
> **PR scope:** Credit cost table; paid confirm in the preview bar; Bolder / Lighter for linked text; skill effect labels; allowance wording.

## Four-Pillars Pre-flight

- [x] **Brain** — boards C2-3, C2-4; pricing doc (credits only, cost shown before paid actions).
- [x] **Muscle** — Gate 1 green after US-EDIT-057.
- [x] **Map** — files below.
- [x] **Env** — Node only; no migration (local-run variant is a zod enum).

## Tasks

### T1 — Credit cost table
- [ ] `shared/credits.ts`: `CREDIT_COSTS`, `creditsLabel`, `designsWorth`.
- [ ] `shared/assistant.ts`: derive `ASSISTANT_CREDITS` from it; `QUICK_EDIT_LOCAL_VARIANTS` += `bolder`, `lighter`.
- [ ] Update tests that pinned 1 credit.
**Effort:** S

### T2 — Paid confirm in the preview bar
- [ ] `PreviewBar.tsx`: `confirm` state (cost, detail, designs' worth, Run / Cancel, allowance used up).
- [ ] `QuickEdit.tsx`: paid options open the quote first; Enter runs, Esc cancels.
- [ ] Unit tests with a stub paid option.
**Effort:** M

### T3 — Linked text style actions
- [ ] Bolder / Lighter: weight steps, preview, Keep / Discard, local-run decisions.
**Effort:** S

### T4 — Skill effect labels
- [ ] `shared/skills`: `effect` field; version skills' descriptions.
- [ ] `SkillsMenu.tsx`, panel entries: row label and Result line.
**Effort:** S

### T5 — Allowance wording, tests, gates
- [ ] `V3AssistantPanel.tsx` wording; unit and e2e expectations.
- [ ] Gate 1; assistant + quick-edit e2e.
**Effort:** S

## File → Task Map

| File | Task | Change type |
|---|:--:|---|
| `shared/credits.ts` | T1 | new |
| `shared/assistant.ts` | T1 | extend |
| `client/src/components/editor/v3/assistant/assistantCost.ts` | T1 | extend |
| `client/src/components/editor/v3/assistant/quick-edit/PreviewBar.tsx`, `v3-quick-edit.css` | T2 | extend |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T2, T3 | extend |
| `client/src/components/editor/v3/assistant/quick-edit/menus/style.ts`, `menus/index.ts` | T3 | new / extend |
| `shared/skills/index.ts`, `shared/skills/*.skill.json` | T4 | extend |
| `client/src/components/editor/v3/assistant/SkillsMenu.tsx` | T4 | extend |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T4, T5 | extend |
| `api/tests/assistant/*`, `client/src/**/__tests__/*`, `e2e/editor/*` | T1–T5 | extend |

## Test Commands

```bash
npm run check && npm run test:unit
npx vitest run client/src/components/editor/v3/assistant
/tmp/claude-0/s/919663809212/scratchpad/e2e/run.sh e2e/editor/v3-assistant-cost.spec.ts e2e/editor/v3-quick-edit-text.spec.ts
```
