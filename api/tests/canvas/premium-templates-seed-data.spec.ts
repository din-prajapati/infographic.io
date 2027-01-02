/**
 * BL-25 regression — the premium template seed must carry its own data.
 *
 * History: `seed-premium-templates.ts` used to load its 5 templates through an
 * *optional* dynamic import of `client/src/lib/premiumTemplates.ts`. That file
 * was deleted in 216c3ef (US-AI-037). The optional import swallowed the
 * absence, so the seed silently created zero templates and production shipped
 * an empty gallery — "No templates found matching your criteria." was the first
 * screen after registration, for 17 days.
 *
 * The failure was invisible because nothing asserted that the seed had any data
 * to seed. These tests are that assertion. They deliberately check the DATA
 * MODULE, not the database: the defect was an empty input, and it would have
 * been caught before any DB was involved.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import {
  PREMIUM_CANVAS_TEMPLATES,
  type StarterCanvasTemplate,
} from '../../scripts/data/premium-templates.data';

/** Exact curated gallery, including the two WhatsApp formats. */
const EXPECTED_NAMES = [
  'Premium Listing — Story',
  'Luxury Home Showcase',
  'Open House Flyer — Print Ready',
  'Market Report — Email Header',
  'MLS Listing Sheet',
  'WhatsApp Listing Post',
  'WhatsApp Listing Status',
  'India Tower Story',
  // Contract change (owner decision 2026-12-29): retain the original eight and append four portrait/rental layouts.
  'Luxury Home Showcase — Portrait Post',
  'WhatsApp Listing — Portrait Post',
  'Luxury Rental Showcase',
  'WhatsApp Rental — Portrait Post',
  // Contract change (US-TPL-012, owner request 2027-01-01): ten Just Listed designs, five for India and five for the US.
  'Just Listed — Marigold Ring',
  'Just Listed WhatsApp Status — Evening Villa',
  'Just Listed WhatsApp Post — Three Photos',
  'Just Listed — Skyline',
  'Just Listed — Terracotta Price',
  'Just Listed — Front Porch',
  'Just Listed Story — Modern Poster',
  'Just Listed — After Dark',
  'Just Listed — Brick Headline',
  'Just Listed Flyer — Print Ready',
];

describe('BL-25 — premium template seed data', () => {
  it('exports exactly the 22 gallery templates', () => {
    // The precise number matters: 0 was the production bug, and a silent drop
    // to 4 would empty a format's shelf just as invisibly.
    expect(PREMIUM_CANVAS_TEMPLATES).toHaveLength(22);
    expect(PREMIUM_CANVAS_TEMPLATES.map((t) => t.name)).toEqual(EXPECTED_NAMES);
  });

  it('imports only the canonical shared photo-set type, with no client or runtime dependency', async () => {
    // The root cause was a cross-boundary dependency (api/scripts -> client/src).
    // The canonical shared type is permitted; client and runtime imports are not.
    const fs = await import('fs');
    const path = await import('path');
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../scripts/data/premium-templates.data.ts'),
      'utf8',
    );
    const importLines = src
      .split(/\r?\n/)
      .filter((l) => /^\s*(import|export)\s.*\sfrom\s/.test(l));
    expect(importLines).toEqual(["import type { PhotoSetId } from '../../../shared/locale';"]);
    const parsed = ts.createSourceFile('seed-data.ts', src, ts.ScriptTarget.Latest, true);
    const imports = parsed.statements.filter(ts.isImportDeclaration);
    expect(imports.map((entry) => entry.importClause?.isTypeOnly)).toEqual([true]);
  });

  it.each(EXPECTED_NAMES)('%s is seedable — the fields the seed writes are present', (name) => {
    const tpl = PREMIUM_CANVAS_TEMPLATES.find((t) => t.name === name) as StarterCanvasTemplate;
    expect(tpl).toBeDefined();

    // Each of these is read by seed-premium-templates.ts when building the
    // Infographic row. A missing one seeds a broken gallery card rather than
    // no card, which is harder to notice.
    expect(tpl.category).toBeTruthy();
    expect(tpl.badge).toBeTruthy();
    expect(tpl.description).toBeTruthy();
    expect(tpl.image).toMatch(/^\/template-assets\//);
    expect(tpl.image).not.toMatch(/^data:/);

    expect(tpl.canvasData.canvasWidth).toBeGreaterThan(0);
    expect(tpl.canvasData.canvasHeight).toBeGreaterThan(0);
    expect(tpl.canvasData.elements.length).toBeGreaterThan(0);
  });

  it('every badge maps to a format tag, so no card ships untagged', () => {
    // buildTags() drops a template to <2 tags when the badge is unmapped, and
    // the seed then logs a warning and skips the retag — leaving a card that no
    // Format Picker query can reach.
    // Contract change (owner decision 2026-12-29): Instagram Post is the human-readable portrait post badge.
    const MAPPABLE = ['9:16', '1:1', '3:1', 'a4 · 300dpi', 'a4 300dpi', 'mls', 'whatsapp post', 'whatsapp status', 'instagram post'];
    for (const tpl of PREMIUM_CANVAS_TEMPLATES) {
      expect(MAPPABLE).toContain(tpl.badge.trim().toLowerCase());
    }
  });
});

