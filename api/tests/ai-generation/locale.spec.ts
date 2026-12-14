/**
 * US-GEN-003 — locale-aware output formatting.
 * TC-GEN-003-01 … -09
 *
 * The defect these pin: the builder hardcoded "$", so ₹85,00,000 was advertised as
 * "$8.5M" — wrong symbol and, to a dollar reader, an ~85x overstatement burned into
 * the image. The exact-text verify layer then certified it as correct.
 *
 * Run:
 *   cd api && npx vitest run tests/ai-generation/locale.spec.ts --reporter=verbose
 */

import { describe, it, expect, expectTypeOf, vi } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import {
  resolveLocale,
  extractCurrencyToken,
  localeFromCurrencyToken,
  localeFromTimezone,
  groupDigitsIndian,
  groupDigits,
  formatPriceForLocale,
  formatAreaForLocale,
  formatRoomsForLocale,
  LOCALES,
  MARKETS,
  marketForLocale,
  localeForMarket,
  marketForCountry,
  designMarket,
  type LocaleId,
  type MarketId,
  type MarketProfile,
  type PhotoSetId,
} from '../../../shared/locale';
import { buildImagePrompt } from '../../src/modules/ai-generation/services/infographic-prompt.builder';

describe('US-TPL-007 — AC2 design market country precedence (TC-TPL-007-01)', () => {
  it.each([
    ['AE', 'AE'],
    ['de', 'EU'],
    [' FR ', 'EU'],
    ['GB', 'GB'],
  ] as const)('designMarket uses property country %s to return %s over the IN fallback', (country, expected) => {
    expect(designMarket({ property: { country } }, 'IN')).toBe(expected);
  });

  it('exports designMarket with the exact nullable-listing and optional-fallback signature', () => {
    expect(typeof designMarket).toBe('function');
    // Like the existing expectTypeOf contracts below, this needs a separate
    // TypeScript check; a plain Vitest run verifies the runtime assertions only.
    expectTypeOf<typeof designMarket>().toEqualTypeOf<
      (listing: { property: { country?: string | null } } | null | undefined, fallback?: MarketId | null) => MarketId | null
    >();
  });
});

describe('US-TPL-007 — AC4 unresolved design market (TC-TPL-007-02)', () => {
  // D9: invalid countries cannot reach formatListingPrice through validation.
  // Test the nullable market result here; do not index MARKETS with null or
  // introduce registration-label/photo-set consumers in this story.
  describe.each([
    ['unknown country', { property: { country: 'ZZ' } }],
    ['null listing', null],
    ['undefined listing', undefined],
    ['missing country', { property: {} }],
    ['undefined country', { property: { country: undefined } }],
    ['null country', { property: { country: null } }],
    ['empty country', { property: { country: '' } }],
    ['whitespace country', { property: { country: '   ' } }],
  ] as const)('%s', (_label, listing) => {
    it('returns the supplied IN fallback', () => {
      expect(designMarket(listing, 'IN')).toBe('IN');
    });

    it('returns null when the fallback is omitted', () => {
      expect(designMarket(listing)).toBeNull();
    });

    it('returns null when the fallback is explicitly undefined', () => {
      expect(designMarket(listing, undefined)).toBeNull();
    });

    it('returns null when the fallback is explicitly null', () => {
      expect(designMarket(listing, null)).toBeNull();
    });
  });
});

