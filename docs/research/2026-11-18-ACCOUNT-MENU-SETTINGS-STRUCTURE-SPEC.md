---
title: "Account Menu + Settings Modal — Structure Specification (reference: claude.ai)"
type: research
date: 2026-11-18
source: "Live DOM inspection of claude.ai (desktop web, dark theme, 1536×695 viewport) via Claude in Chrome"
status: "implemented in codex/v3-listing-responsive-handoff (uncommitted, 2026-11-18) — see §10"
---

# Account Menu + Settings Modal — Structure Specification

Reference pattern captured from claude.ai on 2026-11-18. Measurements are computed styles read from
the live DOM, not estimates. Personal values (email, org ID, sessions, card, invoices) were
deliberately left out; only field names and control types are recorded.

§9 maps the pattern onto Buildographic.

---

## 1. Interaction flow

```
Sidebar footer trigger ──click──▶ Account menu (popover, opens upward)
                                     ├─ Settings  ──click──▶ Settings modal  (URL hash #settings/account)
                                     │                         └─ vertical tab click ──▶ hash changes (#settings/<slug>)
                                     ├─ Learn more ──hover──▶ submenu (opens to the right)
                                     └─ other items ─▶ route / external link / action
Keyboard: Ctrl+Shift+, opens Settings directly. Esc closes menu / modal. Close (X) top-right.
```

Key behaviours:
- **Settings is a modal, not a page.** The page underneath stays mounted (`/new` stays the path); only the
  hash changes. Deep-linkable: `/<any-path>#settings/billing` opens the modal on Billing.
- **Each tab writes its own hash**, so browser Back steps through tabs and refresh restores the tab.
- **The modal keeps the same size on every tab** (1024 × 607). Only the right pane scrolls.

---

## 2. Sidebar footer trigger

| Property | Value |
|---|---|
| Position | Pinned to the bottom of the left sidebar, full sidebar width, below the scrolling nav |
| Content | Avatar (initial in coloured circle, ~20px) · display name · plan label in muted text (`Dinesh · Pro`) · chevron-down |
| Right of trigger | Separate icon button (device/app switcher) — not part of the menu |
| Role | `button` with `aria-haspopup="menu"`, `aria-expanded` toggles |

---

## 3. Account menu (popover)

### 3.1 Container

| Property | Value |
|---|---|
| Role | `menu` (Base UI) |
| Width | **272px** (sidebar width minus 8px inset each side) |
| Position | x = 8px from sidebar edge; bottom-anchored above the trigger, opens **upward** |
| Height | Content-driven (≈285px with 9 items + 3 separators) |
| Background | `rgb(48,48,48)` — one step lighter than the sidebar |
| Radius | **12px** |
| Border | none; instead `inset 0 0 0 1px rgba(255,255,255,.04)` hairline |
| Shadow | `0 8px 24px rgba(0,0,0,.32), 0 2px 6px rgba(0,0,0,.20)` |
| Padding | 0 on container; items supply their own (inner wrapper ~4px) |
| Font | Brand sans (`anthropic-sans`, system-ui fallback) |

### 3.2 Items (top → bottom)

| # | Item | Type | Icon | Trailing | Notes |
|---|---|---|---|---|---|
| 0 | *account email* | non-interactive label (`role=presentation`) | — | — | 13px / 500, muted `rgba(255,255,255,.57)`, height 25px |
| 1 | **Settings** | menuitem → opens modal | gear | shortcut hint `Ctrl+Shift+,` (muted) | |
| 2 | **Usage** | menuitem → opens modal on Usage tab | gauge | — | shortcut into a settings tab |
| 3 | **Language** | menuitem → language picker | globe | — | |
| 4 | **Get help** | menuitem → help centre | question-circle | — | |
| 5 | **Learn more** | menuitem, `aria-haspopup="menu"` | info-circle | chevron-right | opens submenu on hover/→ |
| — | separator | `role=separator`, 1px | | | |
| 6 | **Upgrade plan** | menuitem → pricing | arrow-up-circle | — | upsell isolated in its own group |
| — | separator | | | | |
| 7 | **Get API keys** | menuitem → external console | key | external-link icon | |
| — | separator | | | | |
| 8 | **Log out** | menuitem → action | log-out | — | always last, own group |

**Item style:** height **28px**, padding `4px 10px 4px 8px`, radius **8px**, 14px / weight 435,
colour `rgba(255,255,255,.93)`, icon-to-label gap ≈10px, hover = subtle light fill (rounded, inset from
menu edge).

**Grouping rule:** identity label → everyday account actions → (sep) commercial → (sep) developer/external → (sep) destructive/session.

