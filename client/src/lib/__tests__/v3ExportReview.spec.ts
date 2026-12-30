import { describe, expect, it } from 'vitest';
import { createEmptyListing } from '@shared/listingWorkflow';
import { createTextElement, createImageElement } from '../canvasUtils';
import { applyListingSnapshot, createListingSnapshot } from '../v3ListingWorkflow';
import { exportRevision, reviewV3Export, prepareReviewedPng, reviewV3Advisories, reviewV3SamplePhotoAdvisories } from '../v3ExportReview';

function specimen() {
  const record = createEmptyListing();
  Object.assign(record.property, { headline: 'A home', address: '10 Oak Road', amount: '400000', currency: 'USD', country: 'US' });
  Object.assign(record.agent, { name: 'Alex', phone: '+1 212 555 0100' });
  const text = { ...createTextElement(0, 0, 'US$400,000'), id: 'price', slot: 'property.price', width: 300, height: 100 };
  return { elements: [text], canvasWidth: 800, canvasHeight: 600, backgroundColor: '#fff',
    v3Listing: { pending: structuredClone(record), applied: record, bindings: { price: { slot: 'property.price' } }, appliedBindings: { price: { slot: 'property.price' } }, overrides: {}, skipped: [] } };
}
describe('US-TPL-005 T8 — pure registration advisories', () => {
  const requiredMarkets = [
    ['IN', 'This is an India listing. Add your RERA number — agents usually show it on listing marketing.'],
    ['AE', 'This is a UAE listing. Add your DLD Permit number — agents usually show it on listing marketing.'],
  ] as const;

  it.each(requiredMarkets)(
    'TC-TPL-005-T8-01 [P0] %s without a licence returns exactly one advisory with message %s',
    (market, message) => {
      const listing = createEmptyListing();
      listing.property.country = market;

      expect(reviewV3Advisories(listing, market)).toEqual([
        { code: 'missing-registration', message },
      ]);
    },
  );

  it.each(requiredMarkets)(
    'TC-TPL-005-T8-02 [P0] %s treats whitespace-only licence as missing',
    (market, message) => {
      const listing = createEmptyListing();
      listing.property.country = market;
      listing.agent.license = ' \t\n ';

      expect(reviewV3Advisories(listing, market)).toEqual([
        { code: 'missing-registration', message },
      ]);
    },
  );

  it.each(['IN', 'AE'] as const)(
    'TC-TPL-005-T8-03 [P0] %s with licence 12345 returns no advisory',
    (market) => {
      const listing = createEmptyListing();
      listing.property.country = market;
      listing.agent.license = '12345';

      expect(reviewV3Advisories(listing, market)).toEqual([]);
    },
  );

  it.each([
    ['GB', 'GB'], ['US', 'US'], ['CA', 'CA'], ['DE', 'EU'],
  ] as const)(
    'TC-TPL-005-T8-04 [P0] country %s market %s without a licence returns no advisory',
    (country, market) => {
      const listing = createEmptyListing();
      listing.property.country = country;

      expect(reviewV3Advisories(listing, market)).toEqual([]);
    },
  );

  describe.each([
    ['IN', 'INR', '8500000', '₹85 Lakh'],
    ['AE', 'AED', '120000', 'AED 120K'],
  ] as const)('TC-TPL-005-T8-05 [P0] %s export findings stay independent of registration', (country, currency, amount, price) => {
    it.each([false, true])('licence presence leaves exact findings unchanged when headline missing=%s', (missingHeadline) => {
      const withoutLicence = specimen();
      Object.assign(withoutLicence.v3Listing.applied.property, {
        country, currency, amount, headline: missingHeadline ? '' : 'A home',
      });
      withoutLicence.v3Listing.pending = structuredClone(withoutLicence.v3Listing.applied);
      withoutLicence.elements[0].content = price;
      const withLicence = structuredClone(withoutLicence);
      withLicence.v3Listing.applied.agent.license = '12345';
      withLicence.v3Listing.pending.agent.license = '12345';
      // Contract change (owner request 2026-12-30, US-EDIT-084): with no typed headline the design shows one built from
      // the address ("10 Oak Road"), so neither case has a headline finding; the licence still changes nothing.
      const expected: { code: string; message: string }[] = [];

      expect(reviewV3Export(withoutLicence)).toEqual(expected);
      expect(reviewV3Export(withLicence)).toEqual(expected);
      expect(reviewV3Export(withLicence)).toEqual(reviewV3Export(withoutLicence));
    });
  });
});

