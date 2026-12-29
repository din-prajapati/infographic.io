import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';

const { db, seedDb } = vi.hoisted(() => ({
  db: {
    template: { findFirst: vi.fn() },
    infographic: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
  },
  seedDb: {
    organization: { findFirst: vi.fn() },
    user: { findUnique: vi.fn() },
    template: { findFirst: vi.fn() },
    infographic: { findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    $disconnect: vi.fn(),
  },
}));

vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));
vi.mock('@prisma/client', () => ({ PrismaClient: class { constructor() { return seedDb; } } }));
// The seed eagerly probes .env. Stub that probe so this suite never reads secrets.
vi.mock('fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('fs')>();
  const existsSync: typeof actual.existsSync = (filePath) =>
    String(filePath).endsWith('.env') ? false : actual.existsSync(filePath);
  return { ...actual, existsSync, default: { ...actual, existsSync } };
});

import { DesignsService } from '../../src/modules/designs/services/designs.service';
import { CreateDesignDto } from '../../src/modules/designs/dto/create-design.dto';
import { PREMIUM_CANVAS_TEMPLATES } from '../../scripts/data/premium-templates.data';

const date = new Date('2026-10-30T00:00:00Z');
const input = { name: 'Listing', type: 'design' as const, canvasData: { elements: [] } };
function row(canvasDesign: Record<string, unknown>, id = 'design-1') {
  return { id, createdAt: date, updatedAt: date, propertyData: { canvasDesign } };
}

describe('US-PROP-005 — curated metadata and design provenance', () => {
  let service: DesignsService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new DesignsService();
    db.template.findFirst.mockResolvedValue({ id: 'default-template' });
    db.infographic.create.mockImplementation(async ({ data }) => ({
      ...row({}), ...data,
    }));
    db.infographic.update.mockImplementation(async ({ data }) => ({
      ...row({}), ...data,
    }));
  });

  // Contract: every bundled curated template has top-level version 1 and proven true.
  it.each(PREMIUM_CANVAS_TEMPLATES)('$id is a proven version-1 curated template', template => {
    expect(template).toMatchObject({ version: 1, proven: true });
  });

  // Contract: the curated gallery response exposes persisted numeric/boolean metadata.
  it('returns version and proven for a seeded curated template', async () => {
    db.infographic.findMany.mockResolvedValue([row({ ...input, version: 3, proven: true })]);
    expect(await service.findAdminCuratedTemplates()).toEqual([
      expect.objectContaining({ id: 'design-1', version: 3, proven: true }),
    ]);
    expect(db.infographic.findMany).toHaveBeenCalledWith({
      where: { aiModel: 'canvas-template' }, orderBy: { createdAt: 'asc' },
    });
  });

  // Contract: a pre-version gallery row returns version 1 and proven false.
  it('provides stable metadata defaults before the first seed refresh', async () => {
    db.infographic.findMany.mockResolvedValue([row(input)]);
    expect(await service.findAdminCuratedTemplates()).toEqual([
      expect.objectContaining({ version: 1, proven: false }),
    ]);
  });

  // Contract: POST persists source canvas-template identity/version in canvasDesign and response.
  it('stores and returns source provenance when a design is created', async () => {
    const dto = Object.assign(new CreateDesignDto(), input, {
      sourceTemplateId: 'canvas-template-7', sourceTemplateVersion: 1,
    });
    const result = await service.save('user-1', 'org-1', dto);
    expect(db.infographic.create.mock.calls[0][0].data.propertyData.canvasDesign).toMatchObject({
      sourceTemplateId: 'canvas-template-7', sourceTemplateVersion: 1,
    });
    expect(result).toMatchObject({ sourceTemplateId: 'canvas-template-7', sourceTemplateVersion: 1 });
  });

  // Contract: GET and list return the saved design's own source version, independent of gallery changes.
  it('returns existing design provenance from detail and list reads', async () => {
    const saved = row({ ...input, sourceTemplateId: 'canvas-template-7', sourceTemplateVersion: 1 });
    db.infographic.findFirst.mockResolvedValue(saved);
    db.infographic.findMany.mockResolvedValue([saved]);
    expect(await service.findOne('design-1', 'user-1')).toMatchObject({
      sourceTemplateId: 'canvas-template-7', sourceTemplateVersion: 1,
    });
    expect(await service.findAll('user-1')).toEqual([
      expect.objectContaining({ sourceTemplateId: 'canvas-template-7', sourceTemplateVersion: 1 }),
    ]);
  });

  // Contract: PUT without metadata carries all four existing trusted/provenance fields forward.
  it('preserves version, proven and source provenance when PUT omits them', async () => {
    const trusted = {
      version: 2, proven: true, sourceTemplateId: 'canvas-template-7', sourceTemplateVersion: 1,
    };
    db.infographic.findFirst.mockResolvedValue(row({ ...input, ...trusted }));
    const result = await service.save('user-1', 'org-1', Object.assign(new CreateDesignDto(), input), 'design-1');
    expect(db.infographic.update.mock.calls[0][0].data.propertyData.canvasDesign).toMatchObject(trusted);
    expect(result).toMatchObject(trusted);
  });

  // Contract: forged request fields cannot promote an existing unproven row or replace its trusted version.
  it('ignores forged version/proven fields on PUT while retaining existing trusted values', async () => {
    db.infographic.findFirst.mockResolvedValue(row({ ...input, version: 2, proven: false }));
    const forged = Object.assign(new CreateDesignDto(), input, { version: 99, proven: true });
    await service.save('user-1', 'org-1', forged, 'design-1');
    expect(db.infographic.update.mock.calls[0][0].data.propertyData.canvasDesign).toMatchObject({
      version: 2, proven: false,
    });
  });

  // Contract: directly calling save with an unvalidated forged body still cannot persist proven=true.
  it('does not trust proven from a create request', async () => {
    const forged = Object.assign(new CreateDesignDto(), input, { proven: true, version: 99 });
    await service.save('user-1', 'org-1', forged);
    const stored = db.infographic.create.mock.calls[0][0].data.propertyData.canvasDesign;
    expect(stored.proven ?? false).toBe(false);
  });
});

