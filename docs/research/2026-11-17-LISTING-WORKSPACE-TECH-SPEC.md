# Technical Specification: Buildographic Listing Workspace (rev 2)

- **Date:** 2026-11-17
- **Branch:** `codex/v3-listing-responsive-handoff` (worktree `.codex-worktrees/v3-slice`)
- **Supersedes:** rev 1 (pasted spec, same date)
- **Reference UI:** `Mockups/listing-workflow-v1/index.html` (workspace), `Mockups/listing-workflow-v1/editor.html` (V3 design language)

## What changed from rev 1

| # | Change | Reason |
|---|---|---|
| 1 | New **Slice 0: shared V3 design tokens**. Existing pages (Templates, My designs, Account, Usage) keep their routes but adopt V3 colours, typography and component styling. | Product decision 2026-11-17. V3 tokens are currently scoped to `.v3-editor` only (`client/src/components/editor/v3/v3-editor.css:1`), so no other page can use them. |
| 2 | Navigation order is **Home · Listings · Templates · Designs · Agent & brand · How it works**. "Template studio" is removed. | Product decision 2026-11-17. A separate "Template studio" entry would duplicate Templates. |
| 3 | **Legacy editor retired.** Every `/editor` URL opens V3. Already implemented on this branch (see §6). | Product decision 2026-11-17. |
| 4 | Property-linked designs use the existing indexed `Infographic.propertyId` column, written on save. The spec no longer matches a JSON path. | Designs are stored at `Infographic.propertyData.canvasDesign.canvasData`; the JSON-path query in rev 1 was wrong. A JSON-path query would also load full canvas payloads. |
| 5 | The unsaved-work guard is its own story, with explicit coverage. | Wouter has no navigation blocker; the guard must be built. |
| 6 | Extraction review must be pulled out of the editor before New property can reuse it. | The review screen (`949c6f7`) is inside the V3 editor and its CSS scope. |
| 7 | When signed in, `/` redirects to `/listings` (or `/workspace` once Home ships), not `/templates`. | The workspace is now the primary entry point. |

---

## 1. Summary and boundary

Build the workspace in the reference mockup as authenticated product pages. They connect to the V3 editor (now the only editor) and to the saved Property and Listing Profile services that already exist.

**In scope**
- Workspace shell: left navigation, top bar and account menu.
- Shared V3 design tokens applied to the workspace **and** to existing authenticated pages.
- Listing library, listing details, property editing and photographs.
- One saved Agent & Brand profile per authenticated user.
- Opening a property, a template or a saved design in V3.

**Out of scope:** AI Assistant Home (separate workstream; only the nav slot is added here), campaign generation, approval queues, scheduling, publishing, MLS/RERA retrieval, multi-agent profiles per organization, and Prisma migrations.

Use the existing stack: React, Wouter, React Query, Zustand, Tailwind, shadcn/Radix, NestJS and Prisma.

```text
Saved Property ───────────┐
                         ├── Select template ──> V3 Design ──> Save as Design
Saved Agent & Brand ──────┘                          │
                                                   └── Apply reviewed source changes

Save as Template = reusable layout and field links.
Save as Design   = this marketing asset and its applied content.
Saving a Property or Agent & Brand profile never rewrites existing designs.
```

---

## 2. Slice 0 — Shared V3 design system

**Problem:** every V3 token (`--v3-surface`, `--v3-ink`, `--v3-accent`, …) and its shadcn HSL overrides (`--background`, `--primary`, …) is declared on `.v3-editor`. That selector also carries editor-only layout: `position:fixed; inset:0; min-width:1024px; font-size:13px`.

**Required changes**