### 3.3 "Learn more" submenu

Opens to the right of the parent item, top-aligned with it; same container styling.

| Item | Trailing |
|---|---|
| Get apps and extensions (with icon) | — |
| — separator — | |
| About Anthropic | external-link |
| Claude Academy | — |
| Keyboard shortcuts | shortcut hint `Ctrl+/` |
| — separator — | |
| Your privacy choices | — |
| Legal | chevron-right (third-level submenu) |

---

## 4. Settings modal — shell

```
┌──────────────────────────────────────────── 1024 ───────────────────────────────────────────┐
│ Settings                                                                              [ X ] │ 45px header
├──────────────── 212 ───────────────┬──────────────────────── 810 ───────────────────────────┤
│ [🔍 Search            ]            │  pane padding 16 · content column 768                   │
│ ▣ Account   (active)               │  ## Section heading                                     │
│   Billing                          │  ┌ row ────────────────────────────────── control ┐     │
│   Usage                            │  │ Title                                          │     │
│ ───────────────                    │  │ muted description                     [switch] │     │
│   Appearance                       │  └────────────────────────────────────────────────┘     │
│   Your Claude                      │  …                                                       │
│   Capabilities                     │  (40px gap)                                              │
│   Notifications                    │  ## Next section                                         │
│   Privacy                          │                                                          │
│ ───────────────                    │                                       (pane scrolls)    │
│   Customize                        │                                                          │
│   Code                             │                                                          │
│                                    │                                                          │
│ API keys ↗          (pinned bottom)│                                                          │
└────────────────────────────────────┴──────────────────────────────────────────────────────────┘
```

| Element | Value |
|---|---|
| Dialog | `role=dialog`, modal, labelled by the "Settings" title; **1024 × 607**, top offset 16px, horizontally centred; bg `rgb(31,31,31)`; radius **16px**; hairline inset shadow + drop shadow |
| Backdrop | Dims the app; click outside closes |
| Header | "Settings" 15px / 520, left; Close icon button 28×28, radius 8, `aria-label="Close"`, top-right |
| Left nav | `<nav>`, **212px** wide, bg `rgb(25,25,25)` (darker than pane), full height below header (562px) |
| Nav search | Search field at top of nav (combobox — searches across all settings), icon-prefixed, ~32px tall |
| Right pane | 810px wide, **padding 16px**, `overflow-y:auto`; inner content column **768px** |

### 4.1 Vertical tabs

| Property | Value |
|---|---|
| Element | `<button>` (not `role=tab`); active one has `aria-current="page"` |
| Size | 179 × **32px**, 1px gap between items |
| Padding | `0 6px 0 8px`; icon + label gap **12px** |
| Text | 14px / 435, `rgba(255,255,255,.93)` |
| Active | bg `rgba(255,255,255,.15)`, radius **8px** |
| Hover | lighter fill, same radius |
| Group divider | 1px top border `hsl(0 0% 100% / .1)`, inset 12px left/right, ~24px vertical space |
| Footer link | "API keys ↗" pinned to the nav bottom, 13px muted, external |

### 4.2 Tab inventory (order + hash)

| Group | Tab | Icon | Hash slug | Notes |
|---|---|---|---|---|
| **Account & money** | Account | user | `#settings/account` | default tab |
| | Billing | credit-card | `#settings/billing` | |
| | Usage | gauge | `#settings/usage` | |
| **Preferences** | Appearance | palette | `#settings/general` | slug ≠ label (legacy name) |
| | Your Claude | persona | `#settings/personalization` | |
| | Capabilities | toolbox | `#settings/capabilities` | |
| | Notifications | bell | `#settings/notifications` | |
| | Privacy | shield | `#settings/data-privacy-controls` | |
| **Workspaces / product** | Customize | briefcase | `#customize/connectors/yours` | renders a different layout inside the same modal (sub-tabs) |
| | Code | `</>` | `#settings/claude-code` | product-specific settings |

---

## 5. Content pane — shared row grammar

Every tab is built from the same three primitives.

### 5.1 Section heading
- 15px / 580, primary text colour, no divider line.
- Sections separated by **40px** bottom margin.
- Optional action aligned right on the heading line (e.g. "Log out of all devices", "New").

### 5.2 Setting row
| Property | Value |
|---|---|
| Layout | flex, `justify-content: space-between`, label block left, control right |
| Height | ≈68px for title + one-line description (min ≈44px for title-only) |
| Padding | **12px 0** (no horizontal padding — aligned to the section heading) |
| Title | 14px / 400–435, primary colour |
| Description | 13–14px, muted (`rgba(255,255,255,.57)`), may contain inline links ("Learn more") |
| Dividers | none between rows — rhythm comes from padding only |
| Label column | takes all remaining width (≈704px); control column hugs content |

