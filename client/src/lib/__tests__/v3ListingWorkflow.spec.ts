import { describe, expect, it, vi } from 'vitest';
import { createEmptyListing, formatListingPrice, type ListingRecord } from '@shared/listingWorkflow';
import { applyListingSnapshot, createListingSnapshot, listingDesignMarket, listingRefreshOnReopen, resolveSlot, validateListingSnapshot } from '../v3ListingWorkflow';
import type { CanvasElement } from '../canvasTypes';

const elements = (): CanvasElement[] => [
  { id: 'headline', type: 'text', slot: 'property.headline', content: 'Old', x: 3, fontSize: 22 },
  { id: 'photo', type: 'image', slot: 'property.heroImage', src: 'https://example.com/old.jpg', crop: { x: 2, y: 4 } },
] as CanvasElement[];
describe('US-TPL-007 AC2 — V3 listing design market', () => {
  it.each([
    ['DE', 'Asia/Kolkata', 'EU'],
    ['IN', 'America/New_York', 'IN'],
    ['US', 'Asia/Kolkata', 'US'],
    ['GB', 'Asia/Kolkata', 'GB'],
    ['CA', 'Asia/Kolkata', 'CA'],
  ])('resolves property country %s over timezone %s to %s', (country, timezone, expected) => {
    const record = createEmptyListing();
    record.property.country = country;
    expect(listingDesignMarket(record, timezone)).toBe(expected);
  });

  it('uses the browser Kolkata timezone as IN fallback when the timezone argument is omitted', () => {
    const record = createEmptyListing();
    record.property.country = 'ZZ';
    const browserOptions = new Intl.DateTimeFormat().resolvedOptions();
    const resolvedOptions = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
      .mockReturnValue({ ...browserOptions, timeZone: 'Asia/Kolkata' });
    try {
      expect(listingDesignMarket(record)).toBe('IN');
      expect(resolvedOptions).toHaveBeenCalledTimes(1);
    } finally {
      resolvedOptions.mockRestore();
    }
  });
});

describe('US-TPL-007 AC4 — unresolved V3 listing market', () => {
  const baseline = createEmptyListing();
  // Deliberately bypass validation for D9: ZZ is not a supported saved listing.
  const unmapped = { ...baseline, property: { ...baseline.property, country: 'ZZ' } } as ListingRecord;

  it.each([
    ['Asia/Kolkata', 'IN'],
    ['Antarctica/Troll', null],
  ] as const)('resolves an unmapped country with explicit timezone %s to %s without reading the browser', (timezone, expected) => {
    const dateTimeFormat = vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('Browser timezone must not be read for an explicit argument');
    });
    try {
      expect(listingDesignMarket(unmapped, timezone)).toBe(expected);
      expect(dateTimeFormat).not.toHaveBeenCalled();
    } finally {
      dateTimeFormat.mockRestore();
    }
  });

  it('returns null for an unmapped country when the omitted timezone resolves to Antarctica/Troll', () => {
    const browserOptions = new Intl.DateTimeFormat().resolvedOptions();
    const resolvedOptions = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
      .mockReturnValue({ ...browserOptions, timeZone: 'Antarctica/Troll' });
    try {
      expect(listingDesignMarket(unmapped)).toBeNull();
      expect(resolvedOptions).toHaveBeenCalledTimes(1);
    } finally {
      resolvedOptions.mockRestore();
    }
  });

  describe.each(['constructor', 'resolvedOptions'] as const)('browser timezone %s throws', failure => {
    it.each([
      ['ZZ', null],
      ['DE', 'EU'],
    ] as const)('returns %s country market %s with no timezone fallback', (country, expected) => {
      const record = { ...unmapped, property: { ...unmapped.property, country } };
      const browserRead = failure === 'constructor'
        ? vi.spyOn(Intl, 'DateTimeFormat')
        : vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions');
      browserRead.mockImplementation(() => { throw new Error('Browser timezone unavailable'); });
      try {
        expect(listingDesignMarket(record)).toBe(expected);
        // Unknown-country resolution must actually exercise the failed read;
        // known countries may already resolve before consulting the timezone.
        if (country === 'ZZ') expect(browserRead).toHaveBeenCalledTimes(1);
      } finally {
        browserRead.mockRestore();
      }
    });
  });
});