1. Move the colour and typography tokens (light and dark) into `client/src/styles/v3-tokens.css`, under a `.v3-theme` class and a `.v3-theme[data-theme=dark]` variant (or the theme provider's dark class, whichever the provider sets).
2. `.v3-editor` keeps only its layout rules and also carries `v3-theme`. **Editor visuals must not change.** Verify with before/after screenshots of the editor in light and dark.
3. Map the V3 tokens onto the shadcn HSL variables inside `.v3-theme`, so shadcn components (Button, Card, Input, Dialog, DropdownMenu) automatically take V3 colours.
4. Typography: Inter / system UI stack, as used in V3. Page base size is 14px. Editor chrome stays at 13px.
5. Apply `v3-theme` to the workspace shell, which wraps **every authenticated non-editor page**:

| Page | Route (unchanged) | Treatment |
|---|---|---|
| Templates | `/templates` | Inside the workspace shell; restyled with V3 tokens. |
| My designs | `/my-designs` | Inside the workspace shell; labelled **Designs** in the nav. |
| Account | `/account` | Inside the shell, reached from the account dropdown (not the left nav). |
| Usage & plan | `/usage` | Inside the shell, reached from the account dropdown. It currently has no shared header at all. |
| Pricing, auth, legal, landing | unchanged | Not in the shell; out of scope. |

6. Retire `AppHeader` for authenticated pages once the shell renders them. Keep `EmailVerificationBanner`, rendered inside the shell's main column.
7. Restyling is limited to tokens, spacing, typography and card/button treatment. **No behaviour changes** to Account, Usage, Templates or My designs in this slice.

**Acceptance:** editor screenshots are pixel-equivalent before and after; all five pages render in V3 colours in light and dark; no page has horizontal scroll at 390px.

---

## 3. Workspace shell, navigation and account menu

### Layout

| Region | Specification |
|---|---|
| Top bar | 66px high; navy background; Buildographic logo on the left; workspace label separated by a subtle divider. |
| Left navigation | 210px wide on desktop, below the top bar; white surface (V3 `--v3-surface`), subtle right border, scrolls independently. |
| Main content | V3 `--v3-workspace` background; 32px padding on desktop; `min-width: 0`. |
| Navigation items | Lucide icon plus label; at least 44px tall; active item uses the V3 accent tint and stronger text. |

Remove prototype-only content: sample identities, Reset demo, the Mini editor reference, and sample badges.

### Navigation (final order)

| # | Item | Route | First-release behaviour |
|---|---|---|---|
| 1 | Home | `/workspace` | Placeholder for Assistant Home. Until that ships, redirect to `/listings`. |
| 2 | Listings | `/listings` | Property library. Also active on `/listings/new` and `/listings/:propertyId`. |
| 3 | Templates | `/templates` | Existing page, restyled. Opens templates in V3. |
| 4 | Designs | `/my-designs` | Existing page, restyled. Opens designs in V3. |
| 5 | Agent & brand | `/agent-brand` | Saved marketing identity. |
| 6 | How it works | `/workspace/how-it-works` | Short explanation of Property → Template → Design and of explicitly applying updates. |

Review queue and Campaigns stay hidden until those workflows exist.

- Register `/listings/new` before `/listings/:propertyId`.
- When signed in, `/` redirects to `/listings` (`client/src/App.tsx`, `HomeRoute`).
- Use Wouter links with real URLs. Refresh, bookmarks and browser Back must all work.

### Account menu (top right)

- Show the authenticated user's avatar or initials and account name. Show the organization name only when the API returns it.
- **Never** use the marketing Agent portrait as the account avatar.
- The theme toggle uses the existing `ThemeProvider` (`client/src/lib/theme-provider.tsx`).
- Dropdown items: Account settings (`/account`), Usage & plan (`/usage`), Sign out. Designs is already in the left nav, so it does not repeat here.
- Radix DropdownMenu provides keyboard navigation, Escape to close, focus return and `aria-expanded`.

### Responsive behaviour

- **≥1024px:** full navigation.
- **768–1023px:** icon-only navigation with accessible labels and tooltips.
- **<768px:** navigation becomes a modal drawer (Radix Dialog/Sheet) opened from the top bar.
- Validate at 1242 × 668 and at 390px width. No horizontal page scroll.

---

## 4. Unsaved-work guard (own story)

Wouter cannot block navigation. Build a small guard in `client/src/lib/workspaceNavigationGuard.ts` that mirrors the existing `client/src/lib/v3NavigationGuard.ts` pattern (reuse it if it generalises cleanly).

| Trigger | Coverage in this release |
|---|---|
| Workspace nav links, account-menu links, in-page links | Intercept the click; show a Save / Discard / Stay dialog. |
| Sign out | Same dialog before calling `logout()`. |
| Tab close or reload | `beforeunload` (the browser's own prompt). |
| Browser Back/Forward | Intercept `popstate`, re-push the current URL, then show the dialog. Reuse the v3NavigationGuard approach if it already does this. |

A form registers itself as dirty with the guard and unregisters when it saves, cancels or unmounts.

---

## 5. Listings

### Library (`/listings`)

- Heading, supporting text, a New property action and property cards, as in the mockup.
- Search by name, address or property ID. Leading search icon, clear button, 300ms debounce, and the term kept in the URL (`?q=`).
- Each card shows cover photo, status, name, address, formatted price and photo count. Show a saved-design count only if the backend returns one; never show fixture counts.
- Missing photo: a labelled neutral placeholder.
- States: skeleton cards while loading; Retry on error; empty library offers New property; empty search offers Clear search.
- Returning to the library keeps the search term and scroll position.

### New property (`/listings/new`)

Two ways in: **Paste text** and **Enter manually**.

**Prerequisite task:** move the extraction review screen (commit `949c6f7`, currently inside the V3 editor) into a shared component (`client/src/components/listing/ExtractionReview.tsx`) styled with `v3-theme` tokens. The V3 editor then uses the shared component. No behaviour change.

Paste-text flow:
1. Paste a seller or WhatsApp message. "Use example" fills a labelled sample message without creating a record.
2. "Extract & review" lists the detected facts with their evidence, unresolved values and selectable changes.
3. Ambiguous facts need review; missing facts stay empty. Extracted Agent details are suggestions only and never overwrite the saved profile.
4. The user reviews the form, then explicitly creates the Property.

New properties start with the user's saved Agent & Brand profile, if one exists. MLS, RERA and other external IDs must not appear as working retrieval services.

### Listing detail (`/listings/:propertyId`)

- **Summary cards:** property (cover, address, status, price, beds, baths, area), Agent (from this Property's saved record), Brand (logo, name, accent).
- **Actions:** Back to listings, Edit property, Create design.
- **Tabs:**

| Tab | Behaviour |
|---|---|
| Marketing assets | The user's saved designs linked to this Property (§7.2): thumbnail, title, updated date, "Open in V3". When empty, offer Create design. |
| Property details | Structured, editable property information. |
| Photos | Gallery, ordering, upload and removal. |

Do not include simulated Prepare assets, Approve drafts, campaign events or pack rebuilding.

### Property form

Reuse V3 form controls and the validation in `shared/listingWorkflow.ts`.

| Group | Fields |
|---|---|
| Listing identity | Listing name, marketing headline, address, description, property type, country. |
| Price and intent | Sale/rent, currency, amount, rental period (rent only). |
| Specifications | Bedrooms, bathrooms, area, area unit. |
| Marketing details | Status, feature list. |

- Every text field shows a character counter. Recommended display lengths: headline 105, address 85, Agent name 40, phone 28, agency 45, tagline/CTA 28, licence 75. These are guidance; the storage limits (2,000 ordinary, 20,000 description) stay authoritative.
- Store the amount as the existing decimal string or `null`; format it with the shared currency utilities.
- Save sends `PUT /properties/:id` with `expectedVersion`. A 409 offers **Reload latest** or **Keep editing**; it never retries automatically.
- Failed saves keep the entered values. Successful saves update the cached summaries.

### Photographs

- Use the existing `POST /api/v1/media` (R2) upload. Accept JPEG, PNG, WebP, GIF and AVIF; 10MB per file; at most 8 photos; store HTTPS URLs only (no base64).
- Show progress, failure with retry, previews and removal. Reorder with Move up/down buttons as well as pointer drag.
- Removing a photo removes only the Property's reference to it; the stored file is not deleted. Photo edits need Save; Cancel restores the saved state.
- Photo order controls the gallery only. It does **not** change which image a canvas uses.

---

## 6. Legacy editor retirement (implemented 2026-11-17)

**Done on this branch (uncommitted):**
- `client/src/lib/v3EditorUrl.ts`: added `buildV3EditorUrl(params)` and `legacyEditorRedirect(search)`.
- `client/src/App.tsx`:
  - `EditorInner` replace-redirects any `/editor` URL without `editor=v3` to V3, keeping `designId`, `templateId`, `width` and `height`.
  - The Templates and My Designs wrappers navigate straight to V3 URLs. A blank canvas now passes `width`/`height`.
- **Escape hatch:** `/editor?editor=legacy&…` still opens `EditorLayout`. It is temporary, for saved designs that V3's canvas validation (`useV3DesignSession.validateCanvas`) rejects.
- Unit tests were added to `client/src/lib/__tests__/v3EditorUrl.spec.ts` (13/13 pass); `npm run check` is clean.

**Follow-up tasks (not done):**
1. **E2E suite:** 44 `e2e/` specs navigate to `/editor`. Specs that test legacy-editor UI now land in V3. Move each one to `editor=legacy`, rewrite it for V3, or delete it. Don't skip them silently.
2. **Old saved designs:** run a one-off read-only script that runs V3's `validateCanvas` over all `canvas-editor` rows in the dev DB and reports failures. V3 must show a clear "can't open this design" message with a link to the legacy escape hatch, never a blank canvas.
3. **Removing the escape hatch:** delete `EditorLayout` and its legacy-only components once (2) shows zero failures and the AI generation features have moved to V3. Record that decision in an ADR.

---

## 7. Data contracts and APIs

### 7.1 Existing APIs to reuse

| API | Purpose |
|---|---|
| `GET /api/v1/properties/:id` | Fetch a Property in the user's organization. |
| `POST /api/v1/properties` | Create from `{record}`. |
| `PUT /api/v1/properties/:id` | Update with `{record, expectedVersion}` (expectedVersion ≥ 1). |
| `GET /api/v1/listing-profiles` | The user's Agent & Brand profile (version `0` if none has been saved). |
| `PUT /api/v1/listing-profiles` | Save `{record:{agent,brand}, expectedVersion}`. |
| `POST /api/v1/media` | Durable image upload. |
| Designs APIs | Save and open V3 designs. |

### 7.2 New endpoints (additive)

**`GET /api/v1/properties/library?search=&cursor=&limit=`** — register it before `:id`.
- Returns `{ items: SavedPropertySummary[]; nextCursor: string | null }`.
- Default limit 24, maximum 50; search up to 200 characters, matched against the `id`, `name` and `address` columns.
- Ordered by `(updatedAt desc, id desc)`; the cursor encodes that pair.
- Summaries are built server-side from `record` (or `legacyListing()` for legacy rows): id, version, name, address, price fields, status, specs, `coverUrl` (first photo that passes `isListingMedia`), `photoCount` and `updatedAt`. Do not return the full gallery or the record.
- Keep the existing `GET /properties` (array, 50-row cap) unchanged for V3.

**`GET /api/v1/properties/:id/designs?cursor=&limit=`**
- Check the Property belongs to the user's organization (404 otherwise).
- Query `prisma.infographic.findMany({ where: { userId, aiModel: 'canvas-editor', propertyId: id } })` with cursor pagination.
- Return id, title, thumbnail, createdAt and updatedAt. Never return canvasData.

**Design save change (`DesignsService` create/update):** set `Infographic.propertyId` from `canvasData.v3Listing.appliedListingId`. Use the **applied** ID, not the pending `selectedListingId`. Set it only if that Property belongs to the user's organization; otherwise set `null`. Clear it when the applied ID is removed. Saved designs that predate this change have no link until they are saved again. Optionally backfill with a one-off script; do not add a migration.

### 7.3 Client types

- Add `SavedPropertySummary` and a `Paginated<T>` type.
- Add an optional `propertyId` to `V3EditorParams`, to `parseV3EditorParams` and to `buildV3EditorUrl`, with precedence `designId > templateId > canvasSize` and `propertyId` carried alongside `templateId` or `canvasSize`, but ignored when `designId` is present.
- Keep `ListingRecord`, `SavedProperty` and `ListingProfile` compatible.

### 7.4 State and security

- React Query owns server data and local state owns unsaved drafts. Query keys include the user ID; clear the caches on logout.
- No mockup localStorage data is used as production data.
- Every endpoint requires JWT and enforces organization and user ownership. "Not found" and "not yours" return the same 404.
- Never log listing text, contact details or uploaded content.

---

## 8. Agent & Brand (`/agent-brand`)

Two-column layout on desktop: editable sections on the left, a live preview on the right.

| Section | Fields |
|---|---|
| Agent | Portrait (upload/replace/remove), name, agency, phone, email, licence/disclosure. |
| Brand | Logo (upload/replace/remove), brand name, tagline, accent colour (picker plus HEX). |
| Preview | Draft portrait, contact details, logo and accent; neutral placeholders when missing. |
| Footer | Save Agent & Brand and Cancel, with saving, success and error states. |

- One page-level draft, saved atomically through `PUT /listing-profiles`. A 409 offers Reload or Keep editing.
- Helper text: "Used when starting new listings. Existing listings and designs keep their saved content."
- An existing Property's identity changes only through its own **Use saved Agent & Brand** action followed by Property Save. Changing the artwork is a further, separate V3 Apply.
- This page never changes account credentials, the account avatar or organization branding.

---

## 9. V3 handoff

```text
/editor?editor=v3&propertyId=<id>
/editor?editor=v3&templateId=<id>&propertyId=<id>
/editor?editor=v3&designId=<id>          (propertyId ignored if present)
```

- **Create design** (listing detail) opens the existing `FormatPickerDialog`, then navigates with `buildV3EditorUrl({ templateId | canvasSize, propertyId })`.
- V3 sets up the canvas or template session first, then fetches the Property and stages it through `useV3ListingWorkflow` (`selectedListingId`, pending record). The Listing panel opens. Artwork changes only on **Apply to design**.
- `designId` wins: a saved design restores its own canvas and listing snapshot.
- Keep the existing mapping, custom values, missing-source handling, Undo and Apply.
- **Back to listing:** if `propertyId` (or the design's `appliedListingId`) is present, the editor's back action goes to `/listings/:id` via the existing V3 navigation guard. Otherwise it goes to `/my-designs`.
- No hardcoded hosts; all navigation is same-origin.

---

## 10. Implementation sequence

Each slice becomes one story under EPIC-PROP-01 (create it with `/new-story`) and is one reviewable commit series.

| Slice | Story scope | Depends on |
|---|---|---|
| 0 | Shared V3 tokens; editor unchanged; Templates, My designs, Account and Usage restyled | — |
| 1 | Workspace shell, nav, account menu, responsive drawer, `/` → `/listings` | 0 |
| 1b | Unsaved-work guard (§4) | 1 |
| 2a | Move extraction review into a shared component | 0 |
| 2b | Library endpoint, library page, New property, property form, photos | 1, 2a |
| 3 | Agent & Brand page and the explicit "Use saved Agent & Brand" action | 1 |
| 4 | `propertyId` handoff, writing `Infographic.propertyId` on save, the designs-by-property endpoint, Marketing assets tab | 2b |
| 5 | Legacy-retirement follow-ups (§6, tasks 1–2) | — (can run in parallel) |

**Before each slice:** record the branch and commit, and commit or checkpoint the existing uncommitted mockup changes (`Mockups/listing-workflow-v1/app.js`, `index.html`) without reverting them.

## 11. Acceptance evidence

- Deep links, refresh, active nav state and browser Back work on every workspace route.
- Every `/editor` URL without `editor=v3` lands in V3 with its parameters kept; `editor=legacy` still works.
- Editor before/after screenshots match after Slice 0; Templates, Designs, Account and Usage render with V3 tokens in light and dark.
- The account identity stays separate from the marketing Agent identity.
- Property create, paste review, sample message, Save/Cancel and 409 recovery all work.
- Search and pagination reach records beyond the old 50-row limit.
- Upload rejection, retry, the 8-photo limit, ordering and removal all work.
- Agent & Brand saves survive a reload; cancelled changes don't persist; profile edits leave existing Properties and designs unchanged.
- V3 receives the right pending Property; Apply updates the artwork only when the user applies it; saved designs restore their own snapshots.
- Designs appear under their **applied** Property only, scoped to the owning user.
- Empty, loading, missing-media, expired-session and network-error states are all usable.
- Keyboard navigation, dialog focus, labels, counters, contrast and 200% zoom all work.
- Desktop at 1242 × 668 and mobile at 390px are verified with screenshots.
- `npm run check`, the relevant unit/API tests and focused Playwright specs (with `PLAYWRIGHT_BASE_URL` set explicitly to localhost) all pass; unrelated baseline failures are reported separately.

---

## 12. Implementation status (2026-11-17, branch `codex/v3-listing-responsive-handoff`, uncommitted)

| Slice | Status | Where |
|---|---|---|
| 0 Shared V3 tokens | Done | `client/src/styles/v3-tokens.css`; `v3-editor.css` keeps layout only; legacy pages map `--page-bg`, `--card-bg`, shadcn vars inside `.v3-theme` |
| 1 Shell, nav, account menu, drawer, `/` → `/listings` | Done | `client/src/features/workspace/`; `App.tsx` renders one persistent `WorkspaceSection` for workspace paths |
| 1b Unsaved-work guard | Done | `features/workspace/unsavedChanges.tsx` on the app-wide history guard; `v3NavigationGuard` `confirm(destination)` now receives the destination URL |
| 2a Move extraction review | **Changed** | Not moved. The workspace uses the shared pure logic (`reviewListingText`, `applyReviewedFacts`) with its own `TextReview` component; the V3 panel is untouched |
| 2b Library, New property, form, photos | Done | `features/listings/`; API `GET /properties/library` |
| 3 Agent & Brand + "Use saved Agent & Brand" | Done | `features/agent-brand/`; action on the listing detail Agent card |
| 4 Handoff, design link, designs endpoint, assets tab | Done | `V3Editor` stages `propertyId` after the session settles; `DesignsService` writes `Infographic.propertyId` from the applied listing; `GET /properties/:id/designs` |
| 5 Legacy follow-ups | Partly | E2E reorganised by module with a legacy fixture (`e2e/fixtures/legacy-editor.ts`); old-design validation script not written |

**Known gaps**
- Designs saved before this change have no `propertyId` until they are saved again (no backfill script yet).
- Full-stack suites (`editor-legacy/`, `ai-generation/`, `templates/`, `designs/`, `payments/`, `auth/`, `platform/`) were moved and switched to the legacy fixture but **not re-run** here: they need the local stack, test credentials and, for AI specs, paid API calls.
- Restyling of Templates / My designs / Account / Usage is token-level only (colours, fonts, surfaces); their layouts are unchanged.

**Tests:** see `e2e/README.md`. Per-module runner: `npm run test:module -- <module>`; changed modules: `npm run test:changed`.

**2026-11-18 — UI aligned to `Mockups/listing-workflow-v1/design.md`.** Workspace palette (`.ws-tokens`: ink `#21394b`, background `#f5f7f9`, teal `#087e78`, borders `#e4eaef`, mockup dark theme) replaces the editor palette inside the shell; the editor keeps `v3-tokens.css`. Shell: brand mark, "Your listing workspace", WORKSPACE / CONFIGURE ONCE groups, setup note. Pages use `PageHeading` (breadcrumb → eyebrow → title → description, actions right). Listing workspace gains the three summary cards, the pipeline strip (honest steps: Property & photos → Agent & brand → Template → You review), tab counts, asset preview stages, panel-headed forms and the dashed upload zone. Agent & Brand and How it works follow the mockup layouts. Features and behaviour unchanged.