### 5.3 Control types (right-hand side)
| Control | Spec | Used for |
|---|---|---|
| **Switch** | 36 × 20, padding 2px, pill; thumb 16 × 16 white; off track `hsl(0 0% 100% / .1)`; `role=switch` + `aria-checked` | booleans — applies immediately, no Save button |
| **Dropdown** | ghost button showing current value + chevron (e.g. "System", "Narrow"), opens listbox | enumerations |
| **Text input** | filled field, right-aligned, ~224px wide, ~32px tall, radius 8 | name, branch prefix |
| **Textarea** | full-width under the row title | free-form instructions |
| **Segmented / radio group** | 2–3 options inline (text or visual thumbnails) | theme, transcript view, chart mode |
| **Secondary button** | filled neutral, 28–32px, radius 8 ("Manage", "Export data", "Update") | opens a sub-dialog or flow |
| **Destructive button** | same shape, destructive tone ("Delete account", "Cancel") | always in its own last section |
| **Copy button** | icon-only after a read-only value | IDs |
| **Table** | header row muted, rows ≈44px, per-row overflow menu / action | sessions, devices, invoices |

**Save model:** autosave per control. No global Save/Cancel footer anywhere in the modal.

---

## 6. Tab-by-tab content structure

### 6.1 Account
1. **Profile** — Profile photo (avatar; click opens menu: upload/remove; hint "PNG, JPEG, or WebP, up to 10MB") · Full name ⟨input⟩ · What should Claude call you? ⟨input⟩ · What best describes your work? ⟨dropdown⟩ · Organization ID ⟨read-only + copy⟩
2. **Where you're logged in** — heading action "Log out of all devices" · table: Device (+ "Current" badge) / Location / Signed in / Last active / ⋯ menu · "Claude in Chrome sign-ins" row with "End all"
3. **Trusted devices** — Passkey ⟨"Add a passkey"⟩ · Require trusted devices ⟨switch⟩ + Learn more
4. **Local devices** — table: Name / Platform / Last seen / Added
5. **Delete account** — explanatory text ("cancel your subscription first", link to Billing) · ⟨Delete account⟩ (destructive)

### 6.2 Billing
1. **{Plan name}** — billing period · renewal sentence · ⟨Adjust plan⟩
2. **Payment** — helper text · ⟨Add payment method⟩ · card row (brand, last 4, "Default" badge, expiry, ⟨Update⟩, ⋯) · alternate method row
3. **Invoices** — table: Date / Total / Status / Actions (Download PDF ↗)
4. **Cancellation** — Cancel plan ⟨Cancel⟩ (destructive, last)

### 6.3 Usage
1. **Contextual alert banner** at top (pace warning) with ⟨Upgrade plan⟩ and ⟨Buy usage credits · Up to 30% off⟩
2. Meters — Current session (reset time, % used) · Weekly limit (reset time, % used) — progress bars
3. **Limit resets** — Full reset (expiry) ⟨Reset for free⟩
4. **Where you use Claude** — segmented By product | By device · stacked bar chart per day + accessible data table · legend with %
5. **Your week** — segmented This week | Pace · hour-by-hour heatmap + plain-language insight sentence
6. **Usage credits** — balance · enable ⟨switch⟩ · ⟨Adjust limit⟩ · Auto-reload · "Learn more about usage limits"

### 6.4 Appearance (`#settings/general`)
1. **General** — Theme ⟨visual radio: light / dark / system thumbnails⟩ · Interface font ⟨dropdown⟩ · Response font ⟨dropdown⟩ · Transcript width ⟨dropdown⟩
2. **Accessibility** — Motion ⟨dropdown: System⟩ · Contrast ⟨dropdown: System⟩ · Popups ⟨dropdown: Auto-dismiss⟩ · Dynamic conversations ⟨switch⟩
3. **Code** — Light theme ⟨dropdown⟩ · Dark theme ⟨dropdown⟩ · Code font ⟨input⟩ · Code font size ⟨dropdown⟩

### 6.5 Your Claude (`#settings/personalization`)
1. **Instructions** — Instructions for Claude ⟨textarea with placeholder example⟩ + policy link
2. **Memory** — Search and reference chats ⟨switch⟩ · Generate memory from chats ⟨switch⟩ · Your memory ⟨Manage⟩