describe('US-TPL-002 — AC2 market profiles (TC-TPL-002-03)', () => {
  it('MARKETS equals all six specified profiles, including every compliance and listing word', () => {
    expect(MARKETS).toEqual({
      IN: {
        id: 'IN', locale: 'en-IN', label: 'India', photoSet: 'in',
        compliance: { idLabel: 'RERA', required: true },
        listingWords: { sale: 'FOR SALE', rent: 'FOR RENT', rentPeriod: '/ month' },
      },
      US: {
        id: 'US', locale: 'en-US', label: 'United States', photoSet: 'us',
        compliance: { idLabel: 'MLS#', required: false },
        listingWords: { sale: 'FOR SALE', rent: 'FOR RENT', rentPeriod: '/ month' },
      },
      GB: {
        id: 'GB', locale: 'en-GB', label: 'United Kingdom', photoSet: 'gb',
        compliance: { idLabel: 'EPC', required: false },
        listingWords: { sale: 'FOR SALE', rent: 'TO LET', rentPeriod: 'pcm' },
      },
      CA: {
        id: 'CA', locale: 'en-CA', label: 'Canada', photoSet: 'us',
        compliance: { idLabel: '', required: false },
        listingWords: { sale: 'FOR SALE', rent: 'FOR RENT', rentPeriod: '/ month' },
      },
      AE: {
        id: 'AE', locale: 'en-AE', label: 'UAE', photoSet: 'ae',
        compliance: { idLabel: 'DLD Permit', required: true },
        listingWords: { sale: 'FOR SALE', rent: 'FOR RENT', rentPeriod: '/ year' },
      },
      EU: {
        id: 'EU', locale: 'en-EU', label: 'Europe', photoSet: 'eu',
        compliance: { idLabel: '', required: false },
        listingWords: { sale: 'FOR SALE', rent: 'FOR RENT', rentPeriod: '/ month' },
      },
    });
  });

  it('exports the exact market, photo set, profile and nullable helper types', () => {
    // Checked by npx tsc --noEmit --project "$env:TEMP/us-tpl-002-locale-types.json".
    // TASKS.md Verification defines the temporary config targeting this spec.
    expectTypeOf<MarketId>().toEqualTypeOf<'IN' | 'US' | 'GB' | 'CA' | 'AE' | 'EU'>();
    expectTypeOf<PhotoSetId>().toEqualTypeOf<'us' | 'in' | 'eu' | 'gb' | 'ae'>();
    expectTypeOf<MarketProfile>().toEqualTypeOf<{
      id: MarketId;
      locale: LocaleId;
      label: string;
      photoSet: PhotoSetId;
      compliance: { idLabel: string; required: boolean };
      listingWords: { sale: string; rent: string; rentPeriod: string };
    }>();
    expectTypeOf<typeof MARKETS>().toEqualTypeOf<Record<MarketId, MarketProfile>>();
    expectTypeOf<typeof marketForLocale>().toEqualTypeOf<
      (id: LocaleId | null | undefined) => MarketId | null
    >();
    expectTypeOf<typeof localeForMarket>().toEqualTypeOf<
      (id: MarketId | null | undefined) => LocaleId | null
    >();
  });

  it.each([
    ['IN', 'en-IN'],
    ['US', 'en-US'],
    ['GB', 'en-GB'],
    ['CA', 'en-CA'],
    ['AE', 'en-AE'],
    ['EU', 'en-EU'],
  ] as const)('%s and %s map to each other and round-trip in both directions', (market, locale) => {
    expect(marketForLocale(locale)).toBe(market);
    expect(localeForMarket(market)).toBe(locale);
    expect(localeForMarket(marketForLocale(locale))).toBe(locale);
    expect(marketForLocale(localeForMarket(market))).toBe(market);
  });

  it.each([null, undefined, '', 'xx-XX', 'toString', '__proto__'])(
    'marketForLocale(%s) returns null', (id) => {
      expect(marketForLocale(id as LocaleId | null | undefined)).toBeNull();
    });

  it.each([null, undefined, '', 'XX', 'toString', '__proto__'])(
    'localeForMarket(%s) returns null', (id) => {
      expect(localeForMarket(id as MarketId | null | undefined)).toBeNull();
    });
});

