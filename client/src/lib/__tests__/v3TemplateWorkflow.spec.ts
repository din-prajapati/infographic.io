import { describe, expect, it } from 'vitest';
import { createEmptyListing } from '@shared/listingWorkflow';
import { createTextElement, createImageElement } from '../canvasUtils';
import { applyListingSnapshot } from '../v3ListingWorkflow';
import { createReusableTemplate, createDesignFromTemplate } from '../v3TemplateWorkflow';

describe('listing Template and Design separation', () => {
  // Contract: saving linked elements into a reusable Template removes current facts,
  // retaining exactly the layout, mapping and explicit static text.
  it('strips linked facts and photos while retaining static text and crop', () => {
    const text = { ...createTextElement(0, 0, 'Old address'), slot: 'property.location', x: 81 };
    const photo = { ...createImageElement('data:image/png;base64,AA==', 5, 6, 100, 100), slot: 'property.heroImage', crop: { x: 1, y: 2, width: 80, height: 60 } };
    const staticText = createTextElement(0, 0, 'Our service promise');
    const template = createReusableTemplate({ elements: [text, photo, staticText], canvasWidth: 800, canvasHeight: 600, listing: { property: { address: 'Old address' } } });
    expect(template.elements[0]).toMatchObject({ content: '[Address]', x: 81, slot: 'property.location' });
    expect(template.elements[1]).toMatchObject({ src: '', crop: photo.crop });
    expect(template.elements[2]).toMatchObject({ content: 'Our service promise' });
    expect(template.listing).toBeUndefined();
    expect(template.v3Listing).toBeUndefined();
  });
  // Contract: two listings filled into one Template produce isolated source and artwork.
  it('creates two independently editable Designs without mutating the Template', () => {
    const text = { ...createTextElement(0, 0, '[Address]'), slot: 'property.location' };
    const template = createReusableTemplate({ elements: [text], canvasWidth: 800, canvasHeight: 600 });
    const first = createEmptyListing(); first.property.address = '10 Oak Road';
    const second = createEmptyListing(); second.property.address = '20 Birch Road';
    const a = createDesignFromTemplate(template, first, 'property-a');
    const b = createDesignFromTemplate(template, second, 'property-b');
    expect(a.elements[0]).toMatchObject({ content: '10 Oak Road' });
    expect(b.elements[0]).toMatchObject({ content: '20 Birch Road' });
    expect(a.v3Listing?.selectedListingId).toBe('property-a');
    expect(b.v3Listing?.selectedListingId).toBe('property-b');
    (a.elements[0] as typeof text).content = 'Customized';
    expect(b.elements[0]).toMatchObject({ content: '20 Birch Road' });
    expect(template.elements[0]).toMatchObject({ content: '[Address]' });
  });
  // Contract: missing photo input cannot import another property's linked photograph.
  it('leaves a new Design missing photo frame explicitly empty', () => {
    const image = { ...createImageElement('old-photo', 5, 6, 100, 100), slot: 'property.heroImage' };
    const doc = createDesignFromTemplate({ elements: [image], canvasWidth: 800, canvasHeight: 600 }, createEmptyListing());
    expect(doc.elements[0]).toMatchObject({ src: '' });
  });
});

describe('US-TPL-004 R6 regional samples stay on open', () => {
  it.each([
    ['IN', '/template-assets/in/luxury-portrait-alt.jpg'],
    ['GB', '/template-assets/gb/luxury-portrait-alt.jpg'],
    ['AE', '/template-assets/ae/luxury-portrait-alt.jpg'],
  ] as const)('keeps the bound %s hero and unbound image without mutating the fetched template', (market, src) => {
    // All shipped regional image elements are bound listing photo slots.
    // This explicit already-IN-resolved response fixture supplies an unbound
    // regional image to pin the unchanged workflow contract for static images.
    const unbound = {
      ...createImageElement('/template-assets/in/bright-living-room.jpg', 40, 80, 300, 200),
      id: 'static-regional-image',
    };
    const hero = {
      ...createImageElement(src, 0, 0, 1080, 1152),
      id: 'ps-hero', slot: 'property.heroImage',
    };
    const resolvedTemplate = {
      market, thumbnail: src,
      canvasData: { elements: [unbound, hero], canvasWidth: 1080, canvasHeight: 1920 },
    };
    const before = structuredClone(resolvedTemplate);

    const doc = createDesignFromTemplate(resolvedTemplate.canvasData, createEmptyListing());

    expect(doc.elements[0]).toStrictEqual(unbound);
    expect(doc.elements[0]).toMatchObject({
      id: 'static-regional-image', type: 'image', src: '/template-assets/in/bright-living-room.jpg',
    });
    expect(doc.elements[1]).toMatchObject({
      id: 'ps-hero', type: 'image', slot: 'property.heroImage', src,
    });
    expect(resolvedTemplate).toStrictEqual(before);
    expect(resolvedTemplate.canvasData.elements[1].src).toBe(src);
    const applied = applyListingSnapshot(doc.v3Listing!, doc.elements);
    expect(applied.elements[1]).toMatchObject({ src });
    expect(applied.skipped).toEqual([]);
  });
});

// Contract: all built-in property photo slots survive create; other bound image sources clear.
it('R6 preserves the gallery sample but clears bound agent/logo and external property photos', () => {
  const slots = ['property.galleryImage', 'agent.photo', 'brand.logo', 'property.heroImage'];
  const sources = ['/template-assets/gb/bright-living-room.jpg', '/template-assets/agent-1.jpg',
    '/template-assets/logo-placeholder.svg', 'https://example.com/other-property.jpg'];
  const elements = slots.map((slot, index) => ({ ...createImageElement(sources[index], 0, 0, 100, 100), id: String(index), slot }));
  const doc = createDesignFromTemplate({ elements, canvasWidth: 800, canvasHeight: 600 }, createEmptyListing());
  expect(doc.elements.map(element => element.type === 'image' ? element.src : null))
    .toEqual(['/template-assets/gb/bright-living-room.jpg', '', '', '']);
});
