/**
 * US-EDIT-074 — Design from my listing: layouts filled with the listing, picture in the hero slot.
 *
 *   TC-EDIT-074-01  ranking rules (price, rent, status, open house, shape) over the 8 seeded proven templates
 *   TC-EDIT-074-02  layouts are filled with the listing, fitted to the canvas, hero shows the photo or the grey placeholder
 *   TC-EDIT-074-06  the picture is asked for in the hero slot's shape
 *   TC-EDIT-074-07  pictures go into the hero slot; photo versions unlabelled, illustrative labelled; Keep is one undo step
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyListing, formatListingPrice, type ListingRecord } from '@shared/listingWorkflow';
import { PREMIUM_CANVAS_TEMPLATES } from '../../../../../../../api/scripts/data/premium-templates.data';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { discardPreview, pickVariant, startPreview } from '../../../../../hooks/useV3DesignPreview';
import { createTextElement } from '../../../../../lib/canvasUtils';
import type { ImageElement, TextElement } from '../../../../../lib/canvasTypes';
import type { ResultVariation } from '../../../../../lib/api';
import {
  HERO_SLOT, PLACEHOLDER_PHOTO, buildListingLayouts, heroRequestShape, layoutPreview, layoutScore, rankLayoutTemplates, resolveLayoutResult,
  variationPicture, type LayoutTemplate,
} from '../resolvers/listingLayouts';

// Contract change (owner decision 2026-12-29): preserve the original gallery's regression fixture; the new full gallery
// is exercised below by US-TPL-011's sale/rental and exact-shape contracts.
const ORIGINAL_IDS = ['premium-ig-story-listing', 'premium-square-listing', 'premium-open-house-flyer', 'premium-market-report',
  'premium-mls-listing-sheet', 'premium-whatsapp-listing-post', 'premium-whatsapp-listing-status', 'premium-in-tower-story'];
const TEMPLATES: LayoutTemplate[] = PREMIUM_CANVAS_TEMPLATES.filter(t => ORIGINAL_IDS.includes(t.id))
  .map(t => ({ id: t.id, name: t.name, thumbnail: t.image, canvasData: structuredClone(t.canvasData), proven: t.proven }));
const listing = (patch: Partial<ListingRecord['property']> = {}): ListingRecord => {
  const record = createEmptyListing();
  Object.assign(record.property, { name: 'Sea Breeze', headline: 'Sunlit home', address: '12 Carter Road', amount: '42000000', currency: 'INR', ...patch });
  record.agent.name = 'Asha Rao'; record.agent.phone = '+91 98200 00000';
  // Contract change (owner feedback 2026-12-26): fewer empty fields breaks ties between same-shape layouts, so the
  // sample carries the features and brand an agent normally has.
  record.property.features = record.property.features?.length ? record.property.features : ['Garden', 'Gym'];
  record.brand.name = 'Skyline Realty';
  return record;
};
const ids = (record: ListingRecord, canvas: { width: number; height: number }) => rankLayoutTemplates(TEMPLATES, record, canvas).slice(0, 3).map(t => t.id);
const prior = { ...createTextElement(0, 0, 'Original design'), id: 'orig' } as TextElement;

beforeEach(() => {
  discardPreview();
  useCanvasStore.setState({ elements: [prior], canvasWidth: 1080, canvasHeight: 1080, canvasOrigin: null, history: { past: [], future: [] } } as never);
});

describe('TC-EDIT-074-01 ranking (fixed rules, no AI)', () => {
  it('sale with a price on a square canvas: price layouts, closest shape first; the email header (no hero) is never offered', () => {
    expect(ids(listing(), { width: 1080, height: 1080 })).toEqual(['premium-square-listing', 'premium-whatsapp-listing-post', 'premium-mls-listing-sheet']);
    const all = rankLayoutTemplates(TEMPLATES, listing(), { width: 1080, height: 1080 }).map(t => t.id);
    expect(all).not.toContain('premium-market-report');
    expect(all).toHaveLength(7);
  });

  it('rent with a price on a story canvas: price layouts of the same shape first', () => {
    expect(ids(listing({ transaction: 'rent' }), { width: 1080, height: 1920 }))
      .toEqual(['premium-ig-story-listing', 'premium-whatsapp-listing-status', 'premium-square-listing']);
  });

  it('rent outweighs shape: a rental never gets the price-less tower story ahead of a price layout', () => {
    const rent = rankLayoutTemplates(TEMPLATES, listing({ transaction: 'rent' }), { width: 1080, height: 1920 }).map(t => t.id);
    expect(rent.indexOf('premium-in-tower-story')).toBeGreaterThan(rent.indexOf('premium-mls-listing-sheet'));
  });

  it('an "Open house" status puts the open-house flyer first; otherwise it goes last', () => {
    expect(ids(listing({ status: 'Open house Sunday' }), { width: 1080, height: 1080 })[0]).toBe('premium-open-house-flyer');
    const plain = rankLayoutTemplates(TEMPLATES, listing({ status: 'Just listed' }), { width: 2480, height: 3508 }).map(t => t.id);
    expect(plain.at(-1)).toBe('premium-open-house-flyer');
    // On an A4 canvas the closest shapes among the price + status layouts are the two stories.
    expect(plain.slice(0, 2)).toEqual(['premium-ig-story-listing', 'premium-whatsapp-listing-status']);
  });

  it('without a price or status, shape decides, then the gallery order', () => {
    expect(ids(listing({ amount: null }), { width: 1080, height: 1920 }))
      .toEqual(['premium-ig-story-listing', 'premium-whatsapp-listing-status', 'premium-in-tower-story']);
  });

  it('never offers an unproven template or one without a hero image', () => {
    const draft = { ...TEMPLATES[1], id: 'draft', proven: false };
    const noHero = { ...TEMPLATES[1], id: 'no-hero', canvasData: { ...(TEMPLATES[1].canvasData as object), elements: [] } };
    expect(rankLayoutTemplates([draft, noHero], listing(), { width: 1080, height: 1080 })).toEqual([]);
  });
});

describe('TC-EDIT-074-02 filled layouts', () => {
  it('fills three layouts with the listing facts, fitted to the canvas, the hero showing the listing photo', () => {
    const record = listing();
    const layouts = buildListingLayouts(TEMPLATES, record, { listingId: 'prop-1', version: 4, canvas: { width: 1080, height: 1080 } });
    expect(layouts.map(l => l.templateId)).toEqual(['premium-square-listing', 'premium-whatsapp-listing-post', 'premium-mls-listing-sheet']);
    const price = formatListingPrice(record.property);
    expect(price).not.toBe('');
    for (const layout of layouts) {
      const texts = layout.elements.filter((el): el is TextElement => el.type === 'text');
      expect(texts.some(el => el.slot === 'property.price' && el.content.includes(price))).toBe(true);
      for (const el of layout.elements) {
        expect(el.x).toBeGreaterThanOrEqual(-0.5);
        expect(el.x + el.width).toBeLessThanOrEqual(1080.5);
        expect(el.y + el.height).toBeLessThanOrEqual(1080.5);
      }
      expect(layout.document.v3Listing?.appliedListingId).toBe('prop-1');
      expect(layout.document.v3Listing?.selectedListingVersion).toBe(4);
      const withPhoto = layoutPreview(layout, 'https://assets.example.test/p1.jpg');
      if (withPhoto.kind !== 'design') throw new Error('design expected');
      const hero = withPhoto.elements.find(el => el.id === layout.heroId) as ImageElement;
      expect(hero.slot).toBe(HERO_SLOT);
      expect(hero.src).toBe('https://assets.example.test/p1.jpg');
      expect(hero.aiLabel).toBeUndefined();
    }
    const headline = layouts[0].elements.find(el => el.slot === 'property.headline') as TextElement;
    expect(headline.content).toBe('Sunlit home');
  });

  it('without a photo the hero shows the neutral grey placeholder, never a stock home', () => {
    const [layout] = buildListingLayouts(TEMPLATES, listing(), { canvas: { width: 1080, height: 1080 } });
    const preview = layoutPreview(layout, null);
    if (preview.kind !== 'design') throw new Error('design expected');
    const hero = preview.elements.find(el => el.id === layout.heroId) as ImageElement;
    expect(hero.src).toBe(PLACEHOLDER_PHOTO);
    expect(decodeURIComponent(PLACEHOLDER_PHOTO)).toContain('fill="#d4d4d8"');
  });
});

describe('TC-EDIT-074-06 picture shape follows the hero slot', () => {
  it('portrait for a tall hero, landscape for a wide one, 4x5 for a 4:5 hero', () => {
    const square = buildListingLayouts(TEMPLATES, listing(), { canvas: { width: 1080, height: 1080 } });
    expect(heroRequestShape(square[0])).toEqual({ orientation: 'portrait' }); // Luxury: hero 594 × 1080
    expect(heroRequestShape(square[1])).toEqual({ orientation: 'landscape' }); // WhatsApp Post: hero 1080 × 620
    const fourByFive: LayoutTemplate = { id: 't45', name: '4:5 hero', proven: true, canvasData: { canvasWidth: 1080, canvasHeight: 1080, backgroundColor: '#fff', elements: [
      { ...(TEMPLATES[1].canvasData as { elements: ImageElement[] }).elements.find(el => el.slot === HERO_SLOT)!, id: 'h', x: 0, y: 0, width: 800, height: 1000 },
    ] } };
    const [layout] = buildListingLayouts([fourByFive], listing(), { canvas: { width: 1080, height: 1080 } });
    expect(heroRequestShape(layout)).toEqual({ orientation: 'portrait', shape: '4x5' });
  });
});

describe('TC-EDIT-074-07 result in the chosen layout', () => {
  const variations = (kind?: 'illustrative-property') => [1, 2, 3].map(i => ({
    id: `inf_var_${i}`, imageUrl: `https://cdn.example.test/v${i}.jpg`, title: '', description: '', composition: 'background',
    optionName: ['Golden hour', 'Blue dusk', 'Clear morning'][i - 1], ...(kind ? { imageKind: kind, auditId: 'audit-1' } : {}),
  })) as ResultVariation[];

  it('photo versions: three candidates of the same layout, picture in the hero slot, thumbnails and names, no label', () => {
    const [layout] = buildListingLayouts(TEMPLATES, listing(), { canvas: { width: 1080, height: 1080 } });
    const heroBefore = layout.elements.find(el => el.id === layout.heroId) as ImageElement;
    const result = resolveLayoutResult(layout, variations().map(variationPicture), { changed: ['Pictures from your photo'], costLabel: '10 credits' });
    if (result.status !== 'ready') throw new Error('ready expected');
    expect(result.variants).toEqual([
      { name: 'Golden hour', thumbnail: 'https://cdn.example.test/v1.jpg' },
      { name: 'Blue dusk', thumbnail: 'https://cdn.example.test/v2.jpg' },
      { name: 'Clear morning', thumbnail: 'https://cdn.example.test/v3.jpg' },
    ]);
    result.candidates.forEach((candidate, i) => {
      if (candidate.kind !== 'design') throw new Error('design expected');
      expect(candidate.elements.map(el => el.id)).toEqual(layout.elements.map(el => el.id));
      const hero = candidate.elements.find(el => el.id === layout.heroId) as ImageElement;
      expect(hero).toMatchObject({ src: `https://cdn.example.test/v${i + 1}.jpg`, aiSourceUrl: `https://cdn.example.test/v${i + 1}.jpg`, objectFit: 'cover',
        x: heroBefore.x, y: heroBefore.y, width: heroBefore.width, height: heroBefore.height, zIndex: heroBefore.zIndex, cornerRadius: heroBefore.cornerRadius });
      expect(hero.aiLabel).toBeUndefined();
      expect(hero.isAiImport).toBeUndefined();
    });
    expect(variationPicture({ ...variations()[0], optionName: undefined } as never, 1).name).toBe('Option 2');
  });

  it('illustrative pictures carry the illustrative label', () => {
    const [layout] = buildListingLayouts(TEMPLATES, listing(), { canvas: { width: 1080, height: 1080 } });
    const result = resolveLayoutResult(layout, variations('illustrative-property').map(variationPicture), { changed: ['Illustrative image'], costLabel: '10 credits' });
    if (result.status !== 'ready') throw new Error('ready expected');
    for (const candidate of result.candidates) {
      if (candidate.kind !== 'design') throw new Error('design expected');
      expect((candidate.elements.find(el => el.id === layout.heroId) as ImageElement).aiLabel).toEqual({ kind: 'illustrative-property', on: true, auditId: 'audit-1' });
    }
  });

  it('Keep applies the picked option as one undo step, links the listing and records the template; Undo restores', () => {
    const [layout] = buildListingLayouts(TEMPLATES, listing(), { listingId: 'prop-1', version: 4, canvas: { width: 1080, height: 1080 } });
    const result = resolveLayoutResult(layout, variations().map(variationPicture), { changed: [], costLabel: '10 credits' });
    if (result.status !== 'ready') throw new Error('ready expected');
    startPreview(result.candidates);
    pickVariant(1);
    expect(result.onKeep!()).toEqual({ kept: true, skipped: [] });
    const kept = useCanvasStore.getState();
    expect((kept.elements.find(el => el.id === layout.heroId) as ImageElement).src).toBe('https://cdn.example.test/v2.jpg');
    expect(kept.history.past).toHaveLength(1);
    expect(kept.canvasOrigin).toEqual({ templateId: 'premium-square-listing' });
    const snapshot = useV3ListingStore.getState().snapshot;
    expect(snapshot.appliedListingId).toBe('prop-1');
    const headline = kept.elements.find(el => el.slot === 'property.headline')!;
    expect(snapshot.bindings[headline.id]).toEqual({ slot: 'property.headline' });
    kept.undo();
    expect(useCanvasStore.getState().elements).toEqual([prior]);
    // A second Keep of the same, consumed result keeps nothing.
    expect(result.onKeep!()).toEqual({ kept: false, skipped: [] });
  });
});

// Owner feedback 2026-12-26 (browser check of the paid run): empty bands, the same layouts for every listing, and
// "Double click to edit" / overlapping contact text.
describe('TC-EDIT-074-11 a layout fills a canvas of another shape', () => {
  it('a square layout on a 4:5 canvas: the photo and the panels reach the top and the bottom; text keeps its place', () => {
    useCanvasStore.setState({ canvasWidth: 1080, canvasHeight: 1350 } as never);
    const layouts = buildListingLayouts(TEMPLATES, listing(), { canvas: { width: 1080, height: 1350 } });
    const square = layouts.find(l => l.templateId === 'premium-square-listing')!;
    const hero = square.elements.find(el => el.id === square.heroId) as ImageElement;
    expect([hero.y, hero.y + hero.height, hero.objectFit]).toEqual([0, 1350, 'cover']);
    const panel = square.elements.find(el => el.type !== 'text' && el.x > 500 && el.y === 0)!;
    expect(panel.y + panel.height).toBe(1350);
    const shapes = square.elements.filter(el => el.type !== 'text');
    expect(Math.min(...shapes.map(el => el.y))).toBe(0);
    expect(Math.max(...shapes.map(el => el.y + el.height))).toBe(1350);
    const price = square.elements.find(el => el.slot === 'property.price')!;
    expect(price.y).toBeGreaterThan(135);
  });

  it('the same canvas shape as the layout changes nothing', () => {
    const [layout] = buildListingLayouts(TEMPLATES, listing(), { canvas: { width: 1080, height: 1080 } });
    const hero = layout.elements.find(el => el.id === layout.heroId)!;
    const source = (layout.document.elements.find(el => el.id === layout.heroId))!;
    expect([hero.x, hero.y, hero.width, hero.height]).toEqual([source.x, source.y, source.width, source.height]);
  });
});

describe('TC-EDIT-074-12 between same-shape layouts, the listing decides', () => {
  it('a listing without features gets the layout without a features list first; with features, the features layout', () => {
    const square = { width: 1080, height: 1080 };
    const specs = { beds: '3', baths: '2', area: '1450' };
    const plain = listing(specs); plain.property.features = [];
    expect(buildListingLayouts(TEMPLATES, plain, { canvas: square }).map(l => l.templateId).slice(0, 2)).toEqual(['premium-whatsapp-listing-post', 'premium-square-listing']);
    expect(buildListingLayouts(TEMPLATES, listing(specs), { canvas: square }).map(l => l.templateId).slice(0, 2)).toEqual(['premium-square-listing', 'premium-whatsapp-listing-post']);
  });

  it('shape still comes first: a tall story layout is never offered first on a square canvas', () => {
    const plain = listing(); plain.property.features = []; plain.brand.name = '';
    const first = buildListingLayouts(TEMPLATES, plain, { canvas: { width: 1080, height: 1080 } })[0];
    expect(['premium-whatsapp-listing-post', 'premium-square-listing']).toContain(first.templateId);
  });
});

describe('TC-EDIT-074-13 text in a layout', () => {
  it('a field the listing leaves empty is hidden, never "Double click to edit"; filled fields stay visible', () => {
    const plain = listing(); plain.property.features = [];
    const square = buildListingLayouts(TEMPLATES, plain, { canvas: { width: 1080, height: 1080 } }).find(l => l.templateId === 'premium-square-listing')!;
    const features = square.elements.find(el => el.slot === 'property.features')!;
    expect(features.visible).toBe(false);
    expect(square.elements.find(el => el.slot === 'property.price')!.visible).not.toBe(false);
    expect(square.elements.find(el => el.slot === 'property.headline')!.visible).not.toBe(false);
  });

  it('text too long for its box is shrunk until it fits; text that fits is untouched; unmeasurable text is left as it is', () => {
    const long = listing(); long.agent.name = 'Seller suggested contact here';
    // A measure where each character takes 1 px of height at size 10: the long name only fits when smaller.
    const measure = (el: TextElement) => (el.content.length * el.fontSize) / 10;
    const square = buildListingLayouts(TEMPLATES, long, { canvas: { width: 1080, height: 1080 }, measure }).find(l => l.templateId === 'premium-square-listing')!;
    const name = square.elements.find(el => el.slot === 'agent.name') as TextElement;
    const original = (square.document.elements.find(el => el.id === name.id) as TextElement).fontSize;
    expect(name.fontSize).toBeLessThan(original);
    expect(measure(name)).toBeLessThanOrEqual(name.height);
    const broken = buildListingLayouts(TEMPLATES, long, { canvas: { width: 1080, height: 1080 }, measure: () => { throw new Error('fonts loading'); } })
      .find(l => l.templateId === 'premium-square-listing')!;
    expect((broken.elements.find(el => el.slot === 'agent.name') as TextElement).fontSize).toBe(original);
  });
});

describe('US-TPL-011 transaction metadata and ranking', () => {
  const source = () => structuredClone(TEMPLATES.find(t => t.id === 'premium-square-listing')!);
  const withTransactions = (id: string, transactions: unknown): LayoutTemplate => ({
    ...source(), id, transactions,
  } as unknown as LayoutTemplate);
  const canvas = { width: 1080, height: 1080 };

  // Contract: matching transaction scores above a generic layout; explicit other transaction scores below it.
  it.each(['sale', 'rent'] as const)('TC-TPL-011-02: %s receives a matching bonus and an opposite penalty', transaction => {
    const record = listing({ transaction });
    const baseline = layoutScore(source(), record);
    const opposite = transaction === 'sale' ? 'rent' : 'sale';
    expect(layoutScore(withTransactions('match', [transaction]), record)).toBeGreaterThan(baseline);
    expect(layoutScore(withTransactions('other', [opposite]), record)).toBeLessThan(baseline);
    expect(rankLayoutTemplates([
      withTransactions('other', [opposite]), source(), withTransactions('match', [transaction]),
    ], record, canvas).map(template => template.id)).toEqual(['match', 'premium-square-listing', 'other']);
  });

  // Contract: the same-size gallery produces a different first finished layout for sale and rent.
  it('TC-TPL-011-02: sale and rental listings choose different first layouts', () => {
    const templates = [withTransactions('sale-layout', ['sale']), withTransactions('rental-layout', ['rent'])];
    expect(buildListingLayouts(templates, listing({ transaction: 'sale' }), { canvas })[0].templateId).toBe('sale-layout');
    expect(buildListingLayouts(templates, listing({ transaction: 'rent' }), { canvas })[0].templateId).toBe('rental-layout');
  });

  // Contract: absent or invalid metadata is neutral, and the gallery continues producing usable layouts.
  it.each([undefined, null, [], 'rent', {}, ['lease'], ['rent', 'lease'], [null], [1]].map(transactions => ({ transactions })))(
    'TC-TPL-011-03/06: metadata $transactions fits both without throwing', ({ transactions }) => {
      const template = withTransactions('metadata-layout', transactions);
      for (const transaction of ['sale', 'rent'] as const) {
        const record = listing({ transaction });
        expect(layoutScore(template, record)).toBe(layoutScore(source(), record));
        expect(buildListingLayouts([template], record, { canvas }).map(layout => layout.templateId)).toEqual(['metadata-layout']);
      }
    },
  );

});

describe('US-TPL-011 shipped portrait and rental layouts', () => {
  const portraitIds = ['premium-portrait-listing', 'premium-whatsapp-portrait-post'];
  const rentalIds = ['premium-rental-portrait-listing', 'premium-whatsapp-rental-portrait-post'];
  const canvas = { width: 1080, height: 1350 };
  beforeEach(() => useCanvasStore.setState({ canvasWidth: canvas.width, canvasHeight: canvas.height } as never));
  const gallery = (): LayoutTemplate[] => PREMIUM_CANVAS_TEMPLATES.map(t => ({
    id: t.id, name: t.name, thumbnail: t.image, canvasData: structuredClone(t.canvasData), proven: t.proven, transactions: t.transactions,
  }));

  // Contract: both new generic portrait layouts precede square ones on the matching canvas, without geometry fitting.
  it('TC-TPL-011-01: the matching portrait layouts rank ahead of squares and keep their designed geometry', () => {
    const record = listing({ transaction: 'sale' });
    const ranked = rankLayoutTemplates(gallery(), record, canvas).map(t => t.id);
    expect(ranked.slice(0, 2)).toEqual(portraitIds);
    const built = buildListingLayouts(gallery(), record, { canvas });
    expect(built.slice(0, 2).map(layout => layout.templateId)).toEqual(portraitIds);
    for (const layout of built.filter(layout => portraitIds.includes(layout.templateId))) {
      expect([layout.document.canvasWidth, layout.document.canvasHeight]).toEqual([1080, 1350]);
      expect(layout.elements.map(({ id, x, y, width, height }) => ({ id, x, y, width, height })))
        .toEqual(layout.document.elements.map(({ id, x, y, width, height }) => ({ id, x, y, width, height })));
    }
  });

  // Contract: using the complete seeded gallery on one canvas changes the first suggestion with the listing transaction.
  it('TC-TPL-012-04: a Just Listed layout comes first only for a listing whose status says so', () => {
    const first = (status: string) => {
      const record = createEmptyListing();
      Object.assign(record.property, { name: 'Sea Breeze', amount: '42000000', currency: 'INR', country: 'IN', status });
      return rankLayoutTemplates(gallery(), record, { width: 1080, height: 1350 })[0].id;
    };
    expect(first('Just listed')).toContain('just-listed');
    for (const status of ['', 'For sale', 'Sold']) expect(first(status), status).not.toContain('just-listed');
  });

  it('TC-TPL-011-02: a rental receives a rental first; a sale receives its generic portrait counterpart', () => {
    expect(buildListingLayouts(gallery(), listing({ transaction: 'sale' }), { canvas })[0].templateId).toBe(portraitIds[0]);
    expect(buildListingLayouts(gallery(), listing({ transaction: 'rent' }), { canvas })[0].templateId).toBe(rentalIds[0]);
    const topRental = rankLayoutTemplates(gallery(), listing({ transaction: 'rent' }), canvas).slice(0, 2).map(t => t.id);
    expect(topRental).toEqual(rentalIds);
  });

  // Contract: existing listing binding formats both rental prices and intent; the viewing CTA survives as static copy.
  it.each(rentalIds)('TC-TPL-011-04: %s displays monthly rent, FOR RENT and a viewing CTA', id => {
    const record = listing({ transaction: 'rent', amount: '60000', rentalPeriod: 'month', status: 'Available' });
    const layout = buildListingLayouts(gallery().filter(t => t.id === id), record, { canvas })[0];
    expect(layout, `seeded rental layout ${id}`).toBeDefined();
    expect((layout.elements.find(e => e.slot === 'property.price') as TextElement).content).toBe(formatListingPrice(record.property));
    expect((layout.elements.find(e => e.slot === 'property.price') as TextElement).content).toContain('/ month');
    expect((layout.elements.find(e => e.slot === 'property.intent') as TextElement).content).toBe('FOR RENT');
    expect(layout.elements.find(e => e.type === 'text' && e.content === 'Book a viewing'))
      .toMatchObject({ type: 'text', visible: true });
  });
});