describe('US-TPL-002 — AC7 country mapping', () => {
  it.each([
    ['IN', 'IN'],
    ['US', 'US'],
    ['GB', 'GB'],
    ['CA', 'CA'],
    ['AE', 'AE'],
    ['DE', 'EU'],
    ['FR', 'EU'],
    ['ES', 'EU'],
    ['IT', 'EU'],
    ['NL', 'EU'],
    ['IE', 'EU'],
    ['PT', 'EU'],
    ['BE', 'EU'],
    ['AT', 'EU'],
    ['de', 'EU'],
    [' GB ', 'GB'],
  ] as const)('maps country code %s to market %s', (country, expected) => {
    expect(marketForCountry(country)).toBe(expected);
  });

  it.each(['CH', 'SA', 'EU', 'ZZ', '', '   ', null, undefined])(
    'returns null for unsupported or empty country %s', (country) => {
      expect(marketForCountry(country)).toBeNull();
    });

  it('accepts a nullable country string and returns a nullable MarketId', () => {
    expectTypeOf<typeof marketForCountry>().toEqualTypeOf<
      (country: string | null | undefined) => MarketId | null
    >();
  });
});

describe('US-TPL-002 — AC3 currency recognition (TC-TPL-002-01)', () => {
  it.each([
    ['£750,000', 'en-GB', '£'],
    ['AED 2,400,000', 'en-AE', 'AED'],
    ['€450,000', 'en-EU', '€'],
    ['C$ 899,000', 'en-CA', 'C$'],
    ['CA$ 899,000', 'en-CA', 'C$'],
    ['EUR 450000', 'en-EU', 'EUR'],
    ['د.إ 2,400,000', 'en-AE', 'د.إ'],
  ] as const)('resolves %s to %s with the exact currency token %s', (rawPriceText, id, currencyToken) => {
    expect(resolveLocale({ rawPriceText })).toEqual({ id, currencyToken, source: 'typed-symbol' });
  });

  it.each([
    ['£', 'en-GB'], ['GBP', 'en-GB'],
    ['AED', 'en-AE'], ['د.إ', 'en-AE'],
    ['€', 'en-EU'], ['EUR', 'en-EU'],
    ['C$', 'en-CA'], ['CAD', 'en-CA'],
    ['$', 'en-US'], ['USD', 'en-US'],
  ] as const)('maps currency token %s to %s', (token, expected) => {
    expect(localeFromCurrencyToken(token)).toBe(expected);
  });

  it.each([
    ['C$ 899,000', 'C$'],
    ['CA$ 899,000', 'C$'],
    ['د.إ 2,400,000', 'د.إ'],
  ])('extracts %s as %s', (raw, expected) => {
    expect(extractCurrencyToken(raw)).toBe(expected);
  });

  it('keeps bare dollar resolution as en-US', () => {
    expect(resolveLocale({ rawPriceText: '$899,000' })).toEqual({
      id: 'en-US', currencyToken: '$', source: 'typed-symbol',
    });
  });
});

describe('US-TPL-002 — AC3 price formatting (TC-TPL-002-02)', () => {
  it.each([
    ['en-GB', 750_000, '£750K'],
    ['en-AE', 2_400_000, 'AED 2.4M'],
    ['en-EU', 450_000, '€450K'],
    ['en-CA', 899_000, 'C$899K'],
    ['en-GB', 950, '£950'],
    ['en-AE', 950, 'AED 950'],
    ['en-EU', 950, '€950'],
    ['en-CA', 950, 'C$950'],
  ] as const)('formats %s price %s as %s', (id, price, expected) => {
    expect(formatPriceForLocale(price, id)).toBe(expected);
  });

  it.each([
    ['en-GB', '£'],
    ['en-AE', 'AED '],
    ['en-EU', '€'],
    ['en-CA', 'C$'],
  ] as const)('%s uses en-US K/M threshold boundaries with prefix %s', (id, prefix) => {
    expect(formatPriceForLocale(999, id)).toBe(`${prefix}999`);
    expect(formatPriceForLocale(1_000, id)).toBe(`${prefix}1K`);
    expect(formatPriceForLocale(1_000_000, id)).toBe(`${prefix}1M`);
  });
});