### 6.6 Capabilities
1. **Capabilities** — 5 feature switches (each with dependency note, e.g. "Required for …") · Design systems ⟨Manage⟩
2. **Voice** — Spoken language / Style / Speed ⟨dropdowns⟩
3. **Claude in other apps** — Claude in Chrome ⟨switch⟩
4. **Site permissions** — Default for all sites ⟨dropdown⟩
5. **Where Claude works** — Preferred browser ⟨dropdown⟩
6. **Advanced** — Connectors in new chats ⟨dropdown⟩ · Suggest connectors ⟨switch⟩ · Switch models when flagged ⟨switch⟩

### 6.7 Notifications
1. **Push notifications** — 5 switches (Finished responses, Scheduled tasks, Code session updates, Code permission requests, Dispatch messages)
2. **Email notifications** — 4 switches (Scheduled task emails, Mentions and replies, Comments on your artifacts, Artifacts shared with you)

Each row: event name + one-sentence "When …" description + switch. Pure toggle list.

### 6.8 Privacy (`#settings/data-privacy-controls`)
1. **Privacy** — intro paragraph · links Privacy Center / Privacy Policy · expandable ⟨How we protect your data⟩ ⟨How we use your data⟩
2. **Preferences** — Location metadata ⟨switch⟩ · Help improve our AI models ⟨switch⟩ (each with Learn more)
3. **Your data** — Export data ⟨Export data⟩ · Shared chats / Shared artifacts / Uploaded files / Your feedback / Memory preferences / Shared Code sessions ⟨Manage⟩ each
4. **Stored sessions** — Delete sessions stored by Anthropic ⟨Delete…⟩ (destructive, last)

### 6.9 Customize (`#customize/connectors/yours`)
Different layout inside the same modal shell:
- Horizontal sub-tabs: **Connectors · Skills · Plugins**
- Segmented control: **Yours | Discover**
- Toolbar: search ⟨input⟩ · filter ⟨dropdown⟩ · ⟨Add ▾⟩
- Card/list of items, each with a state action (⟨Connect⟩ / ⟨Reconnect⟩)
- Hash encodes sub-tab + segment: `#customize/<subtab>/<segment>`

### 6.10 Code (`#settings/claude-code`)
1. **Claude Code** — Branch prefix ⟨input⟩
2. **General** — Label sessions by status ⟨switch⟩
3. **Appearance** — Default transcript view ⟨radio: Normal | Thinking | Verbose⟩ · Code theme and font ⟨Open Appearance⟩ (cross-link to another tab) · Claude Code sign-ins ⟨Open Account⟩
4. **Pull requests** — Open automatically / Open as draft / Auto-fix ⟨switches⟩
5. **Tools Claude can use** — list
6. **Cloud environments** — heading action ⟨+ New⟩ · list with ⋯ menus

---

## 7. Design rules extracted

1. **One modal, many tabs, constant size.** No layout jump between tabs; only the right pane scrolls.
2. **Hash-routed tabs.** Deep links, Back button and refresh all work without leaving the current page.
3. **Grouped vertical nav (3 groups) with hairline dividers** — account/money → preferences → product.
4. **Single row grammar** — title + muted description left, one control right. No cards, no borders between rows.
5. **Autosave.** Switches and dropdowns commit on change; no Save footer.
6. **Destructive actions are always the last section of a tab**, behind a neutral explanatory line.
7. **Cross-links instead of duplication** — "Open Appearance", "Open Account" buttons jump to another tab.
8. **Menu shortcuts into tabs** — the account menu's "Usage" opens the modal on the Usage tab.
9. **Three surface tones** — nav `#191919` < modal/pane `#1f1f1f` < popover `#303030`. Elevation by lightness, not borders.
10. **Compact density** — 28px menu items, 32px nav items, 14px body, 15px section headings, 8px radii on interactive elements, 12–16px on containers.

---

## 8. Accessibility notes observed

- Menu: `role=menu` / `menuitem` / `separator`; submenu via `aria-haspopup="menu"`; email label is `presentation`.
- Modal: `role=dialog`, labelled, Close button has `aria-label="Close"`, Esc closes.
- Nav: buttons with `aria-current="page"` (not ARIA tabs) — simpler, and correct because each tab is a URL.
- Switches: `role=switch` + `aria-checked`.
- Charts on Usage ship a parallel data table for screen readers.

---

## 9. Mapping to Buildographic (proposal — not scoped)

Current state: the workspace top bar has an account dropdown (Account settings, Usage & plan, Sign out)
that routes to the full pages `/account` and `/usage`.

