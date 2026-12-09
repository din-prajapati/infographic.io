---
title: PR Task List — US-PAY-132
type: tasks
tags: [orion, pay, m-pay-07]
updated: 2026-12-09
---

# PR Task List — US-PAY-132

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

**One-liner:** Watermark on Free exports

```
{type}(pay): T{n} <summary> — M-PAY-07
```

---

## File → Task Map

| File | Task(s) | AC(s) | Notes |
|------|---------|-------|-------|
| `client/src/lib/canvasExport.ts` | T1 | AC1, AC2 |  |
| `client/src/components/editor/v3/V3ExportReview.tsx` | T2 | AC4 |  |
| `client/src/components/editor/v3/V3Editor.tsx` | T2 | AC3 | plan source |
| `client/src/lib/__tests__/canvasExport.watermark.spec.ts` | T3 | AC1–AC3 | new |
| `client/src/lib/__tests__/canvasExport.spec.ts` | T1 | AC1–AC2 | existing tests opt-in to 'SOLO' planTier to isolate from watermark side-effects |
| `client/src/lib/canvasState.ts` | T4 | AC1 | review fix: design thumbnails render with `{ thumbnail: true }`, never watermarked |
| `client/src/components/editor/legacy/EditorLayout.tsx` | T4 | AC3 | review fix: the legacy editor's export passes the server plan |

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

- [x] T1
- [x] T2
- [x] T3
- [x] Gate 1 passes ✅
- [x] STORY.md ACs ticked off ✅
- [ ] EPIC.md "Implementation Update" log appended ✅ (see instructions — EPIC.md not touched per setup rules)

---

## Test Is Truth

> Do not weaken, skip, or modify a failing test to make it pass. Fix the code. When an expectation changes because the contract changed, say so in a comment in the test.

---

## Anti-Patterns to Avoid in This Story

- Do NOT implement: One-off watermark removal purchase (deferred)
- Do NOT implement: Watermarking server-side renders or shared links
- Do NOT implement: Custom brand watermark

---

*Tasks created: 2026-12-09*