const WHATSAPP_CONTRACTS = [
  {
    name: 'WhatsApp Listing Post', id: 'premium-whatsapp-listing-post',
    badge: 'WhatsApp Post', tag: 'whatsapp-post', prefix: 'wp-', height: 1080, minY: 0, maxY: 1080,
  },
  {
    name: 'WhatsApp Listing Status', id: 'premium-whatsapp-listing-status',
    badge: 'WhatsApp Status', tag: 'whatsapp-status', prefix: 'ws-', height: 1920, minY: 250, maxY: 1670,
  },
] as const;
const REQUIRED_SLOTS = [
  'property.heroImage', 'property.intent', 'property.price', 'property.facts',
  'property.location', 'agent.name', 'agent.phone', 'agent.rera', 'brand.logo',
  'property.status',
].sort();

describe.each(WHATSAPP_CONTRACTS)('US-TPL-006 $name', (contract) => {
  const shipped = (): StarterCanvasTemplate => {
    const template = PREMIUM_CANVAS_TEMPLATES.find((candidate) => candidate.name === contract.name);
    expect(template, `shipped template ${contract.name}`).toBeDefined();
    return template!;
  };

  it('AC1 pins identity, format, market availability and curated metadata', () => {
    const template = shipped();
    expect({
      id: template.id, name: template.name, badge: template.badge, category: template.category,
      premium: template.premium, proven: template.proven, version: template.version,
      markets: template.markets,
      width: template.canvasData.canvasWidth, height: template.canvasData.canvasHeight,
    }).toEqual({
      id: contract.id, name: contract.name, badge: contract.badge, category: 'project-launch',
      premium: true, proven: true, version: 1,
      markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'], width: 1080, height: contract.height,
    });
  });

  it('AC2/US-EDIT-052 binds exactly ten slots once each, including all eight texts', () => {
    const elements = shipped().canvasData.elements;
    expect(elements.filter((element) => element.slot !== undefined).map((element) => element.slot).sort())
      .toEqual(REQUIRED_SLOTS);
    const texts = elements.filter((element) => element.type === 'text');
    expect(texts).toHaveLength(8);
    expect(texts.map((element) => element.slot).sort()).toEqual([
      'property.intent', 'property.price', 'property.facts', 'property.location',
      'agent.name', 'agent.phone', 'agent.rera',
      'property.status',
    ].sort());
    expect(elements.find((element) => element.slot === 'property.status'))
      .toEqual(expect.objectContaining({ type: 'text', content: '' }));
    expect(elements.find((element) => element.slot === 'agent.rera'))
      .toEqual(expect.objectContaining({
        type: 'text', content: 'RERA [Your RERA number]', slotFormat: '{label} {}',
      }));
  });

  it('AC2/AC3 uses the required image slots with cover hero and shared contain logo', () => {
    const elements = shipped().canvasData.elements;
    expect(elements.find((element) => element.slot === 'property.heroImage'))
      .toEqual(expect.objectContaining({ id: `${contract.prefix}hero`, type: 'image', objectFit: 'cover' }));
    expect(elements.find((element) => element.slot === 'brand.logo'))
      .toEqual(expect.objectContaining({
        id: `${contract.prefix}logo`, type: 'image', objectFit: 'contain',
        src: '/template-assets/logo-placeholder.svg',
      }));
  });

  it('D1 prefixes every new element id', () => {
    for (const element of shipped().canvasData.elements) {
      expect(typeof element.id).toBe('string');
      expect((element.id as string).startsWith(contract.prefix), String(element.id)).toBe(true);
    }
  });

  it('AC6 keeps every text rectangle inside the format safe area', () => {
    const texts = shipped().canvasData.elements.filter((element) => element.type === 'text');
    expect(texts).toHaveLength(8);
    for (const element of texts) {
      const { x, y, width, height } = element as { x: number; y: number; width: number; height: number };
      expect(x, `${element.id} x`).toBeGreaterThanOrEqual(0);
      expect(width, `${element.id} width`).toBeGreaterThan(0);
      expect(x + width, `${element.id} right`).toBeLessThanOrEqual(1080);
      expect(y, `${element.id} y`).toBeGreaterThanOrEqual(contract.minY);
      expect(height, `${element.id} height`).toBeGreaterThan(0);
      expect(y + height, `${element.id} bottom`).toBeLessThanOrEqual(contract.maxY);
    }
  });
});

