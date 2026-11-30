# Workspace visual annotations — 18 November 2026

Follow-up to `2026-11-18_workspace-visual-alignment.md`. Same branch/worktree and authenticated-page-only scope. This revision implements the three browser comments; it adds no mockup features.

## 1. Header colour and logo

The previous pass had retained the mockup's solid navy top bar and layers icon. The user's latest direction requires the actual V3 Editor branding instead.

- Workspace and editor now share `--v3-header-bg`: `linear-gradient(110deg, #123e62, #196965)`.
- Workspace uses the same `/logo-icon-option6-light.png` asset, white filter, 28px image, 8px gap, 13px wordmark and weight 650 as V3.
- The workspace's 66px navigation frame, account actions and page links remain unchanged. The editor keeps its existing 64px frame and exact gradient values.
- Light and dark workspace headers use the same branded gradient, matching V3 in both themes.

## 2. Typography

The reference was inspected in the browser rather than inferred from the earlier design document. The previous production interpretation had enlarged supporting text; this revision follows the reference's compact scale.

| Element | Measured mockup size | Applied workspace size |
|---|---|---|
| Navigation item | 12px, weight 550; active 700 | Same |
| Navigation section label | 9px, weight 750, tracking 1.6px | Same |
| Sidebar setup guidance | 11px, line height 1.65 | Same |
| Page subtitle | 12px, line height 1.7 | Same |
| Main heading | 28px, weight 650, tracking -1px | Same; mobile remains 24px |
| Section heading | 17px | 17px |
| Standard compact button | 11px, weight 650 | 11px; existing production touch targets retained |
| Form label | 11px | 11px |

Updated the shared workspace and legacy-page style layers so Listings, Agent & Brand, Templates, Designs, Account, Usage and How it works receive the compact scale. Smaller metadata and common form/search controls were aligned with that hierarchy. V3 canvas content, artwork typography and source records were not altered.

## 3. Search consistency

Listings now uses the same existing `Input` primitive as Templates and Designs, retaining its accessible label, ref, debounce, clear action, query persistence and maximum length.

All three search fields share `.ws-search` / `.ws-search-input` styling:

- 44px height, 8px radius, 12px font and 44px left/right padding.
- Same V3 surface, border, placeholder and focus colours.
- Consistent 16px search icons and leading inset.
- A single custom clear action on Listings; no duplicate native search-cancel control.
- Listings fills its available content column rather than stopping at the previous 560px maximum. Designs keeps its existing adjacent filters.

Computed browser values confirmed a 44px Listings input with a 970px available width at the 1242px viewport, 12px type and the V3 dark teal focus colour. Browser tests compare the same appearance contract on all three destinations in both themes.

## Checkpoint

`Mockups/checkpoints/workspace-annotations-2026-11-18/manifest.json` contains SHA-256-verified copies of all ten existing files potentially changed in this revision. It preserves the preceding implementation and uncommitted work. Do not restore the whole checkpoint over later unrelated edits; compare and restore selected files only.

## Verification

- Frontend TypeScript: passed.
- Client units: 77 files passed; 917 tests passed and one existing skip.
- Combined browser regression: 55 tests passed, covering workspace, listing/Agent workflows, format dialogs and V3 approved shell behaviour.
- Final focused appearance/responsive rerun after the sidebar-guidance density adjustment: 6/6 passed; output directory `.e2e-artifacts/workspace-annotations-density`.
- Manual browser inspection compared the live mockup and V3 header, measured typography and search computed styles, and captured the revised product at 1242 × 668.
- Original dark theme preference and normal viewport restored after inspection. No live Property, Agent, Brand or design record was saved.

Evidence in `Mockups/listing-workflow-v1/verification/product-annotations-2026-11-18/`:

- `designs-dark.png`: full viewport of updated branding, navigation and Designs styling.
- `listings-dark.png`: full viewport, including the pre-existing API loading error.
- `header-nav-search-dark.png` / `header-nav-search-light.png`: explicitly cropped header/navigation/search detail, excluding unrelated content below the input.

The previously documented live listing API error and missing saved thumbnails are unchanged. These were not silently included in the visual task; data-backed states are covered by the existing mocked browser tests.

## Not added to scope

No new Home/Assistant, campaign/review features, Quick Edit/Remix, providers, imports, data models, APIs, pricing, source-field behaviour, artwork changes or public-page styling. This is a correction to branding, type scale and existing search controls only. No commit, merge or deployment.
