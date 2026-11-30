# BL-53 - Listing preferences and configuration

Status: **Draft backlog story - review and planning required.**  
Created: 25 November 2026  
Priority, phase, epic, milestone and estimate: **TBD**  
Implementation: **Not scheduled; this document does not authorize implementation.**

## User story

As a real-estate agent, I want reusable listing preferences and accurate account limits so that I can create listings with less repetitive entry while keeping existing listings and designs unchanged.

## Proposed scope for review

| Area | Proposed behaviour |
|---|---|
| Workflow strip | Keep the four-step strip static as a "How it works" guide; remove any treatment that implies a live current step or completed workflow. |
| Limits and defaults | Read plan-dependent quotas and usage from existing authoritative backend services. Show them read-only; retain technical safety ceilings as validated constants. User preferences must never increase entitlements. |
| Country, currency and units | Proposed location: Settings > Listing preferences. Save a default country, currency and area unit to prefill new listings, using supported values. Never silently convert a price. |
| Property types and statuses | Allow preferred defaults and editable suggestion lists. Save each listing's actual values independently; suggestions are not workflow rules. |
| Extract & review | Use saved country/currency context for local parsing; review recognised labels, price formats and ambiguity handling. Show source evidence and require explicit selection/application. No AI extraction in this scope. |

Proposed precedence: an explicit value in the current listing/draft takes priority over saved preferences, followed by product defaults. An explicit currency in pasted source text must not silently be replaced by the default; contradictory or ambiguous facts require review. Rules for changing country on a populated draft need a planning decision.

## Draft acceptance criteria - refine during planning

- [ ] Saving valid preferences and reloading restores them; invalid/unsupported values are rejected by the API and shown clearly in the UI.
- [ ] A new listing starts with the saved defaults; changing preferences never rewrites an existing listing, its Agent/Brand snapshot or a saved design.
- [ ] Cancel leaves saved preferences unchanged. Save failures preserve the draft and offer a retry.
- [ ] Actual plan quotas/usage come from the backend; technical ceilings remain enforced server-side, with no quota-edit controls.
- [ ] Custom suggestions and defaults can be saved and reused; editing or removing a suggestion does not rewrite historical listing values.
- [ ] Parsing uses the appropriate default context, exposes source evidence and ambiguity, and copies only explicitly selected facts without saving automatically.
- [ ] Country/currency changes never perform implicit exchange-rate conversion or silently reinterpret an existing amount.
- [ ] The workflow strip presents guidance only, without simulated activity or an always-current review step.
- [ ] Preferences are scoped to their approved owner, with authorization and tests preventing another user/organization from reading or changing them.
- [ ] Settings and listing flows remain usable in light/dark themes and desktop/mobile layouts.

## Decisions required before scheduling

1. Ownership: personal preferences, organization defaults, or both? Confirm precedence, permissions and override behaviour.
2. Relationship with **BL-05** (unpersisted organization locale default): reuse the eventual settings source and avoid duplicate locale/preferences implementations.
3. Which existing quota/usage endpoints are authoritative? Clarify that listing-photo capacity is a technical ceiling unless a separate commercial rule is approved.
4. Where should preferences live in the current Settings UI, and which fields are included in the first slice?
5. Define suggestion validation, duplicate handling, ordering and behaviour when a default suggestion is removed.
6. Specify parser improvements with representative input examples and expected outputs; do not treat "improve parsing" as an implementation-ready requirement.
7. Agree persistence/API contracts, blank-value behaviour and rollout defaults without bulk-updating existing records.
8. Split the work into appropriately sized stories (preferences, entitlement display, suggestions, parsing and static-guide copy) before implementation; assign estimates and verification gates then.

## Out of scope

- AI-powered extraction, provider/model selection, or a user-facing regex/rules editor.
- Campaign automation, publishing, scheduling, approval workflows, MLS/RERA integrations or live workflow tracking.
- Currency conversion, new countries/currencies or expanded product entitlements without a separate decision.
- Changes to V3 editor Save/Apply/field-link behaviour, existing listing data or historical design snapshots.
- Billing changes, automatic plan upgrades or user-editable technical safety limits.
- The earlier brand-preview, pagination, validation and upload corrections: those are separate existing work with their own verification status.

## Reference

[Buildographic UI: Before and after.png](https://chatgpt.com/library?file_id=libfile_219f5e5acc00819197903729a5b68e4e&account_id=personal) - generated concept board, not exact screenshots, current runtime evidence or final acceptance criteria. Labels, example quotas and control placement require review; in particular, saving preferences is separate from copying extracted facts into a listing form.

This is a backlog capture, not an implementation-ready STORY.md. No TASKS.md, delivery date, schema migration, code change or completed status is implied. Promote through the normal story-planning workflow after review.
