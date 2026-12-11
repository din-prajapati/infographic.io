import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarketId, PhotoSetId } from '../../../shared/locale';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: { infographic: { findMany: vi.fn() } },
}));

vi.mock('../../src/database/prisma.client', () => ({ prisma: mockPrisma }));

import { DesignsService } from '../../src/modules/designs/services/designs.service';
import { CanvasTemplatesController } from '../../src/modules/designs/controllers/canvas-templates.controller';
import { resolveTemplateForMarket } from '../../src/modules/designs/services/template-market';

function storyFixture() {
  return {
    id: 'story-template',
    name: 'Premium Listing — Story',
    type: 'template',
    thumbnail: '/template-assets/us/ps-hero.jpg',
    markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'] as MarketId[],
    photoSets: {
      us: {
        thumbnail: '/template-assets/us/ps-hero.jpg',
        'ps-hero': '/template-assets/us/ps-hero.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/luxury-portrait-alt.jpg',
        'ps-hero': '/template-assets/in/luxury-portrait-alt.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/luxury-portrait-alt.jpg',
        'ps-hero': '/template-assets/eu/luxury-portrait-alt.jpg',
      },
    } as Partial<Record<PhotoSetId, Record<string, string>>>,
    canvasData: {
      version: '1.0',
      canvasWidth: 1080,
      canvasHeight: 1920,
      backgroundColor: '#ffffff',
      elements: [
        { id: 'ps-hero', type: 'image', src: '/template-assets/us/ps-hero.jpg', slot: 'property.heroImage' },
        // Even a matching ID/src on a non-image must remain untouched.
        { id: 'caption', type: 'text', src: 'original-text-src', content: '[Property name]' },
        { id: 'ps-logo', type: 'image', src: '/template-assets/logo-placeholder.svg', slot: 'brand.logo' },
        { id: 'unmapped-photo', type: 'image', src: 'https://example.com/own-photo.jpg' },
      ],
    },
  };
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

describe('US-TPL-004 resolveTemplateForMarket', () => {
  // Contract: lookup by ps-hero ID (not its property slot) changes both the
  // thumbnail and image source to the market's exact D1 set, without mutation.
  it.each([
    ['IN', '/template-assets/in/luxury-portrait-alt.jpg'],
    ['EU', '/template-assets/eu/luxury-portrait-alt.jpg'],
    ['GB', '/template-assets/eu/luxury-portrait-alt.jpg'],
    ['AE', '/template-assets/us/ps-hero.jpg'],
    ['CA', '/template-assets/us/ps-hero.jpg'],
    ['US', '/template-assets/us/ps-hero.jpg'],
  ] as const)('TC-TPL-004-01 %s resolves thumbnail and ps-hero to %s', (market, src) => {
    const input = deepFreeze(storyFixture());
    const before = structuredClone(input);

    const result = resolveTemplateForMarket(input, market);

    expect(result.thumbnail).toBe(src);
    expect(result.canvasData.elements[0]).toEqual({
      id: 'ps-hero', type: 'image', src, slot: 'property.heroImage',
    });
    expect(result.market).toBe(market);
    expect(result.markets).toEqual(['IN', 'US', 'GB', 'CA', 'AE', 'EU']);
    expect(result.photoSets).toEqual(before.photoSets);
    expect(result.canvasData.canvasWidth).toBe(1080);
    expect(result.canvasData.elements.slice(1)).toEqual(before.canvasData.elements.slice(1));
    expect(input).toEqual(before);
  });

  it.each([null, undefined])('AC3 market %s returns the entire template unchanged with no market key', (market) => {
    const input = deepFreeze(storyFixture());
    const before = structuredClone(input);

    const result = resolveTemplateForMarket(input, market);

    expect(result).toEqual(before);
    expect(Object.prototype.hasOwnProperty.call(result, 'market')).toBe(false);
    expect(input).toEqual(before);
  });

  it('TC-TPL-004-02 missing IN hero slot falls back to US while the thumbnail uses IN', () => {
    const fixture = storyFixture();
    delete fixture.photoSets.in!['ps-hero'];
    const input = deepFreeze(fixture);
    const before = structuredClone(input);

    const result = resolveTemplateForMarket(input, 'IN');

    expect(result.thumbnail).toBe('/template-assets/in/luxury-portrait-alt.jpg');
    expect(result.canvasData.elements[0].src).toBe('/template-assets/us/ps-hero.jpg');
    expect(result.market).toBe('IN');
    expect(input).toEqual(before);
  });

  it('TC-TPL-004-02 missing IN thumbnail slot falls back to US while ps-hero uses IN', () => {
    const fixture = storyFixture();
    delete fixture.photoSets.in!.thumbnail;
    const input = deepFreeze(fixture);
    const before = structuredClone(input);

    const result = resolveTemplateForMarket(input, 'IN');

    expect(result.thumbnail).toBe('/template-assets/us/ps-hero.jpg');
    expect(result.canvasData.elements[0].src).toBe('/template-assets/in/luxury-portrait-alt.jpg');
    expect(input).toEqual(before);
  });

  it('TC-TPL-004-02 a missing IN set uses the US thumbnail and hero slots', () => {
    const fixture = storyFixture();
    delete fixture.photoSets.in;
    const input = deepFreeze(fixture);
    const before = structuredClone(input);

    const result = resolveTemplateForMarket(input, 'IN');

    expect(result.thumbnail).toBe('/template-assets/us/ps-hero.jpg');
    expect(result.canvasData.elements[0].src).toBe('/template-assets/us/ps-hero.jpg');
    expect(result.market).toBe('IN');
    expect(input).toEqual(before);
  });

  it('TC-TPL-004-02 missing requested and US slots preserve the exact current sources', () => {
    const fixture = storyFixture();
    fixture.thumbnail = '/current-thumbnail.jpg';
    fixture.canvasData.elements[0].src = '/current-hero.jpg';
    fixture.photoSets.in = {};
    fixture.photoSets.us = {};
    const input = deepFreeze(fixture);
    const before = structuredClone(input);

    const result = resolveTemplateForMarket(input, 'IN');

    expect(result.thumbnail).toBe('/current-thumbnail.jpg');
    expect(result.canvasData.elements[0].src).toBe('/current-hero.jpg');
    expect(input).toEqual(before);
  });

  it('TC-TPL-004-02 missing requested and US sets preserve the exact current sources', () => {
    const fixture = storyFixture();
    fixture.thumbnail = '/current-thumbnail.jpg';
    fixture.canvasData.elements[0].src = '/current-hero.jpg';
    delete fixture.photoSets.in;
    delete fixture.photoSets.us;
    const input = deepFreeze(fixture);
    const before = structuredClone(input);

    const result = resolveTemplateForMarket(input, 'IN');

    expect(result.thumbnail).toBe('/current-thumbnail.jpg');
    expect(result.canvasData.elements[0].src).toBe('/current-hero.jpg');
    expect(input).toEqual(before);
  });

  it('D3 a legacy template without markets/photoSets keeps its photos and gains only the requested market', () => {
    const input = deepFreeze({
      id: 'legacy', thumbnail: '/legacy-thumbnail.jpg',
      canvasData: { elements: [{ id: 'ps-hero', type: 'image', src: '/legacy-hero.jpg' }] },
    });
    const before = structuredClone(input);

    expect(resolveTemplateForMarket(input, 'IN')).toEqual({ ...before, market: 'IN' });
    expect(input).toEqual(before);
  });

  it('D3 image matching uses ID and type, leaving a non-image with a mapped ID/src unchanged', () => {
    const fixture = storyFixture();
    fixture.photoSets.in!.caption = '/template-assets/in/bright-living-room.jpg';
    fixture.photoSets.us!.caption = '/template-assets/us/ps-hero.jpg';
    const input = deepFreeze(fixture);
    const before = structuredClone(input);

    const result = resolveTemplateForMarket(input, 'IN');

    expect(result.canvasData.elements[1]).toEqual({
      id: 'caption', type: 'text', src: 'original-text-src', content: '[Property name]',
    });
    expect(input).toEqual(before);
  });

  it('D3 defensively walks nested children and group children without changing their structure', () => {
    // Shipped canvases are flat. This fixture pins defensive children traversal
    // without adding group types to the runtime canvas contract.
    const input = deepFreeze({
      ...storyFixture(),
      canvasData: {
        elements: [{
          id: 'outer-group', type: 'group', children: [{
            id: 'inner-group', type: 'group', children: [
              { id: 'ps-hero', type: 'image', src: '/template-assets/us/ps-hero.jpg' },
              { id: 'caption', type: 'text', content: 'Keep me' },
            ],
          }],
        }],
      },
    });
    const before = structuredClone(input);

    const result = resolveTemplateForMarket(input, 'IN');

    expect(result.canvasData.elements).toEqual([{
      id: 'outer-group', type: 'group', children: [{
        id: 'inner-group', type: 'group', children: [
          { id: 'ps-hero', type: 'image', src: '/template-assets/in/luxury-portrait-alt.jpg' },
          { id: 'caption', type: 'text', content: 'Keep me' },
        ],
      }],
    }]);
    expect(input).toEqual(before);
  });
});

describe('US-TPL-004 DesignsService.findAdminCuratedTemplates', () => {
  const createdAt = new Date('2026-12-01T10:00:00.000Z');
  const updatedAt = new Date('2026-12-02T11:00:00.000Z');
  const row = (id: string, canvasDesign: Record<string, unknown>) => ({
    id, aiModel: 'canvas-template', createdAt, updatedAt, propertyData: { canvasDesign },
  });
  const storyRow = () => row('story-template', {
    ...storyFixture(), category: 'listing', tags: ['listing', 'instagram-story'],
    visibility: 'admin_curated', version: 7, proven: true,
    description: 'A full-bleed listing story', badge: 'Instagram Story',
  });
  const usOnlyRow = () => row('us-only', {
    ...storyFixture(), name: 'US-only template', markets: ['US'],
  });
  const legacyCanvas = {
    elements: [{ id: 'legacy-hero', type: 'image', src: '/legacy-hero.jpg' }],
  };
  const legacyRow = () => row('legacy-template', {
    name: 'Legacy template', thumbnail: '/legacy-thumbnail.jpg', canvasData: legacyCanvas,
  });
  const expectedStory = () => ({
    id: 'story-template', name: 'Premium Listing — Story', type: 'template',
    category: 'listing', thumbnail: '/template-assets/us/ps-hero.jpg',
    canvasData: storyFixture().canvasData, tags: ['listing', 'instagram-story'],
    visibility: 'admin_curated', version: 7, proven: true,
    description: 'A full-bleed listing story', badge: 'Instagram Story',
    createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-02T11:00:00.000Z',
    markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'], photoSets: storyFixture().photoSets,
  });
  const expectedLegacy = () => ({
    id: 'legacy-template', name: 'Legacy template', type: 'template',
    category: undefined, thumbnail: '/legacy-thumbnail.jpg', canvasData: legacyCanvas,
    tags: undefined, visibility: 'admin_curated', version: 1, proven: false,
    description: undefined, badge: undefined,
    createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-02T11:00:00.000Z',
    markets: undefined, photoSets: undefined,
  });

  beforeEach(() => {
    mockPrisma.infographic.findMany.mockReset();
  });

  it('AC2 returns the stored markets/photoSets and exact IN thumbnail and hero from the real service', async () => {
    const rows = deepFreeze([storyRow()]);
    const before = structuredClone(rows);
    mockPrisma.infographic.findMany.mockResolvedValue(rows);

    const result = await new DesignsService().findAdminCuratedTemplates('IN');

    expect(result).toEqual([{
      ...expectedStory(), market: 'IN', thumbnail: '/template-assets/in/luxury-portrait-alt.jpg',
      canvasData: {
        ...storyFixture().canvasData,
        elements: [
          { id: 'ps-hero', type: 'image', src: '/template-assets/in/luxury-portrait-alt.jpg', slot: 'property.heroImage' },
          ...storyFixture().canvasData.elements.slice(1),
        ],
      },
    }]);
    expect(mockPrisma.infographic.findMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.infographic.findMany).toHaveBeenCalledWith({
      where: { aiModel: 'canvas-template' }, orderBy: { createdAt: 'asc' },
    });
    expect(rows).toEqual(before);
  });

  it('AC2 IN excludes an explicit US-only row, keeps a legacy row and preserves row order', async () => {
    mockPrisma.infographic.findMany.mockResolvedValue([storyRow(), usOnlyRow(), legacyRow()]);

    const result = await new DesignsService().findAdminCuratedTemplates('IN');

    expect(result.map(template => template!.id)).toEqual(['story-template', 'legacy-template']);
    expect(result[1]).toEqual({ ...expectedLegacy(), market: 'IN' });
  });

  it.each(['IN', 'US', 'GB', 'CA', 'AE', 'EU'] as const)(
    'D3 a metadata-free legacy row is included for %s with original photos', async (market) => {
      const rows = deepFreeze([legacyRow()]);
      const before = structuredClone(rows);
      mockPrisma.infographic.findMany.mockResolvedValue(rows);

      const result = await new DesignsService().findAdminCuratedTemplates(market);

      expect(result).toEqual([{ ...expectedLegacy(), market }]);
      expect(rows).toEqual(before);
    },
  );

  it('AC3 no market preserves every previous response field/source, includes all rows, and adds only metadata', async () => {
    mockPrisma.infographic.findMany.mockResolvedValue([storyRow(), usOnlyRow(), legacyRow()]);

    const result = await new DesignsService().findAdminCuratedTemplates();

    expect(result).toStrictEqual([
      expectedStory(),
      {
        ...expectedStory(), id: 'us-only', name: 'US-only template', category: undefined,
        tags: undefined, version: 1, proven: false, description: undefined, badge: undefined,
        markets: ['US'],
      },
      expectedLegacy(),
    ]);
    expect(result.map(template => Object.prototype.hasOwnProperty.call(template, 'market')))
      .toEqual([false, false, false]);
  });
});

describe('US-TPL-004 CanvasTemplatesController.findAll market parsing', () => {
  const request = { user: { id: 'requesting-user' } };
  const curated = [{ id: 'curated-result', type: 'template', thumbnail: '/template-assets/us/ps-hero.jpg' }];
  const service = { findAdminCuratedTemplates: vi.fn(), findAll: vi.fn() };
  const controller = new CanvasTemplatesController(service as unknown as DesignsService);

  beforeEach(() => {
    service.findAdminCuratedTemplates.mockReset().mockResolvedValue(curated);
    service.findAll.mockReset();
  });

  // Nest's string query annotation does not constrain runtime input: repeated
  // params can be arrays and query parsers can supply other nonstring values.
  it.each([
    { label: 'unknown code', value: 'XX' },
    { label: 'empty string', value: '' },
    { label: 'whitespace', value: '  ' },
    { label: 'absent parameter', value: undefined },
    { label: 'repeated parameter array', value: ['IN', 'US'] },
    { label: 'empty array', value: [] },
    { label: 'prototype constructor key', value: 'constructor' },
    { label: 'prototype key', value: '__proto__' },
    { label: 'prototype method key', value: 'toString' },
    { label: 'null', value: null },
    { label: 'number', value: 42 },
    { label: 'object', value: { market: 'IN' } },
  ])('TC-TPL-004-03 $label is ignored without rejecting the curated request', async ({ value }) => {
    const result = controller.findAll(request, 'admin_curated', value as string);

    await expect(result).resolves.toEqual(curated);
    expect(service.findAdminCuratedTemplates).toHaveBeenCalledTimes(1);
    expect(service.findAdminCuratedTemplates).toHaveBeenCalledWith(undefined);
    expect(service.findAll).not.toHaveBeenCalled();
  });

  it.each([
    ['in ', 'IN'],
    [' us ', 'US'],
    ['gb', 'GB'],
    ['CA', 'CA'],
    [' ae', 'AE'],
    ['eu ', 'EU'],
  ] as const)('AC4 normalizes %j and forwards exactly %s', async (query, market) => {
    await expect(controller.findAll(request, 'admin_curated', query)).resolves.toEqual(curated);

    expect(service.findAdminCuratedTemplates).toHaveBeenCalledTimes(1);
    expect(service.findAdminCuratedTemplates).toHaveBeenCalledWith(market);
    expect(service.findAll).not.toHaveBeenCalled();
  });

  it.each([undefined, 'private', 'unknown-visibility'])(
    'D4 visibility %s still returns only the requesting user\'s private templates and ignores market', async (visibility) => {
      const personalTemplate = { id: 'personal-template', type: 'template', visibility: 'private' };
      service.findAll.mockResolvedValue([
        { id: 'personal-design', type: 'design' }, personalTemplate,
      ]);

      await expect(controller.findAll(request, visibility, 'IN')).resolves.toEqual([personalTemplate]);

      expect(service.findAll).toHaveBeenCalledTimes(1);
      expect(service.findAll).toHaveBeenCalledWith('requesting-user');
      expect(service.findAdminCuratedTemplates).not.toHaveBeenCalled();
    },
  );
});
