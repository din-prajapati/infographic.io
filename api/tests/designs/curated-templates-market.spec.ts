import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarketId, PhotoSetId } from '../../../shared/locale';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: { infographic: { findMany: vi.fn(), findFirst: vi.fn() } },
}));

vi.mock('../../src/database/prisma.client', () => ({ prisma: mockPrisma }));

import { PREMIUM_CANVAS_TEMPLATES } from '../../scripts/data/premium-templates.data';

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
      gb: {
        thumbnail: '/template-assets/gb/luxury-portrait-alt.jpg',
        'ps-hero': '/template-assets/gb/luxury-portrait-alt.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/luxury-portrait-alt.jpg',
        'ps-hero': '/template-assets/ae/luxury-portrait-alt.jpg',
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
    ['GB', '/template-assets/gb/luxury-portrait-alt.jpg'],
    ['AE', '/template-assets/ae/luxury-portrait-alt.jpg'],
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

  it.each(['IN', 'US'] as const)('R1 %s preserves prototype-named image sources and their JSON', (market) => {
    const input = deepFreeze({
      photoSets: { in: {}, us: {} },
      canvasData: { elements: ['constructor', 'toString', '__proto__'].map(id => ({
        id, type: 'image', src: `/original/${id}.jpg`,
      })) },
    });

    const result = resolveTemplateForMarket(input, market);

    expect(result.canvasData.elements).toEqual([
      { id: 'constructor', type: 'image', src: '/original/constructor.jpg' },
      { id: 'toString', type: 'image', src: '/original/toString.jpg' },
      { id: '__proto__', type: 'image', src: '/original/__proto__.jpg' },
    ]);
    expect(JSON.stringify(result)).toBe(JSON.stringify({ ...input, market }));
  });

  it.each(['in', 'us'] as const)('R1 ignores inherited string slots in the %s set', (set) => {
    const input = {
      photoSets: { in: {}, us: {} },
      canvasData: { elements: [{ id: 'photo', type: 'image', src: '/original/photo.jpg' }] },
    };
    input.photoSets[set] = Object.create({ photo: '/inherited/photo.jpg' });

    expect(resolveTemplateForMarket(input, 'IN').canvasData.elements[0].src).toBe('/original/photo.jpg');
  });

  it('R1 ignores non-string own slots and falls back only to an own string', () => {
    const input = {
      photoSets: {
        in: { photo: 123, invalid: false },
        us: { photo: '/us/photo.jpg', invalid: 456 },
      } as unknown as Partial<Record<PhotoSetId, Record<string, string>>>,
      canvasData: { elements: [
        { id: 'photo', type: 'image', src: '/original/photo.jpg' },
        { id: 'invalid', type: 'image', src: '/original/invalid.jpg' },
      ] },
    };

    expect(resolveTemplateForMarket(input, 'IN').canvasData.elements).toEqual([
      { id: 'photo', type: 'image', src: '/us/photo.jpg' },
      { id: 'invalid', type: 'image', src: '/original/invalid.jpg' },
    ]);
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

describe('US-TPL-004 D12 DesignsService.findOne market transport', () => {
  const service = new DesignsService();
  const row = () => ({
    id: 'story-template', userId: 'curated-owner', aiModel: 'canvas-template',
    createdAt: new Date('2026-12-01T10:00:00.000Z'),
    updatedAt: new Date('2026-12-02T11:00:00.000Z'),
    propertyData: { canvasDesign: {
      ...storyFixture(), category: 'listing', tags: ['listing', 'instagram-story'],
      visibility: 'admin_curated', version: 7, proven: true,
      sourceTemplateId: 'original-source', sourceTemplateVersion: 4,
      description: 'A full-bleed listing story', badge: 'Instagram Story',
    } },
  });
  // Pin the existing findOne projection independently of the resolver/list
  // response, including its pre-existing provenance and version behavior.
  const originalResponse = () => ({
    id: 'story-template', name: 'Premium Listing — Story', type: 'template',
    category: 'listing', thumbnail: '/template-assets/us/ps-hero.jpg',
    canvasData: storyFixture().canvasData, tags: ['listing', 'instagram-story'],
    visibility: 'admin_curated', version: 7, proven: true,
    sourceTemplateId: 'original-source', sourceTemplateVersion: 4,
    description: 'A full-bleed listing story', badge: 'Instagram Story',
    createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-02T11:00:00.000Z',
  });

  beforeEach(() => { mockPrisma.infographic.findFirst.mockReset(); });

  it('D12a/e curated IN fetch resolves exact ps-hero/thumbnail and preserves metadata/provenance with the same authorization query', async () => {
    const input = deepFreeze(row());
    const before = structuredClone(input);
    mockPrisma.infographic.findFirst.mockResolvedValue(input);

    const result = await service.findOne('story-template', 'requesting-user', 'IN');

    expect(result).toStrictEqual({
      ...originalResponse(), markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'],
      photoSets: storyFixture().photoSets, market: 'IN',
      thumbnail: '/template-assets/in/luxury-portrait-alt.jpg',
      canvasData: {
        ...storyFixture().canvasData,
        elements: [
          { id: 'ps-hero', type: 'image', src: '/template-assets/in/luxury-portrait-alt.jpg', slot: 'property.heroImage' },
          ...storyFixture().canvasData.elements.slice(1),
        ],
      },
    });
    expect(mockPrisma.infographic.findFirst).toHaveBeenCalledTimes(1);
    expect(mockPrisma.infographic.findFirst).toHaveBeenCalledWith({ where: {
      id: 'story-template',
      OR: [{ userId: 'requesting-user', aiModel: 'canvas-editor' }, { aiModel: 'canvas-template' }],
    } });
    expect(input).toEqual(before);
  });

  it('D12a no-market curated response adds only stored markets/photoSets to the exact previous projection', async () => {
    mockPrisma.infographic.findFirst.mockResolvedValue(row());

    const result = await service.findOne('story-template', 'requesting-user');

    expect(result).toStrictEqual({
      ...originalResponse(), markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'],
      photoSets: storyFixture().photoSets,
    });
    expect(Object.prototype.hasOwnProperty.call(result, 'market')).toBe(false);
  });

  it('D12a a canvas-template row owned by the caller still uses curated market resolution', async () => {
    mockPrisma.infographic.findFirst.mockResolvedValue({ ...row(), userId: 'requesting-user' });

    const result = await service.findOne('story-template', 'requesting-user', 'IN');

    expect(result).toMatchObject({
      market: 'IN', thumbnail: '/template-assets/in/luxury-portrait-alt.jpg',
      version: 7, sourceTemplateVersion: 4,
    });
  });

  it.each(['private', 'admin_curated'])('D12a own canvas-editor row with visibility %s ignores market and adds no template metadata', async (visibility) => {
    const input = row();
    input.aiModel = 'canvas-editor';
    input.userId = 'requesting-user';
    input.propertyData.canvasDesign.visibility = visibility;
    mockPrisma.infographic.findFirst.mockResolvedValue(deepFreeze(input));

    const noMarket = await service.findOne('story-template', 'requesting-user');
    const withMarket = await service.findOne('story-template', 'requesting-user', 'IN');

    expect(noMarket).toStrictEqual({ ...originalResponse(), visibility });
    expect(withMarket).toStrictEqual(noMarket);
    expect(Object.prototype.hasOwnProperty.call(withMarket, 'market')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(withMarket, 'markets')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(withMarket, 'photoSets')).toBe(false);
  });

  it('D12a missing IN set falls back to US sources on getOne', async () => {
    const input = row();
    delete input.propertyData.canvasDesign.photoSets.in;
    mockPrisma.infographic.findFirst.mockResolvedValue(input);

    const result = await service.findOne('story-template', 'requesting-user', 'IN');

    expect(result).toMatchObject({
      market: 'IN', thumbnail: '/template-assets/us/ps-hero.jpg',
      canvasData: { elements: storyFixture().canvasData.elements },
      version: 7, sourceTemplateVersion: 4,
    });
  });

  it('D12a missing IN and US slots preserve exact current sources on getOne', async () => {
    const input = row();
    input.propertyData.canvasDesign.photoSets = { in: {}, us: {} };
    input.propertyData.canvasDesign.thumbnail = '/current-thumbnail.jpg';
    input.propertyData.canvasDesign.canvasData.elements[0].src = '/current-hero.jpg';
    mockPrisma.infographic.findFirst.mockResolvedValue(input);

    const result = await service.findOne('story-template', 'requesting-user', 'IN');

    expect(result).toMatchObject({ market: 'IN', thumbnail: '/current-thumbnail.jpg' });
    expect(result.canvasData.elements[0].src).toBe('/current-hero.jpg');
  });

  it('D12a legacy curated getOne keeps photos and does not invent version/proven defaults', async () => {
    const input = row();
    const { markets, photoSets, version, proven, ...legacy } = input.propertyData.canvasDesign;
    mockPrisma.infographic.findFirst.mockResolvedValue({ ...input, propertyData: { canvasDesign: legacy } });

    const result = await service.findOne('story-template', 'requesting-user', 'IN');

    expect(result).toEqual({
      ...originalResponse(), version: undefined, proven: undefined,
      markets: undefined, photoSets: undefined, market: 'IN',
    });
  });

  it.each([
    { label: 'missing or inaccessible row', value: null, message: 'Design story-template not found' },
    { label: 'row without canvasDesign', value: { propertyData: {} }, message: 'Design story-template has no canvas data' },
  ])('D12a $label preserves the existing 404 refusal with a market', async ({ value, message }) => {
    mockPrisma.infographic.findFirst.mockResolvedValue(value);

    await expect(service.findOne('story-template', 'requesting-user', 'IN'))
      .rejects.toMatchObject({ status: 404, message });
    expect(mockPrisma.infographic.findFirst).toHaveBeenCalledWith({ where: {
      id: 'story-template',
      OR: [{ userId: 'requesting-user', aiModel: 'canvas-editor' }, { aiModel: 'canvas-template' }],
    } });
  });
});

describe('US-TPL-004 D12 CanvasTemplatesController.findOne market parsing', () => {
  const service = { findOne: vi.fn() };
  const controller = new CanvasTemplatesController(service as unknown as DesignsService);
  const request = { user: { id: 'requesting-user' } };
  const response = { id: 'story-template', version: 7, sourceTemplateVersion: 4 };

  beforeEach(() => { service.findOne.mockReset().mockResolvedValue(response); });

  it.each([
    { label: 'unknown', value: 'XX', expected: undefined },
    { label: 'empty', value: '', expected: undefined },
    { label: 'absent', value: undefined, expected: undefined },
    { label: 'repeated array', value: ['IN', 'US'], expected: undefined },
    { label: 'prototype key', value: 'constructor', expected: undefined },
    { label: 'trimmed lowercase IN', value: 'in ', expected: 'IN' },
  ])('D12a $label delegates with the normalized market without a 400', async ({ value, expected }) => {
    await expect(controller.findOne('story-template', request, value as string)).resolves.toEqual(response);

    expect(service.findOne).toHaveBeenCalledTimes(1);
    expect(service.findOne).toHaveBeenCalledWith('story-template', 'requesting-user', expected);
  });
});

// Contract: the shipped Tower Story follows existing market photo resolution
// without restricting availability or altering any text, logo or other metadata.
describe('India Tower Story existing market transport', () => {
  it.each([
    ['IN', 'dusk'], ['US', 'dusk'], ['CA', 'dusk'],
    ['GB', 'blue'], ['AE', 'blue'], ['EU', 'blue'],
  ] as const)('%s resolves the %s plate and preserves the rest of the template', (market, plate) => {
    const template = PREMIUM_CANVAS_TEMPLATES.find(t => t.id === 'premium-in-tower-story')!;
    const input = deepFreeze({ ...structuredClone(template), thumbnail: template.image });
    const before = structuredClone(input);
    const src = `/template-assets/in/tower-story-${plate}.jpg`;
    const resolved = resolveTemplateForMarket(input, market);
    expect(resolved).toEqual({
      ...before, market, thumbnail: src,
      canvasData: { ...before.canvasData, elements: before.canvasData.elements.map(e =>
        e.id === 'its-hero' ? { ...e, src } : e) },
    });
    expect(input).toEqual(before);
  });
});

describe('US-TPL-011 curated template transaction transport', () => {
  const row = (transactions?: unknown) => ({
    id: 'transaction-template', aiModel: 'canvas-template', userId: 'curated-owner',
    createdAt: new Date('2026-12-29T10:00:00.000Z'), updatedAt: new Date('2026-12-29T10:00:00.000Z'),
    propertyData: { canvasDesign: { ...storyFixture(), transactions } },
  });

  beforeEach(() => {
    mockPrisma.infographic.findMany.mockReset();
    mockPrisma.infographic.findFirst.mockReset();
  });

  // Contract: valid transaction metadata survives gallery and individual fetch, without modifying persisted data.
  it.each([['rent'], ['sale'], ['sale', 'rent'], ['rent', 'sale', 'rent']].map(transactions => ({ transactions })))(
    'TC-TPL-011-03: $transactions reaches both curated API projections', async ({ transactions }) => {
      const input = deepFreeze(row(transactions));
      const before = structuredClone(input);
      mockPrisma.infographic.findMany.mockResolvedValue([input]);
      mockPrisma.infographic.findFirst.mockResolvedValue(input);
      const service = new DesignsService();
      const [template] = await service.findAdminCuratedTemplates('IN');
      const individual = await service.findOne('transaction-template', 'requesting-user', 'IN');
      expect(template).toMatchObject({ id: 'transaction-template', transactions: [...new Set(transactions)] });
      expect(individual).toMatchObject({ id: 'transaction-template', transactions: [...new Set(transactions)] });
      expect(template!.thumbnail).toBe('/template-assets/in/luxury-portrait-alt.jpg');
      expect(input).toEqual(before);
    },
  );

  // Contract: absent/malformed metadata is omitted in transport, so consumers treat it as fitting both transactions.
  it.each([undefined, null, [], 'rent', {}, ['lease'], ['rent', 'lease'], [null]].map(transactions => ({ transactions })))(
    'TC-TPL-011-03/06: malformed transaction metadata $transactions never breaks either API', async ({ transactions }) => {
      mockPrisma.infographic.findMany.mockResolvedValue([row(transactions)]);
      mockPrisma.infographic.findFirst.mockResolvedValue(row(transactions));
      const service = new DesignsService();
      const [template] = await service.findAdminCuratedTemplates();
      const individual = await service.findOne('transaction-template', 'requesting-user');
      expect(template!.id).toBe('transaction-template');
      expect(individual.id).toBe('transaction-template');
      expect(Object.prototype.hasOwnProperty.call(template, 'transactions')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(individual, 'transactions')).toBe(false);
    },
  );
});

describe('US-TPL-011 shared transaction normalization', () => {
  // Contract: valid unique transactions survive normalization; any malformed member makes the metadata neutral.
  it.each([
    { input: ['sale'], expected: ['sale'] },
    { input: ['rent'], expected: ['rent'] },
    { input: ['rent', 'sale', 'rent'], expected: ['rent', 'sale'] },
    { input: undefined, expected: undefined },
    { input: null, expected: undefined },
    { input: [], expected: undefined },
    { input: 'rent', expected: undefined },
    { input: { rent: true }, expected: undefined },
    { input: ['rent', 'lease'], expected: undefined },
    { input: [null], expected: undefined },
    { input: new Array(1), expected: undefined },
  ])('TC-TPL-011-03/06: shared normalization of $input gives $expected', async ({ input, expected }) => {
    const { normalizeTemplateTransactions } = await import('../../../shared/templateTransactions');
    expect(normalizeTemplateTransactions(input)).toEqual(expected);
  });
});
