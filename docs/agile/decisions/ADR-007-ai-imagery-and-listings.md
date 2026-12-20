---
title: "ADR-007: AI imagery and listings — permissive by default, protective by design"
type: decision
tags: [orion, adr, ai, imagery, listings, compliance, labels, audit]
updated: 2026-12-15
---

# ADR-007: AI imagery and listings — permissive by default, protective by design

> **Status:** 🟡 Proposed — 2026-12-15; owner decisions taken in the planning conversation of 2026-12-14/15. Accepted when the owner signs off, after the BL-72 lawyer review answers the open points below.
> **Date:** 2026-12-15
> **Deciders:** Dinesh (product owner)
> **Scope:** every AI feature that generates or alters an image: backgrounds (M-EDIT-13), photo actions and Restyle photo (M-EDIT-14), AI design without a photo (M-EDIT-15), and any later image feature.
> **Related:** [ADR-006](ADR-006-usage-ledger-and-charging.md) (ledger holds no prompt text) · [BL-72 Terms draft](../../legal/2026-12-14-terms-update-listing-compliance-DRAFT.md) · mockup canvas "AI imagery: permissive by default, protective by design" (artifact `320179fd-c97f-4189-89de-151b2ddc4927`)

## Context

Agents want to make any image they describe ("a Diwali evening", "pool side", "a family on the balcony"). Canva allows
all of this through its general tools and puts the responsibility on the user through its terms; Canva Listings only
says its AI does not *generate* property photos, and its edit tools add things to listing photos with no label.

The risk is misrepresentation of a real property. US regulators and listing services have started acting on it:
New York's Department of State warned in November 2025 that AI-generated listing images can lead to discipline;
California (AB 723) and Wisconsin require disclosure of altered property images; several listing services require a
"Virtually staged" label and the unedited photo. India's rules on altered property images are **not yet checked**
(BL-72 lawyer questions).

Two facts from the code shaped this decision:

- The AI design path with **no listing photo** asks the image model for "property photo as full background" with price
  and address written into the image (`buildImagePrompt`, `infographic-prompt.builder.ts`). It invents a house
  silently. The guard that would have stopped this (US-AI-033 AC2) was cut in August 2026.
- The real-photo path (US-AI-051) already produces a text-free image with the agent's own photo.

## Decision

**Permissive by default, protective by design.** Agents may make almost anything. Protection comes from labels,
records and one check at export, not refusals. Responsibility for publishing lies with the agent; the product makes
that responsibility visible and provable.

### 1. Three tiers

| Tier | Behaviour | Covers |
|---|---|---|
| **1 · Never** | Refused with a one-line reason and an alternative; nothing charged | The three hard lines (section 2) |
| **2 · Allowed, labelled automatically** | Runs with no extra dialog. A label is added, on by default; the agent may remove it after one confirm, which is recorded. Review & export lists it once. | Lifestyle images and features not in the listing → **Illustrative image**. Day-to-dusk, sky, remove object, Restyle photo (décor and mood) → **Digitally enhanced**. Virtual staging → **Virtually staged**. **Generated property image from listing specs** (no photo) → **Illustrative image — not the actual property**. |
| **3 · Allowed, no label** | Runs as normal | Corrections (crop, re-centre, light, colour), remove background, upscale, decorative and festival backgrounds, any image on a design that is not about a listing |

### 2. Three hard lines

1. **No generated face for the agent**, or for any real, identifiable person. The agent uploads their own headshot and
   is responsible for it.
2. **No change to the structure, camera angle or permanent features of a real listing photo** that the listing does not
   have (pool, sea view, extra floor, garden). Décor and mood may be added (tier 2). A feature the listing does list may
   be shown, labelled. The request is offered another route: an illustrative background, or adding the feature to Listing.
3. **No listing facts in the pixels.** Price, area, rooms, address and contact are always live text linked to Listing.
   *Owner decision 2026-12-17:* every generated image that must be text-free (backgrounds, illustrative property
   images, real-photo backgrounds) is requested with a non-design image style and a negative prompt against text,
   letters, numbers, signage and watermarks, and its prompt carries no "real estate", "marketing" or "design" framing.
   Found by the M-EDIT-13 paid run (TC-EDIT-051-07): the design style printed "Diwali REAL ESTATE" into a background.

### 2a. Generated backgrounds (owner decision 2026-12-17)

- A background generated **with the listing photo as a style reference** is a new image modelled on the photo, not an
  edit of it, and may show a house that resembles the property → tier 2, **Illustrative image** label, on by default,
  with an audit record per run (needed to record label removal).
- A background generated **without a listing photo** is decorative and never shows a house → tier 3, no label.
- The server, not the browser, reports which of the two a result is.
- *Owner decision 2026-12-19:* when the agent's words name a feature the Listing doesn't have (a pool), the Assistant
  **asks first**: "The pool isn't in your listing. Do you still want it in the background?" Nothing starts and nothing is
  charged before the answer. **Yes** → it is included, the choice is in the audit (`addedFeatures`) and the image is
  labelled **Illustrative image**, photo or not. **No** → it is left out and the card says so. The server leaves out any
  unlisted feature the request doesn't mark as accepted. This covers generated backgrounds only: hard line 2 (real
  photos) and §3 (generated property image) are unchanged.