describe('US-TPL-007 AC2 — existing saved-design slot text', () => {
  it.each([
    ['IN', 'INR', '8500000', '₹85 Lakh'],
    ['US', 'USD', '500000', 'US$500,000'],
    ['GB', 'GBP', '750000', '£750,000'],
    ['CA', 'CAD', '500000', 'C$500,000'],
  ])('retains exact price, specs, rooms, area, intent and licence text for %s', (country, currency, amount, price) => {
    const record = createEmptyListing();
    record.property = { ...record.property, country, currency, amount, beds: '3', baths: '2', area: '1500', areaUnit: 'sq ft' };
    record.agent.license = 'LIC-123';
    if (country === 'GB' || country === 'CA') {
      expect({
        price: resolveSlot(record, 'property.price'),
        specs: resolveSlot(record, 'property.specs'),
        facts: resolveSlot(record, 'property.facts'),
        beds: resolveSlot(record, 'property.beds'),
        baths: resolveSlot(record, 'property.baths'),
        area: resolveSlot(record, 'property.area'),
        intent: resolveSlot(record, 'property.intent'),
        licence: resolveSlot(record, 'agent.rera'),
      }).toEqual({
        price, specs: '3 BED · 2 BATH · 1,500 sq ft', facts: '3 BED · 2 BATH · 1,500 sq ft',
        beds: '3', baths: '2', area: '1,500 sq ft', intent: 'FOR SALE', licence: 'LIC-123',
      });
      record.property.transaction = 'rent';
      expect(resolveSlot(record, 'property.intent')).toBe(country === 'GB' ? 'TO LET' : 'FOR RENT');
      expect(resolveSlot(record, 'property.price')).toBe(country === 'GB' ? '£750,000 pcm' : 'C$500,000 / month');
      return;
    }
    expect({
      price: resolveSlot(record, 'property.price'),
      specs: resolveSlot(record, 'property.specs'),
      facts: resolveSlot(record, 'property.facts'),
      beds: resolveSlot(record, 'property.beds'),
      baths: resolveSlot(record, 'property.baths'),
      area: resolveSlot(record, 'property.area'),
      intent: resolveSlot(record, 'property.intent'),
      licence: resolveSlot(record, 'agent.rera'),
    }).toEqual({
      price, specs: '3 BEDS · 2 BATHS · 1500 sq ft', facts: '3 BEDS · 2 BATHS · 1500 sq ft',
      beds: '3', baths: '2', area: '1500 sq ft', intent: 'FOR SALE', licence: 'LIC-123',
    });
    record.property.transaction = 'rent';
    expect(resolveSlot(record, 'property.intent')).toBe('FOR RENT');
    expect(resolveSlot(record, 'property.price')).toBe(`${price} / month`);
  });
});

