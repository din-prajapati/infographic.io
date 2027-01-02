---

title: EPIC-EDIT-04 — V3 Editor Simplification

type: epic

tags: [orion, epic, edit, phase-1.5]

updated: 2026-12-07

---

# EPIC-EDIT-04 — V3 Editor Simplification

> **Phase:** Phase 1.5 — Property Foundation & V3 Editor

> **Status:** 🟡 **64/68 stories Done** (2026-12-30: M-EDIT-18 ✅, 9 stories, [#138](https://github.com/din-prajapati/infographic.io/pull/138); open: US-EDIT-026 and M-EDIT-17 US-EDIT-077 to 079). Milestones: M-EDIT-03, 06, 07, 09, 11 ✅ (PR #91, 2026-11-30) · M-EDIT-08 merged (PR #110, 2026-12-03), owner staging demo pending · M-EDIT-12 ✅ (PR #114, 2026-12-05). Remaining: US-EDIT-026 (M-EDIT-10 extraction review, not started); M-EDIT-13 Generate a background planned 2026-12-14 (US-EDIT-062, 063, 051 re-scoped; BL-66); M-EDIT-15 AI design without a photo planned 2026-12-15 (US-EDIT-065–072, ADR-007). On staging; production promotion pending (BL-57).

> **Owner:** Dinesh

> **Decision:** [ADR-003](../../../decisions/ADR-003-phase-1-close-and-phase-1.5.md) · **Approved visual source:** [V3 editor design bundle](../../../../../Mockups/approved-v3-editor/README.md), saved 2026-10-31. Earlier untracked V3 mockups are historical references.

---

## Goal

**Outcome:** The editor shows that the listing facts are connected: the agent sees which fact each text shows and can detach or

reconnect it, the Design tab answers "which look, which colour, which photo", AI lives in one Assistant panel with two clear

tasks, and Export checks the design before it downloads.

**Why now:** M-EDIT-05 and EPIC-PROP-01 make the facts trustworthy underneath; this epic makes that visible. The current Design

tab's Brand Styles mixes a colour theme with the canvas background (the source of the P-25/P-26 regressions), Quick Styles is an

"add text" tool in the wrong place, and AI is split between the sidebar's Quick Generate and a floating chat that never writes

facts back to the Property.

**Success metric:** On production, an agent can see and change what every text element is linked to, switch look without losing

facts, generate a background without touching the text, and is stopped at Export if the price or contact is missing.

---

## Milestones

| Milestone | Scope | Status |
|-----------|-------|:------:|
| [M-EDIT-03-single-editable-path](milestones/M-EDIT-03-single-editable-path.md) | One way to get editable text, on the canvas — *moved from EPIC-EDIT-03* | ✅ 2026-10-29 |
| [M-EDIT-06-linked-editing](milestones/M-EDIT-06-linked-editing.md) | Linked-element inspector + Manage links · export review dialog + out-of-date image guard | ✅ Done (PR #91) |
| [M-EDIT-07-design-tab](milestones/M-EDIT-07-design-tab.md) | Design tab: Look · Accent · Property photo · Format & logo; Design/Property/Contact tabs | ✅ Done (PR #91) |
| [M-EDIT-08-ai-assistant](milestones/M-EDIT-08-ai-assistant.md) | AI Assistant (Create design / Generate Background) · refine chips · quota badge | 🟡 Merged (PR #110, 2026-12-03) — owner demo on staging pending |
| [M-EDIT-09-v3-shell](milestones/M-EDIT-09-v3-shell.md) | Approved V3 shell, floating Tools, footer Layers, Property and Agent panels, autosave — light and dark | ✅ Done (PR #91) |
| [M-EDIT-10-extraction-review](milestones/M-EDIT-10-extraction-review.md) | Edit Elements review — confirm links before a poster becomes editable | 🔲 |
| [M-EDIT-11-v3-editor-slice](milestones/M-EDIT-11-v3-editor-slice.md) | Opt-in fresh V3 shell: open → edit → save → reload → PNG export | ✅ Done (PR #91) |
| [M-EDIT-12-assistant-quick-edit-v2](milestones/M-EDIT-12-assistant-quick-edit-v2.md) | Design \| ✦ AI toolbar, canvas preview, ✦ Ask with Assistant handoff, message storage (ADR-005) | ✅ Done (PR #114, 2026-12-05) |
| [M-EDIT-13-generate-background](milestones/M-EDIT-13-generate-background.md) | Generate a background: server backdrop path, 5-credit charge, three text-free backdrops in the Assistant (BL-66) | 🔲 Planned 2026-12-14 |
| [M-EDIT-15-ai-design-without-photo](milestones/M-EDIT-15-ai-design-without-photo.md) | AI design without a photo (photo first, then an illustrative image from the listing) + shared AI image label and audit record ([ADR-007](../../../decisions/ADR-007-ai-imagery-and-listings.md)) | 🔲 Planned 2026-12-15 |
| [M-EDIT-18-check-before-you-send](milestones/M-EDIT-18-check-before-you-send.md) | Check before you send: listing facts and placeholders first, one-tap fixes, live progress, no dead ends, design ideas that fit the listing | ✅ Done 2026-12-30 — [#138](https://github.com/din-prajapati/infographic.io/pull/138) |
| [M-EDIT-19-studio-to-editor](milestones/M-EDIT-19-studio-to-editor.md) | Buildographic Studio: pick a template, adapt it to a listing, open it in the editor; saved chats; Create a design popup | 🟡 In progress 2027-01-01 |

---

## Stories in this Epic

| # | Story | Title | Milestone | Size | Status |
|:-:|-------|-------|-----------|:----:|:------:|
| 1 | [US-EDIT-009](stories/US-EDIT-009/STORY.md) | Remove the pre-placement Flat/Editable toggle — *moved from EPIC-EDIT-03* | M-EDIT-03 | M | ✅ |
| 2 | [US-EDIT-020](stories/US-EDIT-020/STORY.md) | Linked-element inspector and Manage links | M-EDIT-06 | M | ✅ Done (PR #91) |
| 3 | [US-EDIT-021](stories/US-EDIT-021/STORY.md) | Export review dialog and out-of-date image guard | M-EDIT-06 | M | ✅ Done (PR #91) |
| 4 | [US-EDIT-022](stories/US-EDIT-022/STORY.md) | Design tab simplification | M-EDIT-07 | M | ✅ Done (PR #91) |
| 5 | [US-EDIT-023](stories/US-EDIT-023/STORY.md) | Assistant panel on assistant-ui: home, streaming thread, composer — *re-scoped 2026-12-01* | M-EDIT-08 | M | ✅ Done (PR #100 → #110) |
| 6 | [US-AI-015](stories/US-AI-015/STORY.md) | Quick edit: element menus, text wording and language — *re-scoped 2026-12-01* | M-EDIT-08 | M | ✅ Done (PR #101 → #110) |
| 7 | [US-EDIT-008](stories/US-EDIT-008/STORY.md) | Cost on every AI action and the monthly allowance in the Assistant — *re-scoped 2026-12-01* | M-EDIT-08 | M | ✅ Done (PR #106 → #110) |
| 8 | [US-EDIT-024](stories/US-EDIT-024/STORY.md) | Approved editor shell and existing capability adapters | M-EDIT-09 | L | ✅ Done (PR #91) |
| 9 | [US-EDIT-027](stories/US-EDIT-027/STORY.md) | Autosave and save status | M-EDIT-09 | M | ✅ Done (PR #91) |
| 10 | [US-EDIT-025](stories/US-EDIT-025/STORY.md) | Property and Contact tabs in the V3 layout | M-EDIT-09 | M | ✅ Done (PR #91) |
| 11 | [US-EDIT-026](stories/US-EDIT-026/STORY.md) | Edit Elements review — confirm links before a poster becomes editable | M-EDIT-10 | L | 🔲 |
| 12 | [US-EDIT-031](stories/US-EDIT-031/STORY.md) | Opt-in V3 editor vertical slice | M-EDIT-11 | L | ✅ Done (PR #91) |
| 13 | [US-EDIT-032](stories/US-EDIT-032/STORY.md) | Standalone straight, curved and elbow drawing | M-EDIT-11 | M | ✅ Done (PR #91) |
| 14 | [US-EDIT-033](stories/US-EDIT-033/STORY.md) | Modern element toolbars and image Edit sidebar | M-EDIT-11 | M | ✅ Done (PR #91) |
| 15 | [US-EDIT-034](stories/US-EDIT-034/STORY.md) | Rotation handles, borders and local shape shadows | M-EDIT-11 | M | ✅ Done (PR #91) |
| 16 | [US-EDIT-035](stories/US-EDIT-035/STORY.md) | Shared paint model, rendering and document persistence | M-EDIT-11 | M | ✅ Done (PR #91) |
| 17 | [US-EDIT-036](stories/US-EDIT-036/STORY.md) | Shared color sidebar, picker and transient paint editing | M-EDIT-11 | M | ✅ Done (PR #91) |
| 18 | [US-EDIT-037](stories/US-EDIT-037/STORY.md) | Compact stroke styling and line-type menus | M-EDIT-11 | M | ✅ Done (PR #91) |
| 19 | [US-EDIT-038](stories/US-EDIT-038/STORY.md) | Annotated Effects, opacity, text-anchor and image-Fit refinements | M-EDIT-11 | M | ✅ Done (PR #91) |
| 20 | [US-EDIT-039](stories/US-EDIT-039/STORY.md) | Common element actions and V3 keyboard parity | M-EDIT-11 | M | ✅ Done (PR #91) |
| 21 | [US-EDIT-040](stories/US-EDIT-040/STORY.md) | Compact shape editing and existing-shape library | M-EDIT-11 | M | ✅ Done (PR #91) |
| 22 | [US-EDIT-041](stories/US-EDIT-041/STORY.md) | Property SVG icon and emoji library | M-EDIT-11 | M | ✅ Done (PR #91) |
| 23 | [US-EDIT-042](stories/US-EDIT-042/STORY.md) | Stable layer ordering, overlap geometry and row actions | M-EDIT-11 | M | ✅ Done (PR #91) |
| 24 | [US-EDIT-043](stories/US-EDIT-043/STORY.md) | Layers sidebar with actual previews, row menus and drag ordering | M-EDIT-11 | M | ✅ Done (PR #91) |
| 25 | [US-EDIT-044](stories/US-EDIT-044/STORY.md) | Responsive V3 editor shell | M-EDIT-11 | M | ✅ Done (PR #91) |
| 26 | [US-EDIT-045](stories/US-EDIT-045/STORY.md) | Assistant run endpoint: streaming, allowlisted actions, server-loaded context | M-EDIT-08 | M | ✅ Done (PR #95 → #110) |
| 27 | [US-EDIT-046](stories/US-EDIT-046/STORY.md) | Result card and canvas preview: Keep or Discard, one undo step | M-EDIT-08 | M | ✅ Done (PR #98 → #110) |
| 28 | [US-EDIT-047](stories/US-EDIT-047/STORY.md) | Design ideas from my listing | M-EDIT-08 | M | ✅ Done (PR #102 → #110) |
| 29 | [US-EDIT-048](stories/US-EDIT-048/STORY.md) | Make a version: Open house, Sold, Price improved | M-EDIT-08 | M | ✅ Done (PR #103 → #110) |
| 30 | [US-EDIT-049](stories/US-EDIT-049/STORY.md) | Quick edit: Fit text to its box (no AI) | M-EDIT-08 | S | ✅ Done (PR #104 → #110) |
| 31 | [US-EDIT-050](stories/US-EDIT-050/STORY.md) | Quick edit for photos: re-centre, brighten, warmer tone | M-EDIT-08 | M | ✅ Done (PR #105 → #110) |
| 32 | [US-EDIT-051](stories/US-EDIT-051/STORY.md) | Generate a background: three text-free backdrops, text untouched | M-EDIT-13 | M | ✅ Done |
| 33 | [US-EDIT-052](stories/US-EDIT-052/STORY.md) | Curated listing templates show Sale/rent and listing status (BL-58) | M-EDIT-08 | S | ✅ Done (PR #96 → #110) |
| 34 | [US-EDIT-053](stories/US-EDIT-053/STORY.md) | Template badge polish: room for long statuses, readable contrast, no doubled "Open house" | M-EDIT-08 | S | ✅ Done (PR #97 → #110) |
| 35 | [US-EDIT-054](stories/US-EDIT-054/STORY.md) | Storage: message rows, conversation surfaces, runs history API (ADR-005) | M-EDIT-12 | M | ✅ Done (PR #114) |
| 36 | [US-EDIT-055](stories/US-EDIT-055/STORY.md) | Panel on message storage, History with Quick edits by session, shared activity group | M-EDIT-12 | M | ✅ Done (PR #114) |
| 37 | [US-EDIT-056](stories/US-EDIT-056/STORY.md) | Design \| ✦ AI switch in one element toolbar | M-EDIT-12 | M | ✅ Done (PR #114) |
| 38 | [US-EDIT-057](stories/US-EDIT-057/STORY.md) | Run on click, preview bar with options, Keep / Discard, hold B | M-EDIT-12 | M | ✅ Done (PR #114) |
| 39 | [US-EDIT-058](stories/US-EDIT-058/STORY.md) | Paid confirm, credit cost table, linked style actions, skill effect labels | M-EDIT-12 | M | ✅ Done (PR #114) |
| 40 | [US-EDIT-059](stories/US-EDIT-059/STORY.md) | ✦ Ask on an element: marker, thread, refine, Keep / Discard, Run N asks | M-EDIT-12 | M | ✅ Done (PR #114) |
| 41 | [US-EDIT-060](stories/US-EDIT-060/STORY.md) | Ask → Assistant handoff, "Continued in Assistant" marker | M-EDIT-12 | S | ✅ Done (PR #114) |
| 42 | [US-EDIT-061](stories/US-EDIT-061/STORY.md) | Ask follow-ups: Ask in ⋯ More, Bolder in the panel, discarded-Ask cleanup, ADR-005 accepted | M-EDIT-12 | S | ✅ Done (PR #114) |
| 43 | [US-EDIT-062](stories/US-EDIT-062/STORY.md) | Backdrop generation path on the server: listing photo, mood, idempotent start, progress on status | M-EDIT-13 | M | ✅ Done |
| 44 | [US-EDIT-063](stories/US-EDIT-063/STORY.md) | Backdrop pricing and charge: 5 credits, charged on success, once per request | M-EDIT-13 | S | ✅ Done |
| 45 | [US-EDIT-065](stories/US-EDIT-065/STORY.md) | AI image audit record: answers, acknowledgements, label changes, export state | M-EDIT-15 | M | ✅ Done |
| 46 | [US-EDIT-066](stories/US-EDIT-066/STORY.md) | Shared AI image label: default on, removable with a recorded confirm, listed in Review & export | M-EDIT-15 | M | ✅ Done |
| 47 | [US-EDIT-067](stories/US-EDIT-067/STORY.md) | No-photo generation on the server: text-free image from listing specs and answers | M-EDIT-15 | M | ✅ Done |
| 48 | [US-EDIT-068](stories/US-EDIT-068/STORY.md) | "Design from my listing" in V3: photo first, three-question card, acknowledgement, labelled results | M-EDIT-15 | M | ✅ Done |
| 49 | [US-EDIT-069](stories/US-EDIT-069/STORY.md) | Deception refusals and per-market control of labels and features | M-EDIT-15 | M | ✅ Done |
| 50 | [US-EDIT-070](stories/US-EDIT-070/STORY.md) | Spike: provenance metadata (Content Credentials) in exported files | M-EDIT-15 | S | ✅ Done |
| 51 | [US-EDIT-071](stories/US-EDIT-071/STORY.md) | Old generate endpoint: no invented house | M-EDIT-15 | S | ✅ Done |
| 52 | [US-EDIT-072](stories/US-EDIT-072/STORY.md) | "Made with AI" metadata in exported PNGs (unsigned) | M-EDIT-15 | S | ✅ Done |
| 53 | [US-EDIT-073](stories/US-EDIT-073/STORY.md) | Hotfix: bound generated-image processing and preserve provider spend | M-EDIT-15 | M | ✅ Done |
| 54 | [US-EDIT-074](stories/US-EDIT-074/STORY.md) | Design from my listing: pick a layout, then the picture; confirm before paying | M-EDIT-16 | M | ✅ Done |
| 55 | [US-EDIT-075](stories/US-EDIT-075/STORY.md) | Ideogram 4.6 Remix for photo designs, behind a switch (off) | M-EDIT-16 | S | ✅ Done |
| 56 | [US-EDIT-076](stories/US-EDIT-076/STORY.md) | No-photo prompt: the home fills the frame, greenery, no bare walls | M-EDIT-16 | S | ✅ Done |
| 57 | [US-EDIT-077](stories/US-EDIT-077/STORY.md) | Plan layouts for a listing photo (server, metered, cached) | M-EDIT-17 | M | 🔲 |
| 58 | [US-EDIT-078](stories/US-EDIT-078/STORY.md) | Build a linked design from a layout plan at any canvas shape | M-EDIT-17 | M | 🔲 |
| 59 | [US-EDIT-079](stories/US-EDIT-079/STORY.md) | "Made for your photo" layouts in Design from my listing | M-EDIT-17 | S | 🔲 |
| 60 | [US-EDIT-080](stories/US-EDIT-080/STORY.md) | The design check: listing facts, placeholders and layout, worded in one AI request | M-EDIT-18 | M | ✅ |
| 61 | [US-EDIT-081](stories/US-EDIT-081/STORY.md) | Check before you send in the panel: numbered problems, canvas dots, one-tap fixes | M-EDIT-18 | L | ✅ |
| 62 | [US-EDIT-082](stories/US-EDIT-082/STORY.md) | Live progress while the Assistant works, and no dead ends | M-EDIT-18 | S | ✅ |
| 63 | [US-EDIT-083](stories/US-EDIT-083/STORY.md) | Design ideas that fit the listing, not the first three templates | M-EDIT-18 | S | ✅ |
| 64 | [US-EDIT-084](stories/US-EDIT-084/STORY.md) | An applied listing leaves no sample text behind | M-EDIT-18 | M | ✅ |
| 65 | [US-EDIT-085](stories/US-EDIT-085/STORY.md) | Typing in a listing-linked text shows at once | M-EDIT-18 | S | ✅ |
| 66 | [US-EDIT-086](stories/US-EDIT-086/STORY.md) | Results say what changed, in plain words; the panel reads as actions, not a chat | M-EDIT-18 | S | ✅ |
| 67 | [US-EDIT-087](stories/US-EDIT-087/STORY.md) | The text toolbar keeps clear of nearby text, and opening the Assistant keeps the zoom | M-EDIT-18 | S | ✅ |
| 68 | [US-EDIT-088](stories/US-EDIT-088/STORY.md) | Template gallery and saved properties: no duplicate tags, no false empty state, no gap | M-EDIT-18 | S | ✅ |
| 69 | [US-EDIT-089](stories/US-EDIT-089/STORY.md) | Studio page, left menu and saved chats | M-EDIT-19 | M | 🟡 |
| 70 | [US-EDIT-090](stories/US-EDIT-090/STORY.md) | Template wall and the request box | M-EDIT-19 | M | 🟡 |
| 71 | [US-EDIT-091](stories/US-EDIT-091/STORY.md) | Adapt the template to the listing, with visible steps | M-EDIT-19 | L | 🟡 |
| 72 | [US-EDIT-092](stories/US-EDIT-092/STORY.md) | Create a design popup: search, recent sizes, custom size | M-EDIT-19 | S | 🟡 |
| 73 | [US-EDIT-093](stories/US-EDIT-093/STORY.md) | The editor after Studio: way back, blank page help, Assistant | M-EDIT-19 | S | 🟡 |

---

## Out of Scope (this epic)

- Phone/tablet responsiveness is in scope under US-EDIT-044 (approved 2026-11-13); remaining UI/font annotations await user review. Historical scope note: *Amended 2026-10-29:* the V3 shell **is** in scope (US-EDIT-024), in both light and dark themes.

- Removing the free-form design tools (shapes, fonts, crop, adjustments) — they stay; V3 drops them, we do not.

- SVG export and export history. *(Autosave moved into scope as US-EDIT-027; the Projects breadcrumb is part of US-EDIT-024.)*

- Conversational AI (EPIC-AI-01, moved to the backlog).

---

*Epic created: 2026-10-29*

### 2026-12-02 — US-EDIT-048 T2 client resolver (pre-PR)
- **Files:** `resolvers/makeVersion.ts`, `resolvers/index.ts` (+`design-ideas` notice action, `note`, `commit`), `V3AssistantPanel.tsx` (commit as Keep, note line, Design ideas handler).
- **ACs covered:** AC1-AC5, AC7 client side; preview via applyListingSnapshot on a copy, Keep = setPending + applyToDesign (one undo step, no Property write).
- **Gates:** check, api assistant (176), client vitest and E2E (2) pass except makeVersion TC-05.
- **Notes:** TC-05 fixture defect: expects '$850,000' but formatListingPrice gives 'US$850,000' for USD/US; not edited. Tests not committed; no commit made.
- **Review round 1 (2026-12-02):** server maps instruction labels, caps time/CTA, formats price, logs reason code; panel sends open-house answer/Skip as actions and pendingPrice. Two older api tests (raw price text) contradict the pinned formatted-price test.
- **Review round 2 (2026-12-02):** version built from applied record plus target changes only (status, CTA, price for Price improved incl. overridden price); price-first is a make-version-notice with Open Listing; client sends pendingPrice only when pending differs from applied; invalid listing shows a couldn't-make-version failure.
- **Review round 3 (2026-12-02):** question events carry a source action (added by the service for make-version; panel also remembers the starting pill); typed messages carry pendingPrice; Keep rejects stale previews and shows a couldn't-keep failure; Undo/Redo restore the full listing snapshot.
- **Review round 4 (2026-12-02):** Undo/Redo re-apply only the version's own snapshot fields (later pending edits survive); a Price improved result with no pending price change yields an Open Listing notice; notices quote the local listing price.

## Implementation Update — 2026-10-31

US-EDIT-031 / M-EDIT-11 implemented in an isolated branch, with fresh V3 shell and reused canvas/backend. Local gates and authenticated save/reload/export passed; Opus code/security review approved. [Evidence](stories/US-EDIT-031/VERIFICATION.md). Not formally Done: milestone verification, PR and human merge approval remain pending. This pilot does not close the broader V3 shell/panel stories.

### 2026-11-01 — Approved design integration (US-EDIT-024 / US-EDIT-027)

Reconciled the obsolete shell contract to the approved Navy/Teal layout and implemented its React shell, real existing-capability adapters and guarded autosave on the dependent V3 foundation branch. Type checks, 1,237 unit tests (one existing skip), production build and fresh authenticated browser/API/database save/reload/export smoke pass. Final browser regression evidence and remaining feature details are recorded in `Mockups/approved-v3-editor/IMPLEMENTATION_STATUS.md`. Line drawing and the archived crop workspace remain explicit gaps; US-EDIT-020/021/022/023/025/026 are not completed by shell composition. Independent review, milestone PR and main merge remain pending.

### 2026-11-01 — Modern element editing (US-EDIT-032/033/034)

Implemented and verified locally: standalone lines, old-editor toolbar parity, image Edit sidebar/replacement, rotation handles, border styles and local shape shadows. The approved Navy/Teal skeleton and legacy default route remain. 48 browser cases, 811 backend +465 client unit tests (one existing skip), type checks, build and authenticated API/database save/reload/export smoke pass. Independent code-review findings corrected. [Evidence](../../../../../Mockups/approved-v3-editor/TOOLBAR_VERIFICATION.md). PR/main merge, Crop, attached connectors and unrelated V3 roadmap work remain pending.

- 2026-11-05: US-EDIT-035-037 implemented locally against the approved color/paint plan. Type checks, 1,425 unit tests and 89 browser cases pass; six themed screenshots retained. [Evidence](../../../../../Mockups/approved-v3-editor/COLOR_PAINT_VERIFICATION.md). Existing work preserved; no commit, push, merge or deployment. Formal Done remains pending milestone merge.

- 2026-11-05: US-EDIT-038 implemented locally for the four browser annotations. Shape Effects sidebar and seven named presets, clean opacity suffix, anchor guidance and V3 image-frame resizing are verified. Frontend/API type checks, 1,445 unit tests and 98 browser cases passed; five captures retained in Mockups/approved-v3-editor/evidence. Formal Done and milestone merge remain pending. No commit, push, merge or deployment.

### 2026-11-06 — US-EDIT-039 annotation follow-up

Compacted V3 Layers and added non-consuming outside-pointer dismissal; moved text toggles directly after Italic. Type checks, 1,476 unit tests and 113 browser tests pass; light/dark visual evidence retained. Existing uncommitted work preserved; milestone merge pending.

### 2026-11-07 — US-EDIT-042/043 Layers-only implementation

Added actual layer previews, row-specific menus, stable atomic ordering/drag/keyboard controls, fixed background and live Overlapping. Compact footer popup retained; full/sidebar views mutually exclusive. Arrange excluded. Type checks, 1,506 unit tests, 122 regression + 1 live-overlap browser checks pass; both themes visually reviewed. Existing uncommitted work preserved, no new commit/push/merge.

- 2026-11-07 annotation revision: footer Layers now opens the full sidebar, toolbar Layers shortcut removed, shared row/toolbar action menu implemented. Element-specific controls inventoried in LAYERS_VERIFICATION.md. Type checks +1,515 unit tests pass;124 distinct browser contracts verified across full run and final28/28 affected rerun. No Arrange, commit, push or merge; formal delivery pending.


### 2026-11-07 — Local V3 delivery preparation; main merge prohibited

Current candidate branch `codex/v3-arrange-opus`; baseline V3 checkpoint `b69074b`, latest reference styling `3b8a150`. Independent Arrange review/required remediation and fresh verification are in progress; results belong to the current delivery packet, not historical Opus approvals. Reconciled US-EDIT-027 as7/8 ACs with explicit same-document routing remainder, not Done. Corrected the stale US-EDIT-038 milestone row to locally verified/merge pending. No new story number, main merge, push or deployment. See `Mockups/approved-v3-editor/V3_DELIVERY_PACKET.md` for remaining acceptance and draft review sequencing.

2026-11-07 final local delivery record: styling `3b8a150`, required Arrange repairs `7ae0fe0`; independent Arrange APPROVE; type/unit/build gates pass,1,550 unit passes (1 existing skip),133 distinct browser cases verified across full run +Preview rerun. Packet retains the full-run timeout caveat and broader release/review gaps. US-EDIT-027 remains7/8 ACs. No main merge/push/PR publication/deployment or formal closure.

### 2026-11-08 — US-EDIT-027 remaining same-document navigation guard

T2/AC4 implemented on `codex/v3-arrange-opus`: central Wouter-compatible history consent for Back/Forward/go and programmatic push/replace, preserving rejected drafts and history order; explicit first-save adoption bypass and one Projects/logo confirmation. Types pass;811 backend+751 client unit passes (1 existing skip);39 distinct browser contracts pass across the retained38-case run plus final11-case navigation rerun. [Evidence](stories/US-EDIT-027/VERIFICATION.md). All eight ACs locally verified; independent review/PR/milestone merge still pending. No main merge, push, deployment or linked-editing/Look/import/export/extraction/assistant feature work.

## Approved listing integration reconciliation — 2026-11-13

Selected existing stories: US-EDIT-025 (Listing welcome/overview, Property/Agent/Brand, saved search, reviewed paste and manual media), US-EDIT-020 (Template Fields), US-EDIT-022 (reusable Template/independent Designs with existing save path), US-EDIT-021 (actual reviewed PNG export). These contracts supersede historical Contact rename, immediate source-to-canvas behavior and proven-Look dependencies for this slice. Titles in the historical story table are draft lineage; reconciled cards are authoritative. All remain Not Started until verified.

US-EDIT-027 is an existing session/autosave foundation, not a reimplementation story: US-PROP-004 adds only new listing snapshot persistence integration in its existing session files. Broader autosave completion/merge is not claimed. Stop before M-EDIT-08 Assistant. [Integration matrix](../../../../research/2026-11-13-LISTING-V3-INTEGRATION-MATRIX.md).

## Implementation Update — 2026-11-13
Listing mockup integration through persistence and reviewed PNG export implemented locally. See docs/research/2026-11-13-V3-LISTING-IMPLEMENTATION.md. AI Assistant/providers remain deferred; no merge/Done claim.

### 2026-11-13 — US-EDIT-044 responsive V3 implementation
Phone canvas-first/bottom sheet, compact tablet shell and measured V3 viewport fit implemented on codex/v3-arrange-opus. Gate1/full units/build pass;29 scoped responsive/Layers browser checks pass. Historical shell Listing/template fixture debt remains documented in story; review/merge pending.


## Implementation Update — 2026-12-16 — US-EDIT-073

Hotfix `206dc649` on `hotfix/edit/generated-image-processing` repairs the TC-EDIT-068-09 post-generation stall: a shared 20-second rehosting deadline with transport cancellation, ordered provider-URL fallbacks and late-upload orphan reporting; early provider-spend receipts, partial-batch accounting and zero-use quota/alert compatibility. No schema, dependencies or frontend changes. Type checks, 1,717 backend + 1,587 client unit tests pass (one existing skip), 85 scoped regressions, actual HTTP abort smoke and API health pass. Independent review approves the scoped repair. Merged into the M-EDIT-15 milestone branch at `b59580a1` on 2026-12-16 (In Review); Gate 1 re-run on the merged tree passes. No paid retest, PR, main merge or deployment. Provider-generation call deadlines remain a separate limitation. [Package and evidence](../../../../testing/reports/2026-12-tc-edit-068-09/HOTFIX.md).

## Release reconciliation — 2026-11-14

2026-11-14 — reconciled from committed Opus baseline3e95a40; implementation present, release hardening/review and UI/font acceptance in progress; not merged Done. See docs/research/2026-11-14-V3-RELEASE-HARDENING.md. The implementation count includes existing locally verified cards, not merged story closures. No Assistant/provider/cutover implementation is added.

## Annotation refinement — 2026-11-14

US-EDIT-022 T6, US-EDIT-025 T7, US-EDIT-033 T8 and US-EDIT-044 T14: Details tabs, pinned Apply undo, measured toolbar overflow, canvas linking strip and Preview icon implemented and locally verified. Save workflow remains proposal only. Type checks, 1696 unit tests (one existing skip), build and 187 clean browser cases pass. User visual/device acceptance and milestone merge remain pending. See docs/research/2026-11-14-V3-BROWSER-ANNOTATIONS.md.

## Save-flow implementation — 2026-11-14

US-EDIT-022 T7/T8 and AC5–8: Design-mode Save split button and themed naming/copy/reusable-Template dialogs delivered with optional Design Tags, acknowledged identity, source-save consent, recovery and late-response guards. Type checks, 1718 unit tests (one existing skip), build and 206 distinct mocked browser cases pass across broad/reconciled runs. Evidence: docs/research/2026-11-14-V3-SAVE-FLOW-IMPLEMENTATION.md. Explicit Template authoring, user/device acceptance and milestone merge remain pending.

## Implementation Update — 2026-12-02

- US-AI-015 implemented (pre-PR, uncommitted), model claude-sonnet-5-5. Files: rewrite-text.action.ts, shared/assistant.ts (tone refine + REWRITE_TEXT_* consts), quick-edit/{QuickEdit.tsx,v3-quick-edit.css,menus/*}, V3ElementToolbar.tsx (one icon-only group, priority 45), e2e/editor/v3-quick-edit-text.spec.ts.
- ACs covered in unit tests: AC1-AC4, AC6, AC7, AC9-AC11 (QuickEdit 23/23, rewrite-text 25/25). AC5 note is a heuristic; AC8 toolbar unit spec unchanged and green.
- Notes: Open Listing dispatches window event `v3:open-listing` (V3Editor wiring is outside the map); designId read from URL; stored design JSON read from propertyData.canvasDesign.canvasData.
- Six assistant.service.spec.ts cases (US-EDIT-045) assert the old rewrite-text stub and now fail by design; need updating by their owner.
- Review round 1 (2026-12-02): rewrite source is the stored full text; `detached` ids are free text on server and client; Quick edit box is clamped inside the viewport and opens above the element when there is no room below.
- Review round 2 (2026-12-02): server refuses on ANY stored listing binding (element.slot or v3Listing bindings) unless detached; new optional `args.sourceText` (<=5000) carries the live full text; Quick edit requests time out client-side at 35 s with the retry copy. The exact "Longer than the box" note moved to US-EDIT-049.
- Review round 3 (2026-12-02): message requests may carry `sourceText` (<=5000); the service forwards it to rewrite-text on quick-edit only; variants up to 5000 chars are returned whole, longer ones reject the response.
- Final round (2026-12-02): text over 5000 chars sends nothing and shows "Too long to rewrite"; an error or early stream end after variants wins over the preview (no ResultCard, no Keep).

## Implementation Update — 2026-12-07

- **M-EDIT-12 closed.** PR #113 (M-EDIT-11 assistant mockup parity) and PR #114 (M-EDIT-12 Quick edit v2, ✦ Ask and
  message storage) merged to `main` on 2026-12-05; the Node 22 boot fix merged as PR #115. US-EDIT-054 to US-EDIT-061
  are Done (8/8, all ACs ticked). ADR-005 accepted. Follow-ups: ADR-005 contract step (next milestone), "✦ Ask on
  photos" (image milestone), credits and fair use (EPIC-PAY-06).
- **Reconciled the same day:** the M-EDIT-08 rows and cards now show their merges (story PRs #95–#106 into the milestone
  branch, PR #110 to `main` on 2026-12-03); US-EDIT-051 shows "moved out". Recount from the cards: **40/42 Done**
  (US-EDIT-026 not started; US-EDIT-051 moved out). Four M-EDIT-08 cards (US-AI-015, US-EDIT-023, US-EDIT-045,
  US-EDIT-053) still have unticked AC checklists; their acceptance is recorded in the milestone doc.
- **Assistant work with no story cards:** PRs #111 (assistant redesign — docked panel, context chips, message editing),
  #112 (assistant foundation — run records, feedback, saved history, @ mentions, Skills A) and #113 (assistant mockup
  parity) merged on 2026-12-05 under the mislabelled ids M-EDIT-09/10/11. Their scope lives in the PR descriptions only.
