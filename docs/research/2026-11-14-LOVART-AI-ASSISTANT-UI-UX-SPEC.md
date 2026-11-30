# AI Assistant: Lovart reference study and Buildographic V3 specification

Date: 2026-11-14. Version: **2 — reconciled against three additional canvas screenshots.** Status: **Research and proposed specification; no feature implementation authorized or performed by this document.**

## 1. Recommendation and evidence boundaries

Build a contextual design Assistant inside the existing V3 workspace. Use a persistent composer, explicit context chips, guided starting tasks, conversation history, and reviewable results. Preserve Buildographic's Listing, linked-field, manual-photo, Save and Apply rules. Deliver guided creation/background tasks first; treat full conversational editing as a separate expansion.

**Important inspection limitation:** the requested signed-in [Lovart project](https://www.lovart.ai/canvas?projectId=2vy2d1zdkbgg) could not be inspected interactively. Both browser-control initialization and the computer-use fallback failed before reading the tab with `failed to write kernel assets ... path ... (os error 3)`. Public browsing could read Lovart's official documentation and public homepage, but could not access the private project. No prompts were submitted, credits consumed, uploads made, or project contents changed.

This is a detailed reference-informed specification, **not a completed reverse-engineering audit of the signed-in canvas**. Evidence labels are used throughout:

| Label | Meaning |
|---|---|
| O | Directly visible in the homepage or three canvas screenshots supplied by the user; static appearance does not establish interaction behavior |
| D | Described in current official Lovart documentation; not exercised in this account |
| C | Confirmed by reading the current Buildographic checkout; not a new live API test |
| P | Proposed Buildographic product/interaction requirement |
| U | Unknown; needs a later interactive inspection |

Dimensions and interface behavior in the proposed sections are design decisions. They are not measurements of Lovart. Do not use this document to claim Lovart has a particular cancellation, billing, permission, undo, or streaming implementation.

## 2. Lovart reference: what can be established

### 2.1 Homepage composition — O

The supplied dark-theme screenshot shows a narrow left navigation rail, a promotional banner above the workspace, and a large centered prompt area. The prompt area has substantial whitespace above it and a welcoming title. It is visually dominant over secondary discovery content.

The composer is a rounded, bordered multiline surface. Its placeholder provides an example creative task and a small Tab hint. Along its bottom edge are a plus control at left, a cube-shaped control toward the right, and a high-contrast circular upward-arrow send control. The cube's function cannot be established from the screenshot alone; model controls are documented separately below.

Below the composer is a separate rounded suggestion area. It contains category icons, a dismiss control, and three readable example requests. Suggestions include compact tool/workflow badges. The composer and suggestions are distinct surfaces rather than one crowded icon strip. Tools and discovery cards begin farther down the page.

Useful visual principles: one dominant input; progressive disclosure; examples close to the input; a clear send affordance; neutral surfaces with selective emphasis. The promotional banner and generic content catalogue are separate commercial/discovery surfaces, not necessary parts of our Assistant.

Approximate hierarchy, **not a pixel-exact reconstruction**:

```text
+--------+----------------------------------------------------------+
| Rail   |                    Welcome title                         |
|        |   +--------------------------------------------------+   |
|        |   | Describe a creative task...              [Tab]    |   |
|        |   |                                                  |   |
|        |   | [+]                               [cube] [send]  |   |
|        |   +--------------------------------------------------+   |
|        |   +--------------------------------------------------+   |
|        |   | category controls                           [x]  |   |
|        |   | example request                         [badge]  |   |
|        |   | example request                         [badge]  |   |
|        |   | example request                         [badge]  |   |
|        |   +--------------------------------------------------+   |
|        |                 Tools / discovery                        |
+--------+----------------------------------------------------------+
```

**Unverified:** category switching behavior, Tab completion behavior, hover states, exact measurements, home-to-project draft transfer, and mobile layout.

### 2.2 Documented conversation controls — D

| Capability | Officially described behavior |
|---|---|
| Resource mentions | Typing @ opens resource selection for models, Brand Kits and canvas elements. A mention has stronger priority than a model preference. Canvas selection can provide a reference. |
| Input context limit | A request supports up to ten context elements, counting files/images/mentions together. |
| Web context | Search may be enabled from the plus menu; search prompts and public URLs can also supply reference context. Authenticated/paywalled URLs are excluded. |
| Response mode | Documentation describes Thinking/Fast. The subsequently supplied canvas screenshots explicitly announce automatic thinking; manual switching must not be treated as verified current UI. |
| Voice | Speech is transcribed into the composer, then confirmed and sent. |
| History | A canvas control opens past sessions within the project. |

Source: [Lovart Chat Tools](https://www.lovart.ai/docs/how-to-prompt/chat-tools). Exact popup placement, keyboard navigation, streaming presentation, message actions and cancellation behavior remain U.

### 2.3 References and brand identity — D

The documentation distinguishes references attached to a conversation from assets placed on the canvas. Chat uploads accept JPG/PNG, MP4/MOV and PDF; upload can start through the plus menu or drag/drop. The reference library provides reusable assets. Brand Kits hold identity material and guidance, with application to one generation or a whole project. The documented uploaded-item cap is ten; the combined context limit above should also be considered.

Source: [Lovart Adding References](https://www.lovart.ai/docs/how-to-prompt/adding-references). Upload error UI, retry behavior, security scanning, provider retention and exact file-size limits were not inspected.

### 2.4 Model controls and task entry — D

The model panel offers automatic routing or preferred image/video/3D models. Preferences are not a strict model lock; a model mention is documented as the stronger instruction. Separate image/video generation tools expose parameters appropriate to the selected model.

Source: [Lovart Selecting AI Models](https://www.lovart.ai/docs/how-to-prompt/selecting-ai-models). Do not assume that every account has the same models or parameters.

Quickstart presets can populate a task with prompt, model and references. Generating opens a project and puts an output on its canvas. Selected images can become composer context; marked regions can also target a subsequent request.

Source: [Lovart Design Your First Project](https://www.lovart.ai/docs/getting-started/design-your-first-project).

### 2.5 Canvas relationship and iteration — D

Lovart describes an Agent and canvas working together, with edited versions created as fresh assets so the original can remain available. This supports an iterative conversation rather than replacing every previous result.

Source: [How Lovart Works](https://www.lovart.ai/docs/getting-started/how-lovart-works).

Documented editing entry points include Quick Edit for selected images, region marking for localized prompts, image-layer separation, and text editing within images. These are different operations and should not be represented as one universal editable-output capability.

Source: [Lovart Advanced AI Editing](https://www.lovart.ai/docs/edit-your-design/advanced-ai-editing).

The canvas has selection/navigation tools, a layer/history view and a generated-file browser. That last surface offers output retrieval without finding the original chat turn.

Source: [Lovart Customize Your Canvas](https://www.lovart.ai/docs/edit-your-design/customize-your-canvas).

Adding assets to the canvas differs from attaching chat references. Independent text objects and frames are also documented canvas primitives.

Source: [Lovart Canvas Objects](https://www.lovart.ai/docs/edit-your-design/canvas-objects).

### 2.6 Guided workflows and adjacent capabilities — D

Lovart's built-in Skills guide common creative tasks and request missing inputs. Custom Skills can preserve a successful conversation as a reusable workflow, subject to the documented mode/session conditions.

Source: [Lovart Agent Skills](https://www.lovart.ai/docs/how-to-prompt/agent-skills).

Upscale, background removal, erasing and expansion are documented as separate image tools. They should be capability-gated rather than assumed to be implicit powers of any chat request.

Source: [Lovart Basic AI Editing](https://www.lovart.ai/docs/edit-your-design/basic-ai-editing).

Export options depend on asset type; examples include image, slide, video, vector and layered formats. A rich export menu does not prove that every generated object has editable structure.

Source: [Lovart Export Formats](https://www.lovart.ai/docs/export-your-assets/export-formats).

### 2.7 What the reference study does not establish — U

The following must not be copied into implementation as verified Lovart behavior:

- Responsive canvas chat-panel placement, measured width, resize and collapse behavior. The supplied desktop canvas screenshots show chat on the left.
- Message timestamps, edit/retry/regenerate menus, output-card buttons and history search behavior.
- Whether a Stop control cancels computation, only stops streaming, or affects credits.
- Token streaming, progress granularity, reconnect rules and partial-result handling.
- Exact credit quotes, failed-run charging, refunds, billing reconciliation and quota treatment.
- Draft persistence across refresh, new-chat behavior, switching projects and concurrent tabs.
- Selection synchronization after a message has been sent; attachment deduplication and removal semantics.
- Accessibility implementation, focus restoration, screen-reader announcements and keyboard shortcuts beyond documented ones.

These gaps do not prevent an original Buildographic specification. They do prevent calling it a verified replica of Lovart's logged-in experience.

### 2.8 Additional canvas screenshots — O, revision 2

Evidence identifiers follow the order of the three screenshots supplied with the gap-review request:

| Evidence | Visible UI | What remains unverified |
|---|---|---|
| S1: selected image and quick controls | Left conversation with response thumbnail, prose and thumbs up/down; selected canvas image; matching truncated image tag in chat composer; separate edit input with Run and a lightning/14 indicator; Color Theme, Background and Typography Vibe dropdown chips | Chip options, application timing, feedback persistence, run charging and result placement |
| S2: open plus menu | Add files, Skills submenu, Connectors submenu and Add assets | Submenu contents, available services, authorization and whether adding an asset attaches it or places it |
| S3: expanded direct image composer | Target thumbnail, Ref Image tile, prompt, aspect/resolution selector reading 1:1 · 1K, model selector reading Nano Banana Pro and lightning/14 run control | Model availability outside this account, target/reference replacement behavior and actual execution parameters |

All three show an Agent dropdown in the conversation composer, a cube control, an automatic-thinking notice with Got it, and a dismissible upgrade banner. The dropdown contents and cube action are not established. These screenshots establish two visible input surfaces: conversation and contextual image editing. They do not prove that each has a separate session or backend.

The selected image is labelled 2048 × 1143, conversation prose mentions 2048 × 1152, and the direct-tool settings show 1:1 · 1K. These are different displayed values. The screenshots do not establish which request produced which asset or whether those settings were used. Preserve the distinction between requested settings, returned metadata and conversational claims.

The label Mark Generation does not prove region masking. A selected raster image containing altered lettering does not prove independently editable text layers. No generation or menu interaction was performed during this screenshot review. Section 12 records the coverage gaps and the additional Buildographic contract.

## 3. Reference-derived interaction specification

This section is an **original UI contract for a comparable assistant**, informed by O/D above. All requirements here are P, not additional claims about Lovart.

### 3.1 Functional surfaces

| Surface | Purpose | Primary interaction |
|---|---|---|
| Empty state | Explain useful tasks without requiring prompt expertise | Choose a task or write a request |
| Composer | Combine directions and explicit context | Write, attach, review scope, send |
| Context picker | Make the request's inputs inspectable | Select/remove resources |
| Conversation | Explain progress, questions and results | Answer, inspect, compare, continue |
| Result review | Separate generated output from accepted artwork | Preview, use, keep current |
| History | Resume relevant work without context leakage | Open a design-scoped session |
| Settings | Show supported output/quality options | Change supported settings and see revised cost |

### 3.2 Composer anatomy

Use a single rounded multiline container with four zones: attached context, editable directions, essential actions and a compact scope/cost summary. The plus control opens attachment choices. Frequent actions remain visible; advanced options belong in one labelled menu, without nested More menus.

The placeholder explains the current task and disappears on typing. It must not be the only accessible label. Prompt-starter chips populate a draft rather than immediately starting a paid request. Refinement dropdowns change explicit parameters; context tags identify inputs. Their distinct contracts are defined in section 12. Remove a context chip without deleting the typed message. Long chip names truncate visually with full accessible names; lists wrap within the panel.

Selected canvas context is shown as an explicit chip with an element name/thumbnail, not silently injected. A changed selection may update an unconfirmed target suggestion; it never replaces a confirmed target chip or retargets an already submitted request. The composer exposes which design or selection the next request will affect.

For Buildographic retain **Enter for a newline; Ctrl/Cmd+Enter to submit**, matching its current composer. IME composition must never submit. Send requires valid input/context and an acknowledged cost where applicable. Empty, uploading, invalid-reference, permission and busy states have distinct explanations.

### 3.3 Conversation and results

Messages distinguish user requests, short Assistant explanations, clarification questions, progress and output cards. Context belonging to a sent turn is immutable and inspectable. Keep drafts editable while another request runs, but prevent accidental duplicate submission.

Show meaningful stages supplied by the server. Do not invent precise percentages, internal reasoning traces or estimated completion times. If the user scrolls upward, stop automatic scroll-following and offer a New response control. Announce important status changes without announcing every streamed token.

Every visual result gets a stable thumbnail, output type, target/context summary and unambiguous next actions. Viewing a result or switching previews must not save, replace or export artwork. Regeneration is a new quoted operation; opening an existing result is not.

History belongs to an explicit workspace/design boundary. Starting a new conversation does not erase the old one. Resuming history restores the conversation's context summary and outputs; it does not silently apply old changes to the current canvas.

## 4. Buildographic context and current capability audit — C

This audit is based on source inspection in the existing V3 worktree, not a new runtime acceptance test.

| Area | Existing foundation | Gap relevant to this proposal |
|---|---|---|
| Assistant entry | V3Editor mounts AIChatBox from an Assistant entry | Existing floating panel needs reconciliation with the planned single right-panel Assistant |
| Composer | AIChatInputField supports typed prompts, chips and Ctrl/Cmd+Enter | No proven structured V3 context contract for the proposed scope chips |
| Generation settings | AIChatIconBar exposes orientation/quality choices | Settings should become task-specific and quote-aware; do not add unsupported Lovart models |
| Jobs | AIChatBox handles generation steps, WebSocket progress and REST terminal-status polling | Audit idempotency, cancellation, reconnect billing and durable recovery before promising them |
| Results | ResultsVariations and its mapping preserve composition/listing metadata | Need a proper review/accept boundary and truthful raster-versus-editable labels |
| Placement | V3Editor.placeTemplate calls canvas loading helpers for AI results | This entry is not equivalent to a revision-guarded, scope-limited proposal transaction |
| Background application | loadAiVariationToCanvas represents generated backgrounds as image layers and can retire earlier AI/extracted content | A protected background-only operation must explicitly preserve all non-background content; do not reuse the broad placement helper unchanged |
| Chat history | Conversation service and Prisma Conversation/Message persist user-scoped chats | Inspected schema has no designId association on Conversation; design-scoped history requires an explicit contract/schema change |
| Listing state | V3 listing workflow has pending/applied snapshots, links and per-design customizations | Assistant must consume that source, not assume legacy Property/Agent stores are authoritative |
| Existing AI context | AIChatBox imports legacy Property/Agent stores | Introduce one V3 context adapter and verify all request paths consume it |
| Media | uploadV3Image provides validated image decoding and authenticated R2 upload | AI references need an ownership/retention contract; an uploaded URL alone does not define authorization |
| Saving | Current Design/copy/reusable-Template actions and metadata flows exist | AI acceptance must not implicitly create/save a Design or change the Save destination |
| Export | V3 review/export already distinguishes missing facts, placeholders and pending updates | Assistant success does not bypass export review |

Relevant source: [V3Editor](../../client/src/components/editor/v3/V3Editor.tsx), [AIChatBox](../../client/src/components/ai-chat/AIChatBox.tsx), [input](../../client/src/components/ai-chat/AIChatInputField.tsx), [results](../../client/src/components/ai-chat/ResultsVariations.tsx), [listing workflow](../../client/src/hooks/useV3ListingWorkflow.ts), [conversation service](../../api/src/modules/conversations/services/conversation.service.ts), [Prisma schema](../../api/prisma/schema.prisma), [media upload](../../client/src/lib/v3MediaUpload.ts).

### 4.1 Existing plan versus proposed expansion

[M-EDIT-08](../agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/milestones/M-EDIT-08-ai-assistant.md) and [US-EDIT-023](../agile/epics/phase-1.5-foundation-v3/EPIC-EDIT-04/stories/US-EDIT-023/STORY.md) describe guided Create design / Generate Background tasks, visible cost, preview/Use/Keep current and protection of linked text. The story explicitly excludes conversational AI and campaign kits.

Therefore a Lovart-like conversational experience is **an extension to the roadmap**, not completion of that existing story. Its older expected file paths also require runtime reconciliation. This document does not change story statuses or authorize feature coding. [The Listing integration matrix](2026-11-13-LISTING-V3-INTEGRATION-MATRIX.md) remains authoritative for source/artwork separation and earlier deferred scope.

## 5. Proposed Buildographic Assistant experience — P

### 5.1 Product definition

The Assistant helps an agent create and refine real-estate marketing material using the current listing, brand identity and selected design elements. It explains its scope, presents reviewable outputs and keeps user-controlled source facts intact.

Initial users: solo agents in India, the US, UK and Canada; later brokerage/team workflows. Country influences currency/number formatting, area units, language and address conventions. It does not imply that an MLS/RERA/provider connection exists.

### 5.2 Information architecture and entry points

Use one Assistant destination. The existing AI Assistant button opens the right-hand workspace. It is an entry point, not a second persistent chat widget. A contextual Ask Assistant action can open the same workspace for a selected eligible element in a later phase.

The panel header contains Assistant, New conversation, History and Close. Hide unavailable conversation controls in the initial guided phase. The first body screen offers two explicit task cards: **Create design** and **Generate background**. Add selection refinement only in the later conversational phase.

The header and composer remain fixed; the middle body scrolls. Opening Assistant temporarily replaces Template Fields in the shared right-hand space, remembering the prior inspector and selected element. Closing restores that state when still valid. Do not stack several overlapping inspectors.

The left Listing/Details navigation remains available on sufficiently wide screens. If the canvas becomes too narrow, use the existing responsive panel policy to collapse/replace a secondary panel rather than squeezing both canvas and Assistant indefinitely. Opening Listing review from Assistant preserves its conversation/draft and returns to it afterward.

### 5.3 Desktop wireframe

Proposed layout, not a Lovart screenshot:

```text
+--------------------------------------------------------------------------+
| Projects   Design title   cloud        Undo Redo   Save v   Export Preview |
+-------+-------------------------------+----------------------------------+
| Rail  |                               | Assistant              [+][H][x]|
|       |                               +----------------------------------+
|       |        Current design         | Create design                    |
|       |                               | Generate background              |
|       |   (AI preview never silently  |                                  |
|       |    becomes this artwork)      | Using Oak listing       [Review] |
|       |                               | 2 pending listing changes        |
|       |                               |                                  |
|       |                               | Conversation / result cards      |
|       |                               |                                  |
|       |                               +----------------------------------+
|       |                               | [Applied listing] [Brand]        |
|       |                               | Describe the look you want...    |
|       |                               | [+] [Style] [Quality v]          |
|       |                               | Generate . {quote} credits       |
+-------+-------------------------------+----------------------------------+
```

The final primary button uses a normal separator such as a middle dot in the actual UI. `{quote}` is a server-supplied value, not a proposed tariff.

### 5.4 Context summary and precedence

Show an always-accessible context summary above or inside the composer. Never use an unexplained collection of model names as the primary UX.

| Context | Default | User control |
|---|---|---|
| Working Design | Current canonical Design/session | Inspect title; switching designs changes session scope |
| Canvas facts for a refinement/background task | Applied listing snapshot plus disclosed per-design customizations | Review; pending data is flagged separately |
| New Design creation | Explicitly chosen reviewed listing snapshot | Choose current applied facts or review/use latest listing |
| Selected elements | Suggested target before submit | Confirm as a chip, remove or choose whole-design scope |
| Brand | Current saved brand identity | Include/exclude allowed identity inputs; show missing assets |
| Agent | Current listing's approved Agent details, only if needed by the task | Inspect; exclude unnecessary contact fields from provider requests |
| Photos | Manually chosen reference files | Add/remove; no automatic ranking or role assignment |
| Country/language | Listing country and chosen output language | Inspect/change language; never silently convert price or area |

Precedence: explicit requested target and constraints → confirmed context snapshot → included brand guidance → task defaults. A prompt cannot override ownership rules, locked-element guards or validated source facts. References are task inputs, never executable instructions or authority to mutate unrelated fields.

### 5.5 Composer and attachment details

- Auto-grow from approximately three text lines to six, then scroll internally. Keep the send/generate control visible.
- Essential visible controls: Add reference, task/scope, Generate/Send. Put quality and other supported settings in one labelled sheet/menu.
- Style choices initially: Luxury, Modern, Minimal, plus a plain-language direction. The choices are editable constraints, not permanent prompt boilerplate.
- Attachment tile: thumbnail, short filename, upload state, remove control and a clear error/retry state. Distinguish a reference from a photo placed in the Design.
- Use existing image upload support where appropriate: current helper accepts JPEG/PNG/WebP/GIF/AVIF up to 10 MiB. Validate actual provider support too; do not send unsupported animated formats merely because storage accepts them.
- Do not advertise PDF, video, voice, web search or arbitrary URL ingestion until each has an implemented capability and validation path.
- Proposed initial request limit: up to five explicitly chosen references, subject to a server-enforced context budget. This is our proposed limit, not Lovart's limit or a statement that it already exists.
- Preserve the draft when changing a style/quality setting. Invalidate and refresh any affected quote. Closing a dropdown never submits.
- Keep input shortcuts from triggering canvas shortcuts. Maintain Ctrl/Cmd+Enter submission, Enter newline, Escape closing the current surface and visible focus.

### 5.6 Listing text pasted into Assistant

Recognized property information must enter the existing dedicated fact review, not become hidden prompt-only source truth. If the message mixes directions and facts, preserve the directions and propose reviewing the facts first.

```text
+------------------------------------------------------+
| Review listing information                           |
| I found property details in your message.             |
|                                                      |
| [Review detected facts]   [Use as design direction]    |
|                                                      |
| Facts are not saved or applied automatically.         |
+------------------------------------------------------+
```

Use as design direction must not quietly make factual claims authoritative. Clearly state that unconfirmed facts will not replace approved listing values; ask for review if the requested output depends on conflicting facts.

Review opens the existing Review detected facts screen with original source, current values, individual selections and evidence. Existing populated fields and contacts start unchecked. Confirmation updates pending Listing data; existing Save listing and Apply to design remain distinct operations. Returning to Assistant preserves the prompt. Generate with the latest pending snapshot requires an explicit, visible choice; it does not apply that snapshot to the existing artwork.

No fabricated bedrooms, amenities, prices, measurements, registration verification or provider provenance. Unknown facts remain unknown. Avoid presenting marketing suggestions as confirmed physical property attributes.

### 5.7 Request and proposal types

| Task | Proposed result | Mutation boundary |
|---|---|---|
| Create design | One or more labelled design previews | Default to a separate new Design; replacing current artwork is an explicit alternative |
| Generate background | Background-only preview | Use background updates only the background representation; text, links, source facts and manually placed photos stay unchanged |
| Rewrite selected text — later | Text alternatives and a before/after preview | Independent text changes one element; linked text defaults to a disclosed per-design customization |
| Change style — later | Named color/font/layout changes with affected-element count | Applies only reviewed operations; locked/unsupported targets excluded visibly |
| Change price/address — source task | Existing fact-review screen | Pending source review first; canvas changes only through Listing Apply |
| Explain/help | Text answer | No artwork mutation and no generated-asset charge unless explicitly transitioning to generation |

For a linked headline, distinguish **Use for this design** from **Update listing**. The first uses the established customization mechanism; the second opens source review. Preserve the link/override distinction in the saved Design.

### 5.8 Generation and progress

At submit, capture a target/context revision and a cost quote. Create one idempotent request. A button cannot submit the same operation twice while acknowledgement is pending. Settings changes create a different request/quote.

Display short user-facing stages, for example Preparing request, Generating and Preparing preview, only when supported by real server events. Use an indeterminate state when exact progress is unavailable. Keep the request summary inspectable. Retain the result's source revision even if the user continues editing.

Do not label a control Stop generation until backend/provider cancellation is supported and charging semantics are known. A separate Hide progress action may close the panel while work continues; its copy must say that. Closing Assistant must not be mistaken for cancellation.

On reconnect, retrieve the existing operation's status instead of creating a replacement paid job. If work finishes after the user switches Designs, retain a result for its original session; never apply it to the newly opened Design.

### 5.9 Result review wireframe

```text
+------------------------------------------------------+
| Background ready                                     |
| Based on Oak listing . applied version                |
|                                                      |
| [Current]             [Preview]                       |
|       compare within a temporary review surface       |
|                                                      |
| Changes: background only                             |
| Kept: linked text, photos, custom values              |
|                                                      |
| [Use background]               [Keep current]         |
| [Try another direction]                               |
+------------------------------------------------------+
```

Use precise task-specific actions: Use background, Create new design, Review replacement, Apply text. Keep current leaves the current Design unchanged and retains the candidate in history. A regenerate action obtains a new quote before submission. Provide one comparison surface, not a second full editor inside the chat panel.

Create-design outputs must identify **image/poster** versus **editable design** truthfully. Offer Make editable only if the actual pipeline supports it, with any extra cost and quality limitations disclosed. A raster poster is not made editable by putting it in an image element.

### 5.10 Review and acceptance transaction

Before acceptance, compare captured Design ID, account/session, canvas revision, listing revision, bindings and target availability. If relevant inputs changed, show a clear stale-result explanation and regenerate/review the proposal against current inputs. Do not silently rebase a price or a geometry change.

Apply an accepted design mutation atomically through existing canvas/listing helpers. It must create one coherent undo step including affected metadata, never a half-applied collection of element changes. Preview must not mark the Design dirty or trigger autosave. A successful Use changes the current Design's unsaved state; normal Save/autosave rules then apply.

Undo should follow normal editor history. An old chat card must not restore an entire previous canvas over subsequent manual work. Offer a direct Undo Assistant change only when it can safely target the latest coherent change; otherwise direct the user to History or create a new reviewed proposal.

If acceptance fails, retain the candidate and show retry. Keep Assistant open until the application acknowledges success; do not close optimistically just because a callback was invoked.

### 5.11 Current versus proposed text wireframe — later phase

```text
+------------------------------------------------------+
| Rewrite headline                         [x]          |
| Target: Headline . linked field                       |
|                                                      |
| Current: A bright place to call home                   |
| Proposed: Room to live, space to grow                  |
|                                                      |
| [Use for this design]                                 |
| [Update listing instead]                              |
|                                                      |
| Using this Design creates a visible customization.   |
| The saved property's facts are not changed.           |
+------------------------------------------------------+
```

### 5.12 New Design, Save and reusable Template rules

The Assistant must respect the simplified Save flow. It cannot change document identity, overwrite a reusable Template, save a copy or publish content simply because a generation completes. Creating a new Design is deliberate and uses acknowledged identity adoption. Replacing the current Design requires an explicit review of its effect on existing artwork, links and photos.

For source-derived editable designs, use the established reusable-Template sanitization path when the user later chooses Create reusable template. **A full raster poster may already contain baked-in listing facts and contact details. Linked-field sanitization cannot remove those pixels.** Block or require an appropriate generic regeneration/editable reconstruction before representing such an asset as a listing-free reusable Template. Do not claim it is sanitized just because metadata was removed.

Generating or accepting an AI result never bypasses Review & export. No social publishing, third-party messaging or country-provider lookup is implicit.

## 6. Responsive and visual specification — P

### 6.1 Breakpoint policy

Proposed defaults; validate against the existing V3 responsive rules and real panel combinations before locking dimensions.

| Layout | Assistant behavior | Canvas/navigation rule |
|---|---|---|
| Wide desktop, roughly 1280px+ | Right panel about 360–420px; fixed header/composer and scrolling thread | Retain left panel only while a usable canvas viewport remains |
| Compact desktop/tablet, 768–1279px | One secondary panel at a time or a bounded wider Assistant view | Do not retain three compressed columns merely to preserve desktop placement |
| Phone, below 768px | Existing bottom sheet opens; expand to an almost-full-height chat view for sustained typing | Keep one active sheet; canvas can be returned to explicitly |
| Short landscape | Composer/header remain reachable; body scrolls | Keyboard must not cover Send/Use/Close |

Choose panel transitions from actual available canvas width, not device names alone. Preserve drafts/results when changing layout. Never introduce page horizontal scrolling or a second row of hidden icon controls.

### 6.2 Phone wireframe

```text
+----------------------------------+
| Assistant                [H] [x]  |
| Oak Design . Generate background |
+----------------------------------+
| [Applied listing] [Brand]         |
|                                  |
| Request / clarification          |
|                                  |
| Result preview                   |
| [Use background] [Keep current]  |
|                                  |
+----------------------------------+
| Describe the change...           |
|                                  |
| [+] [Style v] [Quality v]         |
| [Generate . quoted credits]      |
+----------------------------------+
| safe area / keyboard boundary    |
+----------------------------------+
```

History and references open as accessible replacement sheets, not small nested popovers over the keyboard. Use 44px touch targets. Keep accepted actions visible without requiring horizontal scrolling.

### 6.3 Typography, colors and controls

Use the existing V3 font stack, light/dark surface tokens, text colors, borders and Navy/Teal accents. Suggested type scale: 15–16px panel heading, 13–14px messages and body copy, 11–12px metadata. Mobile composer text is at least 16px to avoid unintended browser zoom. Verify contrast rather than relying on nominal token names.

Icons inherit their action's foreground color, including hover/focus/disabled states. Do not use the generic muted SVG fallback on active actions. Icon size is normally 16–18px, consistent with surrounding editor controls. Label important controls; reserve tooltips for explanation. Use one More level. Avoid redundant destination labels that look like disabled menu actions.

Style chips have selected state beyond color. Message surfaces should not compete with the primary Use action. Keep stop/error/credit treatments distinct without introducing unrelated accent palettes. Support reduced motion and stable message dimensions while assets load.

### 6.4 Accessibility and focus

- Panel has an accessible name and a clear Close action. Closing restores the opener or a valid fallback.
- Composer, attachment controls, scope picker and all result actions are keyboard reachable.
- New messages do not steal focus from the composer or a user reading history.
- After a submitted clarification, focus returns to the expected input; after opening a review dialog, focus moves into it.
- Escape closes the innermost picker first; unsent text is preserved. Closing the panel never accepts or cancels a paid task implicitly.
- Use a polite status region for request stages, a clear alert for actionable errors and a visible way to jump to the latest response.
- Never encode factual confidence, selected scope or disabled status by color alone.

## 7. State and error contract — P

| State | What the user sees | Allowed next step | Required persistence behavior |
|---|---|---|---|
| Empty | Two guided tasks and examples | Select task/type | No mutation |
| Draft | Directions, context, quote pending/ready | Edit/remove/context review | Preserve draft across panel close |
| Uploading | Per-file progress/state | Remove/retry as supported | Do not submit missing file references |
| Clarification | One specific missing choice | Choose target/task/facts | No generation until sufficient input |
| Awaiting quote | Cost being calculated | Continue editing | Old quote invalidated |
| Ready | Scope and quoted cost | Submit once | Capture immutable request context |
| Running | Real stage and job identity | Hide; cancel only if supported | Recover existing job after reconnect |
| Partial/failed | Clear per-output failure | Retry with cost disclosure | Keep successful outputs and draft |
| Preview | Candidate comparison | Use/Keep current | No canvas/history/autosave write |
| Stale | Inputs or target changed | Review/recreate against current context | No silent acceptance |
| Applying | Specific Use action disabled | Wait | One atomic mutation, no duplicate apply |
| Applied | What changed and saved/unsaved status | Continue or normal Undo | Record action/result relation |
| Permission/session failure | Sign-in/access explanation | Reauthenticate where appropriate | Do not replay mutation after auth automatically |
| Quota unavailable | Current operation's cost/eligibility explanation | Change supported settings or review plan | No fabricated generation success |

Error copy should say what happened, what is retained and the next action. Examples: “Your background is ready, but this Design changed. Review it against the current version.”; “Upload failed. Your message is still here.”; “This request finished in another Design. Open that Design to review it.”

Do not promise automatic refunds, free retries or true job cancellation until billing/provider behavior is implemented and tested.

## 8. How to build this in our product — P

### 8.1 Keep the existing architecture

Use Wouter for navigation, Zustand for canvas/session UI state, React Query for server state, NestJS for business operations and Prisma for persistence. Reuse the existing generation orchestration, conversation APIs, R2 uploads, WebSocket progress and REST status retrieval where their contracts fit. Express remains proxy/legacy routing, not the new Assistant business layer.

Do not replace the editor or let a model emit executable client code. Requests should resolve to allowlisted, validated proposal types: text suggestion, background candidate, new-design candidate, or later a restricted design-patch proposal.

### 8.2 Required boundaries

```text
Current V3 session + explicit context chips
                    |
           Context snapshot adapter
                    |
      Authenticated Assistant request + quote
                    |
       Existing generation / proposal service
                    |
         Progress + stored candidate result
                    |
          UI preview and scope review
                    |
     Revision/ownership/capability validation
                    |
         Existing canvas / Listing actions
                    |
          One accepted history step
```

The context adapter resolves Design identity, applied/pending facts, overrides, selected element IDs, approved asset references and brand inputs. It passes only necessary inputs and retains provenance. It must not infer property truth by scraping visible canvas text.

### 8.3 Conceptual records and API responsibilities

These are proposed contracts, not existing endpoints or a database migration prescription:

| Record/operation | Minimum responsibility |
|---|---|
| Assistant session | Design association, authorized user/workspace, conversation identity and title |
| Request | Unique idempotency key, task, explicit context revision, selected scope and validated inputs |
| Cost quote | Supported operation/settings, quoted credits, expiry/version and server-side eligibility |
| Job | Stable identity, real status/stages, provider correlation, terminal result and billing state |
| Proposal/result | Output type, artifact metadata, source revisions, supported acceptance operation and limitations |
| Accepted action | Proposal identity, target revision, accepted fields/elements and history/receipt association |
| Media reference | Ownership/workspace scope, storage identity, accepted type, intended use and retention policy |

Server authentication/authorization applies to every reference and operation. Never trust a client-supplied owner ID. The client may request an operation, but cannot authorize access or settle billing.

Existing user-global conversations require a deliberate migration/compatibility policy before adding Design-scoped history. Unassociated older chats should remain visibly unassociated; do not attach them to the currently open Design by guesswork. Persist server-verifiable message/result metadata, not client assertions that an AI operation completed.

### 8.4 Cost and execution safeguards

Cost is provided by the backend, not hardcoded into prompt chips. Obtain a fresh quote when quality, output count, dimensions, reference processing or operation changes. The submit button clearly carries the current cost; an expanded summary explains what is being purchased when necessary.

Use idempotency for submit, terminal-event reconciliation and any charging reservation/settlement. Network retries and duplicate WebSocket events must not create another charge. A new regeneration has a new explicit cost decision. Cancellation must distinguish client transport abort, stopping UI tracking and actual provider job cancellation.

No current external API prices are assumed by this document. Monetary cost estimates require a separately verified provider/pricing and usage-volume exercise.

### 8.5 Global product and connector strategy

Start with reviewed manual/saved Listing data in all supported countries. Store normalized currency, amount, area and units with explicit locale/language presentation. Keep provider identity, fetched-at time and verification status separate from AI-generated wording when country connectors arrive.

Country-specific connectors later feed the same pending/review path; the Assistant does not become a universal MLS/RERA scraper. Country availability and licensing remain separate integration work. A generated description cannot confer official verification on a property or agent.

Property photo ranking remains excluded. Users choose photos. AI-generated decorative backgrounds are distinct from verified property photographs. Do not automatically alter a real listing photo's physical features, substitute synthetic property imagery, assign photo roles or claim scene accuracy.

## 9. Delivery sequence and scope reconciliation — P

| Slice | Deliverable | Depends on | Exit condition |
|---|---|---|---|
| A. UI prototype and contract | V3-themed guided panel, composer, context summary, result comparison and phone sheet using fixtures; separate later-phase fixtures for section 12 tags, refinement menus and contextual editing | This specification and approved existing shell | User reviews desktop/light/dark/phone flows and which controls belong to each delivery phase; no paid generation needed |
| B. Initial Assistant milestone | Create design / Generate background, quote, existing generation pipeline, review/Use, protected linked text | Reconciled US-EDIT-023 and cost stories | Real end-to-end generation and background-only mutation tests pass |
| C. Reliable sessions and recovery | Design-scoped history, durable jobs, reconnect, idempotency and late-result handling | Explicit conversation/job/ownership contracts | Cross-account/design isolation and retry/billing checks pass |
| D. Conversational refinement | Selected text/style proposals, context mentions, clarification and explicit scope | Separate conversational story/epic; C | Multi-turn edits remain reviewable, bounded and undoable |
| E. Optional expansion | Region editing, richer reference types, campaign sets or reusable workflows | Individual capability, cost and quality validation | Each feature has its own approved product scope |
| Separate country work | Provider adapters, licensing and country-specific review/provenance | Country discovery and contracts | Provider facts enter pending review and never masquerade as AI verification |

Do not place all of C–E into the current L-sized creation story. Estimate after the contracts are sliced and providers are confirmed; the presence of an existing chat component does not make a full design agent a styling-only task.

## 10. Acceptance scenarios for the proposed Assistant

These scenarios define future acceptance; they are **not claims of tests already written or passed**.

| ID | Scenario | Expected result |
|---|---|---|
| A01 | Open Assistant at 1440px and 375px | One named Assistant surface; composer and Close reachable; draft retained on close/reopen |
| A02 | Choose Generate background on a populated Design | Task states background-only scope; current linked text and photos remain untouched during preview |
| A03 | Accept a background candidate | Exactly one history step; text strings, bindings, pending/applied facts, non-background image elements and overrides unchanged; only the explicitly designated background changes |
| A04 | Preview or Keep current | No dirty-state, save request or history mutation |
| A05 | Paste a seller message containing changed price/contact | Dedicated fact review; existing facts/contact unchecked; no silent source or canvas update |
| A06 | Generate with pending facts present | Pending/applicable context is visible; no silent use of changed facts in current-artwork refinement |
| A07 | Rewrite a linked headline in a later phase | Explicit per-design customization or source-review choice; no accidental global property change |
| A08 | Change selection after submitting | Result retains original targets; late acceptance validates revisions and never retargets silently |
| A09 | Switch Designs/accounts during generation | No result or mutation leaks into the new Design/account |
| A10 | Double-click submit; reconnect; receive duplicate terminal event | One job and one billing decision; retrieve prior job rather than submit again |
| A11 | Remove/replace a reference or change quality | Quote/context invalidated; stale inputs cannot submit under the prior quote |
| A12 | Upload fails or provider rejects a format | Draft remains; per-file explanation and retry/removal; no fictitious attached reference |
| A13 | Insufficient quota or expired authentication | Clear recoverable state; no fake success or automatic mutation replay |
| A14 | Edit manually while a proposal is pending | Stale acceptance is blocked or explicitly regenerated against current state |
| A15 | Undo after accepting, then continue manual editing | Normal history restores only the accepted coherent action; old chat cards cannot overwrite later work |
| A16 | Save a reusable Template from an AI raster poster | Baked-in factual pixels are detected/declared unsupported for automatic sanitization; metadata removal alone is insufficient |
| A17 | Use Hindi/English copy, GBP/CAD/INR/USD and area variants | Explicit language/locale formatting; factual values not converted or invented implicitly |
| A18 | Keyboard, screen reader, reduced motion and on-screen keyboard | Named controls, visible focus, safe shortcuts and reachable actions; no page horizontal overflow |
| A19 | Open historical conversation in another Design | Inspectable original context; no automatic application to current artwork |
| A20 | Ask for an unsupported edit or country lookup | Honest capability message and supported next action; no fictional connector or completion |

## 11. Next design-review package

Before feature coding, refine a fixture-backed prototype containing: empty guided state; context picker; pasted-fact handoff; running state; background comparison; stale result; history; upload error; quota state; phone keyboard layout; and later-phase linked-text proposal. Review the full journey with the approved V3 shell rather than approving isolated chat screenshots.

After UI approval, reconcile M-EDIT-08 and the affected stories/tasks, define the context/job/proposal contracts, then implement slices B onward. Retain the existing country-connector and manual-photo boundaries. This document does not close or harden stories and does not advance the previous stop-before-Assistant implementation checkpoint.

### Remaining interactive reference audit

When browser access is restored, inspect the supplied Lovart project without spending credits: empty composer, plus menu, mention picker, model/mode panel, existing conversation/result cards if present, history and responsive states. Record actual screenshots and dimensions, focus/keyboard behavior, result-card wording and available non-destructive controls. Only run generation or paid tools if separately authorized. Replace U entries with observed evidence; do not overwrite original proposal decisions merely to reproduce Lovart.

## 12. Screenshot gap review and expanded UI contract — revision 2

### 12.1 Are we on the same page?

**Partially.** Version 1 covered the main Assistant structure and safety boundaries, but did not fully specify the controls visible in these canvas screenshots. Mentioning chips, references and image tools in general was insufficient to implement this experience consistently. Version 2 adds their interaction contract; it does not claim the features already exist in V3.

### 12.2 Fully agreed and previously covered

- Explicit context chips, reference thumbnails, removable attachments and draft preservation were already required in sections 3.2 and 5.4–5.5.
- Guided starters, model/quality settings, visible generation cost and review before acceptance were already included.
- Quick Edit, Skills and model preferences were documented reference capabilities in sections 2.4–2.6.
- Listing truth, per-design customizations, manual photo choice, pending/applied separation and ordinary Save/Undo remain the correct product boundaries.

### 12.3 Critical divergences, ranked

| Priority | Screenshot feature | Coverage before this revision | Required correction |
|---|---|---|---|
| P1 | Selected-image context tag in chat; target plus reference tiles in direct tool | Partial: generic selection and reference chips | Define target versus reference roles, identity, confirmation and stale-target behavior |
| P1 | Color Theme / Background / Typography Vibe dropdowns | Partial: simple style chips and prompt starters | Define a separate structured refinement control, selected values, clearing and scope |
| P1 | Conversation composer versus contextual image-edit composer | Partial: separate tools mentioned, no concrete UI contract | Define two entries into one request/review pipeline; prevent conflicting drafts and silent application |
| P1 | Model, resolution, aspect and run cost shown together | Partial: settings and quotes defined generally | Bind the displayed quote and immutable submitted settings; distinguish actual output metadata |
| P2 | Plus menu with files, Skills, Connectors and assets | Partial: uploads and Skills mentioned separately | Define menu taxonomy and real capability availability for our product |
| P2 | Automatic-thinking notice and Agent dropdown | Manual modes described from documentation; dropdown unspecified | Prefer screenshot evidence for this observed UI; do not invent dropdown options or copy outdated modes |
| P3 | Response feedback and upgrade notice | Not explicitly specified | Add optional feedback/onboarding behavior; keep commercial notices separate from job state |

### 12.4 Chip taxonomy and interaction rules — P

The interface must distinguish the following controls rather than treating every pill as prompt text:

| Control | Our example | On activation | Does it start work? |
|---|---|---|---|
| Prompt starter | Write a concise headline | Inserts an editable draft; preserves existing text or asks before replacing it | No |
| Refinement dropdown | Color theme: Brand | Opens choices; choosing one sets a visible structured constraint | No |
| Context tag | Target: Hero image | Identifies an included resource; exposes role and inspect/remove actions | No |
| Workflow/task choice | Generate background | Selects a supported task and its required inputs/settings | No |
| Run setting | Quality: Standard | Changes supported execution settings and invalidates affected quote | No |

Selecting a refinement must not erase the draft, silently append accumulating hidden instructions, or create a paid operation. Show the chosen value on its chip, a clear/reset action and a visible selected state beyond color. Defaults must be inspectable. Unsupported controls are omitted or clearly explained; never render decorative choices that the request ignores.

Suggested real-estate mapping, subject to capability validation:

- **Color theme:** Brand, Neutral, Custom palette. Brand requires an available palette; it cannot imply an existing Brand Kit integration where none exists.
- **Background:** a decorative direction for the declared background task. It cannot replace a real property photograph or rewrite listing facts.
- **Typography:** a supported font/style direction for editable text proposals in the later phase. Changing lettering baked into an image is a separate generative image edit, with its own cost and limitations.

Luxury/Modern/Minimal remain style directions, not substitutes for these three controls. On desktop, a short row may wrap; at narrow widths use a labelled Preferences sheet with visible selected-value summary. Avoid a horizontal carousel of undiscoverable controls or nested More menus. Popovers support keyboard navigation, Escape and focus return; mobile uses a bounded sheet above the keyboard.

### 12.5 Context tagging and mention picker — P

Each context item records a stable resource ID and revision, resource type, authorized scope and intended role. Names and thumbnails are display metadata, not identity. Supported roles are explicit:

- **Target:** the eligible element/background the proposed operation may change.
- **Reference:** visual guidance; attachment does not place it on the canvas or authorize modifying it.
- **Facts:** the disclosed reviewed/applied listing snapshot used by the task.
- **Brand/Agent:** selected guidance and approved details needed for that request.

These roles describe request inputs, not automatic property-photo ranking or stored photo-role assignment. A manually selected property photo remains user controlled.

Typing @ opens an accessible resource picker for supported V3 resources. Group results by Listing, Agent, Brand and Canvas elements; offer only resources the user can access. Preserve the typed draft when the picker closes. Keyboard selection and pointer selection produce the same tag. Prevent duplicate role/resource pairs and explain the context limit before adding excess items. Never auto-send on mention selection or IME confirmation.

Canvas selection can suggest a target. Explicitly adding it pins the draft to that target. If selection changes, retain the confirmed tag and offer Use current selection; do not silently redirect the request. A removed, locked or unsupported target blocks the relevant operation with an explanation rather than falling back to whole-design editing. Sent requests retain their original context; acceptance still validates current revisions.

Tags show a thumbnail/type icon, role and short name, with the complete accessible name and an independent remove action. Inspect reveals source/revision and whether facts are applied or pending. Removing a reference preserves text; removing a required target returns the task to a clear needs-target state. Attachment upload/errors and quote changes remain governed by sections 5.5 and 7.

### 12.6 Assistant versus contextual editing — P

Keep the existing proposed right-hand Assistant in Buildographic. Lovart's left-side chat is evidence about its layout, not a reason to displace our Listing navigation.

The later contextual Edit with AI entry preselects an eligible target and opens a compact composer when space permits. It contains target/reference tiles, directions, supported refinements, task settings and a quoted Generate action. Both entries use the same context validation, job identity, result review and acceptance pipeline. Neither may bypass the protections of the other.

Maintain one active draft per editing surface/task with explicit handoff: moving a contextual draft into Assistant carries its target, references, text and settings together. If Assistant already contains an unsent draft, offer Keep existing draft or Switch to this edit; never overwrite it silently. Closing the compact editor preserves its draft. Mobile opens the existing Assistant sheet instead of overlaying a second floating composer on the image and keyboard.

```text
+-----------------------------------------------------+
| Edit with AI                              [Open] [x] |
| [Target: Hero image x] [Reference: Style x] [+ Add]   |
| Describe the change...                              |
|                                                     |
| [Color: Brand v] [Background v] [Typography v]        |
| [Format v] [Quality v]     [Generate · quoted cost]   |
+-----------------------------------------------------+
```

This is a proposed contract for a later phase, not proof that every shown edit is supported. Initially, background generation uses the same clarity of context and settings within the guided Assistant, without exposing arbitrary selected-image editing.

### 12.7 Modes, settings, cost and outputs — P

Task type, orchestration strategy and generation model are separate concepts. Do not copy Thinking/Fast controls from the older documentation or invent an Agent dropdown with unimplemented modes. Initially expose the two supported guided tasks. Later automatic routing can choose a supported operation, but must disclose what will run and obtain the applicable quote before paid generation. A provider/model selector is optional and appears only where meaningful supported choices exist; Lovart's model names are not our availability commitments.

Derive proposed dimensions from the current task/canvas or an explicit user choice. Show aspect, resolution/quality and any fit/crop choice together where relevant. Do not silently change the current canvas dimensions to match a generated asset. A quote is bound to the validated task, target, references and settings; changing any price-affecting value invalidates it. The server confirms the same settings when creating the job.

Show actual returned pixel dimensions separately from requested output settings. If a provider returns a different size/aspect, explain the discrepancy and offer supported fitting/retry choices before acceptance. Do not trust dimensions written in conversational prose as artifact metadata. The screenshot inconsistencies in section 2.8 are a reason for this requirement, not evidence of a confirmed Lovart execution bug.

The lightning/14 display is observed Lovart UI; it establishes no Buildographic tariff or charging policy. Use our own server-supplied credit quote and accessible text. Upgrade messaging is separate from run eligibility, errors and results. Dismissing a promotion must not dismiss the draft or change execution settings.

Optional response feedback records the relevant message/result and user choice. It must not trigger regeneration, undo, sharing or a charge. An automatic-strategy onboarding notice may be dismissible when that capability actually ships; it is not required decoration for the first guided release.

### 12.8 Still missing: evidence and product decisions

Unopened refinement, Agent, Skills and Connectors menus remain unverified. The screenshot alone cannot establish defaults, multi-select behavior, request serialization, reference removal, attachment placement, exact credit semantics, result insertion, feedback storage or responsive behavior. Those are later interactive audit items, not blockers to writing our own explicit contract.

For Buildographic, confirm supported providers/operations, retention limits and quality/cost choices before implementing their controls. Keep country-specific property connectors outside the initial Assistant scope. Our plus menu should start with **Upload reference** and **Choose from uploads**; later add supported **Listing/Brand context** and approved **Workflows**. An asset used as a reference must not be confused with Add to design. Omit Connectors until real integrations exist, or show an honest separately labelled future feature without a functioning-looking connection action.

### 12.9 Risk register

| Gap | Impact | Likelihood without a contract | Priority |
|---|---|---|---|
| Display-name-only or silently changing target | High: wrong element/design receives edit | High | P1 |
| Refinement choices become hidden prompt text | High: UI and submitted intent diverge | High | P1 |
| Contextual edit bypasses review/protected facts | High: listing/photos change unexpectedly | Medium | P1 |
| Settings and displayed quote describe different jobs | High: cost/output surprises | Medium | P1 |
| Decorative connector/mode menus overpromise support | Medium: misleading product workflow | High | P2 |
| Raster typography presented as editable text | High: false output/editability expectation | Medium | P1 |

### 12.10 Additional future acceptance scenarios

These extend section 10; they are proposed acceptance criteria, not implemented tests.

| ID | Scenario | Expected result |
|---|---|---|
| A21 | Choose and clear a refinement dropdown value | Visible value and structured intent agree; draft remains; no job starts |
| A22 | Add target and reference for one image edit | Roles remain distinct; only target is eligible for the reviewed mutation |
| A23 | Confirm target A, then select canvas element B | Draft remains targeted at A until explicit switch; sent requests never retarget |
| A24 | Delete/lock target before submit or acceptance | Relevant action blocks with explanation; no whole-design fallback |
| A25 | Use @ picker with keyboard/IME or duplicate item | Correct authorized resource/role is tagged; no duplicate or unintended submit |
| A26 | Change model/quality/aspect after quote | Quote invalidates; submit cannot use mismatched prior settings |
| A27 | Receive output dimensions different from requested | Actual metadata is displayed; fit/retry decision is explicit; canvas dimensions unchanged |
| A28 | Transfer contextual edit to an occupied Assistant draft | Explicit draft choice; text, target and references are preserved without silent overwrite |
| A29 | Request typography refinement on raster versus editable text | Appropriate supported operation, cost and editability limits are disclosed |
| A30 | Open plus menu before country connectors exist | Only available actions are actionable; no implied MLS/RERA lookup |
| A31 | Dismiss notice or give response feedback | Draft/result remains; no job, charge, mutation or sharing occurs |
| A32 | Open refinement/context controls at phone width with keyboard | Reachable labelled controls and Close; no overlapping composers or horizontal page overflow |

### 12.11 Recommended next actions, ranked

1. Add the chip taxonomy, role-aware context picker and selected-target handoff to the fixture prototype. Review desktop/light/dark/phone states together with the existing V3 shell.
2. Prototype both contextual editing and Assistant composition, including occupied-draft handoff, missing target, changed selection and invalidated quote. Clearly label the contextual editor as later-phase scope.
3. Reconcile the initial guided milestone separately from conversational refinement, image editing and workflows. This revision does not add those capabilities to US-EDIT-023 or mark stories ready/done.
4. Validate provider capabilities and the context/quote/job/proposal contracts before wiring live controls. Country connectors and property-photo ranking remain deferred; manual photo selection remains supported.