describe('US-TPL-005 T3 — V3 registration label application', () => {
  const registration = (slotFormat = '{label} {}'): CanvasElement[] => [
    { id: 'registration', type: 'text', slot: 'agent.rera', slotFormat, content: 'RERA [Your RERA number]' },
  ] as CanvasElement[];

  it.each([
    ['IN', '{label} {}', 'RERA 12345'],
    ['US', '{label} {}', 'Lic. # 12345'],
    ['GB', '{label} {}', ''],
    ['AE', '{label} {}', 'DLD Permit 12345'],
    ['IN', '{label}: {}', 'RERA: 12345'],
    ['US', '{label}: {}', 'Lic. #: 12345'],
    ['GB', '{label}: {}', ''],
    ['AE', '{label}: {}', 'DLD Permit: 12345'],
  ] as const)(
    'TC-TPL-005-T3-01 [P0] applying %s with %s writes %s into agent.rera',
    (country, slotFormat, expected) => {
      const record = createEmptyListing();
      record.property.country = country;
      record.agent.license = '12345';
      const artwork = registration(slotFormat);
      const snapshot = createListingSnapshot(record, artwork);

      const result = applyListingSnapshot(snapshot, artwork);

      expect(result.elements.find(element => element.id === 'registration')).toMatchObject({
        type: 'text', slot: 'agent.rera', slotFormat, content: expected,
      });
      expect(result.snapshot.applied.agent.license).toBe('12345');
      expect(artwork[0]).toMatchObject({ content: 'RERA [Your RERA number]' });
    },
  );

  it('TC-TPL-005-T3-02 [P0] GB Apply preserves a literal saved RERA format and label', () => {
    const record = createEmptyListing();
    record.property.country = 'GB';
    record.agent.license = '12345';
    const artwork = registration('RERA {}');

    const result = applyListingSnapshot(createListingSnapshot(record, artwork), artwork);

    expect(result.elements.find(element => element.id === 'registration')).toMatchObject({
      slotFormat: 'RERA {}', content: 'RERA 12345',
    });
  });

  it('TC-TPL-005-T3-03 [P0] pending GB country and licence hide registration despite applied AE and viewer India', () => {
    const record = createEmptyListing();
    record.property.country = 'AE';
    record.agent.license = 'old-licence';
    const artwork = registration();
    const snapshot = createListingSnapshot(record, artwork);
    snapshot.pending.property.country = 'GB';
    snapshot.pending.agent.license = '12345';
    const browserOptions = new Intl.DateTimeFormat().resolvedOptions();
    const timezone = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
      .mockReturnValue({ ...browserOptions, timeZone: 'Asia/Kolkata' });
    try {
      const result = applyListingSnapshot(snapshot, artwork);

      expect(result.elements.find(element => element.id === 'registration')).toMatchObject({ content: '' });
      expect(result.snapshot.applied.property.country).toBe('GB');
      expect(snapshot.applied.property.country).toBe('AE');
      expect(snapshot.applied.agent.license).toBe('old-licence');
    } finally {
      timezone.mockRestore();
    }
  });

  it('TC-TPL-005-T3-04 [P0] default unlinked IN listing still applies RERA 12345 for a UK viewer', () => {
    const record = createEmptyListing();
    record.agent.license = '12345';
    const artwork = registration();
    const snapshot = createListingSnapshot(record, artwork);
    expect(snapshot.pending.property.country).toBe('IN');
    expect(snapshot.selectedListingId).toBeUndefined();
    const browserOptions = new Intl.DateTimeFormat().resolvedOptions();
    const timezone = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
      .mockReturnValue({ ...browserOptions, timeZone: 'Europe/London' });
    try {
      const result = applyListingSnapshot(snapshot, artwork);

      expect(result.elements.find(element => element.id === 'registration')).toMatchObject({ content: 'RERA 12345' });
    } finally {
      timezone.mockRestore();
    }
  });
});

