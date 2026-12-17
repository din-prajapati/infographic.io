/**
 * US-EDIT-065 (ADR-007 §4.1) — the Terms of Service version an AI image audit row records.
 *
 * The one source is `client/src/data/legal/terms.json` `effectiveDate`. It is repeated here as a literal (not imported)
 * so the API's CommonJS build does not pull a client JSON file into its output; `api/tests/ai-image-audit` fails when
 * the two differ, so publishing new Terms without updating this line cannot pass Gate 1.
 */
export const TERMS_EFFECTIVE_DATE = '8 July 2026';

/** ISO date form of TERMS_EFFECTIVE_DATE, stored on every audit row. */
export const TERMS_VERSION = '2026-07-08';
