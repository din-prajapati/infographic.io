import { describe, expect, it } from 'vitest';
import { createEmptyListing, type ListingRecord } from '@shared/listingWorkflow';
import { PREMIUM_CANVAS_TEMPLATES } from '../../../../../api/scripts/data/premium-templates.data';
import { reviewV3Export } from '@/lib/v3ExportReview';
import type { ListingCanvasDocument } from '@/lib/v3TemplateWorkflow';
import { fillTemplate, missingDetails, tidyDesign, usesSamplePhoto } from '../adaptTemplate';
import { designNoun, detectKind, followUpKind, matchesKind, isAdaptable, pickTemplate, sortForKind, type StudioTemplate } from '../kinds';
import { namedListing, readRequest } from '../requestDetails';

const curated = PREMIUM_CANVAS_TEMPLATES.map(template => ({ ...template, source: 'curated' }) as unknown as StudioTemplate).filter(isAdaptable);
const byId = (id: string) => curated.find(template => template.id === id)!;
const PHOTO = 'https://cdn.example.test/villa.jpg';
const listing = (patch: (record: ListingRecord) => void = () => {}): ListingRecord => {
  const record = createEmptyListing();
  Object.assign(record.property, { name: 'Palm Grove Villa', address: 'Bopal, Ahmedabad', amount: '28500000', beds: '4', baths: '4', area: '3200', type: 'Villa', status: 'For sale', features: ['Private garden', 'Pool', 'Two parking bays', 'Modular kitchen'] });
  Object.assign(record.agent, { name: 'Asha Rao', phone: '+91 98765 43210', license: 'PR/GJ/1234' });
  record.brand.name = 'Rao Homes';
  record.photos = [{ id: 'p1', name: 'Front', src: PHOTO }, { id: 'p2', name: 'Pool', src: 'https://cdn.example.test/pool.jpg' }];
  patch(record);
  return record;
};
const adapt = (id: string, record = listing(), text = '', photo?: string) => {
  const filled = fillTemplate(byId(id).canvasData as ListingCanvasDocument, record, { listingId: 'c'.padEnd(25, '1'), version: 1, details: readRequest(text, record.property.name), photo });
  const tidy = tidyDesign(filled.document, () => 1);
  return { document: tidy.document, fill: filled.report, tidy: tidy.report };
};
const find = (document: ListingCanvasDocument, id: string) => document.elements.find(element => element.id === id)!;
const visibleText = (document: ListingCanvasDocument) => document.elements.filter(element => element.visible !== false && element.type === 'text').map(element => (element as { content: string }).content).join('\n');

describe('reading the request', () => {
  const friday = new Date(2027, 0, 1);
  it.each([
    ['An open house flyer for Palm Grove Villa, Sunday 4 to 6 PM', { day: 'SUNDAY', time: '4 – 6 PM' }],
    ['open house 12th January 11 am - 1:30 pm', { day: '12 JAN', time: '11 AM – 1:30 PM' }],
    ['open house Sat, Jan 9 at 5pm', { day: 'SATURDAY 9 JAN', time: '5 PM' }],
    ['open house tomorrow', { day: 'SATURDAY 2 JAN' }],
    ['a post for a 3 to 4 bedroom home', null],
    ['A listing post for Palm Grove Villa', null],
  ])('%s', (text, expected) => { expect(readRequest(text, 'Palm Grove Villa', friday).openHouse).toEqual(expected); });

  it('reads a label, but never from the listing name', () => {
    expect(readRequest('A sold announcement for Palm Grove Villa').label).toBe('SOLD');
    expect(readRequest('A post for Sold Street Villa', 'Sold Street Villa').label).toBeNull();
    expect(readRequest('Just listed: Palm Grove Villa').label).toBe('JUST LISTED');
  });

  it('switches to the listing the text names, and keeps the attached one otherwise', () => {
    const saved = [{ id: 'a', name: 'Palm Grove' }, { id: 'b', name: 'Palm Grove Villa' }, { id: 'c', name: 'Lakeview' }];
    expect(namedListing('a story for lakeview', saved, 'a')?.id).toBe('c');
    expect(namedListing('a story for Palm Grove Villa', saved, 'a')?.id).toBe('b');
    expect(namedListing('a story for Palm Grove Villa', saved, 'b')).toBeNull();
    expect(namedListing('a story for Lakeviews', saved, 'a')).toBeNull();
  });
});