describe('US-TPL-005 T10 — registration binding and export comparison agree', () => {
  function registrationDocument(country: string, slotFormat: string, content: string) {
    const record = specimen().v3Listing.applied;
    record.property.country = country;
    record.agent.license = '12345';
    const artwork = [{
      ...createTextElement(0, 0, content), id: 'registration', name: 'Registration',
      slot: 'agent.rera', slotFormat, visible: true,
    }];
    return {
      elements: artwork, canvasWidth: 800, canvasHeight: 600,
      v3Listing: createListingSnapshot(record, artwork),
    };
  }

  it.each([
    ['IN', 'RERA 12345'],
    ['DE', ''],
    ['GB', ''],
    ['US', 'Lic. # 12345'],
  ] as const)(
    'TC-TPL-005-T10-01 [P0] real %s Apply returns registration content %s and no export findings',
    (country, expected) => {
      const doc = registrationDocument(country, '{label} {}', 'Previous registration');

      const applied = applyListingSnapshot(doc.v3Listing, doc.elements);

      expect.soft(applied.elements).toMatchObject([
        { id: 'registration', visible: true, slotFormat: '{label} {}', content: expected },
      ]);
      expect(reviewV3Export({ ...doc, elements: applied.elements, v3Listing: applied.snapshot })).toEqual([]);
    },
  );

  it.each([
    ['IN', 'RERA 12345'],
    ['DE', ''],
    ['GB', ''],
    ['US', 'Lic. # 12345'],
  ] as const)(
    'TC-TPL-005-T10-02 [P0] correctly bound %s tokenized text %s has no false stale finding',
    (country, content) => {
      // Explicit expected canvas text keeps the reviewer contract independent
      // of a binder that could make the same formatting mistake as the reviewer.
      const doc = registrationDocument(country, '{label} {}', content);

      expect(reviewV3Export(doc)).toEqual([]);
    },
  );

  it.each([
    ['RERA 12345', []],
    ['RERA 98765', [{
      code: 'stale', message: 'Apply the current linked value to Registration.', elementId: 'registration',
    }]],
  ] as const)(
    'TC-TPL-005-T10-03 [P0] literal saved RERA format in GB compares content %s exactly as before',
    (content, expected) => {
      const doc = registrationDocument('GB', 'RERA {}', content);

      expect(reviewV3Export(doc)).toEqual(expected);
    },
  );

  it.each([
    ['GB', 'IN', ''],
    ['DE', 'IN', ''],
  ] as const)(
    'TC-TPL-005-T10-04 [P0] applied %s text stays current when pending country changes to %s',
    (appliedCountry, pendingCountry, content) => {
      const doc = registrationDocument(appliedCountry, '{label} {}', content);
      doc.v3Listing.pending.property.country = pendingCountry;

      expect(reviewV3Export(doc)).toEqual([
        { code: 'pending', message: 'Apply pending listing updates before exporting.' },
      ]);
    },
  );
});

describe('reviewed V3 PNG contracts', () => {
  it('blocks prior listing photo overrides until explicitly reselected', () => {
    expect(reviewV3Export({...specimen(),v3Listing:{...specimen().v3Listing,unreviewedOverrides:['photo']}})).toContainEqual(expect.objectContaining({code:'photo-source',elementId:'photo'}));
  });
  // Contract: an applied amount that is absent produces a price finding at export review.
  it('blocks missing price and unapplied record edits', () => {
    const doc = specimen(); doc.v3Listing.applied.property.amount = null;
    expect(reviewV3Export(doc).some(issue => issue.code === 'price')).toBe(true);
    expect(reviewV3Export(doc).some(issue => issue.code === 'pending')).toBe(true);
  });
  // Contract: an unfilled linked image frame produces a visible missing-image finding.
  it('blocks missing photos and remaining placeholders', () => {
    const doc = specimen(); doc.elements[0].content = '[Price]';
    const image = { ...createImageElement('', 0, 0, 100, 100), slot: 'property.heroImage' };
    expect(reviewV3Export({ ...doc, elements: [...doc.elements, image] }).map(issue => issue.code)).toContain('image');
    expect(reviewV3Export(doc).map(issue => issue.code)).toContain('placeholder');
  });
  // Contract: per-design customization is independent of canonical applied price.
  it('recognizes an explicitly customized linked value', () => {
    const doc = specimen(); doc.elements[0].content = 'Call for details';
    doc.v3Listing.overrides = { price: 'Call for details' };
    expect(reviewV3Export(doc).filter(issue => issue.code === 'stale')).toEqual([]);
  });
  // Contract: font/content box overflow is measured through the actual browser review boundary.
  it('reports measured text overflow at the element', () => {
    expect(reviewV3Export(specimen(), ['price'])).toContainEqual(expect.objectContaining({ code: 'overflow', elementId: 'price' }));
  });
  // Contract: an edit during async render invalidates approval and produces no returned PNG.
  it('rejects asynchronous stale export', async () => {
    const doc = specimen(); const revision = exportRevision(doc);
    await expect(prepareReviewedPng(revision, () => doc, async () => {
      doc.elements[0].x += 1; return 'data:image/png;base64,AA==';
    })).rejects.toThrow('changed');
  });
  // Contract: rendering failure never returns a successful download payload.
  it('rejects a null renderer result', async () => {
    const doc = specimen();
    await expect(prepareReviewedPng(exportRevision(doc), () => doc, async () => null)).rejects.toThrow('render');
  });
});