describe('US-TPL-005 T4 — V3 hidden registration line contracts', () => {
  const registrationLines = (): CanvasElement[] => [
    { id: 'registration', type: 'text', slot: 'agent.rera', slotFormat: '{label} {}', content: 'RERA 12345' },
    { id: 'registration-colon', type: 'text', slot: 'agent.rera', slotFormat: '{label}: {}', content: 'RERA: 12345' },
  ] as CanvasElement[];

  it.each(['CA', 'DE'] as const)(
    'TC-TPL-005-T4-01 [P0] applying %s with licence 12345 empties both tokenized registration lines',
    (country) => {
      const record = createEmptyListing();
      record.property.country = country;
      record.agent.license = '12345';
      const artwork = registrationLines();

      const result = applyListingSnapshot(createListingSnapshot(record, artwork), artwork);

      expect(result.elements).toMatchObject([
        { id: 'registration', slotFormat: '{label} {}', content: '' },
        { id: 'registration-colon', slotFormat: '{label}: {}', content: '' },
      ]);
      expect(result.snapshot.applied.agent.license).toBe('12345');
    },
  );

  it.each(['IN', 'US', 'GB', 'CA', 'AE', 'DE'] as const)(
    'TC-TPL-005-T4-02 [P0] clearing pending licence in %s empties both lines despite a nonempty applied licence',
    (country) => {
      const record = createEmptyListing();
      record.property.country = country;
      record.agent.license = '12345';
      const artwork = registrationLines();
      const snapshot = createListingSnapshot(record, artwork);
      snapshot.pending.agent.license = '';

      const result = applyListingSnapshot(snapshot, artwork);

      expect(result.elements).toMatchObject([
        { id: 'registration', content: '' },
        { id: 'registration-colon', content: '' },
      ]);
      expect(result.snapshot.applied.agent.license).toBe('');
      expect(snapshot.applied.agent.license).toBe('12345');
      expect(artwork).toMatchObject([
        { id: 'registration', content: 'RERA 12345' },
        { id: 'registration-colon', content: 'RERA: 12345' },
      ]);
    },
  );

  it.each([
    ['IN', 'CA', '', ''],
    ['CA', 'IN', 'RERA 12345', 'RERA: 12345'],
  ] as const)(
    'TC-TPL-005-T4-03 [P0] pending %s to %s country change controls whether registration lines are hidden',
    (appliedCountry, pendingCountry, plain, colon) => {
      const record = createEmptyListing();
      record.property.country = appliedCountry;
      record.agent.license = '12345';
      const artwork = registrationLines();
      const snapshot = createListingSnapshot(record, artwork);
      snapshot.pending.property.country = pendingCountry;

      const result = applyListingSnapshot(snapshot, artwork);

      expect(result.elements).toMatchObject([
        { id: 'registration', content: plain },
        { id: 'registration-colon', content: colon },
      ]);
      expect(result.snapshot.applied.property.country).toBe(pendingCountry);
      expect(snapshot.applied.property.country).toBe(appliedCountry);
    },
  );
});

describe('US-TPL-005 T5 — market intent and rental-period wording', () => {
  it.each([
    ['GB', 'rent', 'TO LET'],
    ['IN', 'sale', 'FOR SALE'],
  ] as const)(
    'TC-TPL-005-T5-01 [P0] %s %s resolves and applies intent %s',
    (country, transaction, expected) => {
      const record = createEmptyListing();
      record.property.country = country;
      record.property.transaction = transaction;
      const artwork = [
        { id: 'intent', type: 'text', slot: 'property.intent', content: 'Previous intent' },
      ] as CanvasElement[];

      expect(resolveSlot(record, 'property.intent')).toBe(expected);
      const result = applyListingSnapshot(createListingSnapshot(record, artwork), artwork);
      expect(result.elements).toMatchObject([{ id: 'intent', content: expected }]);
    },
  );

  it.each([
    ['GB', 'GBP', '2500', 'month', '£2,500 pcm'],
    ['AE', 'AED', '120000', 'year', 'AED 120K / year'],
    ['AE', 'AED', '120000', 'month', 'AED 120K / month'],
    ['US', 'USD', '500000', 'week', 'US$500,000 / week'],
  ] as const)(
    'TC-TPL-005-T5-02 [P0] %s %s rent %s per %s resolves and applies price %s',
    (country, currency, amount, rentalPeriod, expected) => {
      const record = createEmptyListing();
      Object.assign(record.property, { country, currency, amount, transaction: 'rent', rentalPeriod });
      const artwork = [
        { id: 'rent-price', type: 'text', slot: 'property.price', content: 'Previous price' },
      ] as CanvasElement[];

      expect(resolveSlot(record, 'property.price')).toBe(expected);
      const result = applyListingSnapshot(createListingSnapshot(record, artwork), artwork);
      expect(result.elements).toMatchObject([{ id: 'rent-price', content: expected }]);
      expect(result.snapshot.applied.property.rentalPeriod).toBe(rentalPeriod);
      expect(record.property.rentalPeriod).toBe(rentalPeriod);
    },
  );
});