describe('US-TPL-002 — AC4 unknown and empty passthrough (TC-TPL-002-04)', () => {
  it('preserves XYZ as the typed token with null id and source none', () => {
    expect(resolveLocale({ rawPriceText: 'XYZ 100000' })).toEqual({
      id: null, currencyToken: 'XYZ', source: 'none',
    });
  });

  it('formats an unresolved XYZ price as XYZ 100K', () => {
    expect(formatPriceForLocale(100_000, null, 'XYZ')).toBe('XYZ 100K');
  });

  it.each(['', '   ', null, undefined])(
    'resolves empty raw price %s to null id, null token and source none', (rawPriceText) => {
      expect(resolveLocale({ rawPriceText })).toEqual({
        id: null, currencyToken: null, source: 'none',
      });
    });

  it('resolves omitted signals to null id, null token and source none', () => {
    expect(resolveLocale({})).toEqual({ id: null, currencyToken: null, source: 'none' });
  });

  it.each(['XYZ', 'SAR', '', '   ', null, undefined])(
    'maps unknown or empty currency token %s to null', (token) => {
      expect(localeFromCurrencyToken(token)).toBeNull();
    });

  it('formats an unresolved price as 100K when the fallback token is absent or empty', () => {
    expect(formatPriceForLocale(100_000, null)).toBe('100K');
    expect(formatPriceForLocale(100_000, null, null)).toBe('100K');
    expect(formatPriceForLocale(100_000, null, '')).toBe('100K');
  });
});

describe('US-TPL-002 — AC1 locale conventions', () => {
  // Contract: each exact LOCALES entry supplies its symbol, spacing, digit
  // grouping, K/M thresholds and area unit; public formatters supply room text.
  it.each([
    ['en-GB', '£', false, 'SQ FT', 'western'],
    ['en-CA', 'C$', false, 'SQ FT', 'western'],
    ['en-AE', 'AED', true, 'SQ FT', 'western'],
    ['en-EU', '€', false, 'm²', 'european'],
  ] as const)('%s has the specified symbol, spacing, grouping, thresholds and area unit',
    (id, currencySymbol, symbolSpace, areaUnit, digitGrouping) => {
      expect(LOCALES[id]).toEqual({
        currencySymbol,
        symbolPosition: 'before',
        symbolSpace,
        abbreviations: [
          { threshold: 1_000_000, suffix: 'M' },
          { threshold: 1_000, suffix: 'K' },
        ],
        digitGrouping,
        areaUnit,
        formatRooms: expect.any(Function),
      });
    });

  it.each(['en-US', 'en-IN'] as const)('%s explicitly keeps symbolSpace false', (id) => {
    expect(LOCALES[id].symbolSpace).toBe(false);
  });

  it.each([
    ['en-GB', 1200, '1,200 SQ FT'],
    ['en-CA', 1200, '1,200 SQ FT'],
    ['en-AE', 1200, '1,200 SQ FT'],
    ['en-EU', 110, '110 m²'],
  ] as const)('%s formats area %s as %s', (id, area, expected) => {
    expect(formatAreaForLocale(area, id)).toBe(expected);
  });

  it.each(['en-GB', 'en-CA', 'en-AE', 'en-EU'] as const)(
    '%s formats western rooms as 3 BED and 3 BED | 2 BATH', (id) => {
      expect(formatRoomsForLocale(3, undefined, id)).toBe('3 BED');
      expect(formatRoomsForLocale(3, 2, id)).toBe('3 BED | 2 BATH');
    });
});

