// US-EDIT-080 — the deterministic part of "Check before you send": facts, placeholders and layout come from code.
import { describe, expect, it } from 'vitest';
import { assistantActionArgsSchemas, DESIGN_CHECK_MAX_PROBLEMS } from '@shared/assistant';
import { checkDesign, topProblems, type CheckArgs } from '../../src/modules/assistant/design-check';
import type { AssistantPropertyFacts } from '../../src/modules/assistant/actions/registry';

const listing: AssistantPropertyFacts = {
  id: 'p1', name: 'Sunrise Residency', address: '14 Lake View Road, Powai, Mumbai', type: 'Apartment', transaction: 'sale',
  currency: 'INR', amount: '12000000', beds: '3', baths: '2', area: '1450', features: [], country: 'IN',
  agent: { name: 'Asha Rao', phone: '+91 98989 89898', email: 'asha@example.com', license: 'P51800012447578' },
};
const args = (elements: CheckArgs['elements'], layout: CheckArgs['layout'] = []): CheckArgs =>
  assistantActionArgsSchemas['check-design'].parse({ elements, layout, canvasWidth: 1080, canvasHeight: 1920 });
const linked = [
  { id: 'price', type: 'text', slot: 'property.price', name: 'Price', text: '₹1.2 Cr' },
  { id: 'phone', type: 'text', slot: 'agent.phone', name: 'Phone', text: 'Call +91 98989 89898' },
  { id: 'rera', type: 'text', slot: 'agent.rera', name: 'RERA', text: 'RERA P51800012447578' },
  { id: 'addr', type: 'text', slot: 'property.location', name: 'Address', text: '14 LAKE VIEW ROAD, POWAI, MUMBAI' },
];

describe('US-EDIT-080 design check (code)', () => {
  it('TC-EDIT-080-01 linked price, phone, RERA and address equal to the listing are all matched', () => {
    const check = checkDesign(args(linked), listing);
    expect(check.matched).toEqual(['price', 'rera', 'address', 'phone']);
    expect(check.all.filter(problem => problem.group === 'fact')).toEqual([]);
  });

  it('TC-EDIT-080-02 a typed wrong phone is a wrong fact naming the listing phone, numbered before a placeholder', () => {
    const check = checkDesign(args([
      ...linked.filter(element => element.id !== 'phone'),
      { id: 'logo', type: 'text', name: 'Logo', text: '[Your logo]' },
      { id: 'footer', type: 'text', name: 'Footer', text: 'Call 98765 00000 today' },
    ]), listing);
    expect(check.all[0]).toMatchObject({ n: 1, code: 'wrong-fact', fact: 'phone', elementId: 'footer', fix: 'use-listing-value', found: '98765 00000', listingValue: '+91 98989 89898' });
    expect(check.all[0].text).toContain('+91 98989 89898');
    expect(check.all[1]).toMatchObject({ n: 2, code: 'placeholder-text', elementId: 'logo' });
    expect(check.matched).not.toContain('phone');
  });

  it('a wrong price in linked text sends the agent to Listing; in typed text it offers the listing value', () => {
    const check = checkDesign(args([
      { id: 'price', type: 'text', slot: 'property.price', name: 'Price', text: '₹1.5 Cr' },
      { id: 'specs', type: 'text', name: 'Specs', text: '3 BHK · 1,450 SQ FT · ₹1.6 CR' },
    ]), listing);
    expect(check.all.map(problem => [problem.elementId, problem.fix, problem.listingValue])).toEqual([
      ['price', 'open-listing', '₹1.2 Cr'], ['specs', 'use-listing-value', '₹1.2 Cr'],
    ]);
  });

  it('a price rounded the way the design shows it ("1.23 Cr" for 1,23,45,000) still matches', () => {
    const check = checkDesign(args([{ id: 'price', type: 'text', slot: 'property.price', text: '₹1.23 Cr' }]), { ...listing, amount: '12345000' });
    expect(check.matched).toEqual(['price']);
  });

  it('TC-EDIT-080-03 placeholders come after facts and before layout', () => {
    const check = checkDesign(args([
      { id: 'head', type: 'text', slot: 'property.headline', name: 'Headline', text: 'Lake-view living' },
      { id: 'logo', type: 'text', name: 'Logo', text: '[Your logo]' },
      { id: 'agent-photo', type: 'image', slot: 'agent.photo', name: 'Agent photo' },
    ], [{ code: 'overflow', elementId: 'head' }, { code: 'empty-image', elementId: 'agent-photo' }, { code: 'stale' }]), listing);
    expect(check.all.map(problem => [problem.n, problem.code, problem.fix])).toEqual([
      [1, 'listing-updates', 'apply-listing'],
      [2, 'placeholder-text', 'show'],
      [3, 'empty-image', 'open-agent'],
      [4, 'overflow', 'shorter-headline'],
    ]);
  });

  it('a sample photo opens Uploads, a brand image opens Brand, overflow elsewhere fits the box, a small price stands out', () => {
    const check = checkDesign(args([
      { id: 'hero', type: 'image', slot: 'property.heroImage', name: 'Tower photo' },
      { id: 'logo', type: 'image', slot: 'brand.logo', name: 'Logo' },
      { id: 'body', type: 'text', name: 'Body', text: 'Lake views' },
      { id: 'price', type: 'text', slot: 'property.price', text: '₹1.2 Cr' },
    ], [{ code: 'sample-photo', elementId: 'hero' }, { code: 'empty-image', elementId: 'logo' }, { code: 'overflow', elementId: 'body' }, { code: 'small-price', elementId: 'price' }]), listing);
    expect(check.all.map(problem => problem.fix)).toEqual(['open-uploads', 'open-brand', 'fit-to-box', 'price-stand-out']);
  });

  it('TC-EDIT-080-09 with no listing the facts are skipped and placeholders are still found', () => {
    const check = checkDesign(args([{ id: 'logo', type: 'text', text: 'Replace with your QR' }, ...linked]), undefined);
    expect(check.matched).toEqual([]);
    expect(check.all.map(problem => problem.code)).toEqual(['placeholder-text']);
    expect(check.looked.listing).toMatch(/none applied/i);
  });

  it('TC-EDIT-080-10 seven problems are cut to five, numbered 1 to 5', () => {
    const elements = Array.from({ length: 7 }, (_, index) => ({ id: `t${index}`, type: 'text', text: `[Field ${index}]` }));
    const check = checkDesign(args(elements), listing);
    expect(check.all).toHaveLength(7);
    expect(topProblems(check.all).map(problem => problem.n)).toEqual([1, 2, 3, 4, 5]);
    expect(DESIGN_CHECK_MAX_PROBLEMS).toBe(5);
  });

  it('What I looked at names the listing, the design size and the export checks', () => {
    const check = checkDesign(args(linked, [{ code: 'overflow', elementId: 'price' }, { code: 'overflow', elementId: 'addr' }]), listing);
    expect(check.looked.listing).toBe('Listing: Sunrise Residency · 3 BHK · 2 bath · 1450 · ₹1.2 Cr · for sale');
    expect(check.looked.design).toBe('Design: 4 elements · 1080 × 1920');
    expect(check.looked.checks).toBe('Export checks: 2 overflows');
    expect(check.looked.notUsed).toMatch(/photos/);
  });

  it('element text over the limit is refused by the args schema (the browser cuts it first)', () => {
    expect(assistantActionArgsSchemas['check-design'].safeParse({ elements: [{ id: 'a', type: 'text', text: 'x'.repeat(501) }] }).success).toBe(false);
  });
});

