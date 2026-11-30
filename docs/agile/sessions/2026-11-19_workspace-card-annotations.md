# Workspace card annotation fixes — 19 November 2026

Scope: the five user annotations on the existing authenticated product at port 5182. Visual fixes only, preserving the current V3 editor, records and API behaviour.

## Changes

1. Listing marketing-assets empty state: centred icon, heading, copy and normal 40px Create design button. Restricted the 32px empty-state icon rule to the direct child so it no longer enlarges the plus icon inside buttons.
2. Agent and Brand summary cards: information above, link actions below, aligned through flex card footers. Kept the existing saved-identity action and semantics.
3. Removed the duplicate Legal submenu from the account menu. All four policy links remain under Settings → Privacy.
4. Template cards: My Template, Premium and category labels now occupy a separate wrapping metadata row below the thumbnail. Names wrap below the labels. Preview and Use Template actions remain intact.
5. Design cards: Saved badge below the thumbnail, separate title and action controls; full artwork contained in the preview instead of cropped. Shared neutral Preview unavailable fallback for missing or failed gallery images. No replacement imagery and no saved thumbnail data changes.

## Runtime and rollback

Live Vite style identifiers confirmed this checkout is the source served on port 5182. Inspected actual image failures (naturalWidth 0), listing card footers, 40px button and 16px button icon after HMR.

Pre-edit copies and SHA256 manifest: `Mockups/checkpoints/workspace-card-annotations-2026-11-19/`. Restore only the individual desired file after comparing later changes; do not overwrite subsequent work wholesale. New component `GalleryThumbnail.tsx` and focused browser spec were added after this checkpoint.

## Verification

- Frontend TypeScript and API TypeScript: passed.
- Full backend and client unit suites: passed; client 79 files, 956 passed, one existing skipped test.
- Existing workspace, Listings and Settings browser suites: 57 passed.
- Four focused browser cases: passed. Cover both themes, 1242px and 390px galleries, good and failed thumbnails, separate badge placement, no horizontal overflow, card footer placement and Create design format dialog.
- Manual live review: dark Templates and Designs, light Designs, listing cards and empty-state geometry, account menu without Legal. Restored original dark theme.
- Gate 4 not applicable: no backend, database or API changes. Referenced visual-checklist.md is absent in this checkout; used the skill's standard light/dark, control, dialog and responsive checks instead.

Evidence: `Mockups/listing-workflow-v1/verification/product-cards-2026-11-19/`.

## Excluded

No new mockup features, API changes, regeneration of missing stored thumbnails, editor behaviour changes, publishing, deployment, or changes to public legal pages. Existing broken thumbnail URLs are represented honestly with a placeholder.
