# US-PROP-002 T8 final independent Opus review

Date: 2026-10-30. Model: claude-opus-5-5. Static review; reviewer tools disabled and no checks run by reviewer.

**Opus final re-review: US-PROP-002 (static only; I ran no checks)**

**B1 (missing GenerationsService AC3/AC6 tests): RESOLVED.** `api/tests/ai-generation/locale-price-parser.spec.ts:118-171`
- The harness constructor order matches `generations.service.ts` (extractor, infographics, orchestrator, templates, alerts, usage, progress, prisma).
- The legacy case uses `toStrictEqual` plus a JSON string check, so it proves no `transaction`/`rentalPeriod` keys and no new defaults.
- Rent overriding an extracted sale, and sale overriding an extracted rent (with `rentalPeriod` absent), are each pinned exactly.
- Caveat: the baseline is hand-authored, not captured from pre-change code. For AC3's "no new keys" that is enough, because `listingType` and the other fields are unchanged.

**B2 (stale current status): RESOLVED for the Status header and dated T8 log.** Some current-state text still contradicts them (see N1).

**Persistence fix: CONFIRMED.** `properties.service.ts:10-13` adds only the four keys to `PROPERTY_FIELDS`.
- `pickFields` still drops undefined values, so omitted fields carry forward on PUT.
- The org guard `findFirst({id, organizationId})` still runs before any write.
- `properties.service.spec.ts:31-104` covers create/update, zero amount, omission, forged `id`/`organizationId`/`proven`, and a cross-org 404 with no write.

**BLOCKING:** none.

**NON-BLOCKING:**
- **N1. Stale current-state text in docs. Fix before closeout.**
  - `STORY.md` MANUAL-002-VALIDATION row: "Persistence of valid structured fields remains blocked separately".
  - The paragraph after the manual table: "do not override the observed persistence failure".
  - DoD line: "Persistence scope blocker remains open".
  - `TASKS.md` T8 boxes are unticked although the log records RED→GREEN.
  - AC3 can now be ticked. AC5 and AC6 stay unticked until the browser evidence exists.
- **N2. Stale `rentalPeriod` on rent→sale.** Changing `transaction` from rent to sale leaves `rentalPeriod` stored, because explicit null is rejected and there is no clear path. Generation is unaffected (the period only applies when intent is FOR RENT). Hand this to US-PROP-007's editor half.
- **N3. Legacy rows read `currency: 'INR'`.** The migration's `DEFAULT 'INR'` gives existing and new legacy rows `'INR'` on GET (zero rows exist today). This is additive and nullable, so the migration is safe; just note it for US-PROP-006/007 consumers.
- **N4. `listingIntent` in the compose/binding path.** It is now in `buildExpectedTexts`. Confirm the compose/layer-binding code (`composeDesignForEdit`, canonicalValues) ignores or tolerates the key, since the client `slot` and `canonicalValues` unions list only six keys.
- **N5. Rent price repair may duplicate.** `normalize()` does not collapse spaces around `/`, so a converter printing "₹50,000/MONTH" fails the match. The `/\$/` locator also misses ₹, so the step appends a duplicate price element. That locator gap predates this story; record it as a follow-up.
- **N6. Parser misses plural magnitudes.** "50 Lakhs" and "2 Crores" return null. The story does not require them; consider adding them in US-PROP-007's back-fill.

**MISSING TESTS (non-blocking):**
- Client sender unit tests for AC5/AC6: keys present when set, keys absent when undefined in both `RightSidebar` and `AIChatBox`. Currently only browser evidence is planned.
- A controller/pipe-level test with `forbidNonWhitelisted` rejecting unknown top-level keys (e.g. `proven`, `organizationId`) at HTTP 400. The service allowlist test covers the defence-in-depth layer only.

**SECURITY VERDICT: PASS.**
- The Property DTO rejects unknown top-level keys (`forbidNonWhitelisted`). It has no nested objects, only string arrays, and the service allowlist strips `proven`/ownership even if the DTO is bypassed.
- In the generation DTO, `AgentDto` is a validated nested object. `transaction`/`rentalPeriod` are enum-restricted before entering the prompt, so there is no injection surface. `propertyData` is built from explicit picks, so a request cannot inject canonical or proven metadata (`printedListing`, `composition`).
- No seed or template data was touched; curated metadata was reported unchanged.

**Deferred (correctly):** browser sender/legacy-body checks (AC5, AC6 runtime), CI, staging `migrate deploy` / BL-50, PR and merge, closeout. T7 stays unchecked.

**VERDICT: APPROVE.** This is code-review approval only. It does not mark the story Done; N1 must be cleaned up and the deferred gates must pass first.