// US-EDIT-084 — editor placeholders, empty linked text and a wrong bedroom count.
describe('US-EDIT-084 the check finds what an applied listing left behind', () => {
  it('TC-EDIT-084-04 "Double click to edit" and other editor words are placeholders', () => {
    for (const text of ['Double click to edit', 'double-click to edit', 'Click to edit', 'Your text here', 'Add a heading']) {
      const check = checkDesign(args([{ id: 't', type: 'text', name: 'Title', text }]), listing);
      expect(check.all.map(problem => problem.code)).toEqual(['placeholder-text']);
    }
  });

  it('TC-EDIT-084-03 linked text sent empty is reported as an empty placeholder with Open Listing', () => {
    const check = checkDesign(args([{ id: 'h', type: 'text', slot: 'property.headline', name: 'Project Name' }]), listing);
    expect(check.all[0]).toMatchObject({ code: 'placeholder-text', elementId: 'h', fix: 'open-listing', title: 'The headline is empty', text: 'Nothing is filled in, so this box would go out blank.' });
    // Empty text that is not linked is a design choice, not a problem.
    expect(checkDesign(args([{ id: 'x', type: 'text', name: 'Spacer' }]), listing).all).toEqual([]);
  });

  it('TC-EDIT-084-05 "3 & 4 BHK" on a 3 BHK listing is a wrong bedroom count with the listing value to put in', () => {
    const check = checkDesign(args([{ id: 'sky', type: 'text', name: 'Tag line', text: '3 & 4 BHK SKY RESIDENCES' }]), listing);
    expect(check.all[0]).toMatchObject({
      code: 'wrong-fact', fact: 'beds', elementId: 'sky', found: '3 & 4 BHK', listingValue: '3 BHK', fix: 'use-listing-value',
      title: "The bedroom count doesn't match your listing", text: 'The design says 3 & 4 BHK, but your listing is a 3 BHK.',
    });
    const us = checkDesign(args([{ id: 'b', type: 'text', name: 'Specs', text: '4 bedrooms · 2 baths' }]), { ...listing, country: 'US' });
    expect(us.all[0]).toMatchObject({ fact: 'beds', found: '4 bedrooms', listingValue: '3-bed' });
    const linkedSpecs = checkDesign(args([{ id: 's', type: 'text', slot: 'property.specs', name: 'Specs', text: '2 BHK · 2 Bath' }]), listing);
    expect(linkedSpecs.all[0]).toMatchObject({ fact: 'beds', fix: 'open-listing' });
  });

  it('TC-EDIT-084-06 a matching bedroom count is counted as matched, and no listing beds means no bedroom check', () => {
    const check = checkDesign(args([{ id: 'b', type: 'text', name: 'Badge', text: '3 BHK' }]), listing);
    expect(check.all).toEqual([]);
    expect(check.matched).toEqual(['beds']);
    expect(checkDesign(args([{ id: 'b', type: 'text', name: 'Badge', text: '4 BHK' }]), { ...listing, beds: '' }).all).toEqual([]);
  });
});
