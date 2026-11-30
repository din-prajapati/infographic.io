# Session 2026-11-13 → 11-16 — MLS / RERA listing-import research + landing-copy hotfix

## Outcome

- **Research only, no feature built.** Answered: what US MLS integration costs, whether Buildographic promises it, how Canva's listing apps fetch MLS data, and what India has instead (RERA).
- **Hotfix committed, not pushed:** branch `hotfix/mkt/global-landing-copy` @ `9b61c5b` — `client/src/pages/LandingPage.tsx`, 3 lines. `npm run check` green; unit tests not run (copy-only, no test references the old strings).
  - L47 carousel card: format `"MLS Compliant Format"` → `"Branded Listing Flyer"`, badge `"MLS"` → `"Brand"` (title "Agent Branding Showcase" kept — branding is the selling point in India/UAE/UK).
  - L152 + L172 FAQ: "social media, MLS, and print" → "social media, property portals, and print".
  - Commit has **no** AI trailer (project rule overrides the session attribution reminder).

## Decisions

| # | Decision | Why |
|---|----------|-----|
| D1 | Don't build MLS import now | Per-MLS licence + paperwork; no paying US brokerage yet |
| D2 | Keep agent-branding as a global marketing angle; drop "MLS Compliant" | Claim was US-only and contradicted US MLS no-branding photo rules |
| D3 | Follow Canva's model: never hold MLS licences ourselves first — partners/CRMs carry the licence | Canva holds none; REConnect, Lofty, Rechat, Cloze, MLS Pipeline do |
| D4 | Design one **listing-import interface** on the Property model; sources plug in (manual, AI extraction, LensDeliver, CRM, MLS feed, RERA lookup) | Avoids vendor lock-in; works in every market |

## Key findings (sources in the chat; re-verify before budgeting)

**US MLS cost per market:** ~$250–450/mo all-in, $0–500 setup.
- Bridge Interactive: no platform fee, MLS fee only (Miami $85/feed).
- Trestle: $85/mo per IDX feed (CRMLS, Miami). MLS Grid: no extra fee, collects the MLS fee.
- SimplyRETS $49/$99/$199 + $99 setup per connection. Repliers $199/mo per MLS, no setup.
- MLS fees: Canopy $500 + $100/mo; Heartland IDX $100 + $175/mo, back-office $325 + $400/mo; OneKey $250/mo + $20/licence.
- ATTOM (public records, no photos) from $500/mo.
- Licence type matters: agent-marketing use may be classed back-office (pricier) — confirm per MLS.
- Top-20 US MLSs ≈ $5–9k/mo.

**How Canva does it:** Canva provides the in-editor app panel + Data Autofill only. The partner's backend queries a RESO Web API (`Property?$filter=ListingId eq 'X'&$expand=Media`), checks the agent's licence, often limits to own listings (`ListAgentMlsId`), returns fields + `Media[].MediaURL`. Canva's MLS app template ships with dummy data.

**Buildographic already has the Canva-side pieces:** `client/src/lib/listingBindings.ts` (≈ Data Autofill), editor canvas, Express `/api/proxy-image`, Property model (EPIC-PROP-01). Missing = the "vendor" layer (NestJS listing-import module + provider adapters + RESO→Property mapping + photo copy + agent verification) — ~2–4 weeks eng; licence is the real blocker.

**India:** no MLS (NAR India + UCO/Stellar MLS initiative announced Sept 2025, not live). State RERA portals = project-level data only (no photos/price/unit), no official API. MahaRERA requires RERA no. + QR (top-right) on all project ads (Aug 2023, tightened Apr 2025, fines ≤ ₹50k). Verification APIs: Surepass, Meon (pricing unpublished). Scraped feeds (Actowiz) = legally grey. Portals (99acres, MagicBricks, Housing.com) have no public API.

**India product idea:** "Enter RERA number (or scan QR) → verified project facts + RERA no./QR auto-placed compliantly" — stronger India pitch than MLS. Fits US-KIT-006 + EPIC-MKT-01 per-country `idLabel`. Only Maharashtra's rule confirmed; don't claim "compliant" until shipped.

## Code facts checked

- Live pricing (`shared/schema.ts:200-289`) promises no MLS; API Enterprise says "Custom integrations"; `PricingPage.tsx:1076` Agency "enterprise integration? Contact Sales".
- Untracked pricing mockups (`Mockups/design-preview-pricing - Copy*.html`) say "automated MLS sync pipelines" — **do not carry into the real page**.

## Open items / next session

1. **Push `hotfix/mkt/global-landing-copy` and open PR** (squash). Optionally run unit tests first (Gate 1).
2. Decide: write a story for **RERA lookup + compliant RERA/QR placement** (India) and/or add a backlog row for **US MLS import via provider adapter** (gated on a paying US brokerage).
3. Get Surepass/Meon RERA API pricing; check other states' (K-RERA, HRERA, etc.) ad-display rules.
4. Optional: design the source-agnostic listing-import interface on Property (D4) when EPIC-PROP-01 work resumes.

## Process notes

- `rg` missing on this machine at one point (Grep tool failed with `uv_spawn 'rg'`); Bash `grep` worked.
- `main` was left clean of this work; current branch at session end = `hotfix/mkt/global-landing-copy`.
