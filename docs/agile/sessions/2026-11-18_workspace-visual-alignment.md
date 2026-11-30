# Authenticated workspace visual alignment — 18 November 2026

Latest follow-up: `2026-11-18_workspace-visual-annotations.md` replaces the retained solid navy/layers workspace branding with the actual V3 gradient/logo, applies the reference's compact typography, and unifies Listings/Templates/Designs search styling. Read that follow-up for the latest appearance contract.

Branch: `codex/v3-listing-responsive-handoff`, existing `v3-slice` worktree.

## Confirmed scope

The user confirmed the enumerated authenticated-page scope before implementation. This is a visual and interaction polish pass over existing functionality, not adoption of additional mockup features. Public marketing, pricing, authentication and legal pages are excluded.

Sources: `Mockups/listing-workflow-v1/design.md`, current mockup workspace CSS and the existing V3 editor palette. The outer workspace retains the mockup's navy header, softer light page background and card structure. Controls, ink, borders, focus, selection and dark surfaces now reuse V3 tokens instead of defining a second competing palette.

## Enumeration and disposition

| Area | Disposition | Changes / reason |
|---|---|---|
| Header, sidebar, account menu | Aligned | Preserved layout/navigation; common V3 tokens and portalled-menu appearance; account identity unchanged. |
| Listing library/detail/intake/forms | Aligned through shared styles | Existing card/form/pipeline/photo layouts already follow the approved structure; no functional rewrite or new intake source. |
| Agent & Brand | Aligned through shared styles | Existing form/preview layout retained; inherited palette, controls, text and surfaces aligned. |
| Templates | Aligned | Removed duplicate inner page gutters; consistent heading/card/button styles; reusable template badge colours. |
| Designs | Aligned | Removed duplicate inner gutters; common control/card/heading styles; existing filtering and sorting retained. |
| Account and its existing sections | Aligned | Shared typography and opaque card surfaces replace legacy glass styling inside the shell. Existing account functions and semantic chart colours retained. |
| Usage | Aligned | Removed nested page gutters and secondary glass header treatment; common heading, cards and buttons. |
| How it works | Aligned through shared styles | Existing workflow content/layout retained. |
| New Design / New Template format picker | Aligned | Teal category/selection states, smaller frame radius, compact typography, consistent borders; horizontal category strip and wrapping custom dimensions on mobile. |
| Portalled dialogs, menus, selects and previews | Fixed | Inherit the active product palette instead of old global blue tokens; public pages release the product theme on unmount. |
| V3 editor artwork and layout | Preserved | Existing palette remains the reference. Added portal-host theme only; no canvas/store/export/save semantics changed. |
| Public pages and new mockup features | Excluded | Explicitly outside confirmed scope. |

## Runtime findings

The actual format dialog was rendered outside `.ws-root` by Radix. The workspace had teal variables, but the dialog inherited the old global blue primary colour, different foreground and 16px base text. This was confirmed using computed browser styles before edits.

`useProductSurfaceTheme` now scopes shared product tokens to the body portal host while the authenticated workspace or V3 editor is mounted. It follows light/dark changes and restores the previous attribute on exit. No public-root token block was changed. Menus/listboxes use exact surface values rather than slightly rounded HSL equivalents.

The format picker is controlled by external page buttons rather than a Radix Trigger. Browser testing exposed missing focus return after Escape. It now captures its opener and returns focus when that element still exists. Choosing a format still immediately opens the existing editor flow; no second step was added.

Shared layout styling is in `client/src/styles/product-surfaces.css`; canonical palette aliases remain in `client/src/styles/v3-tokens.css`. Page wrappers were adjusted only to remove duplicate gutters. Existing artwork thumbnails, format taxonomy, pricing, source values, field limits and workflow logic were not rewritten.

## Checkpoint and recovery

Before editing, 11 potentially affected files were copied and SHA-256 verified under:

`Mockups/checkpoints/workspace-visual-2026-11-18/`

`manifest.json` records the source paths and hashes, including the pre-existing uncommitted implementation. It is not a checkpoint of a clean Git tree. Restore only explicitly selected files after comparing subsequent edits; do not reset the branch or overwrite other work.

New files for this pass: product theme hook, product-surface stylesheet, hook lifecycle tests, workspace appearance browser tests, this report and screenshot evidence. A rollback must account for these additions as well as the checkpointed files.

## Verification

| Gate | Result |
|---|---|
| Type checking | `npm run check` passed (frontend and NestJS); frontend TypeScript checked again after focus handling. |
| Backend unit tests | Backend phase of `npm run test:unit` passed. No backend source was changed by this visual pass. |
| Client unit tests | Final run: 77 files passed; 917 tests passed, one existing skip. Includes three portal-theme lifecycle tests. |
| Workspace/listing/Agent browser regression | Final combined run: 39/39 passed. Includes Save/Cancel, uploads, source identity, search, pagination, guards, format handoff and new appearance checks. |
| V3 shell/save regression | Final run: 35/35 passed, including light/dark and responsive save dialogs, copy/template save, navigation and late-response protection. |
| Interactive visual inspection | Live preview: workspace shell, Templates, Account, Agent & Brand, Usage, How it works, format picker in light/dark, mobile custom dimensions, and actual V3 palette. |
| Backend integration gate | Not applicable to this pass: no API/schema/business-logic edits. Existing health endpoint returned 200 with database connected. |

The initial added lifecycle test needed the repository's explicit React import for JSX. The initial appearance assertions incorrectly assumed a first-time user had a remembered selected format; the corrected contract checks the active category. A real focus-return defect was fixed rather than removing the focus assertion. Final browser runs above were performed after these corrections.

The host's `npx`/`npm` entrypoints intermittently failed with an EPERM path-resolution error. Final client and browser runs used the same installed tools through their direct local entrypoints, without changing dependencies or weakening tests.

Live listing-library inspection encountered an already-running API with an older route table; controlled API fixtures cover library/detail in the browser regressions. Restarting the existing preview API was denied by the operating system. The additional attempted API process could not bind the occupied port and was stopped; the original service was left intact. This is not a production API fix or a claim of live listing persistence verification.

Browser regressions use mocked APIs, not a production database or AI service. No live property/profile was saved, no recovery draft discarded, no design exported and no deployment performed during manual verification.

### Visual evidence

- `Mockups/listing-workflow-v1/verification/product-visual-2026-11-18/format-picker-light.png`
- `Mockups/listing-workflow-v1/verification/product-visual-2026-11-18/format-picker-dark.png`
- `Mockups/listing-workflow-v1/verification/product-visual-2026-11-18/format-picker-mobile.png`

The browser viewport was reset after mobile checks, and the user's original dark preference was restored.

## Not added to scope

1. Assistant Home/chat execution, tools, conversation persistence or the superseded capability catalogue.
2. Campaign pack generation, lifecycle automation, Review queue, approvals, publishing, scheduling or share-kit services.
3. Quick Edit, Remix, generative image/portrait editing, OCR, flat-poster extraction or new model integrations.
4. MLS/RERA/provider lookup, additional intake sources or external Brand import.
5. Multiple team Agents or Brand kits, new permissions, API contracts, database models or pricing/credit rules.
6. Missing mockup actions/features, new template formats or format-selection stages.
7. Changes to property facts, Agent/Brand records, template artwork, crop/layout geometry, source bindings or existing save/apply/undo/export logic.
8. Public marketing, pricing, authentication and legal-page redesign.
9. Repairing existing missing saved-design thumbnails, old local preview API startup/permissions, or unrelated work already present on the branch.

No merge, push, deployment or story closeout is included.
