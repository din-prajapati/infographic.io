---
title: PR Task List — US-PAY-129
type: tasks
tags: [orion, pay, m-pay-07]
updated: 2026-12-09
---

# PR Task List — US-PAY-129

> **Story:** [STORY.md](./STORY.md)
> **Milestone branch:** `feat/pay/m-07-credits-pricing-switch`
> **PR:** milestone PR (see .orion/rules/AGILE.md §"Git Standards")
> **Linear:** —

---

## Four Pillars Pre-flight

- [x] **Brain** — STORY.md is filled: ACs written, out-of-scope listed, AI Implementation Prompt ready
- [x] **Muscle** — This TASKS.md has T1..Tn + exact test commands
- [x] **Map** — [ARCHITECTURE.mmd](../../ARCHITECTURE.mmd) exists for this epic
- [x] **Env** — [ENV.yaml](../../ENV.yaml) loaded (paths not guessed)

---

## PR Scope Summary

**One-liner:** Credits in the UI — "N credits left · ≈ M designs" and the out-of-credits state

```
{type}(pay): T{n} <summary> — M-PAY-07
```

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `client/src/hooks/useAssistantQuota.ts` | T1 | AC1–AC3 | `useCredits`, `usePaidGate`, out-of-credits state, labels |
| `client/src/lib/api.ts` | T1 | AC1 | `getCredits` |
| `client/src/components/editor/v3/assistant/V3AssistantPanel.tsx` | T2 | AC1, AC3 | credits pill, out-of-credits banner |
| `client/src/components/editor/v3/assistant/quick-edit/PreviewBar.tsx` | T2 | AC2, AC3 | "Uses N · M left"; blocked label |
| `client/src/components/editor/v3/assistant/quick-edit/QuickEdit.tsx` | T2 | AC2, AC3 | gate; 402 brings the quote back blocked |
| `client/src/components/editor/v3/assistant/asks/AskCard.tsx` | T2 | AC2, AC3 |  |
| `client/src/components/editor/v3/assistant/asks/AskStatus.tsx` | T2 | AC3 | batch confirm |
| `client/src/components/editor/v3/assistant/asks/askRunner.ts` | T2 | AC3 | 402 brings the confirm back |
| `client/src/components/editor/v3/assistant/assistantAdapter.ts` | T2 | AC3 | 402 parse |
| `api/src/modules/assistant/assistant.service.ts` | T2 | AC3 | paid runs checked against credits (402) |
| `client/src/features/settings/panes/UsagePane.tsx` | T3 | AC4 |  |
| `client/src/features/settings/settingsRegistry.ts` | T3 | AC4 | search entry for the credits row |
| `client/src/components/editor/v3/assistant/__tests__/credits.spec.tsx` | T4 | AC1–AC4 | new |
| `client/src/hooks/__tests__/useAssistantQuota.spec.tsx` | T4 | AC1 | contract change: useCredits |
| `client/src/components/editor/v3/assistant/__tests__/V3AssistantPanel.spec.tsx` | T4 | AC1, AC3 | contract change |
| `client/src/components/editor/v3/assistant/__tests__/QuickEditPaid.spec.tsx` | T4 | AC2, AC3 | contract change + 402 test |
| `client/src/components/editor/v3/assistant/__tests__/AskCard.spec.tsx` | T4 | AC2 | contract change |
| `client/src/components/editor/v3/assistant/__tests__/assistantFeatures.spec.tsx` | T4 | AC1 | contract change |
| `api/tests/usage/credits.generation.spec.ts` | T4 | AC3 | Assistant 402 |
| `api/tests/usage/fair-use.service.spec.ts` | T4 | AC3 | contract change: credits stub |
| `e2e/editor/v3-assistant-cost.spec.ts` | T4 | AC1, AC3 | contract change |
| `e2e/settings/settings-dialog.spec.ts` | T4 | AC4 | contract change |
| `e2e/fixtures/workspace-api.ts` | T4 | AC4 | `/usage/credits` mock |

> Paid Assistant actions were not checked against credits before (US-PAY-127 only charged them), so no 402 could
> reach the editor; `assistant.service.ts` now checks them. A 402 is cleared only by a balance fetched after it.

> Task details are filled in during implementation, after runtime inspection. One commit per task.

---

## Exact Test Commands

```bash
# Gate 1 — mandatory
npm run check && npm run test:unit
cd api && npx vitest run --config vitest.config.ts
```

---

## Task Checklist

- [x] T1 `useCredits` reading GET /usage/credits; labels; paid gate; remembered 402
- [x] T2 Panel, preview bar, Ask card, batch: "N credits left · ≈ M designs", "Uses N · M left", Out of credits; 402 parse; server 402 for paid Assistant runs
- [x] T3 Usage pane: credits granted / used / left and refill date
- [x] T4 Tests: credits spec; contract changes in unit and e2e specs
- [x] Gate 1 passes ✅
- [x] STORY.md ACs ticked off ✅
- [x] EPIC.md "Implementation Update" log appended ✅

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT implement: Top-up purchase
- Do NOT implement: Per-seat usage breakdown
- Do NOT implement: Pricing page (US-PAY-131)

---

*Tasks created: 2026-12-09*
