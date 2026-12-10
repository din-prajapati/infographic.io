import { describe, expect, it } from 'vitest';
import * as listingWorkflow from '../../../shared/listingWorkflow';
import { applyReviewedFacts, createEmptyListing, formatListingPrice, parseListingPrice, pricingPatch, reviewListingText, validateListingRecord } from '../../../shared/listingWorkflow';

describe('US-TPL-007 AC1 — listing countries, currencies and price input', () => {
  // Contracts read the public exports/results directly, with no mocked parsing or validation.
  it('exports the 14 supported countries in the existing-four-first order', () => {
    expect(listingWorkflow.LISTING_COUNTRIES).toEqual(['IN', 'US', 'GB', 'CA', 'AE', 'DE', 'FR', 'ES', 'IT', 'NL', 'IE', 'PT', 'BE', 'AT']);
  });

  it('exports the six supported currencies in order', () => {
    expect(listingWorkflow.LISTING_CURRENCIES).toEqual(['INR', 'USD', 'GBP', 'CAD', 'AED', 'EUR']);
  });

  it('exports one default-currency map covering every supported country', () => {
    // Read the named export through the namespace so its absence fails this test,
    // while the rest of the existing suite can still execute before T10 adds it.
    expect(listingWorkflow).toHaveProperty('LISTING_DEFAULT_CURRENCY', {
      IN: 'INR', US: 'USD', GB: 'GBP', CA: 'CAD', AE: 'AED',
      DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR', PT: 'EUR', BE: 'EUR', AT: 'EUR',
    });
  });

  it.each([
    ['IN', 'INR'], ['US', 'USD'], ['GB', 'GBP'], ['CA', 'CAD'], ['AE', 'AED'],
    ['DE', 'EUR'], ['FR', 'EUR'], ['ES', 'EUR'], ['IT', 'EUR'], ['NL', 'EUR'],
    ['IE', 'EUR'], ['PT', 'EUR'], ['BE', 'EUR'], ['AT', 'EUR'],
  ])('defaults a bare 450000 in %s to %s', (country, currency) => {
    expect(parseListingPrice('450000', country)).toEqual({ amount: '450000', currency });
  });

  it.each([
    ['AED 2,400,000', 'AE', '2400000', 'AED'],
    ['د.إ 2,400,000', 'AE', '2400000', 'AED'],
    ['aed 2,400,000', 'AE', '2400000', 'AED'],
    ['aEd 2,400,000', 'AE', '2400000', 'AED'],
    ['€450,000', 'DE', '450000', 'EUR'],
    ['EUR 450000', 'FR', '450000', 'EUR'],
    ['eur 450000', 'FR', '450000', 'EUR'],
    ['eUr 450000', 'FR', '450000', 'EUR'],
    ['2,400,000', 'AE', '2400000', 'AED'],
  ])('TC-TPL-007-03 parses %s in %s as amount %s and currency %s', (raw, country, amount, currency) => {
    expect(parseListingPrice(raw, country)).toEqual({ amount, currency });
  });

  it.each(['AE', 'DE', 'FR', 'ES', 'IT', 'NL', 'IE', 'PT', 'BE', 'AT'])('does not guess a currency for $500 in %s', country => {
    expect(parseListingPrice('$500', country)).toBeNull();
  });

  it.each([['US', 'USD'], ['CA', 'CAD']])('retains the bare dollar meaning in %s as %s', (country, currency) => {
    expect(parseListingPrice('$500', country)).toEqual({ amount: '500', currency });
  });

  it('parses AED monthly rent with exact intent and rental period', () => {
    expect(parseListingPrice('AED 12,000 / month', 'AE')).toEqual({ amount: '12000', currency: 'AED', transaction: 'rent', rentalPeriod: 'month' });
  });

  it('patches a bare AE price using its AED currency', () => {
    const property = { ...createEmptyListing().property, country: 'AE', currency: 'AED' };
    expect(pricingPatch(property, 'price', '2400000')).toEqual({ amount: '2400000', currency: 'AED' });
  });

  it.each([
    ['AED 2,400,000', 'AE', 'AED', '2400000'],
    ['د.إ 2,400,000', 'AE', 'AED', '2400000'],
    ['aed 2,400,000', 'AE', 'AED', '2400000'],
    ['€450,000', 'DE', 'EUR', '450000'],
    ['EUR 450000', 'FR', 'EUR', '450000'],
    ['eur 450000', 'FR', 'EUR', '450000'],
  ])('patches explicitly typed %s without prefixing the old currency', (raw, country, currency, amount) => {
    const property = { ...createEmptyListing().property, country, currency: 'INR' };
    expect(pricingPatch(property, 'price', raw)).toEqual({ amount, currency });
  });

  it.each([['AE', 'AED'], ['DE', 'EUR']])('validates a %s listing with %s currency', (country, currency) => {
    const record = createEmptyListing();
    record.property = { ...record.property, country, currency, amount: '450000' };
    expect(validateListingRecord(record)).toEqual([]);
  });

  it('rejects ZZ with the exact supported-country message', () => {
    const record = createEmptyListing();
    record.property.country = 'ZZ';
    expect(validateListingRecord(record)).toEqual(['property.country: choose IN, US, GB, CA, AE, DE, FR, ES, IT, NL, IE, PT, BE, AT']);
  });

  it('rejects SAR with the exact supported-currency message', () => {
    const record = createEmptyListing();
    record.property.currency = 'SAR';
    expect(validateListingRecord(record)).toEqual(['property.currency: choose INR, USD, GBP, CAD, AED, EUR']);
  });

  it('extracts exactly one amount and one currency fact from Price: AED 2,400,000', () => {
    const baseline = createEmptyListing();
    baseline.property = { ...baseline.property, country: 'AE', currency: 'AED' };
    const review = reviewListingText('Price: AED 2,400,000', baseline);
    expect(review.rejected).toBe(false);
    expect(review.facts.filter(fact => fact.path === 'property.amount').map(fact => fact.value)).toEqual(['2400000']);
    expect(review.facts.filter(fact => fact.path === 'property.currency').map(fact => fact.value)).toEqual(['AED']);
  });

  it.each([
    ['AED', 'AE', 'AED'], ['د.إ', 'AE', 'AED'], ['aed', 'AE', 'AED'],
    ['€', 'DE', 'EUR'], ['EUR', 'FR', 'EUR'], ['eur', 'FR', 'EUR'],
  ])('extracts %s in unlabeled prose as a single currency fact, including Indian-scale exclusion', (token, country, currency) => {
    const baseline = createEmptyListing();
    baseline.property.country = country;
    for (const [rawAmount, amount] of [['450,000', '450000'], ['2 Cr', '20000000'], ['80 Lakh', '8000000']]) {
      const review = reviewListingText(`Available home, ${token} ${rawAmount}`, baseline);
      expect(review.rejected).toBe(false);
      expect(review.facts.filter(fact => fact.path === 'property.amount').map(fact => fact.value), `${token} ${rawAmount}`).toEqual([amount]);
      expect(review.facts.filter(fact => fact.path === 'property.currency').map(fact => fact.value), `${token} ${rawAmount}`).toEqual([currency]);
    }
  });
});