// ---------------------------------------------------------------------------
// AC2 — en-IN formatting (TC-GEN-003-01, -02)
// ---------------------------------------------------------------------------
describe('en-IN formatting — AC2', () => {
  it('renders 85,00,000 as ₹85 Lakh, never $8.5M (TC-GEN-003-01)', () => {
    const out = formatPriceForLocale(8_500_000, 'en-IN');
    expect(out).toBe('₹85 Lakh');
    expect(out).not.toContain('$');
    expect(out).not.toContain('8.5M');
  });

  it('renders 1,20,00,000 as ₹1.2 Cr (TC-GEN-003-02)', () => {
    expect(formatPriceForLocale(12_000_000, 'en-IN')).toBe('₹1.2 Cr');
    expect(formatPriceForLocale(10_000_000, 'en-IN')).toBe('₹1 Cr');
  });

  it('uses Indian 2-2-3 digit grouping below the lakh threshold', () => {
    expect(groupDigitsIndian(8_500_000)).toBe('85,00,000');
    expect(groupDigitsIndian(1_20_000)).toBe('1,20,000');
    expect(groupDigitsIndian(999)).toBe('999');
    expect(formatPriceForLocale(50_000, 'en-IN')).toBe('₹50,000');
  });

  it('uses BHK for rooms, keeping the bath count alongside', () => {
    expect(formatRoomsForLocale(3, 2, 'en-IN')).toBe('3 BHK | 2 BATH');
    expect(formatRoomsForLocale(3, undefined, 'en-IN')).toBe('3 BHK');
  });

  it('keeps SQ FT for India, which does not use m²', () => {
    expect(formatAreaForLocale(1850, 'en-IN')).toBe('1,850 SQ FT');
  });

  it('produces a full en-IN prompt with no dollar sign anywhere', () => {
    const prompt = buildImagePrompt(
      {
        locale: 'en-IN',
        address: 'Powai, Mumbai',
        price: 8_500_000,
        beds: 3,
        baths: 2,
        sqft: 1450,
      },
      'Spacious Lake View Home',
    );
    expect(prompt).toContain('- Price: ₹85 Lakh');
    expect(prompt).toContain('3 BHK | 2 BATH');
    expect(prompt).not.toContain('$');
  });
});

// ---------------------------------------------------------------------------
// AC3 — en-US unchanged
// ---------------------------------------------------------------------------
describe('en-US formatting — AC3 regression', () => {
  it('is unchanged from the pre-story behaviour', () => {
    expect(formatPriceForLocale(520_000, 'en-US')).toBe('$520K');
    expect(formatPriceForLocale(1_500_000, 'en-US')).toBe('$1.5M');
    expect(formatPriceForLocale(500, 'en-US')).toBe('$500');
    expect(formatAreaForLocale(1850, 'en-US')).toBe('1,850 SQ FT');
    expect(formatRoomsForLocale(3, 2, 'en-US')).toBe('3 BED | 2 BATH');
  });
});

// ---------------------------------------------------------------------------
// AC4 — passthrough: never invent a currency (TC-GEN-003-04, -05)
// ---------------------------------------------------------------------------
describe('passthrough — AC4', () => {
  it('echoes an unsupported currency the user typed (TC-GEN-003-04)', () => {
    expect(formatPriceForLocale(1_200_000, null, 'AED')).toBe('AED 1.2M');
    expect(formatPriceForLocale(320_000, null, '£')).toBe('£320K');
    expect(formatPriceForLocale(450_000, null, '€')).toBe('€450K');
  });

  it('prints no symbol at all when none was typed (TC-GEN-003-05)', () => {
    const out = formatPriceForLocale(520_000, null);
    expect(out).toBe('520K');
    expect(out).not.toContain('$');
  });

  it('never substitutes $ for an unresolved currency — the core defect', () => {
    for (const value of [500, 50_000, 520_000, 8_500_000, 12_000_000]) {
      expect(formatPriceForLocale(value, null)).not.toContain('$');
    }
  });

  it('an unsupported market still generates a complete prompt (TC-GEN-003-12 unit half)', () => {
    const prompt = buildImagePrompt(
      { address: 'Dubai Marina', price: 1_200_000, beds: 2, baths: 2, currencyToken: 'AED' },
      'Marina View Apartment',
    );
    expect(prompt).toContain('- Price: AED 1.2M');
    expect(prompt).toContain('- Headline: "Marina View Apartment"');
    expect(prompt).not.toContain('$');
  });
});

