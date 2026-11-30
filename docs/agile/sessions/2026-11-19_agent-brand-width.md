# Agent & Brand wide-screen spacing — 19 November 2026

User scope: remove the excess unused space beside Agent & Brand at full-screen width. No new features.

Runtime: Vite on port 5182 loads this worktree's agent-brand.css. The .ab-layout grid had max-width:980px despite a wider workspace. Removed that nested cap and set width:100%, keeping the existing 1.35:1 form/preview ratio, shared workspace gutters and mobile breakpoint.

Checkpoint: Mockups/checkpoints/agent-brand-width-2026-11-19/ (original stylesheet + SHA256 manifest).

Verification:
- Live wide-screen viewport approximately 1585×852: grid width 1305.6px, right edge aligned with workspace content at 1543.6px, no horizontal overflow. At 390px: one column, no overflow. Light screenshot saved; original dark theme and browser size restored. No profile data saved.
- Both frontend and API TypeScript checks passed using direct compiler entrypoints.
- Client units: 79 files / 956 passed, one existing skipped test.
- Agent & Brand browser suite: 7 passed.
- Backend units: 67 files / 879 passed; production-loader fixture failed to start due Windows EPERM resolving C:/Users/dinpr. Same failure reproduced when retried alone. Not changed or bypassed; full Gate 1 is limited by this environment failure. npm wrapper also hit that path permission; direct entrypoints used.
- Gate 4 not applicable: CSS-only change. Standard skill visual checks used because referenced visual-checklist.md is absent.

Evidence: Mockups/listing-workflow-v1/verification/product-cards-2026-11-19/agent-brand-wide-light.jpg

Excluded: no changes to saved records, editor, APIs, other page width constraints or existing form behaviours.