describe('US-TPL-006 shared seed contracts', () => {
  it('D1 keeps element ids unique across every shipped template', () => {
    const ids = PREMIUM_CANVAS_TEMPLATES.flatMap((template) => template.canvasData.elements.map((element) => element.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  // Extract only these three pure declarations. Never import/execute the seed
  // module: its top-level Prisma construction and main() must remain untouched.
  const seedPath = path.resolve(__dirname, '../../scripts/seed-premium-templates.ts');
  const source = ts.createSourceFile(seedPath, readFileSync(seedPath, 'utf8'), ts.ScriptTarget.Latest, true);
  const names = ['BADGE_TO_FORMAT_TAG', 'formatTagFromBadge', 'buildTags'];
  const declarations = source.statements.filter((statement) =>
    (ts.isVariableStatement(statement) && statement.declarationList.declarations.some((declaration) =>
      ts.isIdentifier(declaration.name) && declaration.name.text === names[0]))
    || (ts.isFunctionDeclaration(statement) && names.slice(1).includes(statement.name?.text ?? '')));
  const pureSource = declarations.map((statement) => statement.getText(source)).join('\n');
  const code = ts.transpileModule(`${pureSource}\n({ BADGE_TO_FORMAT_TAG, buildTags });`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  }).outputText;
  const pure = runInNewContext(code, {}) as {
    BADGE_TO_FORMAT_TAG: Record<string, string>;
    buildTags: (badge: string, category: string) => string[];
  };

  it.each(WHATSAPP_CONTRACTS)('AC4 maps $badge to its exact format tag', ({ badge, tag }) => {
    expect(declarations.map((statement) => ts.isFunctionDeclaration(statement)
      ? statement.name?.text
      : (statement as ts.VariableStatement).declarationList.declarations[0].name.getText(source)))
      .toEqual(names);
    expect(pure.BADGE_TO_FORMAT_TAG[badge.toLowerCase()]).toBe(tag);
    // Execute the actual extracted buildTags, not a test-owned reimplementation.
    // Exact tags also exclude any raw ratio or badge tags.
    expect(Array.from(pure.buildTags(badge, 'project-launch'))).toEqual(['project-launch', tag]);
    expect(Array.from(pure.buildTags(`  ${badge.toUpperCase()}  `, 'project-launch')))
      .toEqual(['project-launch', tag]);
  });
});

// Contract: Tower Story is the eighth proven story, composed solely of existing
// editable element types, with plate geometry uniformly scaled to 1080 x 1920.
describe('India Tower Story composition', () => {
  const template = PREMIUM_CANVAS_TEMPLATES.find(t => t.id === 'premium-in-tower-story')!;
  const element = (id: string) => template.canvasData.elements.find(e => e.id === id)!;
  const scale = 1920 / 1376;
  const offset = (1080 - 768 * scale) / 2;

  it('pins identity, canvas version, availability and status format', () => {
    expect(template).toMatchObject({
      id: 'premium-in-tower-story', name: 'India Tower Story', version: 1,
      proven: true, premium: true, category: 'project-launch', badge: 'WhatsApp Status',
      markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'],
      canvasData: { version: '1.0', canvasWidth: 1080, canvasHeight: 1920, zoom: 1 },
    });
  });

  it('preserves plate proportions and full-bleed photo/footer boundaries', () => {
    expect(element('its-hero')).toMatchObject({ x: 0, y: 0, width: 1080, height: 1800, zIndex: 0, objectFit: 'cover' });
    expect(element('its-footer')).toMatchObject({ x: 0, y: 1800, width: 1080, height: 120, fill: '#ffffff' });
    for (const [id, x, y, width, height] of [
      ['its-name', 40, 36, 300, 106], ['its-qrframe', 392, 36, 64, 64],
      ['its-logo', 24, 1304, 150, 58], ['its-divider', 190, 1306, 1, 54],
      ['its-intent', 64, 220, 316, 20], ['its-status', 388, 220, 316, 20],
      ['its-headline', 64, 246, 640, 122], ['its-configframe', 196, 380, 376, 41],
      ['its-config', 214, 390, 340, 21],
      ['its-pinpoint', 302, 1331, 14, 12], ['its-pin', 300, 1318, 18, 18],
      ['its-pinhole', 306, 1324, 6, 6], ['its-location', 324, 1318, 126, 30],
      ['its-phoneicon', 476, 1318, 22, 30], ['its-agentphone', 500, 1318, 250, 30],
    ] as const) {
      expect(element(id).x, id).toBeCloseTo(x * scale + offset);
      expect(element(id).y, id).toBeCloseTo(y * scale);
      expect(element(id).width, id).toBeCloseTo(width * scale);
      expect(element(id).height, id).toBeCloseTo(height * scale);
    }
    expect(element('its-name').fontSize).toBeCloseTo(44 * scale);
    expect(element('its-locality').letterSpacing).toBe(300);
    expect(element('its-headline')).toMatchObject({ fontFamily: 'Playfair Display', lineHeight: 1.05, align: 'center' });
    // Centre-facing alignment joins populated slots; no literal separator can dangle.
    expect(element('its-intent')).toMatchObject({ align: 'right' });
    expect(element('its-status')).toMatchObject({ align: 'left' });
    expect((element('its-intent').x as number) + (element('its-intent').width as number)).toBeCloseTo(540 - 4 * scale);
    expect(element('its-status').x).toBeCloseTo(540 + 4 * scale);
    expect((element('its-configframe').y as number) + (element('its-configframe').height as number)).toBeLessThan(760);
    for (const id of ['its-agentphone', 'its-phoneicon']) {
      expect(element(id)).toMatchObject({ fontFamily: 'Inter', fontWeight: 600, color: '#1E3A6E' });
      expect(element(id).fontSize).toBeCloseTo(20 * scale);
    }
    expect(element('its-location')).toMatchObject({ fontFamily: 'Playfair Display', fontWeight: 400 });
    expect(element('its-logo')).toMatchObject({ slot: 'brand.logo', objectFit: 'contain' });
    expect(element('its-disclaimer')).toMatchObject({ rotation: -90, opacity: 0.7 });
  });

  // Contract: the Tower phone fits 15 characters plus at least three characters
  // of spare width using the slot-capacity heuristic, with an 18-plate-unit inset.
  it('fits a 15-character phone on one line with spare capacity and a right margin', () => {
    const phone = element('its-agentphone');
    const width = phone.width as number;
    const fontSize = phone.fontSize as number;
    const charWidthEm = 0.62;
    expect(width).toBeGreaterThanOrEqual((15 + 3) * charWidthEm * fontSize);
    expect(Math.floor(width / (charWidthEm * fontSize))).toBe(20);
    expect(width).toBeGreaterThanOrEqual(230 * scale);
    expect(template.canvasData.canvasWidth - (phone.x as number) - width).toBeGreaterThanOrEqual(18 * scale);
  });

  it('keeps approved decorative copy unbound and every layer editable', () => {
    for (const [id, content] of [
      ['its-config', '3 & 4 BHK SKY RESIDENCES'],
      ['its-registry', 'maharera.maharashtra.gov.in'],
      ['its-disclaimer', 'ARTISTIC IMPRESSION'], ['its-qrhint', 'Replace with your QR'],
    ]) {
      expect(element(id)).toMatchObject({ type: 'text', content });
      expect(element(id).slot).toBeUndefined();
    }
    expect(element('its-qrframe')).toMatchObject({ type: 'shape', fill: 'transparent', stroke: '#ffffff' });
    for (const e of template.canvasData.elements) {
      expect(['text', 'shape', 'image']).toContain(e.type);
      expect(e).toMatchObject({ locked: false, visible: true });
      expect(String(e.id).startsWith('its-')).toBe(true);
    }
  });
});
