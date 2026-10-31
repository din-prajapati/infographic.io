# US-PROP-002 independent Opus review

Date: 2026-10-30. Model: claude-opus-5-5. Static review of the story contract, full diff and complete changed source supplied by the orchestrator. Tools disabled; reviewer ran no checks.

**US-PROP-002 independent review (Opus, static, no checks run)**

**BLOCKING**
1. **Structured fields are not persisted, so AC1 and MANUAL-002-PERSIST fail.**
   - Where: `api/src/modules/properties/services/properties.service.ts` (persistence allowlist; outside the supplied diff).
   - Impact: `CreatePropertyDto` accepts `amount`/`currency`/`transaction`/`rentalPeriod` (`create-property.dto.ts:27-47`), then the service silently drops them. Clients get 201/200 for data that is never stored.
   - Fix: after scope approval, add the four keys to the explicit pick. Keep it an explicit pick: never spread the DTO, and never add `organizationId`/`id`. Add a service test that asserts the Prisma `data` contains them and nothing else.

**NON-BLOCKING**
- **Null passes the generation DTO.** `generate-from-chat.dto.ts:146-154` uses `@IsOptional`, which allows `null`. `generations.service.ts:153-154` then writes `transaction: null` / `rentalPeriod: null` into the stored `propertyData`, so that request is not "exactly today's" (AC3). Fix: use `!= null` in the spreads, or `ValidateIf(v => v !== undefined)`.
- **Repair can overwrite the headline.** `infographic-prompt.builder.ts:247` (listingIntent locator) runs inside `verifyAndRepairV4JsonPrompt` (~:280). If a faithful headline element says "Villa For Sale…" and intent is rent, that element is replaced with "FOR RENT" and the headline is lost. Fix: skip candidates already satisfying another expected value.
- **Rent prices on INR posters get appended twice.** The price locator `/\$/` never matches ₹, and `normalize` keeps spacing around "/". A converted "₹50,000/MONTH" therefore misses the haystack and a duplicate price is appended. Fix: normalise `\s*/\s*`, and let the locator match `[₹$£€¥]`.
- **Float noise in parsed amounts.** `shared/locale.ts:159`: `1.1 * 1e7` gives `11000000.000000002`, which would land in the `amount` column. Fix: `Math.round(x * 100) / 100`.
- **Parser gaps in `shared/locale.ts`:**
  - `:142`: the plurals "50 Lakhs" and "2 Crores" (common Indian input) return null.
  - `:154`: any 2-4 letter word plus a space counts as currency, so "xyz 123" gives `{123, 'XYZ'}` and "flat 500" gives currency "FLAT".
  - The magnitude match has no `\b`, despite T1's "whole words".
- **Clearing and vocabulary (for US-PROP-007):**
  - AC7 forbids null, so there is no way to clear `rentalPeriod` on a rent→sale update. Stale period data persists; the prompt correctly ignores it.
  - The column default `'INR'` (ISO code) differs from the parser's tokens (`₹`, `Rs.`).
- **Verify listingIntent leakage.** Check that the compose/binding path does not emit `listingIntent` into `canonicalValues` or the slot unions (client `api.ts` mirrors only six keys). Also check that client `PrintedListing` (listingBindings) tolerates `intent`.

**MISSING TESTS**
- `GenerationsService` builds `propertyData` with and without transaction/period (AC3, deep-equal to the baseline), and with transaction null.
- Both client senders: rent/month included; undefined gives a byte-identical body (AC5/AC6; currently manual only).
- `stripInventedTextElements` keeps a "FOR RENT · ₹50,000 / MONTH" element.
- The headline-collision repair case.
- Parser: "50 Lakhs", "xyz 123", "1.1 Cr" exactness.
- Persistence round-trip after the allowlist fix.

**Migration, seed and carry-forward**
- The migration is additive. It adds only nullable columns, and the constant default is metadata-only in PG11+ (no rewrite). There are zero Property rows, no edit to an applied migration, and `migrate dev` was used rather than `db push`. Safe.
- No seed files are touched. Nullable columns don't break existing seed creates.
- Regenerate reuses the stored `propertyData`, so intent carries forward. Property PUT omits undefined fields, so they carry forward once persisted.

**Still deferred (unchanged)**
- Gate 4 staging `migrate deploy`.
- Browser sender checks.
- PR/merge.
- BL-50/production checks.

T7 stays unchecked and the story is not Done.

**SECURITY VERDICT: PASS (with the null nit).** For 005, nothing here lets a client write canonical metadata:
- `propertyData` is built field-by-field with no DTO spread, so `printedListing`, `composition` and `propertyId` are unreachable.
- The new fields are enum-constrained before prompt interpolation.
- `forbidNonWhitelisted` covers top-level keys and nested `AgentDto` (unchanged).
- Property ownership fields remain absent from the DTOs.

**VERDICT: REQUEST CHANGES.** This is solely Blocking #1, which needs scope approval for the `PropertiesService` allowlist. Everything else may follow up in US-PROP-007.