describe('kinds', () => {
  it.each([['An open house flyer for ', 'open-house'], ['A listing post for ', 'listing-post'], ['A story for ', 'story'], ['A WhatsApp post for ', 'whatsapp'], ['A project launch story for ', 'project'], ['A rental post for ', 'rent'], ['A sold announcement for ', 'sold'], ['make it gold', null]])('%s -> %s', (text, kind) => { expect(detectKind(text)).toBe(kind); });
  it('every kind has a curated template, and matching ones come first', () => {
    for (const kind of ['just-listed', 'open-house', 'listing-post', 'story', 'whatsapp', 'project', 'rent', 'sold'] as const) {
      expect(curated.some(template => matchesKind(template, kind)), kind).toBe(true);
      const sorted = sortForKind(curated, kind);
      expect(sorted).toHaveLength(curated.length);
      expect(matchesKind(sorted[0], kind)).toBe(true);
    }
  });
  it('just listed: five templates for India and five for the US, picked only when asked for', () => {
    const justListed = curated.filter(template => matchesKind(template, 'just-listed'));
    expect(justListed.filter(template => (template as { markets?: string[] }).markets?.join() === 'IN')).toHaveLength(5);
    expect(justListed.filter(template => (template as { markets?: string[] }).markets?.join() === 'US')).toHaveLength(5);
    expect(detectKind('A just listed post for ')).toBe('just-listed');
    expect(followUpKind('mark it just listed')).toBeNull();
    expect(pickTemplate(curated, 'just-listed', listing())?.name).toMatch(/Just Listed/);
    for (const kind of [null, 'listing-post', 'story', 'whatsapp', 'sold'] as const) expect(pickTemplate(curated, kind, listing())?.name, String(kind)).not.toMatch(/Just Listed/);
  });
  it('leaves out a template a listing cannot fill', () => {
    expect(PREMIUM_CANVAS_TEMPLATES.length - curated.length).toBe(1);
    expect(byId('premium-market-report')).toBeUndefined();
  });
  it('picks a template that suits the words and the listing', () => {
    expect(pickTemplate(curated, 'open-house', listing())?.id).toBe('premium-open-house-flyer');
    expect(pickTemplate(curated, 'whatsapp', listing())?.transactions ?? []).not.toEqual(['rent']);
    expect(pickTemplate(curated, 'whatsapp', listing(record => { record.property.transaction = 'rent'; }))?.transactions).toEqual(['rent']);
    expect(pickTemplate([], 'story', listing())).toBeNull();
    expect(designNoun(byId('premium-open-house-flyer'))).toBe('open house flyer');
    expect(designNoun(byId('premium-whatsapp-listing-status'))).toBe('WhatsApp status');
  });
});