// ---------------------------------------------------------------------------
// AC5 — degrade, never block (TC-GEN-003-06, -07)
// ---------------------------------------------------------------------------
describe('graceful degradation — AC5', () => {
  it('an unknown locale id falls back rather than throwing (TC-GEN-003-06)', () => {
    const prompt = buildImagePrompt(
      { locale: 'xx-XX', address: '1 Test Rd', price: 520_000, beds: 3, baths: 2 },
      'Test Home',
    );
    expect(prompt).toContain('- Price: 520K');
    expect(prompt).toContain('3 BED | 2 BATH');
  });

  it('falls back per facet, not all-or-nothing (TC-GEN-003-07)', () => {
    // Price still localises even though this locale has no special area unit.
    expect(formatPriceForLocale(8_500_000, 'en-IN')).toBe('₹85 Lakh');
    expect(formatAreaForLocale(1850, null)).toBe('1,850 SQ FT');
    expect(formatRoomsForLocale(3, 2, null)).toBe('3 BED | 2 BATH');
  });

  it('handles absent, zero and unparseable values without throwing', () => {
    expect(formatPriceForLocale(undefined, 'en-IN')).toBe('');
    expect(formatPriceForLocale(0, 'en-IN')).toBe('');
    expect(formatPriceForLocale(NaN, 'en-IN')).toBe('');
    expect(formatAreaForLocale(null, 'en-IN')).toBe('');
    expect(formatRoomsForLocale(undefined, undefined, 'en-IN')).toBe('');
  });
});

// ---------------------------------------------------------------------------
// AC1 — resolution order (TC-GEN-003-08)
// ---------------------------------------------------------------------------
describe('resolveLocale — AC1', () => {
  it('property override beats a typed symbol', () => {
    const r = resolveLocale({ override: 'en-US', rawPriceText: '₹85,00,000' });
    expect(r.id).toBe('en-US');
    expect(r.source).toBe('override');
  });

  it('typed symbol beats the org default (TC-GEN-003-08)', () => {
    const r = resolveLocale({ rawPriceText: '₹85,00,000', orgDefault: 'en-US' });
    expect(r.id).toBe('en-IN');
    expect(r.source).toBe('typed-symbol');
  });

  it('org default beats timezone', () => {
    const r = resolveLocale({ orgDefault: 'en-US', timezone: 'Asia/Kolkata' });
    expect(r.id).toBe('en-US');
    expect(r.source).toBe('org-default');
  });

  it('timezone is the last resort before passthrough', () => {
    expect(resolveLocale({ timezone: 'Asia/Kolkata' }).id).toBe('en-IN');
    expect(resolveLocale({ timezone: 'America/New_York' }).id).toBe('en-US');
  });

  it('falls through to passthrough while preserving the typed token', () => {
    const r = resolveLocale({ rawPriceText: 'SAR 1,200,000', timezone: 'Asia/Riyadh' });
    expect(r.id).toBeNull();
    expect(r.source).toBe('none');
    expect(r.currencyToken).toBe('SAR');
  });

  it('ignores an unknown override rather than trusting it', () => {
    expect(resolveLocale({ override: 'xx-XX', timezone: 'Asia/Kolkata' }).id).toBe('en-IN');
  });
});