describe('US-TPL-005 T6 — exact market price, specifications and area', () => {
  function expectBoundText(record: ListingRecord, expected: Record<string, string>) {
    const artwork = Object.keys(expected).map(slot => ({
      id: slot, type: 'text', slot, content: 'Previous value',
    })) as CanvasElement[];

    for (const [slot, content] of Object.entries(expected)) {
      expect(resolveSlot(record, slot), slot).toBe(content);
    }
    const result = applyListingSnapshot(createListingSnapshot(record, artwork), artwork);
    expect(result.elements).toMatchObject(Object.entries(expected).map(([slot, content]) => ({
      id: slot, slot, content,
    })));
  }

  it.each([
    ['GB', 'GBP', '750000', '£750,000'],
    ['DE', 'EUR', '450000', '€450.000'],
    ['CA', 'CAD', '750000', 'C$750,000'],
    ['AE', 'AED', '2400000', 'AED 2.4M'],
    ['IN', 'INR', '8500000', '₹85 Lakh'],
    ['US', 'USD', '500000', 'US$500,000'],
  ] as const)(
    'TC-TPL-005-T6-01 [P0] %s sale price %s %s binds exactly as %s',
    (country, currency, amount, expected) => {
      const record = createEmptyListing();
      Object.assign(record.property, { country, currency, amount });

      expectBoundText(record, { 'property.price': expected });
    },
  );

  it.each([
    ['GB', '3', '', '1200', 'sq ft', '3 BED · 1,200 sq ft', '1,200 sq ft'],
    ['GB', '3', '2', '1200', 'sq ft', '3 BED · 2 BATH · 1,200 sq ft', '1,200 sq ft'],
    ['DE', '3', '', '110', 'sq m', '3 BED · 110 m²', '110 m²'],
    ['DE', '3', '', '1200', 'sq ft', '3 BED · 1.200 sq ft', '1.200 sq ft'],
    ['CA', '3', '2', '1200', 'sq ft', '3 BED · 2 BATH · 1,200 sq ft', '1,200 sq ft'],
    ['AE', '3', '2', '1200', 'sq ft', '3 BED · 2 BATH · 1,200 sq ft', '1,200 sq ft'],
    ['IN', '3', '2', '1500', 'sq ft', '3 BEDS · 2 BATHS · 1500 sq ft', '1500 sq ft'],
    ['US', '3', '2', '1500', 'sq ft', '3 BEDS · 2 BATHS · 1500 sq ft', '1500 sq ft'],
  ] as const)(
    'TC-TPL-005-T6-02 [P0] %s beds %s baths %s area %s %s binds specs %s and area %s',
    (country, beds, baths, area, areaUnit, specs, displayedArea) => {
      const record = createEmptyListing();
      Object.assign(record.property, { country, beds, baths, area, areaUnit });

      expectBoundText(record, {
        'property.specs': specs, 'property.facts': specs, 'property.area': displayedArea,
      });
      expect(record.property.area).toBe(area);
      expect(record.property.areaUnit).toBe(areaUnit);
    },
  );

  it.each(['IN', 'US', 'GB', 'CA', 'AE', 'DE'] as const)(
    'TC-TPL-005-T6-03 [P0] %s missing amount, rooms and area bind empty strings',
    (country) => {
      const record = createEmptyListing();
      record.property.country = country;

      expectBoundText(record, {
        'property.price': '', 'property.specs': '', 'property.facts': '', 'property.area': '',
      });
    },
  );

  it.each([
    ['GB', '3', '2', '', 'sq ft', '3 BED · 2 BATH', ''],
    ['DE', '', '', '1200', 'sq m', '1.200 m²', '1.200 m²'],
    ['CA', '', '2', '1200', 'sq ft', '2 BATH · 1,200 sq ft', '1,200 sq ft'],
  ] as const)(
    'TC-TPL-005-T6-04 [P1] %s partial beds %s baths %s area %s %s binds only the supplied facts',
    (country, beds, baths, area, areaUnit, specs, displayedArea) => {
      const record = createEmptyListing();
      Object.assign(record.property, { country, beds, baths, area, areaUnit });

      expectBoundText(record, {
        'property.specs': specs, 'property.facts': specs, 'property.area': displayedArea,
      });
    },
  );
});