describe('US-TPL-007 AC5 — exact listing price display', () => {
  // Expected strings are literal contracts: new currencies are compact;
  // existing currencies retain their saved-design display byte for byte.
  it.each([
    ['AE', 'AED', '2400000', 'AED 2.4M'],
    ['DE', 'EUR', '450000', '€450K'],
    ['AE', 'AED', '950', 'AED 950'],
    ['IN', 'INR', '8500000', '₹85 Lakh'],
    ['US', 'USD', '500000', 'US$500,000'],
    ['GB', 'GBP', '750000', '£750,000'],
    ['CA', 'CAD', '500000', 'CA$500,000'],
  ])('formats a %s sale of %s %s as exactly %s', (country, currency, amount, expected) => {
    const property = { ...createEmptyListing().property, country, currency, amount };
    expect(formatListingPrice(property)).toBe(expected);
  });

  it('formats AE annual rent as exactly AED 120K / year', () => {
    const property = {
      ...createEmptyListing().property,
      country: 'AE', currency: 'AED', amount: '120000',
      transaction: 'rent' as const, rentalPeriod: 'year' as const,
    };
    expect(formatListingPrice(property)).toBe('AED 120K / year');
  });
});

describe('structured listing contract', () => {
  it('retains zero and exact INR magnitudes, and distinguishes Canadian dollars', () => {
    const record = createEmptyListing();
    record.property.amount = '0';
    expect(formatListingPrice(record.property)).toBe('₹0');
    expect(parseListingPrice('₹4.2 Cr', 'IN')?.amount).toBe('42000000');
    expect(parseListingPrice('50 Lakh', 'IN')?.amount).toBe('5000000');
    expect(parseListingPrice('CA$500,000 / month', 'CA')).toMatchObject({ amount: '500000', currency: 'CAD', transaction: 'rent', rentalPeriod: 'month' });
    expect(parseListingPrice('$500,000')).toBeNull();
    expect(parseListingPrice('USD 1,2,3')).toBeNull();
    record.property.country = 'CA'; record.property.currency = 'CAD'; record.property.amount = '999999999999999.99';
    expect(formatListingPrice(record.property)).toBe('CA$999,999,999,999,999.99');
  });
  it('clears price only when intent changes', () => {
    const property = { ...createEmptyListing().property, amount: '50000' };
    expect(pricingPatch(property, 'transaction', 'rent')).toEqual({ transaction: 'rent', amount: null });
    expect(pricingPatch(property, 'rentalPeriod', 'week')).toEqual({ rentalPeriod: 'week' });
  });
  it('rejects invalid and unexpected fields without mutating input', () => {
    const record = createEmptyListing();
    record.property.amount = '-1';
    record.property.area = 'Infinity';
    const before = JSON.stringify(record);
    expect(validateListingRecord(record)).toEqual(expect.arrayContaining([expect.stringContaining('property.amount'), expect.stringContaining('property.area')]));
    expect(JSON.stringify(record)).toBe(before);
    expect(validateListingRecord({ ...createEmptyListing(), userId: 'injected' })).toContain('listing.userId: unexpected field');
  });
  it('requires explicit conflicting price choice and never selects agent suggestions', () => {
    const record = createEmptyListing();
    const review = reviewListingText('Price: ₹1 Cr\nPrice: ₹2 Cr\nAgent: Alice', record);
    expect(review.facts.filter(f => f.path === 'property.amount')).toHaveLength(2);
    expect(review.facts.find(f => f.path === 'agent.name')).toMatchObject({ selected: false, evidence: 'Agent: Alice' });
    expect(applyReviewedFacts(record, review, review.facts.filter(f => f.path === 'property.amount').map(f => f.id)).ok).toBe(false);
  });
  it('rejects mixed properties and protects facts edited during review', () => {
    const baseline = createEmptyListing();
    expect(reviewListingText('Address: 1 Main Street\nAddress: 2 Main Street', baseline).rejected).toBe(true);
    const review = reviewListingText('Headline: Beautiful home', baseline);
    const current = structuredClone(baseline);
    current.property.headline = 'User revision';
    expect(applyReviewedFacts(current, review, review.facts.map(f => f.id))).toMatchObject({ ok: false, error: expect.stringContaining('changed') });
    expect(current.property.headline).toBe('User revision');
  });
  it('preserves unselected fields exactly and imports only explicitly reviewed agent suggestions', () => {
    const baseline = createEmptyListing(); baseline.property.description = 'Keep this';
    const review = reviewListingText('Headline: A home\nAgent: Alice\nBeds: unknown', baseline);
    const result = applyReviewedFacts(baseline, review, review.facts.filter(f => f.selected).map(f => f.id));
    expect(result).toMatchObject({ ok: true, record: { property: { headline: 'A home', description: 'Keep this', beds: '' }, agent: { name: '' } } });
  });
  it('rejects unsafe media and excessive collections at the shared boundary', () => {
    const record = createEmptyListing();
    record.agent.photo = 'javascript:alert(1)';
    record.brand.logo = 'data:image/svg+xml;base64,PHN2Zz4=';
    record.photos = Array.from({ length: 9 }, (_, i) => ({ id: String(i), name: 'Photo', src: 'https://example.com/photo.jpg' }));
    expect(validateListingRecord(record)).toEqual(expect.arrayContaining([expect.stringContaining('agent.photo'), expect.stringContaining('brand.logo'), expect.stringContaining('photos')]));
  });
  it('extracts explicit prose facts with evidence and blocks mixed configurations', () => {
    const baseline = createEmptyListing();
    const review = reviewListingText('For sale: 3 BHK apartment, 2 baths, 2,400 sq ft, ₹4.2 Cr', baseline);
    // A label-like first segment must not prevent explicit prose extraction.
    expect(review.facts).toEqual(expect.arrayContaining([expect.objectContaining({ path: 'property.beds', value: '3', evidence: '3 BHK' }), expect.objectContaining({ path: 'property.area', value: '2400' })]));
    expect(reviewListingText('2 and 3 BHK apartments', baseline).rejected).toBe(true);
  });
});

