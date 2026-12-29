import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREMIUM_CANVAS_TEMPLATES } from '../../scripts/data/premium-templates.data';

const { db, rows } = vi.hoisted(() => ({
  rows: [] as any[],
  db: {
    organization: { findFirst: vi.fn(), create: vi.fn() },
    user: { findUnique: vi.fn(), create: vi.fn() },
    template: { findFirst: vi.fn() },
    infographic: { findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    $disconnect: vi.fn(),
  },
}));
vi.mock('@prisma/client', () => ({ PrismaClient: class { constructor() { return db; } } }));
vi.mock('bcrypt', () => ({ hash: vi.fn().mockResolvedValue('mock-hash') }));

const LOCAL = 'postgresql://postgres@127.0.0.1:55432/us_tpl_011';
let originalArgv: string[];

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.stubEnv('DATABASE_URL', LOCAL);
  originalArgv = [...process.argv];
  process.argv = process.argv.filter(arg => !['--allow-remote', '--refresh', '--dry-run'].includes(arg));
  rows.length = 0;
  db.organization.findFirst.mockResolvedValue({ id: 'system-org' });
  db.user.findUnique.mockResolvedValue({ id: 'system-user' });
  db.template.findFirst.mockResolvedValue({ id: 'base-template' });
  db.infographic.findMany.mockImplementation(async () => structuredClone(rows));
  db.infographic.create.mockImplementation(async ({ data }) => {
    const row = { id: data.id ?? `generated-${rows.length}`, ...structuredClone(data) };
    rows.push(row);
    return row;
  });
  db.infographic.update.mockImplementation(async ({ where, data }) => {
    const row = rows.find(item => item.id === where.id);
    if (!row) throw new Error('Missing mocked seed row');
    Object.assign(row, structuredClone(data));
    return row;
  });
  for (const method of ['log', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => {});
});