describe('US-TPL-005 T18b', () => {
  it.each([
    ['GB', 'USD', 'US$750,000'],
    ['DE', 'GBP', '£750,000'],
  ] as const)(
    'TC-TPL-005-T18b-01 [P0] %s listing priced in %s retains exact shared sale price %s',
    (country, currency, expected) => {
      const record = createEmptyListing();
      Object.assign(record.property, { country, currency, amount: '750000', transaction: 'sale' });
      const artwork = [{ id: 'price', type: 'text', slot: 'property.price', content: 'Previous price' }] as CanvasElement[];

      expect(formatListingPrice(record.property)).toBe(expected);
      expect(resolveSlot(record, 'property.price')).toBe(expected);
      const result = applyListingSnapshot(createListingSnapshot(record, artwork), artwork);
      expect(result.elements).toMatchObject([{ id: 'price', content: expected }]);
    },
  );
});

describe('V3 listing apply contract', () => {
  it('keeps pending separate and applies linked text while preserving appearance and customized photos', () => {
    const artwork = elements();
    const snapshot = createListingSnapshot(createEmptyListing(), artwork);
    snapshot.pending.property.headline = 'New';
    snapshot.overrides.photo = 'https://example.com/old.jpg';
    expect(artwork[0]).toMatchObject({ content: 'Old' });
    const result = applyListingSnapshot(snapshot, artwork);
    expect(result.elements[0]).toMatchObject({ id: 'headline', content: 'New', x: 3, fontSize: 22 });
    expect(result.elements[1]).toEqual(artwork[1]);
    expect(result.snapshot.applied.property.headline).toBe('New');
    expect(snapshot.applied.property.headline).toBe('');
  });
  it('retains missing existing images with warnings and blocks invalid state atomically', () => {
    const artwork = elements();
    const snapshot = createListingSnapshot(createEmptyListing(), artwork);
    const result = applyListingSnapshot(snapshot, artwork);
    expect(result.elements[1]).toMatchObject({ src: 'https://example.com/old.jpg' });
    expect(result.skipped).toContain('photo');
    snapshot.pending.property.amount = '-1';
    expect(() => applyListingSnapshot(snapshot, artwork)).toThrow('property.amount');
    expect(artwork[0]).toMatchObject({ content: 'Old' });
  });
  it('validates persisted independent pending/applied metadata', () => {
    const snapshot = createListingSnapshot(createEmptyListing(), elements());
    snapshot.pending.property.headline = 'Pending';
    expect(validateListingSnapshot(snapshot)).toEqual([]);
    expect(validateListingSnapshot({ ...snapshot, version: 9 }).length).toBeGreaterThan(0);
  });
});

describe('US-PROP-006 AC5 — reopening a design picks up its shared listing', () => {
  const LISTING = 'listing-1';
  /** A saved design whose artwork was applied from LISTING at version 3, with nothing pending. */
  const savedDesign = () => {
    const record = createEmptyListing(); record.property.headline = 'Sea View'; record.property.amount = '8500000';
    const applied = applyListingSnapshot({ ...createListingSnapshot(record, elements()), selectedListingId: LISTING, selectedListingVersion: 3 }, elements()).snapshot;
    return applied;
  };
  const latest = (version: number, price = '9000000') => {
    const record = structuredClone(savedDesign().pending); record.property.amount = price;
    return { id: LISTING, version, record };
  };

  it('stages a newer version whose details changed (e.g. a price updated from another design)', () => {
    expect(listingRefreshOnReopen(savedDesign(), latest(4))).toBe('stage');
  });
  it('does nothing when the saved version is current or nothing differs', () => {
    expect(listingRefreshOnReopen(savedDesign(), latest(3))).toBe('none');
    expect(listingRefreshOnReopen(savedDesign(), latest(4, '8500000'))).toBe('none');
  });
  it('does nothing for a design that is not linked to that listing', () => {
    const unlinked = createListingSnapshot(createEmptyListing(), elements());
    expect(listingRefreshOnReopen(unlinked, latest(9))).toBe('none');
    expect(listingRefreshOnReopen(savedDesign(), { ...latest(9), id: 'other-listing' })).toBe('none');
  });
  it('never overwrites unapplied listing edits saved with the design', () => {
    const withEdits = savedDesign(); withEdits.pending.property.headline = 'Edited, not applied';
    expect(listingRefreshOnReopen(withEdits, latest(4))).toBe('review');
  });
  it('compares details when the saved version is unknown (designs saved before versions were stored)', () => {
    const older = { ...savedDesign(), selectedListingVersion: undefined };
    expect(listingRefreshOnReopen(older, latest(1))).toBe('stage');
    expect(listingRefreshOnReopen(older, latest(1, '8500000'))).toBe('none');
  });
});