describe('reviewListingText — Use example sample text (US-EDIT-020)', () => {
  const sample = `3 BHK, 2 bathrooms, 80 Lakh, 1500 sq ft
Address: Satellite Road, Ahmedabad
Headline: A bright place to call home
Features: Balcony, parking
Agent: Seller suggested contact, +91 90000 00000`;
  const baseline = () => { const record = createEmptyListing(); record.property.country = 'IN'; record.property.currency = 'INR'; return record; };
  const fact = (review: ReturnType<typeof reviewListingText>, path: string) => review.facts.filter(f => f.path === path);

  it('extracts an unlabeled Indian price such as "80 Lakh" as INR 8000000', () => {
    const review = reviewListingText(sample, baseline());
    expect(fact(review, 'property.amount').map(f => f.value)).toEqual(['8000000']);
    expect(fact(review, 'property.currency').map(f => f.value)).toEqual(['INR']);
    expect(fact(review, 'property.amount')[0]).toMatchObject({ selected: true, ambiguous: false, label: 'Price', evidence: '80 Lakh' });
  });
  it('reads lakh and crore as INR whatever the listing country, and does not double-count a ₹ price', () => {
    const us = createEmptyListing(); us.property.country = 'US';
    expect(fact(reviewListingText('2 Cr villa', us), 'property.amount').map(f => [f.value])).toEqual([['20000000']]);
    expect(fact(reviewListingText('2 Cr villa', us), 'property.currency').map(f => f.value)).toEqual(['INR']);
    expect(fact(reviewListingText('Villa, ₹4.2 Cr', baseline()), 'property.amount')).toHaveLength(1);
    expect(fact(reviewListingText('Villa, Rs 75 lakh', baseline()), 'property.amount')).toHaveLength(1);
  });
  it('splits an agent line into a name and a phone suggestion, both left unselected', () => {
    const review = reviewListingText(sample, baseline());
    expect(fact(review, 'agent.name').map(f => [f.value, f.selected])).toEqual([['Seller suggested contact', false]]);
    expect(fact(review, 'agent.phone').map(f => [f.value, f.selected])).toEqual([['+91 90000 00000', false]]);
  });
  it('uses readable labels instead of field keys', () => {
    const labels = Object.fromEntries(reviewListingText(sample, baseline()).facts.map(f => [f.path, f.label]));
    expect(labels).toMatchObject({ 'property.beds': 'Bedrooms', 'property.baths': 'Bathrooms', 'property.area': 'Area', 'property.areaUnit': 'Area unit', 'property.address': 'Address', 'property.headline': 'Headline', 'property.features': 'Highlights', 'property.amount': 'Price', 'property.currency': 'Currency', 'agent.name': 'Agent name', 'agent.phone': 'Agent phone' });
  });
  it('confirming the default selection fills price, rooms, area, address, headline and highlights', () => {
    const review = reviewListingText(sample, baseline());
    const result = applyReviewedFacts(baseline(), review, review.facts.filter(f => f.selected).map(f => f.id));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.record.property).toMatchObject({ amount: '8000000', currency: 'INR', beds: '3', baths: '2', area: '1500', areaUnit: 'sq ft', address: 'Satellite Road, Ahmedabad', headline: 'A bright place to call home', features: ['Balcony', 'parking'] });
    expect(formatListingPrice(result.record.property)).toBe('₹80 Lakh');
    expect(result.record.agent.name).toBe('');
  });
});