describe('adapting a template', () => {
  it('fills the flyer: photo, one feature per box, the open house time; the empty row goes to the photo', () => {
    const source = structuredClone(byId('premium-open-house-flyer').canvasData);
    const { document, fill, tidy } = adapt('premium-open-house-flyer', listing(), 'Open house, Sunday 4 to 6 PM');
    expect(find(document, 'oh-hero')).toMatchObject({ src: PHOTO, height: 1480 });
    expect(['oh-f1-txt', 'oh-f2-txt', 'oh-f3-txt', 'oh-f4-txt'].map(id => (find(document, id) as { content: string }).content)).toEqual(['Private garden', 'Pool', 'Two parking bays', 'Modular kitchen']);
    expect(['oh-f5-txt', 'oh-f6-txt', 'oh-f5-bg', 'oh-f6-bg'].every(id => find(document, id).visible === false)).toBe(true);
    expect(find(document, 'oh-f3-bg').y).toBe(2480);
    expect(find(document, 'oh-locstrip').y).toBe(2700);
    expect(find(document, 'oh-date')).toMatchObject({ content: 'SUNDAY\n4 – 6 PM' });
    expect(find(document, 'oh-datechip').visible).not.toBe(false);
    expect(fill).toMatchObject({ photo: 'listing', openHouse: 'filled' });
    expect(tidy).toMatchObject({ emptyBoxes: 2, enlargedPhoto: true });
    // The template itself is untouched.
    expect(byId('premium-open-house-flyer').canvasData).toEqual(source);
  });

  it('without a day or time the date chip goes, and three features only remove the last row', () => {
    const { document, fill, tidy } = adapt('premium-open-house-flyer', listing(record => { record.property.features = ['Garden', 'Pool', 'Parking']; }), 'Open house flyer');
    expect(find(document, 'oh-date').visible).toBe(false);
    expect(find(document, 'oh-datechip').visible).toBe(false);
    expect(fill.openHouse).toBe('missing');
    expect(tidy.emptyBoxes).toBe(3);
    expect(find(document, 'oh-hero').height).toBe(1480);
  });

  it('with no features the whole block goes to the photo and nothing overlaps', () => {
    const { document } = adapt('premium-open-house-flyer', listing(record => { record.property.features = []; }));
    const price = find(document, 'oh-price'), hero = find(document, 'oh-hero');
    expect(hero.y + hero.height).toBeLessThan(find(document, 'oh-headline').y);
    expect(price.y + price.height).toBeLessThanOrEqual(find(document, 'oh-locstrip').y);
  });

  // Every curated template must come out finished: no placeholder, no empty frame, only real gaps for the review.
  it.each(curated.map(template => template.id))('%s passes the export review for a complete listing', id => {
    const { document } = adapt(id, listing(), 'Sunday 4 to 6 PM');
    expect(visibleText(document)).not.toMatch(/\[[^\]]+\]/);
    expect(document.elements.filter(element => element.type === 'image' && element.visible !== false && !(element as { src: string }).src)).toEqual([]);
    expect(reviewV3Export(document as never)).toEqual([]);
    expect(usesSamplePhoto(document)).toBe(false);
  });

  it('puts SOLD on the design only, and says when the template has no place for it', () => {
    const record = listing();
    const { document, fill } = adapt('premium-open-house-flyer', record, 'sold announcement');
    expect(fill.label).toEqual({ text: 'SOLD', placed: true });
    expect(find(document, 'oh-intent')).toMatchObject({ content: 'SOLD' });
    expect(document.v3Listing!.applied.property.status).toBe('For sale');
    const plain = structuredClone(byId('premium-open-house-flyer').canvasData) as ListingCanvasDocument;
    plain.elements = plain.elements.filter(element => element.slot !== 'property.intent' && element.slot !== 'property.status');
    expect(fillTemplate(plain, record, { details: readRequest('sold') }).report.label).toEqual({ text: 'SOLD', placed: false });
  });

  it('never shows SOLD beside FOR SALE, nor the same label twice', () => {
    for (const { id } of curated) {
      const sold = adapt(id, listing(), 'sold announcement').document;
      expect(visibleText(sold), id).toContain('SOLD');
      expect(visibleText(sold), id).not.toMatch(/for (sale|rent)/i);
      expect(reviewV3Export(sold as never), id).toEqual([]);
      expect(visibleText(adapt(id).document).match(/for (sale|rent)/gi)?.length ?? 0, id).toBeLessThanOrEqual(1);
    }
    expect(visibleText(adapt('premium-square-listing', listing(record => { record.property.status = 'Price improved'; })).document)).toContain('Price improved');
  });

  it('a Just Listed title is not repeated as a label, and SOLD takes its place', () => {
    for (const { id } of curated.filter(template => matchesKind(template, 'just-listed'))) {
      const asked = adapt(id, listing(), 'a just listed post');
      expect(asked.fill.label, id).toEqual({ text: 'JUST LISTED', placed: true });
      expect(visibleText(asked.document).match(/just\s+listed/gi), id).toHaveLength(1);
      expect(visibleText(asked.document), id).toContain('FOR SALE');
      expect(visibleText(adapt(id, listing(), 'mark it sold').document), id).not.toMatch(/just\s+listed/i);
    }
  });

  it('sample wording never states another home’s facts', () => {
    const { document } = adapt('premium-in-tower-story');
    expect(find(document, 'its-config')).toMatchObject({ content: '4 BHK' });
    for (const id of ['its-qrhint', 'its-qrframe', 'its-registry']) expect(find(document, id).visible, id).toBe(false);
    const bare = adapt('premium-in-tower-story', listing(record => { record.property.beds = ''; record.agent.license = 'P51800001234'; record.agent.phone = ''; })).document;
    for (const id of ['its-config', 'its-configframe', 'its-phoneicon']) expect(find(bare, id).visible, id).toBe(false);
    expect(find(bare, 'its-registry').visible).not.toBe(false);
  });

  it('keeps the sample photo, and says so, when the listing has none; a chosen photo wins', () => {
    const none = adapt('premium-square-listing', listing(record => { record.photos = []; }));
    expect(none.fill.photo).toBe('sample');
    expect(usesSamplePhoto(none.document)).toBe(true);
    const chosen = adapt('premium-square-listing', listing(), '', 'https://cdn.example.test/mine.jpg');
    expect(chosen.fill.photo).toBe('chosen');
    expect(chosen.document.elements.some(element => element.type === 'image' && element.src === 'https://cdn.example.test/mine.jpg')).toBe(true);
  });

  it('a logo box goes with a missing logo and stays with a saved one', () => {
    expect(find(adapt('premium-whatsapp-listing-post').document, 'wp-logobg').visible).toBe(false);
    expect(find(adapt('premium-whatsapp-listing-post', listing(record => { record.brand.logo = PHOTO; })).document, 'wp-logobg').visible).not.toBe(false);
  });

  it('hides contact lines the listing cannot fill and names what is missing', () => {
    const record = listing(item => { Object.assign(item.agent, { phone: '', email: '', license: '' }); });
    const { document, tidy } = adapt('premium-open-house-flyer', record);
    expect(find(document, 'oh-agentphone').visible).toBe(false);
    expect(tidy.hidden).toContain('Agent phone');
    expect(missingDetails(record)).toEqual(['contact details', 'RERA number']);
  });
});