afterEach(async () => {
  await new Promise(resolve => setTimeout(resolve, 0));
  process.argv = originalArgv;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('US-TPL-011 seed target policy', () => {
  // Contract: only the two explicitly allowed local hosts pass without an owner-supplied flag.
  it.each(['localhost', '127.0.0.1'])('TC-TPL-011-07 accepts %s', async host => {
    const { assertSeedTarget } = await import('../../scripts/lib/template-seed-policy');
    expect(() => assertSeedTarget(`postgresql://postgres@${host}:55432/templates`)).not.toThrow();
  });

  // Contract: malformed, missing, non-Postgres and lookalike/remote targets are rejected before a DB operation.
  it.each([
    undefined, '', 'not-a-url', 'https://localhost/templates',
    'postgresql://postgres@staging.example.test/templates',
    'postgresql://localhost@remote.example.test/templates',
    'postgresql://postgres@localhost.example.test/templates',
    'postgresql://postgres@localhost/templates?host=remote.example.test',
    'postgresql://postgres@localhost/templates?hostaddr=192.0.2.1',
  ])('TC-TPL-011-07 refuses unsafe database target %s', async url => {
    const { assertSeedTarget } = await import('../../scripts/lib/template-seed-policy');
    expect(() => assertSeedTarget(url)).toThrow();
  });

  // Contract: the explicit owner flag permits a well-formed remote Postgres URL, not malformed configuration.
  it('TC-TPL-011-07 supports the owner override without weakening URL validation', async () => {
    const { assertSeedTarget } = await import('../../scripts/lib/template-seed-policy');
    expect(() => assertSeedTarget('postgresql://postgres@owner.example.test/templates', true)).not.toThrow();
    expect(() => assertSeedTarget('https://owner.example.test/templates', true)).toThrow();
  });

  // Contract: an unknown transaction fits both and the warning identifies only the template, never the bad payload.
  it('TC-TPL-011-06 warns with template id for invalid transaction metadata', async () => {
    const { seedTemplateTransactions } = await import('../../scripts/lib/template-seed-policy');
    expect(seedTemplateTransactions({ id: 'invalid-template', transactions: ['rent', 'PRIVATE_BAD_VALUE'] })).toBeUndefined();
    expect(console.warn).toHaveBeenCalledWith('template:transactions:invalid templateId=invalid-template');
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain('PRIVATE_BAD_VALUE');
    expect(seedTemplateTransactions({ id: 'rent-template', transactions: ['rent'] })).toEqual(['rent']);
    expect(seedTemplateTransactions({ id: 'legacy-template' })).toBeUndefined();
  });
});

describe('US-TPL-011 real seed with mocked Prisma', () => {
  // Contract: importing the seed for inspection/testing performs no database reads or writes.
  it('has an explicit CLI entry point and no import-time database operations', async () => {
    await import('../../scripts/seed-premium-templates');
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(db.organization.findFirst).not.toHaveBeenCalled();
    expect(db.infographic.create).not.toHaveBeenCalled();
  });

  // Contract: the executable main refuses a remote environment before its first database call.
  it('TC-TPL-011-07 enforces the local guard on the actual seed path', async () => {
    const script = await import('../../scripts/seed-premium-templates');
    expect(script.main).toBeTypeOf('function');
    vi.stubEnv('DATABASE_URL', 'postgresql://postgres@remote.example.test/templates');
    await expect(script.main()).rejects.toThrow(/local|localhost|remote/i);
    expect(db.organization.findFirst).not.toHaveBeenCalled();
    expect(db.infographic.create).not.toHaveBeenCalled();
  });

  // Contract: the explicit CLI wrapper disconnects on a refused target without issuing a database query.
  it('disconnects after a refused CLI run without contacting the remote target', async () => {
    const script = await import('../../scripts/seed-premium-templates');
    vi.stubEnv('DATABASE_URL', 'postgresql://postgres@remote.example.test/templates');
    await expect(script.runSeedCli()).rejects.toThrow(/local|localhost|remote/i);
    expect(db.$disconnect).toHaveBeenCalledOnce();
    expect(db.organization.findFirst).not.toHaveBeenCalled();
  });

  // Contract: two local runs have exactly one row per bundled id, persisting optional transaction metadata.
  it('TC-TPL-011-07 is idempotent by template id and stores rental metadata', async () => {
    const script = await import('../../scripts/seed-premium-templates');
    expect(script.main).toBeTypeOf('function');
    await script.main();
    const first = structuredClone(rows);
    await script.main();
    expect(rows).toEqual(first);
    expect(rows).toHaveLength(PREMIUM_CANVAS_TEMPLATES.length);
    expect(rows.map(row => row.propertyData.canvasDesign.id).sort())
      .toEqual(PREMIUM_CANVAS_TEMPLATES.map(template => template.id).sort());
    for (const template of PREMIUM_CANVAS_TEMPLATES) {
      const row = rows.find(item => item.propertyData.canvasDesign.id === template.id)!;
      expect(row.propertyData.canvasDesign.transactions).toEqual(template.transactions);
    }
  });

  // Contract: a rename keeps the stable source id; --refresh updates that same row without creating duplicates.
  it('refreshes an existing id even when the saved template name differs', async () => {
    process.argv.push('--refresh');
    const template = PREMIUM_CANVAS_TEMPLATES[0];
    rows.push({ id: 'persisted-template-row', userId: 'system-user', aiModel: 'canvas-template', propertyData: {
      canvasDesign: { ...structuredClone(template), id: template.id, name: 'Old display name', version: 1, canvasData: template.canvasData },
    } });
    const script = await import('../../scripts/seed-premium-templates');
    expect(script.main).toBeTypeOf('function');
    await script.main();
    expect(rows).toHaveLength(PREMIUM_CANVAS_TEMPLATES.length);
    expect(rows.find(row => row.id === 'persisted-template-row')?.propertyData.canvasDesign.name).toBe(template.name);
    expect(rows.filter(row => row.propertyData.canvasDesign.id === template.id)).toHaveLength(1);
  });

  // Contract: previously seeded CUID rows without source metadata are reused rather than duplicated.
  it('retains legacy rows identified by name without changing their row ids', async () => {
    const template = PREMIUM_CANVAS_TEMPLATES[0];
    rows.push({ id: 'legacy-cuid-row', userId: 'system-user', aiModel: 'canvas-template', propertyData: {
      canvasDesign: { name: template.name, version: 1, proven: true },
    } });
    const { main } = await import('../../scripts/seed-premium-templates');
    await main();
    expect(rows).toHaveLength(PREMIUM_CANVAS_TEMPLATES.length);
    expect(rows[0].id).toBe('legacy-cuid-row');
    expect(db.infographic.create.mock.calls.some(([{ data }]) => data.id === template.id)).toBe(false);
  });

  // Contract: a human-readable Instagram badge persists the canonical format tag, never a raw ratio.
  it('seeds the Instagram Post format tag and degrades invalid transaction data to both', async () => {
    const { PREMIUM_CANVAS_TEMPLATES: seedData } = await import('../../scripts/data/premium-templates.data');
    const fixture = { ...structuredClone(seedData[0]), id: 'instagram-fixture',
      name: 'Instagram fixture', badge: 'Instagram Post', transactions: ['rent', 'INVALID_PRIVATE_VALUE'] as any };
    seedData.push(fixture);
    try {
      const { main } = await import('../../scripts/seed-premium-templates');
      await main();
      const row = rows.find(item => item.propertyData.canvasDesign.id === fixture.id)!;
      expect(row.propertyData.canvasDesign.tags).toContain('instagram-post');
      expect(row.propertyData.canvasDesign.transactions).toBeUndefined();
      expect(console.warn).toHaveBeenCalledWith('template:transactions:invalid templateId=instagram-fixture');
    } finally {
      seedData.pop();
    }
  });
});