describe('reviewed text import — one fact per value', () => {
  // Contract: the same value found in two places is offered once; different values for one field are all offered.
  it('lists rent intent once when both the headline and the price line say rent', () => {
    const baseline = createEmptyListing();
    baseline.property.country = 'IN';
    const review = reviewListingText('House for rent. Rent ₹60,000 per month.\nAgent: Ravi Shah', baseline);
    expect(review.facts.filter(fact => fact.path === 'property.transaction').map(fact => fact.value)).toEqual(['rent']);
    expect(review.facts.filter(fact => fact.path === 'property.rentalPeriod').map(fact => fact.value)).toEqual(['month']);
  });
  it('still offers both values when one message names two prices', () => {
    const review = reviewListingText('Price: ₹1 Cr\nPrice: ₹2 Cr', createEmptyListing());
    expect(review.facts.filter(fact => fact.path === 'property.amount').map(fact => fact.value)).toEqual(['10000000', '20000000']);
  });
});

describe('reviewed text import — contact details in free text', () => {
  const baseline = () => { const record = createEmptyListing(); record.property.country = 'IN'; return record; };
  const contacts = (source: string) => reviewListingText(source, baseline()).facts.filter(fact => fact.path.startsWith('agent.')).map(fact => ({ path: fact.path, value: fact.value, selected: fact.selected }));
  // Contract: a phone number or email anywhere in the message becomes an unselected suggestion; names in free text are not guessed.
  it('offers a phone number in free text as an unselected suggestion, without guessing a name', () => {
    expect(contacts('3 BHK flat for sale in Prahlad Nagar, Ahmedabad. Price 1.85 Cr. Contact Ravi Shah 9876543210'))
      .toEqual([{ path: 'agent.phone', value: '9876543210', selected: false }]);
  });
  it('offers a formatted phone and an email from the same sentence', () => {
    expect(contacts('Lovely villa for rent. Call +91 98765 43210 or mail ravi@example.com today.'))
      .toEqual([{ path: 'agent.phone', value: '+91 98765 43210', selected: false }, { path: 'agent.email', value: 'ravi@example.com', selected: false }]);
  });
  it('does not mistake prices or areas for phone numbers', () => {
    expect(contacts('Flat for sale, price 18500000, 1650 sq ft, ₹60,000 maintenance, 2.5 Cr negotiable')).toEqual([]);
  });
});
