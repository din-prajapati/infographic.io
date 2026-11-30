# Lovart reference spec and AI Assistant plan

Date: 2026-11-15. Branch: `codex/v3-listing-responsive-handoff` (file is untracked; not committed).

Purpose: record what Lovart's design agent actually does, as observed in a logged-in session, and what Buildographic's AI Assistant takes from it.

Mockups (main checkout, untracked):

- `Mockups/buildographic-ai-assistant-v3/` — bar and panel layouts side by side. Superseded in direction by section 3 below, but still the latest built mockup.
- `Mockups/buildographic-ai-assistant-v4/` — **the Quick edit + panel design in section 3** (built 2026-11-16). Credit amounts, the photo enhancement tier and AI lettering appear in it as proposals.

## How this was gathered

- Observed live on 2026-11-15 in the owner's Lovart account, project "AI Lineart Upscaling Cover Design", through the Claude in Chrome extension.
- Observation only. No prompt was sent and no credits were spent (balance read 30 before and after). One test comment pin was added and deleted.
- Not exercised, because each would spend credits: sending a prompt, Quick edit's Run, Upscale, Remove BG, Split layers, Remix. What the agent looks like *while* working is inferred from the finished thread, not watched.
- Three screenshots supplied by the owner the same day added: the panel's empty state, the open Typography Vibe menu, and a second image regenerated with chrome lettering.
- Lovart's public pages were read earlier; where they disagreed with the live product, the live product wins.

## 1. Lovart, as observed

### 1.1 Layout

| Area | What is there |
|---|---|
| Left panel (about a quarter of the width) | Chat thread with the prompt box at the bottom. Header: project title, new chat, History (searchable list of past chats), Maximize chat, Collapse chat. |
| Canvas (rest of the screen) | Infinite canvas (built on tldraw). Images carry a name label and pixel size when selected. |
| Canvas toolbar, bottom centre | Select · Comment · Sketch (Frame, Pencil, Text, Rectangle, Line, Arrow, Ellipse, Polygon, Star) · Image Gen menu (Image Gen, Video Gen, Font Gen). |
| Top bar | Reference, Assets, Pinterest, Lovart Clipper; page tabs; credits counter (a number with a bolt icon); Share. |
| Bottom right | View utilities and zoom percentage. |

### 1.2 Panel empty state

Before any conversation, the panel shows a centred heading, "What do you want to design?", with four starter pills stacked under it: **Add your reference, Start from skill, Add your brand kit, Connect Pinterest**. The prompt box stays at the bottom. The pills are replaced by the thread once a conversation starts.

### 1.3 Prompt box

- Placeholder: `Start with an idea, "@" for context, "/" for skills`.
- `+` menu: Add files, Skills, Connectors, Add assets.
- Mode menu: Agent (default), Agent Plus ("Everything in Agent. Plus slides, sites, and more."), Image Gen, Video Gen.
- Models panel: Image / Video tabs, a list of models with quality variants (Auto, Low, Medium, High, xhigh), and an **Auto** toggle that is on by default. A notice states "Thinking mode is now automatic".
- `@` opens a picker: "This project" (canvas items by name) and "Model".
- `/` opens Skills: Explore, Favorites, Personal; each skill has a Details link.
- The send button is a voice button while the box is empty and becomes send once there is content.
- **Selecting an image on the canvas adds it to the prompt box as a chip.** Hovering the chip previews the image.

### 1.4 How the agent communicates

Read from the existing thread:

1. User message, with the chosen skill shown as a chip inside the text.
2. Terse step lines, one per line with an icon: "Skill file read", "Skill ready".
3. Clarifying questions, asked one at a time as multiple choice, each with **"Skip this question"**. The answered pair stays in the thread as `Q: … A: …`. Two were asked here (visual style; where the cover will be used).
4. Result: the model name, a thumbnail of the image, then a short paragraph that includes format and **states its assumptions** ("Since the content topic and target audience weren't specified, I kept the design neutral…").
5. Thumbs up / thumbs down under the result.

### 1.5 Selected image

