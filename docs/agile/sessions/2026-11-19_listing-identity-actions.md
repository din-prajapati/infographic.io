# Separate listing Agent and Brand actions — 19 November 2026

User explicitly approved splitting the existing combined identity action and removing duplicate management links.

Implemented:
- Agent card: Use saved profile only when a non-empty saved agent differs from the current draft.
- Brand card: Use saved brand only when a non-empty saved brand differs from the current draft.
- Each action copies only its own section into the draft. Cards preview that draft and identify unsaved changes. Save changes persists; Cancel restores the listing. Property facts/photos, the other identity section, saved profile and existing designs stay unchanged.
- Agent & brand management remains in the left navigation. No duplicate management links on the cards.

Rollback copies: Mockups/checkpoints/listing-identity-actions-2026-11-19/.
Runtime verified on the live port 5182 Shela House listing, without modifying or saving live data. Screenshot: Mockups/listing-workflow-v1/verification/product-cards-2026-11-19/listing-identity-actions.jpg.

Verification:
- Frontend and API TypeScript passed.
- Client units: 79 files, 957 passed, one existing skip. Added section-isolation and snapshot-copy assertions.
- Browser: 20 passed across Listings and card appearance tests, including section-specific draft, Cancel, Save, reload and other-section preservation, both themes and gallery responsive checks.
- Backend: 67 files / 879 passed; pre-existing production-loader fixture startup still fails with Windows EPERM resolving C:/Users/dinpr. Same environment limitation documented in the preceding width fix; no backend files changed.
- Gate 4 not applicable (no backend changes). Standard visual checks used; referenced visual-checklist file absent.

Scope: this listing-page simplification only. Production V3 editor controls and save/apply behaviours were not changed. No commit or deployment.