describe('extractCurrencyToken', () => {
  it('reads common symbols', () => {
    expect(extractCurrencyToken('₹85,00,000')).toBe('₹');
    expect(extractCurrencyToken('$450,000')).toBe('$');
    expect(extractCurrencyToken('£320,000')).toBe('£');
  });

  it('reads alphabetic codes and Rs.', () => {
    expect(extractCurrencyToken('AED 1,200,000')).toBe('AED');
    expect(extractCurrencyToken('Rs. 85,00,000')).toBe('Rs.');
  });

  it('does not mistake magnitude words for currencies', () => {
    expect(extractCurrencyToken('450k')).toBeNull();
    expect(extractCurrencyToken('85 lakh')).toBeNull();
  });

  it('returns null for bare digits and empty input', () => {
    expect(extractCurrencyToken('450000')).toBeNull();
    expect(extractCurrencyToken('')).toBeNull();
    expect(extractCurrencyToken(undefined)).toBeNull();
  });

  it('maps only tokens we have a table entry for', () => {
    expect(localeFromCurrencyToken('₹')).toBe('en-IN');
    expect(localeFromCurrencyToken('SAR')).toBeNull();
    expect(localeFromTimezone('Europe/Paris')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// AC8 — locale must never read billing (TC-GEN-003-09)
// ---------------------------------------------------------------------------
describe('locale/billing separation — AC8', () => {
  // Scoped to the OUTPUT-FORMATTING path, not the whole ai-generation module.
  //
  // AC8 was drafted as "no module under ai-generation/ reads planTier" and that was
  // simply wrong: ai-orchestrator legitimately reads planTier to pick the text model
  // (Gemini on some tiers, GPT-4o otherwise), and openai.service takes it as a
  // parameter. That is plan-based feature gating and has nothing to do with locale.
  // The invariant worth protecting is narrower — billing must never reach the strings
  // printed on the image.
  const FORMATTING_PATH = [
    path.resolve(__dirname, '../../../shared/locale.ts'),
    path.resolve(
      __dirname,
      '../../src/modules/ai-generation/services/infographic-prompt.builder.ts',
    ),
    path.resolve(__dirname, '../../src/modules/designs/services/template-market.ts'),
  ];

  it('the formatting path reads no payment or plan field', () => {
    const offenders: string[] = [];
    for (const file of FORMATTING_PATH) {
      const src = readFileSync(file, 'utf-8');
      // Strip comments — D2 is *explained* in prose in both files.
      const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      if (/\b(razorpay|stripe|planTier|subscriptionId|monthlyLimit|subscription|paymentCurrency|billingCurrency|plan)\b/i.test(code)) {
        offenders.push(path.basename(file));
      }
    }
    expect(offenders, `billing leaked into output formatting: ${offenders.join(', ')}`)
      .toEqual([]);
    // The whole locale module is already in FORMATTING_PATH. Require the new
    // resolver to live in that scanned module so this guard covers its body too.
    const localeSource = readFileSync(FORMATTING_PATH[0], 'utf-8')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(localeSource).toMatch(/\bexport\s+function\s+designMarket\s*\(/);
  });

  it('US-TPL-004 AC11 the template-market resolver has no plan/subscription/billing or organization-settings identifiers', () => {
    const file = path.resolve(__dirname, '../../src/modules/designs/services/template-market.ts');
    const code = readFileSync(file, 'utf-8')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

    // Require the actual named resolver in this scanned file so an empty or
    // unrelated file cannot satisfy this guard. Existing formatting checks
    // above still scan their original paths plus this resolver.
    expect(code).toMatch(/\bexport\s+function\s+resolveTemplateForMarket\b/);
    const forbidden = code.match(/\b(?:razorpay|stripe|plan(?:Tier|Id)?|subscription\w*|monthlyLimit|paymentCurrency|billing\w*|org(?:Settings|Default)?|organization\w*|organisation\w*|primaryMarket|enabledMarkets)\b/gi) ?? [];
    expect(forbidden, 'template market resolution must use only template data and the requested market')
      .toEqual([]);
  });

  it('formatting depends only on the locale argument, never on ambient state', () => {
    // Same inputs, same output, regardless of any billing context that may exist.
    expect(formatPriceForLocale(8_500_000, 'en-IN')).toBe('₹85 Lakh');
    expect(formatPriceForLocale(8_500_000, 'en-US')).toBe('$8.5M');
    expect(Object.keys(LOCALES).sort()).toEqual(['en-AE', 'en-CA', 'en-EU', 'en-GB', 'en-IN', 'en-US']);
  });

  it.each([
    ['en-GB', 750_000, '£750K'],
    ['en-CA', 899_000, 'C$899K'],
    ['en-AE', 2_400_000, 'AED 2.4M'],
    ['en-EU', 450_000, '€450K'],
  ] as const)('TC-TPL-002-05: %s formats identically across ambient billing contexts',
    (locale, price, expected) => {
      try {
        expect(formatPriceForLocale(price, locale)).toBe(expected);
        for (const context of [
          { plan: 'FREE', subscription: null, paymentCurrency: 'INR', billingCurrency: 'INR' },
          { plan: 'TEAM', subscription: { currency: 'USD' }, paymentCurrency: 'USD', billingCurrency: 'USD' },
        ]) {
          for (const [key, value] of Object.entries(context)) vi.stubGlobal(key, value);
          expect(formatPriceForLocale(price, locale)).toBe(expected);
          // TC-TPL-007 AC6: property country and explicit fallback alone decide
          // the market, even when billing globals imply India or the US.
          expect(designMarket({ property: { country: 'AE' } }, 'IN')).toBe('AE');
          expect(designMarket({ property: { country: 'ZZ' } })).toBeNull();
          expect(designMarket({ property: { country: 'ZZ' } }, 'IN')).toBe('IN');
        }
      } finally {
        vi.unstubAllGlobals();
      }
    });
});

// Contract: European full numbers use dot thousands/comma decimals, independent
// of host ICU; other locale grouping and compact EU prices retain exact output.
describe('US-TPL-005 T29 European grouping', () => {
  it.each([
    [450000, '450.000'],
    [1234567, '1.234.567'],
    [999, '999'],
    [1234.5, '1.234,5'],
    [-1234.5, '-1.234,5'],
    [0, '0'],
  ] as const)('groups %s as %s without locale APIs', (value, expected) => {
    const locale = vi.spyOn(Number.prototype, 'toLocaleString').mockImplementation(() => {
      throw new Error('European grouping must not depend on ICU');
    });
    try {
      expect(groupDigits(value, 'european')).toBe(expected);
    } finally {
      locale.mockRestore();
    }
  });

  it('pins every locale grouping policy exactly', () => {
    expect(Object.fromEntries(Object.entries(LOCALES).map(([id, locale]) => [id, locale.digitGrouping])))
      .toEqual({ 'en-US': 'western', 'en-IN': 'indian', 'en-GB': 'western',
        'en-CA': 'western', 'en-AE': 'western', 'en-EU': 'european' });
  });

  it.each([
    ['en-US', '1,234,567.5'], ['en-IN', '12,34,567.5'],
    ['en-GB', '1,234,567.5'], ['en-CA', '1,234,567.5'], ['en-AE', '1,234,567.5'],
  ] as const)('%s keeps its exact non-European grouped output', (id, expected) => {
    expect(groupDigits(1234567.5, LOCALES[id].digitGrouping)).toBe(expected);
  });

  it('formats EU grouped areas, small decimal prices and unchanged compact prices', () => {
    expect(formatAreaForLocale(1200, 'en-EU')).toBe('1.200 m²');
    expect(formatAreaForLocale(1234.5, 'en-EU')).toBe('1.234,5 m²');
    expect(formatPriceForLocale(999.5, 'en-EU')).toBe('€999,5');
    expect(formatPriceForLocale(450000, 'en-EU')).toBe('€450K');
  });
});
