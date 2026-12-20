/**
 * US-AI-037 — Save as Template (personal library)
 * Backend unit tests covering:
 *   TC-AI-037-01: default visibility 'private' when omitted from DTO
 *   TC-AI-037-06: DTO rejects visibility values outside the allowed enum
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { createEmptyListing, LISTING_COUNTRIES } from '@shared/listingWorkflow';

// ---------------------------------------------------------------------------
// Mock Prisma client — must be hoisted before module imports
// ---------------------------------------------------------------------------
const { mockPrisma } = vi.hoisted(() => {
  const mockPrisma = {
    template: {
      findFirst: vi.fn(),
    },
    property: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    infographic: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    $connect: vi.fn().mockResolvedValue(undefined),
    $disconnect: vi.fn().mockResolvedValue(undefined),
  };
  return { mockPrisma };
});

vi.mock('../../src/database/prisma.client', () => ({
  prisma: mockPrisma,
}));

import { DesignsService } from '../../src/modules/designs/services/designs.service';
import { CreateDesignDto } from '../../src/modules/designs/dto/create-design.dto';

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------
const DEFAULT_TEMPLATE = { id: 'tpl_default', category: 'listing', isActive: true };
const BASE_INFOGRAPHIC = {
  id: 'inf_001',
  createdAt: new Date('2026-07-01T00:00:00Z'),
  updatedAt: new Date('2026-07-01T00:00:00Z'),
};

// ---------------------------------------------------------------------------
// DesignsService.save() — visibility defaulting (TC-AI-037-01)
// ---------------------------------------------------------------------------
describe('DesignsService — save()', () => {
  let service: DesignsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new DesignsService();
    mockPrisma.template.findFirst.mockResolvedValue(DEFAULT_TEMPLATE);
  });

  it('TC-EDIT-073-09: a design still holding a temporary image link is saved with the permanent one', async () => {
    const from = 'https://ideogram.ai/api/images/ephemeral/1.png?exp=1&sig=2', to = 'https://assets.buildographic.com/infographics/run-1/image-v0.jpg';
    mockPrisma.infographic.findMany.mockResolvedValue([{ propertyData: { savedImages: [{ from, to }] } }]);
    mockPrisma.infographic.create.mockImplementation(({ data }: any) => Promise.resolve({ ...BASE_INFOGRAPHIC, ...data }));
    const dto = (src: string) => ({ name: 'D', type: 'design', canvasData: { elements: [{ type: 'image', src }] } }) as any;
    expect((await service.save('u1', 'org-1', dto(from))).canvasData).toEqual(dto(to).canvasData);
    expect(mockPrisma.infographic.findMany.mock.calls[0][0].where.organizationId).toBe('org-1');
    mockPrisma.infographic.findMany.mockClear();
    await service.save('u1', 'org-1', dto('https://media.example/a.jpg'));
    expect(mockPrisma.infographic.findMany).not.toHaveBeenCalled();
  });

  it('TC-AI-037-01: persists visibility "private" by default when omitted in DTO', async () => {
    mockPrisma.infographic.create.mockImplementation(({ data }: any) =>
      Promise.resolve({
        ...BASE_INFOGRAPHIC,
        propertyData: data.propertyData,
      }),
    );

    const dto: CreateDesignDto = {
      name: 'My Template',
      type: 'template',
      canvasData: { version: '1.0', elements: [] },
      // visibility omitted — must default to 'private'
    };

    await service.save('user_1', 'org_1', dto);

    expect(mockPrisma.infographic.create).toHaveBeenCalledOnce();
    const callArg = mockPrisma.infographic.create.mock.calls[0][0];
    expect(callArg.data.propertyData.canvasDesign.visibility).toBe('private');
  });

  it('TC-AI-037-01b: persists explicit visibility when provided', async () => {
    mockPrisma.infographic.create.mockImplementation(({ data }: any) =>
      Promise.resolve({
        ...BASE_INFOGRAPHIC,
        propertyData: data.propertyData,
      }),
    );

    const dto: CreateDesignDto = {
      name: 'Curated Template',
      type: 'template',
      canvasData: { version: '1.0', elements: [] },
      visibility: 'admin_curated',
    };

    await service.save('user_1', 'org_1', dto);

    const callArg = mockPrisma.infographic.create.mock.calls[0][0];
    expect(callArg.data.propertyData.canvasDesign.visibility).toBe('admin_curated');
  });

  it('throws BadRequestException when no default template exists', async () => {
    mockPrisma.template.findFirst.mockResolvedValue(null);

    const dto: CreateDesignDto = {
      name: 'Test',
      type: 'template',
      canvasData: {},
    };

    await expect(service.save('user_1', 'org_1', dto)).rejects.toThrow(BadRequestException);
  });
});

// ---------------------------------------------------------------------------
// CreateDesignDto — visibility enum validation (TC-AI-037-06)
// ---------------------------------------------------------------------------
describe('CreateDesignDto — visibility validation (TC-AI-037-06)', () => {
  it('TC-AI-037-06: rejects a visibility value outside the allowed enum', async () => {
    const dto = plainToInstance(CreateDesignDto, {
      name: 'Test',
      type: 'template',
      canvasData: {},
      visibility: 'published', // invalid
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'visibility')).toBe(true);
  });

  it('TC-AI-037-06b: accepts all three valid visibility values', async () => {
    for (const visibility of ['private', 'admin_curated', 'for_sale'] as const) {
      const dto = plainToInstance(CreateDesignDto, {
        name: 'Test',
        type: 'template',
        canvasData: {},
        visibility,
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'visibility')).toBe(false);
    }
  });

  it('TC-AI-037-06c: accepts missing visibility (field is optional)', async () => {
    const dto = plainToInstance(CreateDesignDto, {
      name: 'Test',
      type: 'template',
      canvasData: {},
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'visibility')).toBe(false);
  });
});

describe('US-TPL-004 DesignsService.findAll linked property country', () => {
  const service = new DesignsService();
  type LinkedProperty = { record: unknown; locale: string; currency: string };
  const canvasData = { version: '1.0', elements: [] };
  const designRow = (id: string, property: LinkedProperty | null | undefined) => ({
    ...BASE_INFOGRAPHIC, id, userId: 'user_1', aiModel: 'canvas-editor',
    propertyId: property ? `property-${id}` : null, property,
    propertyData: {
      canvasDesign: {
        name: `Design ${id}`, type: 'design', category: 'listing',
        thumbnail: '/design-thumbnail.jpg', canvasData, tags: ['listing'],
        visibility: 'private', version: 3, proven: false,
        sourceTemplateId: 'curated-source', sourceTemplateVersion: 7,
      },
    },
  });
  const expectedDesign = (id: string) => ({
    id, name: `Design ${id}`, type: 'design', category: 'listing',
    thumbnail: '/design-thumbnail.jpg', canvasData, tags: ['listing'],
    visibility: 'private', version: 3, proven: false,
    sourceTemplateId: 'curated-source', sourceTemplateVersion: 7,
    createdAt: '2026-07-01T00:00:00.000Z', updatedAt: '2026-07-01T00:00:00.000Z',
  });
  const linkedRecord = (country: string): LinkedProperty => {
    const record = createEmptyListing();
    record.property.country = country;
    record.property.currency = country === 'DE' ? 'EUR' : record.property.currency;
    // Deliberately conflicting scalar locale/currency must lose to the record.
    return { record, locale: 'en-AE', currency: 'AED' };
  };

  beforeEach(() => { vi.resetAllMocks(); });

  it('TC-TPL-004-06 fetches DE, legacy AE and unlinked designs with one exact include and no per-design query', async () => {
    const rows = [
      designRow('de', linkedRecord('DE')),
      designRow('ae', { record: null, locale: 'en-AE', currency: 'INR' }),
      designRow('unlinked', null),
    ];
    const before = structuredClone(rows);
    mockPrisma.infographic.findMany.mockResolvedValue(rows);

    const result = await service.findAll('user_1');

    expect(mockPrisma.infographic.findMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.infographic.findMany).toHaveBeenCalledWith({
      where: { userId: 'user_1', aiModel: 'canvas-editor' },
      orderBy: { createdAt: 'desc' },
      include: { property: { select: { record: true, locale: true, currency: true } } },
    });
    expect(mockPrisma.property.findFirst).not.toHaveBeenCalled();
    expect(mockPrisma.property.findUnique).not.toHaveBeenCalled();
    expect(mockPrisma.property.findMany).not.toHaveBeenCalled();
    expect(mockPrisma.infographic.findFirst).not.toHaveBeenCalled();
    expect(result).toStrictEqual([
      { ...expectedDesign('de'), country: 'DE' },
      { ...expectedDesign('ae'), country: 'AE' },
      expectedDesign('unlinked'),
    ]);
    expect(Object.prototype.hasOwnProperty.call(result[2], 'country')).toBe(false);
    expect(rows).toEqual(before);
  });

  it.each(LISTING_COUNTRIES)('AC8 supported record country %s takes precedence over scalar en-AE/AED', async (country) => {
    mockPrisma.infographic.findMany.mockResolvedValue([designRow('record', linkedRecord(country))]);

    expect(await service.findAll('user_1')).toStrictEqual([
      { ...expectedDesign('record'), country },
    ]);
  });

  it.each([
    { label: 'null record', record: null },
    { label: 'missing record', record: undefined },
    { label: 'empty record', record: {} },
    { label: 'null property', record: { property: null } },
    { label: 'missing country', record: { property: {} } },
    { label: 'unsupported country', record: { property: { country: 'XX' } } },
    { label: 'market code instead of country', record: { property: { country: 'EU' } } },
    { label: 'nonstring country', record: { property: { country: 42 } } },
    { label: 'null country', record: { property: { country: null } } },
    { label: 'empty country', record: { property: { country: '' } } },
  ])('D9 $label falls back to legacy en-AE before currency INR', async ({ record }) => {
    mockPrisma.infographic.findMany.mockResolvedValue([
      designRow('legacy', { record, locale: 'en-AE', currency: 'INR' }),
    ]);

    expect(await service.findAll('user_1')).toStrictEqual([
      { ...expectedDesign('legacy'), country: 'AE' },
    ]);
  });

  it('D9 a linked legacy row with unrecognized locale uses its currency fallback', async () => {
    mockPrisma.infographic.findMany.mockResolvedValue([
      designRow('currency', { record: null, locale: 'unknown', currency: 'GBP' }),
    ]);

    expect(await service.findAll('user_1')).toStrictEqual([
      { ...expectedDesign('currency'), country: 'GB' },
    ]);
  });

  it.each([null, undefined])('AC8 property %s omits the country key entirely', async (property) => {
    mockPrisma.infographic.findMany.mockResolvedValue([designRow('unlinked', property)]);

    const result = await service.findAll('user_1');

    expect(result).toStrictEqual([expectedDesign('unlinked')]);
    expect(Object.prototype.hasOwnProperty.call(result[0], 'country')).toBe(false);
  });
});