| claude.ai pattern | Buildographic equivalent |
|---|---|
| Footer trigger (avatar · name · plan) | Bottom of `WorkspaceLayout` sidebar, below "Set up once. Create again." — or keep in top bar |
| Account menu | email label · Settings · Usage & plan · Help · (sep) Upgrade plan · (sep) Log out |
| Settings modal `#settings/<tab>` | Wouter-compatible hash modal over any workspace page |
| Tabs — group 1 | **Account** (profile, sign-in methods, sessions, delete) · **Billing** (RazorPay plan, invoices, cancel) · **Usage** (monthly generations vs plan limit) |
| Tabs — group 2 | **Appearance** (theme light/dark/system) · **Notifications** (email on export/usage limit) · **Privacy** (export data, delete designs) |
| Tabs — group 3 | **Agent & brand** could become a tab *or* stay as its own sidebar page (recommend: stay — it is a core workflow, not a setting) |
| Autosave rows | fits switches/dropdowns; profile text fields still need explicit save + the existing unsaved-changes guard |

Open decisions before this becomes a story:
1. Modal vs keep full pages for `/account` and `/usage` (modal needs redirects from the old routes).
2. Trigger location — sidebar footer (claude.ai) vs top-bar avatar (current Buildographic + design.md).
3. Which existing account/usage fields move unchanged vs need new backend endpoints (notifications, sessions list, passkeys do not exist today).

---

## 10. Implementation status (2026-11-18, v3-slice worktree)

Decisions taken for the first build (the §9 open questions):

| Question | Decision |
|---|---|
| Modal vs pages | **Modal.** `#settings/<tab>[/<settingId>]` over any workspace page. `/account` → `/listings#settings/account`, `/usage` → `/listings#settings/usage`. The old Account and Usage pages and their fake screens were removed. |
| Trigger location | **Top bar** (design.md). The menu follows §3's grouping: Settings (Ctrl+Shift+, / ⌘⇧,) · Usage · Get help · Legal ▸ — Upgrade plan — Sign out. |
| Tabs | Account · Billing · Usage · Organization — Appearance · Privacy. Footer links: Plans & pricing ↗, Get help ↗. (Team was renamed Organization on 2026-11-18 and is shown on every plan.) |
| Save model | Autosave everywhere. Name saves on blur/Enter (first Escape reverts, second closes); photo saves on upload. No Save footer, so the dialog never holds unsaved work. |
| Search | Combobox at the top of the tab column. Searches labels, descriptions, keywords, section and tab names across visible tabs; ↑/↓/Enter; opening a result switches tab, scrolls to the row and highlights it. |
| History | Open = push (Back closes); switching tabs = replace; close = back() when this page opened it. Hash-only changes never trigger the unsaved-changes guard. |

What each tab is built from:

| Tab | Source |
|---|---|
| Account | New `GET`/`PATCH /users/me` (name, https photo; never returns the password hash). Password row sends the existing forgot-password email; Google-only accounts see an explanation instead. No sessions / login history / 2FA rows — BL-50, BL-51. |
| Billing | Rebuilt natively in the row layout (2026-11-18), following the old Account → Billing page: Current plan (status, price, next billing, Change/Upgrade), monthly usage, editable designs, payment history table (Date · Amount · Method · Status · Transaction ID), Need more?, Cancellation. PENDING, verify-email and cancel-at-period-end banners plus test ids carried over; display rules in `billingFormat.ts`. |
| Usage | Simplified: two credit meters, true reset date (1st of next month, matching the server's calendar-month counter), last 6 months, export. No model names or AI cost on screen. The **export file** still carries `aiModel`/`costUsd` — see the usage study §5. |
| Organization | Name, plan, seats meter; member list with a "You" tag (you can't remove yourself); add an existing account by email; remove with confirmation. One-seat plans see the limit and Compare plans instead of Add. |
| Appearance | Theme only (light / dark / system). |
| Privacy | Policy links (new tab), "Open Usage" cross-link to the export row, and a deletion-request email. |

Code: `client/src/features/settings/` (registry, route hook, dialog, panes, `settings.css`), `api/src/modules/users/` (`/users/me`).
Tests: `npm run test:module -- settings` — unit (`client/src/features/settings/__tests__`, `api/tests/users/`) and E2E (`e2e/settings/`).

Not done: the Settings dialog is only mounted in the workspace shell (not inside the V3 editor); the full-stack `e2e/platform/` design specs still visit `/account` and `/usage` as pages and need updating against a running stack.

Usage study and credits proposal: [2026-11-18-USAGE-PAGE-STUDY-AND-CREDITS-MAPPING.md](2026-11-18-USAGE-PAGE-STUDY-AND-CREDITS-MAPPING.md).