describe('US-PROP-005 — provenance DTO boundary', () => {
  // Contract: the global whitelist rejects proven as an unknown top-level request field.
  it('rejects request-body proven through whitelist validation', async () => {
    const dto = plainToInstance(CreateDesignDto, { ...input, proven: true });
    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors.find(error => error.property === 'proven')?.constraints).toEqual({
      whitelistValidation: 'property proven should not exist',
    });
  });

  // Contract: sourceTemplateId is a whitelisted string and sourceTemplateVersion accepts integer 1.
  it('accepts valid source-template provenance under the production whitelist', async () => {
    const dto = plainToInstance(CreateDesignDto, {
      ...input, sourceTemplateId: 'canvas-template-7', sourceTemplateVersion: 1,
    });
    expect(await validate(dto, { whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
  });

  // Contract: omission keeps legacy design saves valid.
  it('accepts omission of both provenance fields', async () => {
    expect(await validate(plainToInstance(CreateDesignDto, input))).toEqual([]);
  });

  // Contract: integer/minimum decorators reject zero, negative, fractional and string versions.
  it.each([0, -1, 1.5, '1'])('rejects invalid sourceTemplateVersion %j', async sourceTemplateVersion => {
    const dto = plainToInstance(CreateDesignDto, { ...input, sourceTemplateVersion });
    const errors = await validate(dto);
    expect(errors.map(error => error.property)).toEqual(['sourceTemplateVersion']);
  });

  // Contract: an explicitly numeric source id is rejected by its string validator.
  it('rejects a non-string sourceTemplateId', async () => {
    const errors = await validate(plainToInstance(CreateDesignDto, { ...input, sourceTemplateId: 7 }));
    expect(errors.map(error => error.property)).toEqual(['sourceTemplateId']);
  });
});

describe('US-PROP-005 — seed version behavior with a fully mocked database', () => {
  const originalArgv = process.argv;
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    // Contract change (owner decision 2026-12-29): seeds require a local target unless explicitly overridden.
    vi.stubEnv('DATABASE_URL', 'postgresql://unit:unit@localhost/unit');
    seedDb.organization.findFirst.mockResolvedValue({ id: 'system-org' });
    seedDb.user.findUnique.mockResolvedValue({ id: 'system-user' });
    seedDb.template.findFirst.mockResolvedValue({ id: 'default-template' });
    seedDb.infographic.create.mockResolvedValue({ id: 'created' });
    seedDb.infographic.update.mockResolvedValue({ id: 'updated' });
    seedDb.$disconnect.mockResolvedValue(undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => {
    process.argv = originalArgv;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });
  async function runSeed(flags: string[]) {
    process.argv = ['node', 'seed-premium-templates.ts', ...flags];
    // Contract change (owner decision 2026-12-29): importing is side-effect free; invoke the CLI wrapper explicitly.
    const { runSeedCli } = await import('../../scripts/seed-premium-templates');
    await runSeedCli();
    await vi.waitFor(() => expect(seedDb.$disconnect).toHaveBeenCalledOnce());
  }

  // Contract: newly seeded canvas-template rows carry trusted version 1/proven true.
  it('writes version and proven when creating the curated gallery', async () => {
    seedDb.infographic.findMany.mockResolvedValue([]);
    await runSeed([]);
    expect(seedDb.infographic.create).toHaveBeenCalledTimes(PREMIUM_CANVAS_TEMPLATES.length);
    for (const [args] of seedDb.infographic.create.mock.calls) {
      expect(args.data).toMatchObject({
        aiModel: 'canvas-template', userId: 'system-user',
        propertyData: { canvasDesign: { version: 1, proven: true } },
      });
    }
  });

  // Contract: refresh increments each existing version; old unversioned rows start at 1 then become 2.
  it('increments only the system canvas-template rows without rewriting user-design provenance', async () => {
    const existing = PREMIUM_CANVAS_TEMPLATES.map((template, index) => row({
      ...input, name: template.name, ...(index === 0 ? {} : { version: 4 }),
    }, `curated-${index}`));
    seedDb.infographic.findMany.mockResolvedValueOnce(existing).mockResolvedValueOnce([]);
    await runSeed(['--refresh']);
    expect(seedDb.infographic.findMany.mock.calls[0][0]).toEqual({
      where: { userId: 'system-user', aiModel: 'canvas-template' },
    });
    expect(seedDb.infographic.update).toHaveBeenCalledTimes(PREMIUM_CANVAS_TEMPLATES.length);
    seedDb.infographic.update.mock.calls.forEach(([args], index) => {
      expect(args.where).toEqual({ id: `curated-${index}` });
      expect(args.data.propertyData.canvasDesign).toMatchObject({ version: index === 0 ? 2 : 5, proven: true });
      expect({
        imageUrl: args.data.imageUrl,
        thumbnail: args.data.propertyData.canvasDesign.thumbnail,
      }).toEqual({
        imageUrl: PREMIUM_CANVAS_TEMPLATES[index].image,
        thumbnail: PREMIUM_CANVAS_TEMPLATES[index].image,
      });
    });
    expect(seedDb.infographic.create).toHaveBeenCalledTimes(0);
  });

  // Contract: refresh dry-run reports N -> N+1 and performs exactly zero writes.
  it('reports planned version increments in dry-run without writing', async () => {
    seedDb.infographic.findMany.mockResolvedValueOnce([
      row({ ...input, name: PREMIUM_CANVAS_TEMPLATES[0].name, version: 4 }, 'curated-0'),
    ]).mockResolvedValueOnce([]);
    await runSeed(['--refresh', '--dry-run']);
    expect(vi.mocked(console.log).mock.calls.some(args => args.join(' ').includes('version 4 → 5'))).toBe(true);
    expect(seedDb.infographic.create).toHaveBeenCalledTimes(0);
    expect(seedDb.infographic.update).toHaveBeenCalledTimes(0);
  });
});