// US-EDIT-084 — an applied listing leaves no sample text: a headline from the facts, and linked text fitted on Apply.
import { addressLocality, headlineFromFacts } from '@shared/listingWorkflow';
import { fitAppliedText, resolveSlot as resolveSlot084 } from '../v3ListingWorkflow';
describe('US-EDIT-084 headline from facts and fit on apply', () => {
  const property = (patch: Record<string, unknown>) => ({ ...createEmptyListing().property, ...patch });
  it('TC-EDIT-084-01 no headline: "3 BHK Apartment in Powai" for India, and the listing record is not changed', () => {
    const record = createEmptyListing();
    Object.assign(record.property, { beds: '3', type: 'Apartment', address: 'Hiranandani Gardens, Powai, Mumbai 400076', country: 'IN' });
    expect(resolveSlot084(record, 'property.headline')).toBe('3 BHK Apartment in Powai');
    expect(record.property.headline).toBe('');
    expect(headlineFromFacts(property({ beds: '3', address: 'Powai, Mumbai', country: 'IN' }))).toBe('3 BHK in Powai');
  });
  it('TC-EDIT-084-02 a typed headline is used as typed; other markets and fewer facts', () => {
    const record = createEmptyListing();
    Object.assign(record.property, { headline: 'Lake-view living', beds: '3', type: 'Apartment', address: 'Powai, Mumbai' });
    expect(resolveSlot084(record, 'property.headline')).toBe('Lake-view living');
    expect(headlineFromFacts(property({ type: 'House', address: '12 Elm St, Austin, TX 78701', country: 'US' }))).toBe('House in Austin');
    expect(headlineFromFacts(property({ beds: '3', address: '12 Elm St, Austin, TX', country: 'US' }))).toBe('3-bed home in Austin');
    expect(headlineFromFacts(property({ name: 'Sunrise Residency', country: 'IN' }))).toBe('Sunrise Residency');
    expect(headlineFromFacts(property({ address: 'Powai, Mumbai' }))).toBe('Powai');
    expect(addressLocality('Mumbai')).toBe('Mumbai');
  });
  const text = (id: string, content: string, fontSize: number, extra: Record<string, unknown> = {}) =>
    ({ id, type: 'text', slot: 'property.headline', content, fontSize, lineHeight: 1.2, width: 400, height: 100, ...extra }) as never;
  // A measure that needs fontSize ≤ 40 to fit.
  const measure = (element: { fontSize: number }) => element.fontSize <= 40 ? 90 : 200;
  it('TC-EDIT-084-07 overflowing linked text Apply changed is shrunk to fit, never below 60% of its size', () => {
    const [fitted] = fitAppliedText([text('h', 'Old', 60)], [text('h', 'Elevated lake-view living in Powai', 60)], measure as never) as { fontSize: number }[];
    expect(fitted.fontSize).toBe(40);
    const [kept] = fitAppliedText([text('h', 'Old', 80)], [text('h', 'Elevated lake-view living in Powai', 80)], measure as never) as { fontSize: number }[];
    expect(kept.fontSize).toBe(80); // 40 is under 60% of 80: keep the size, the check reports the overflow.
    const [same] = fitAppliedText([text('h', 'Same', 60)], [text('h', 'Same', 60)], measure as never) as { fontSize: number }[];
    expect(same.fontSize).toBe(60); // Apply did not change this text.
  });
  it('TC-EDIT-084-08 locked text and text that cannot be measured keep their size', () => {
    const [locked] = fitAppliedText([text('h', 'Old', 60, { locked: true })], [text('h', 'Long new text', 60, { locked: true })], measure as never) as { fontSize: number }[];
    expect(locked.fontSize).toBe(60);
    const [broken] = fitAppliedText([text('h', 'Old', 60)], [text('h', 'Long new text', 60)], (() => { throw new Error('no canvas'); }) as never) as { fontSize: number }[];
    expect(broken.fontSize).toBe(60);
  });
});