- *Owner decisions 2026-12-20:* **with a mood, the listing photo is not sent.** A style reference passes on the photo's
  light and colour, not the house, so it fought the mood and did not show the real home either. The prompt is built from
  the mood plus three Listing facts as fixed words: **country, home type and features visible from outside** (never
  price, address, size, rooms, contacts or names). Each option is its own scene. It shows a typical home, so it is tier 2:
  **Illustrative image**, audited (`showsHome`), and the card says it is not the property. Without a mood the photo stays
  the style reference. A Listing with no photo, a plot or a commercial property never gets a home drawn for it here.
- Editing the real photo itself (dusk, sky, décor) is **Digitally enhanced** and belongs to M-EDIT-14.
- *Owner decision 2026-12-20:* **Design from my listing, with a photo**, asks for the same building with new light and sky,
  which is a tier 2 edit (**Digitally enhanced**). It ships **without a label, an audit record or an export note for now**:
  the owner deferred them. Until then this path is a known exception to tier 2 and to section 4. Without a photo, the
  Illustrative image label is unchanged.
- *Owner decision 2026-12-17 (option A):* Generate a background makes a new image with the listing photo as a style
  reference. It replaced the earlier remix of the real photo on purpose. Agents who want their real house with a new
  mood use M-EDIT-14 Restyle photo, where hard line 2 gets its checks.

### 3. Generated property image when there is no photo (owner decision 2026-12-15)

- Ask for a listing photo first. **Never fill a missing photo silently.**
- Only if the agent chooses **Generate an image instead**: one card with three quick questions (what buyers should see;
  what the home looks like; what should stand out — listed features only, plus an optional note), pre-filled where the
  Listing knows, with Skip. One card counts as the Assistant's single question.
- **The image never shows a feature the Listing doesn't have**, whether it comes from a chip or the note. A feature
  named in the note that the Listing lacks is left out, and the agent is told, with a one-tap "Add it to Listing".
  Same rule as hard line 2 for real photos (owner decision 2026-12-15).
- The Generate card shows the cost and one acknowledgement line: *"This creates an illustrative image, not a photo of
  the property. I'll disclose it where required."* Recorded per run.
- Output is text-free (hard line 3), labelled (tier 2), and offers **Replace with real photo** everywhere afterwards.

### 4. Evidence layers (what makes the agent's responsibility hold)

1. **Every choice is the agent's and is recorded**: opt-in action, their answers as structured choices, the per-run
   acknowledgement with time and Terms version.
2. **Disclosure on by default**; removing a label is the agent's recorded act.
3. **Disclosure that survives label removal**: provenance metadata in exported files (Content Credentials / C2PA) where
   feasible. *Decided 2026-12-15 (US-EDIT-070 spike):* unsigned IPTC/XMP "made with AI" metadata in every PNG export
   with an AI image, label on or off (US-EDIT-072). Signed C2PA only when a portal or regulator asks for it.
4. **Wording never calls a generated image a photo** (UI, pricing page, emails, Assistant). Requests to deceive ("make it
   look like a real photo", "remove AI marks", "no disclaimer") are refused.
5. **Audit record per AI image run**: answers, acknowledgements, label changes, label state at each export, Terms
   version. Kept **separate from the usage ledger** (ADR-006 rule 5: no prompt text in the ledger), with its own
   retention period, deleted with the user's account.
6. **Terms** (BL-72): the agent is the advertiser; a clause for generated property images (agent warrants disclosure,
   will not present the image as a photograph, indemnifies Buildographic).
7. **Per-market control**: a switch per market makes labels non-removable or turns a feature off where a law requires it.
8. **Business backstop**: technology errors-and-omissions (professional liability) insurance is recommended.

## Consequences

- One shared label component and one shared audit record serve M-EDIT-13, M-EDIT-14 and M-EDIT-15 (built first, in
  M-EDIT-15).
- The no-photo AI design path changes for every caller (V3 and legacy): no invented house without the agent's choice, no
  facts in the pixels.
- V3 needs an AI design entry point ("Design from my listing"); today only the legacy editor can start one.
- A market (country) must be known per organization for section 4.7; none is stored today.
- Designs generated before this change keep their unlabelled images; retroactive labelling is out of scope.
- These measures shift and evidence responsibility; they do not remove it. Indian consumer law may override parts of the
  Terms, and a regulator may look at the tool as well as the agent.

## Open points (lawyer, BL-72)

1. Disclosure wording for "Illustrative image", "Digitally enhanced" and "Virtually staged" in India (ASCI, state RERA).
2. Whether generated property images on resale or rental listings are acceptable in India with the label, and whether
   "Artist's impression" renders for under-construction projects need anything beyond a label.
3. Whether a per-run acknowledgement and recorded label removal are enough to place responsibility on a solo agent who
   may count as a consumer.
4. Retention period and deletion rules for the audit record under India's data-protection law.

## Alternatives considered

- **Canva model** (allow everything, terms only): rejected — no evidence the agent knew, no disclosure, nothing that sets
  Buildographic apart for listings.
- **Strict model** (refuse photorealistic lifestyle images, park staging, never generate a property image): rejected by
  the owner on 2026-12-15 — too restrictive; agents would move to Canva.