- Floating toolbar above the image: **Quick edit · Upscale · Remove BG · Split layers · … · Remix · Download · Share**. Remix appears on generated images.
- "…" menu: Expand, Eraser, Crop, Adjust, Multi-angles, Vectorize, Motion, Edit text, Flip & rotate, Move object, Mockup, Customize toolbar.
- A sparkle button on the image opens **"How I created this"**: Subject, Style, and chips for model, aspect ratio and quality.

### 1.6 Quick edit

- Opens a small prompt directly under the selected image ("Describe your edit here").
- Its button reads **"Run" with the credit cost on it** (14 here).
- Under it, after a short "Loading Suggestions…", three suggestion menus appear: **Color Theme, Typography Vibe, Background**.
- Each menu lists named options; Typography Vibe offered Glossy 3D Plastic, Rugged Industrial Concrete, Glowing Neon Light, Brushed Gold Foil. The highlighted option shows the same cost (14).
- **A Quick edit regenerates the whole image.** The second image in the project has "DONE" in chrome lettering: the text effect is baked into the picture as pixels, not kept as text.

### 1.7 Comment pins (pointing at things)

- The Comment tool has three modes: point, freehand, region; plus "All comments".
- Clicking drops a **numbered pin** with an "Add description" field.
- Lovart **recognises what is under the pin and labels it** (a pin on the headline was labelled "letter O"). The label is a menu, so the target can be changed.
- The pin popover has Send and "Add to chat". The pin also appears in the prompt box as a numbered chip next to its image.

## 2. What Buildographic takes from it

| Lovart | Buildographic AI Assistant | Reason for the difference |
|---|---|---|
| Quick edit under the selected image | **Quick edit under the selected element** (section 3) | Same idea, on real layers |
| Left chat panel with thread | **Assistant panel, docked right** (section 3) | Our left side already holds the rail panels |
| Empty-state starter pills | Centred starter pills in the panel (section 3.3) | Ours start from the listing, not a reference |
| History in the panel header | History icon in the header, before the collapse icon | Same |
| Selection becomes a chip in the prompt | Same, when the panel is open | None |
| Numbered pins, auto-labelled, each with a description | Selected elements appear as chips with the layer's name | Our selections are real layers, so the label is exact |
| Cost on the Run button | Cost on Run, on the pill, or on the send button | One-credit actions do not need a separate confirm step |
| Suggestion menus by category | Menus that depend on the element type (section 3.2) | A price needs different options from a photo |
| Multiple-choice questions with Skip | At most one question, with Skip | The listing already answers most questions |
| Result states its assumptions | An "I assumed…" line whenever it guessed | Same |
| Thumbs on results | Same | Cheap; feeds quality tracking |
| "How I created this" on the image | "How I did it" on each result and in History | Same |
| Terse step lines | Short step list; last step is always the facts check | Facts must be verified every time |
| Skills by `/` | Quick starts for a listing's life (Design ideas, Generate a background, Open house, Price improved, Sold, Festival greeting) | An agent's work follows the listing |
| Text effects by regenerating the image | Text effects as layer effects; text stays text (section 5) | Facts must stay exact and editable |

Deliberately not taken:

- **Model and mode pickers.** Agents should not choose models.
- **Infinite canvas, video, fonts, connectors.** Out of product scope.
- **New camera angles and other fabricated views of a property** (Lovart's Multi-angles, Move object, Eraser, Expand on listing photos). See section 6.
- **Lovart's visual style.**

## 3. Design direction: Quick edit plus panel

Agreed by the owner on 2026-11-15. This replaces the earlier "bar or panel" choice: the bottom Ask bar is dropped, and its jobs are divided between two surfaces.

### 3.1 The split

| | Quick edit | Assistant panel |
|---|---|---|
| For | One selected element | The whole design |
| Opens from | "Quick edit" on the element toolbar | The AI Assistant pill; closed by default |
| Sits | Directly under the element | Docked on the right |
| Typical asks | Shorter headline, Hindi, fit to box, re-centre photo, brighten | Design ideas, Generate a background, Open house or Sold version |
| Suggestions | Menus for that element type | Starter pills and Quick starts |
| Conversation | None: one ask, one result | Full thread, one question at most, "How I did it" |
| Cost | On the Run button ("Free" or the credit count) | On the pill or send button |

Rules that keep two surfaces coherent:

1. **One result pattern.** Both preview on the canvas with Keep / Discard and a "Not touched" line.
2. **One history.** Every Quick edit is logged into the panel's thread.
3. **Hand-over, not refusal.** A whole-design request typed into Quick edit opens the panel with that request filled in.
4. **Selection feeds the panel.** With the panel open, clicking elements adds them as chips. One element means Quick edit; several mean chips in the panel. This replaces the separate Point mode.
5. **Two surfaces, not three.** The bottom bar goes away.

### 3.2 Quick edit menus by element type

| Element | Menus |
|---|---|
| Free text (headline, tagline, button) | Wording, Size, Language, Effect |
| Linked fact (price, specs, contact) | Size only; the box states that the value comes from the listing |
| Listing photo | Framing, Light; enhancement options if that tier is approved (section 6) |
| Agent headshot, logo | Framing, Remove background |

### 3.3 Panel header and home state

- Header, left to right: title, **History icon**, **collapse icon**.
- Home state (no conversation yet), centred in the panel:
  - heading "What do you want to make?" with the listing named beneath it;
  - starter pills: **Design ideas from my listing** (Free), **Generate a background** (1 credit), **Make a version…** (Open house, Sold, Price improved), and **Fix N things** when there are any;
  - the prompt box at the bottom.
- On an empty canvas the pills are: Design from my listing, Generate a background, Start from a photo, Pick a template.
- The pills disappear once a conversation starts and return on a new chat.

### 3.4 Fixes it noticed

With no bottom bar, the count moves to two places: a small amber dot on each affected element, whose Quick edit offers the fix first; and the "Fix N things" pill on the panel home with Fix all. Proposed, not yet confirmed by the owner.

## 4. AI calls, cost and placement

Dividing rule: **anything that generates or alters an image costs credits; anything that only reads or writes text is free.** Free calls are still rate-limited. Credit figures are proposals, not existing prices.

| # | Call | What runs | Credits | Where |
|---|---|---|---|---|
| 1 | Rewrite headline / tagline / button | Text model | Free | Quick edit (text) |
| 2 | Translate (Hindi, Marathi, Gujarati, Hinglish) | Text model | Free | Quick edit (text) |
| 3 | Fit text to box | Rules, no AI | Free | Quick edit (text, linked facts) |
| 4 | Text effect preset (gold foil, glass, neon) | Text model picks an existing layer effect | Free | Quick edit (text) |
| 5 | Smart crop / re-centre photo | Vision model | Free | Quick edit (photo) |
| 6 | Brighten, straighten, colour-correct photo | Image filter, no generation | Free | Quick edit (photo) |
| 7 | Suggestion menus for the selected element | Text model | Free | Quick edit (automatic) |
| 8 | Remove background (agent headshot, logo) | Image model | 1 | Quick edit (image) |
| 9 | Upscale a low-resolution photo | Image model | 1 | Quick edit (photo) |
| 10 | Photo enhancement: day-to-dusk, sky | Image model | 2 | Quick edit (photo), labelled; needs approval (section 6) |
| 11 | AI lettering for the headline | Image model | 1 | Quick edit (headline only); later, needs approval (section 5) |
| 12 | Design ideas from the listing | Vision model + layout planner | Free | Panel |
| 13 | Generate a background (3 options) | Image model | 1 | Panel |
| 14 | Festival backdrop | Image model | 1 | Panel |
| 15 | Lifecycle version (Open house, Sold, Price improved) | Text model + rules | Free | Panel |
| 16 | Understanding the request; asking one question | Text model | Free | Panel (automatic) |
| 17 | Read pasted listing text into facts | Rules + text model | Free | Listing panel (already built) |
| 18 | Suggest field links | Text model | Free | Template Fields |
| 19 | New template with AI | Layout planner; +1 with a background | Free / 1 | Templates page |
| 20 | Fixes it noticed; export check | Rules, no AI | Free | Panel home, element dots, Review & export |
| 21 | Make a flat image editable | Extraction pipeline | Existing editable allowance | Existing control |

Credit-spending calls: four in Quick edit (8–11), two in the panel (13, 14), one on the Templates page (19, optional).

## 5. Text effects and AI lettering

Lovart restyles lettering by regenerating the whole image, so the result is pixels (section 1.6). Buildographic should not do that by default:

- **Default (call 4):** apply the look as a layer effect. The V3 editor already has an Effects panel with layered presets. The text stays real text: editable, exact, translatable, and free.
- **Optional later (call 11):** a generated image of the headline, for looks layer effects cannot reach. Headline only; never price, specs or contact. Generated lettering can come out misspelt, and the generation pipeline has had garbled-text problems before.

## 6. Photo remix: angle and lighting

The owner asked on 2026-11-15 to consider remixing property photos (angle, lighting). This partly reverses the earlier "photos stay real" rule. Proposed line:

| Tier | Examples | Proposal |
|---|---|---|
| Corrections | Crop, straighten, brightness, colour | Free, no label |
| Enhancements | Day-to-dusk, sky replacement, lighting mood | Allow, paid, with safeguards |
| Fabrications | New camera angle, adding or removing permanent features, changing the structure | Do not offer |

- **Lighting:** "virtual twilight" is an established real-estate photo service. The building is unchanged; only the light is.
- **Angle:** a new angle is a view no camera took. The model invents what was not visible, and a visiting buyer sees something different. That is a misrepresentation risk for the agent, not only a quality risk.
- **Safeguards for enhancements:** the original is always kept and the result is a separate copy; a small "Digitally enhanced" tag is added to the poster automatically; Review & export lists it.
- **Not verified:** advertising rules on altered property photos in India or other target markets. They vary and must be checked before launch.
- Angle and remix remain fine for non-listing images; a decorative backdrop derived from the photo's colours and mood is already covered by Generate a background.

## 7. Decisions

Taken by the owner on 2026-11-15:

- The Assistant asks **at most one question** before acting.
- **Quick edit plus panel** is the direction (section 3); the bottom bar is dropped.
- **History icon** sits in the panel header before the collapse icon.
- The panel's home state shows **centred starter pills**, including Generate a background and design ideas from the listing.

Open:

- Credit amounts in section 4, especially 2 for photo enhancement.
- Photo enhancement tier: allow day-to-dusk and sky with the "Digitally enhanced" tag, or corrections only at launch.
- AI lettering: later as proposed, or not at all.
- Placement of Fixes (section 3.4).
- Lifecycle Quick starts (Open house, Price improved, Sold) overlap Phase 2 story US-KIT-004.
- A plain click already selects a layer for manual editing; Quick edit and panel chips must reuse that selection.

## 8. Build plan

Each step is roughly one story and needs `/new-story` before implementation. assistant-ui (`@assistant-ui/react`, headless primitives and local runtime) is the intended base; see the mapping discussed on 2026-11-14.

| Step | Scope | Depends on |
|---|---|---|
| 1 | Mockup of Quick edit + panel (section 3) agreed — built as v4, awaiting owner review | Open decisions above |
| 2 | Spike: panel on the assistant-ui composer and local runtime, one streaming NestJS endpoint, two tools (restyle, rewrite headline), result card with Keep / Discard and the assumptions line | 1 |
| 3 | Panel: home pills, Design ideas, Generate a background, one question with Skip, cost on the button, listing context, History in the header | 2 |
| 4 | Quick edit: element toolbar entry, menus by element type, free text and photo calls (1–7), hand-over to the panel, logging into the thread | 2 |
| 5 | Paid Quick edits: remove background, upscale; photo enhancement if approved | 4 |
| 6 | Feedback and clean-up: thumbs, attachments, removal of `client/src/components/ai-chat/` | 3 |
| 7 | Fixes it noticed (rule checks on the canvas; no AI dependency) | — (can go first) |