const sampleMessage = 'This design still uses a sample photo. Replace it with a photo of your property before you share it.';
describe('R6 sample-photo advisory', () => {
  const photo = (slot?: string, src = '/template-assets/in/luxury-portrait-alt.jpg') => ({
    ...createImageElement(src, 0, 0, 100, 100), slot,
  });
  it.each(['property.heroImage', 'property.galleryImage', 'property.otherImage'])(
    'reports the exact message once for bound %s photos', slot => {
      expect(reviewV3SamplePhotoAdvisories({ elements: [photo(slot), photo(slot)] }))
        .toEqual([{ code: 'sample-photo', message: sampleMessage }]);
    });
  it.each(['agent.photo', 'brand.logo', undefined])('ignores %s images', slot => {
    expect(reviewV3SamplePhotoAdvisories({ elements: [photo(slot)] })).toEqual([]);
  });
  it('ignores replaced and hosted URLs, and reads snapshot bindings', () => {
    expect(reviewV3SamplePhotoAdvisories({ elements: [photo('property.heroImage', 'https://example.com/home.jpg')] })).toEqual([]);
    expect(reviewV3SamplePhotoAdvisories({ elements: [photo('property.heroImage', 'https://example.com/template-assets/home.jpg')] })).toEqual([]);
    const image = photo();
    const doc = specimen();
    expect(reviewV3SamplePhotoAdvisories({ elements: [image], v3Listing: { ...doc.v3Listing,
      bindings: { [image.id]: { slot: 'property.heroImage' } } } }))
      .toEqual([{ code: 'sample-photo', message: sampleMessage }]);
  });
  it('ignores an unlinked sample even when stale element slot metadata remains', () => {
    const doc = specimen();
    const image = photo('property.heroImage');
    expect(reviewV3SamplePhotoAdvisories({ elements: [image], v3Listing: { ...doc.v3Listing, bindings: {} } })).toEqual([]);
  });
  it('keeps a present bound sample non-blocking while an empty frame remains a finding', () => {
    const doc = specimen();
    const image = { ...photo('property.heroImage'), id: 'hero', name: 'Property photo' };
    const snapshot = createListingSnapshot(doc.v3Listing.applied, [image]);
    const applied = applyListingSnapshot(snapshot, [image]);
    expect(applied.skipped).toEqual([]);
    expect(reviewV3Export({ ...doc, elements: applied.elements, v3Listing: applied.snapshot })).toEqual([]);
    const empty = { ...image, src: '' };
    expect(reviewV3Export({ ...doc, elements: [empty], v3Listing: snapshot })).toEqual([
      { code: 'image', message: 'Choose an image for Property photo.', elementId: 'hero' },
      { code: 'image', message: 'Add an image to Property photo.', elementId: 'hero' },
    ]);
  });
});

// Owner request 2026-12-30 (PR #138): the export review agrees with "Check before you send" on a headline built from facts.
describe('US-EDIT-084 — a headline built from the listing facts', () => {
  it('no typed headline, but beds, type and address → no headline finding', () => {
    const doc = specimen();
    Object.assign(doc.v3Listing.applied.property, {
      headline: '', beds: '3', type: 'Apartment', address: 'Hiranandani Gardens, Powai, Mumbai 400076',
      country: 'IN', currency: 'INR', amount: '21500000',
    });
    doc.v3Listing.pending = structuredClone(doc.v3Listing.applied);
    doc.elements[0].content = '₹2.15 Cr';
    expect(reviewV3Export(doc).map(finding => finding.code)).not.toContain('headline');
  });

  it('no typed headline and nothing to build one from → still asks for the headline', () => {
    const doc = specimen();
    Object.assign(doc.v3Listing.applied.property, { headline: '', beds: '', type: '', name: '', address: '' });
    doc.v3Listing.pending = structuredClone(doc.v3Listing.applied);
    expect(reviewV3Export(doc)).toContainEqual({ code: 'headline', message: 'Add the property headline.' });
  });
});
