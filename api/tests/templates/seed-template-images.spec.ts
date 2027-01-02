import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import type { MarketId, PhotoSetId } from '../../../shared/locale';
import { resolveTemplateForMarket } from '../../src/modules/designs/services/template-market';
import {
  PREMIUM_CANVAS_TEMPLATES,
  type StarterCanvasTemplate,
} from '../../scripts/data/premium-templates.data';
import {
  templateImageFields,
  validateTemplateImages,
} from '../../scripts/lib/template-images';

const ALL_MARKET_THUMBNAILS = [
  ['Premium Listing — Story', '/template-assets/us/ps-hero.jpg'],
  ['Luxury Home Showcase', '/template-assets/us/sq-hero.jpg'],
  ['Open House Flyer — Print Ready', '/template-assets/us/oh-hero.jpg'],
  ['Market Report — Email Header', '/template-assets/us/professional-market-square.jpg'],
  ['MLS Listing Sheet', '/template-assets/us/ml-hero.jpg'],
  ['WhatsApp Listing Post', '/template-assets/us/warm-daytime-square.jpg'],
  ['WhatsApp Listing Status', '/template-assets/us/ps-hero.jpg'],
  ['India Tower Story', '/template-assets/in/tower-story-dusk.jpg'],
  // Contract change (owner decision 2026-12-29): four portrait/rental derivatives extend the exact shipped gallery.
  ['Luxury Home Showcase — Portrait Post', '/template-assets/us/sq-hero.jpg'],
  ['WhatsApp Listing — Portrait Post', '/template-assets/us/warm-daytime-square.jpg'],
  ['Luxury Rental Showcase', '/template-assets/us/sq-hero.jpg'],
  ['WhatsApp Rental — Portrait Post', '/template-assets/us/warm-daytime-square.jpg'],
] as const;
// Contract change (US-TPL-012, owner request 2027-01-01): ten Just Listed designs, five for India and five for the US.
const JUST_LISTED_THUMBNAILS = [
  ['Just Listed — Marigold Ring', '/template-assets/in/warm-daytime-square.jpg'],
  ['Just Listed WhatsApp Status — Evening Villa', '/template-assets/in/luxury-portrait-alt.jpg'],
  ['Just Listed WhatsApp Post — Three Photos', '/template-assets/in/bright-living-room.jpg'],
  ['Just Listed — Skyline', '/template-assets/in/tower-story-blue.jpg'],
  ['Just Listed — Terracotta Price', '/template-assets/in/twilight-cover-landscape.jpg'],
  ['Just Listed — Front Porch', '/template-assets/us/warm-daytime-square.jpg'],
  ['Just Listed Story — Modern Poster', '/template-assets/us/sq-hero.jpg'],
  ['Just Listed — After Dark', '/template-assets/twilight-cover-landscape.jpg'],
  ['Just Listed — Brick Headline', '/template-assets/us/oh-hero.jpg'],
  ['Just Listed Flyer — Print Ready', '/template-assets/us/ml-hero.jpg'],
] as const;
const EXPECTED_THUMBNAILS = [...ALL_MARKET_THUMBNAILS, ...JUST_LISTED_THUMBNAILS] as const;

const EXPECTED_ELEMENT_SOURCES = [
  ['Premium Listing — Story', 'ps-hero', '/template-assets/us/ps-hero.jpg'],
  ['Premium Listing — Story', 'ps-logo', '/template-assets/logo-placeholder.svg'],
  ['Luxury Home Showcase', 'sq-hero', '/template-assets/us/sq-hero.jpg'],
  ['Luxury Home Showcase', 'sq-logo', '/template-assets/logo-placeholder.svg'],
  ['Luxury Home Showcase', 'sq-photo', '/template-assets/agent-3.jpg'],
  ['Open House Flyer — Print Ready', 'oh-hero', '/template-assets/us/oh-hero.jpg'],
  ['Open House Flyer — Print Ready', 'oh-logo', '/template-assets/logo-placeholder.svg'],
  ['Open House Flyer — Print Ready', 'oh-photo', '/template-assets/agent-1.jpg'],
  ['Market Report — Email Header', 'mr-logo', '/template-assets/logo-placeholder.svg'],
  ['MLS Listing Sheet', 'ml-logo', '/template-assets/logo-placeholder.svg'],
  ['MLS Listing Sheet', 'ml-hero', '/template-assets/us/ml-hero.jpg'],
  ['MLS Listing Sheet', 'ml-gallery', '/template-assets/ml-gallery.jpg'],
  ['MLS Listing Sheet', 'ml-photo', '/template-assets/agent-2.jpg'],
  ['WhatsApp Listing Post', 'wp-hero', '/template-assets/us/warm-daytime-square.jpg'],
  ['WhatsApp Listing Post', 'wp-logo', '/template-assets/logo-placeholder.svg'],
  ['WhatsApp Listing Status', 'ws-hero', '/template-assets/us/ps-hero.jpg'],
  ['WhatsApp Listing Status', 'ws-logo', '/template-assets/logo-placeholder.svg'],
  ['India Tower Story', 'its-hero', '/template-assets/in/tower-story-dusk.jpg'],
  ['India Tower Story', 'its-logo', '/template-assets/logo-placeholder.svg'],
  ['Luxury Home Showcase — Portrait Post', 'p45-sq-hero', '/template-assets/us/sq-hero.jpg'],
  ['Luxury Home Showcase — Portrait Post', 'p45-sq-logo', '/template-assets/logo-placeholder.svg'],
  ['Luxury Home Showcase — Portrait Post', 'p45-sq-photo', '/template-assets/agent-3.jpg'],
  ['WhatsApp Listing — Portrait Post', 'p45-wp-hero', '/template-assets/us/warm-daytime-square.jpg'],
  ['WhatsApp Listing — Portrait Post', 'p45-wp-logo', '/template-assets/logo-placeholder.svg'],
  ['Luxury Rental Showcase', 'r45-sq-hero', '/template-assets/us/sq-hero.jpg'],
  ['Luxury Rental Showcase', 'r45-sq-logo', '/template-assets/logo-placeholder.svg'],
  ['Luxury Rental Showcase', 'r45-sq-photo', '/template-assets/agent-3.jpg'],
  ['WhatsApp Rental — Portrait Post', 'r45-wp-hero', '/template-assets/us/warm-daytime-square.jpg'],
  ['WhatsApp Rental — Portrait Post', 'r45-wp-logo', '/template-assets/logo-placeholder.svg'],
] as const;

type TemplateWithPhotoSets = StarterCanvasTemplate & {
  photoSets?: Partial<Record<PhotoSetId, Record<string, string>>>;
};

function templateWith(
  elements: Array<Record<string, unknown>>,
  image = '/template-assets/thumbnail.jpg',
  name = 'Validator fixture',
): TemplateWithPhotoSets {
  const tpl: TemplateWithPhotoSets = {
    ...PREMIUM_CANVAS_TEMPLATES[0],
    name,
    image,
    canvasData: { ...PREMIUM_CANVAS_TEMPLATES[0].canvasData, elements },
  };
  // Temporary asset roots contain only each test's own files, not shipped sets.
  delete tpl.photoSets;
  return tpl;
}

describe('US-TPL-001 validator', () => {
  let assetRoot: string;

  beforeEach(() => {
    assetRoot = mkdtempSync(path.join(tmpdir(), 'seed-template-images-'));
    writeFileSync(path.join(assetRoot, 'thumbnail.jpg'), 'thumbnail fixture');
  });

  afterEach(() => {
    rmSync(assetRoot, { recursive: true, force: true });
  });

  it('TC-TPL-001-01 reports the exact SVG hero problem', () => {
    const src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"/>';
    const tpl = templateWith([{ id: 'x-hero', type: 'image', src }]);

    expect(validateTemplateImages([tpl], assetRoot)).toEqual([
      { template: 'Validator fixture', elementId: 'x-hero', src, reason: 'svg-data-url' },
    ]);
  });

  it('TC-TPL-001-02 reports the exact missing-file hero problem', () => {
    const src = '/template-assets/us/nope.jpg';
    const tpl = templateWith([{ id: 'x-hero', type: 'image', src }]);

    expect(validateTemplateImages([tpl], assetRoot)).toEqual([
      { template: 'Validator fixture', elementId: 'x-hero', src, reason: 'missing-file' },
    ]);
  });

  it('reports a directory src as missing-file', () => {
    mkdirSync(path.join(assetRoot, 'us'));
    const src = '/template-assets/us/';
    const tpl = templateWith([{ id: 'x-hero', type: 'image', src }]);

    expect(validateTemplateImages([tpl], assetRoot)).toEqual([
      { template: 'Validator fixture', elementId: 'x-hero', src, reason: 'missing-file' },
    ]);
  });

  it.each(['https://example.com/hero.jpg', '/template-assets/../secret.jpg'])(
    'reports outside-template-assets for %s',
    (src) => {
      const tpl = templateWith([{ id: 'x-hero', type: 'image', src }]);

      expect(validateTemplateImages([tpl], assetRoot)).toEqual([
        { template: 'Validator fixture', elementId: 'x-hero', src, reason: 'outside-template-assets' },
      ]);
    },
  );

  it('reports an SVG data-URL image as the thumbnail problem', () => {
    const src = 'data:image/svg+xml;utf8,<svg/>';

    expect(validateTemplateImages([templateWith([], src)], assetRoot)).toEqual([
      { template: 'Validator fixture', elementId: 'thumbnail', src, reason: 'svg-data-url' },
    ]);
  });

  it('allows an existing logo-placeholder.svg file', () => {
    writeFileSync(path.join(assetRoot, 'logo-placeholder.svg'), '<svg/>');
    const tpl = templateWith([
      { id: 'x-logo', type: 'image', src: '/template-assets/logo-placeholder.svg' },
    ]);

    expect(validateTemplateImages([tpl], assetRoot)).toEqual([]);
  });

  it('still requires the allowed logo placeholder file to exist', () => {
    const src = '/template-assets/logo-placeholder.svg';
    const tpl = templateWith([{ id: 'x-logo', type: 'image', src }]);

    expect(validateTemplateImages([tpl], assetRoot)).toEqual([
      { template: 'Validator fixture', elementId: 'x-logo', src, reason: 'missing-file' },
    ]);
  });

  it('reports problems in template order, thumbnail first, then element order', () => {
    const templates = [
      templateWith([
        { id: 'first-hero', type: 'image', src: '/template-assets/missing-hero.jpg' },
        { id: 'first-logo', type: 'image', src: 'data:image/svg+xml;utf8,<svg/>' },
      ], '/template-assets/missing-thumbnail.jpg', 'First template'),
      templateWith([
        { id: 'second-hero', type: 'image', src: 'https://example.com/hero.jpg' },
      ], '/template-assets/thumbnail.jpg', 'Second template'),
    ];

    expect(validateTemplateImages(templates, assetRoot)).toEqual([
      {
        template: 'First template', elementId: 'thumbnail',
        src: '/template-assets/missing-thumbnail.jpg', reason: 'missing-file',
      },
      {
        template: 'First template', elementId: 'first-hero',
        src: '/template-assets/missing-hero.jpg', reason: 'missing-file',
      },
      {
        template: 'First template', elementId: 'first-logo',
        src: 'data:image/svg+xml;utf8,<svg/>', reason: 'svg-data-url',
      },
      {
        template: 'Second template', elementId: 'second-hero',
        src: 'https://example.com/hero.jpg', reason: 'outside-template-assets',
      },
    ]);
  });

  it('ignores src fields on elements whose type is not image', () => {
    const tpl = templateWith([{ id: 'x-text', type: 'text', src: 'https://example.com/text' }]);

    expect(validateTemplateImages([tpl], assetRoot)).toEqual([]);
  });
});

describe('US-TPL-001 shipped template images', () => {
  it('TC-TPL-001-03 validates all shipped templates against real assets', () => {
    const assetRoot = path.resolve(__dirname, '../../../client/public/template-assets');

    expect(validateTemplateImages(PREMIUM_CANVAS_TEMPLATES, assetRoot)).toEqual([]);
  });

  it('AC1/AC2 ships exactly the curated templates, including portrait, rental and Just Listed designs', () => {
    expect(PREMIUM_CANVAS_TEMPLATES.map((tpl) => tpl.name)).toEqual(
      EXPECTED_THUMBNAILS.map(([name]) => name),
    );
  });

  it.each(EXPECTED_THUMBNAILS)('AC1/AC2 %s has thumbnail %s', (name, thumbnail) => {
    const tpl = PREMIUM_CANVAS_TEMPLATES.find((candidate) => candidate.name === name)!;

    expect(tpl.image).toBe(thumbnail);
  });

  it.each(EXPECTED_ELEMENT_SOURCES)('AC1 %s element %s has src %s', (name, id, src) => {
    const tpl = PREMIUM_CANVAS_TEMPLATES.find((candidate) => candidate.name === name)!;
    const element = tpl.canvasData.elements.find((candidate) => candidate.id === id);

    expect(element).toEqual(expect.objectContaining({ id, type: 'image', src }));
  });

  it.each(EXPECTED_THUMBNAILS)('AC4 %s projects identical image fields twice', (name) => {
    const tpl = PREMIUM_CANVAS_TEMPLATES.find((candidate) => candidate.name === name)!;
    const first = templateImageFields(tpl);
    const second = templateImageFields(tpl);

    expect(first).toEqual({ imageUrl: tpl.image, thumbnail: tpl.image });
    expect(second).toEqual(first);
    expect(first.imageUrl).toBe(first.thumbnail);
  });
});

describe('US-TPL-004 exact shipped regional photo sets', () => {
  // Read metadata directly from the named seed entry. The optional intersection
  // lets these contracts run RED before the data module adds its metadata types.
  const templateNamed = (name: string) => PREMIUM_CANVAS_TEMPLATES.find(
    (tpl) => tpl.name === name,
  ) as StarterCanvasTemplate & {
    markets?: MarketId[];
    photoSets?: Partial<Record<PhotoSetId, Record<string, string>>>;
  };

  // Exact objects pin every source and exclude shared agent/logo keys from each
  // set. Existing US-TPL-001 assertions above also pin the current image slots
  // and thumbnails independently of this new metadata.
  it('AC1 Premium Listing — Story has exactly the five thumbnail/ps-hero sets', () => {
    expect(templateNamed('Premium Listing — Story').photoSets).toEqual({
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
    });
  });

  it('AC1 Luxury Home Showcase has exactly the five thumbnail/sq-hero sets', () => {
    expect(templateNamed('Luxury Home Showcase').photoSets).toEqual({
      us: {
        thumbnail: '/template-assets/us/sq-hero.jpg',
        'sq-hero': '/template-assets/us/sq-hero.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/warm-daytime-square.jpg',
        'sq-hero': '/template-assets/in/warm-daytime-square.jpg',
      },
      gb: {
        thumbnail: '/template-assets/gb/warm-daytime-square.jpg',
        'sq-hero': '/template-assets/gb/warm-daytime-square.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/warm-daytime-square.jpg',
        'sq-hero': '/template-assets/ae/warm-daytime-square.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/warm-daytime-square.jpg',
        'sq-hero': '/template-assets/eu/warm-daytime-square.jpg',
      },
    });
  });

  it('AC1 Open House Flyer — Print Ready has exactly the five thumbnail/oh-hero sets', () => {
    expect(templateNamed('Open House Flyer — Print Ready').photoSets).toEqual({
      us: {
        thumbnail: '/template-assets/us/oh-hero.jpg',
        'oh-hero': '/template-assets/us/oh-hero.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/twilight-cover-landscape.jpg',
        'oh-hero': '/template-assets/in/twilight-cover-landscape.jpg',
      },
      gb: {
        thumbnail: '/template-assets/gb/twilight-cover-landscape.jpg',
        'oh-hero': '/template-assets/gb/twilight-cover-landscape.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/twilight-cover-landscape.jpg',
        'oh-hero': '/template-assets/ae/twilight-cover-landscape.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/twilight-cover-landscape.jpg',
        'oh-hero': '/template-assets/eu/twilight-cover-landscape.jpg',
      },
    });
  });

  it('AC1 MLS Listing Sheet pins all five hero/gallery sets including the shared US gallery path', () => {
    expect(templateNamed('MLS Listing Sheet').photoSets).toEqual({
      us: {
        thumbnail: '/template-assets/us/ml-hero.jpg',
        'ml-hero': '/template-assets/us/ml-hero.jpg',
        'ml-gallery': '/template-assets/ml-gallery.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/twilight-cover-landscape.jpg',
        'ml-hero': '/template-assets/in/twilight-cover-landscape.jpg',
        'ml-gallery': '/template-assets/in/bright-living-room.jpg',
      },
      gb: {
        thumbnail: '/template-assets/gb/twilight-cover-landscape.jpg',
        'ml-hero': '/template-assets/gb/twilight-cover-landscape.jpg',
        'ml-gallery': '/template-assets/gb/bright-living-room.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/twilight-cover-landscape.jpg',
        'ml-hero': '/template-assets/ae/twilight-cover-landscape.jpg',
        'ml-gallery': '/template-assets/ae/bright-living-room.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/twilight-cover-landscape.jpg',
        'ml-hero': '/template-assets/eu/twilight-cover-landscape.jpg',
        'ml-gallery': '/template-assets/eu/bright-living-room.jpg',
      },
    });
  });

  it('AC1 Market Report — Email Header has only its own professional-market-square thumbnail in each set', () => {
    expect(templateNamed('Market Report — Email Header').photoSets).toEqual({
      us: { thumbnail: '/template-assets/us/professional-market-square.jpg' },
      in: { thumbnail: '/template-assets/in/professional-market-square.jpg' },
      gb: { thumbnail: '/template-assets/gb/professional-market-square.jpg' },
      ae: { thumbnail: '/template-assets/ae/professional-market-square.jpg' },
      eu: { thumbnail: '/template-assets/eu/professional-market-square.jpg' },
    });
  });

  it.each(JUST_LISTED_THUMBNAILS)('US-TPL-012 %s belongs to one market and needs no photo set', (name) => {
    const { markets, photoSets, image } = templateNamed(name);
    expect(markets).toHaveLength(1);
    expect(['IN', 'US']).toContain(markets![0]);
    expect(photoSets).toBeUndefined();
    // Never another country's photo; files outside a country folder are shared.
    expect(image).not.toMatch(markets![0] === 'IN' ? /\/(us|gb|ae|eu)\// : /\/(in|gb|ae|eu)\//);
  });

  it.each(ALL_MARKET_THUMBNAILS)('AC1 %s is available in all six markets in the specified order', (name) => {
    expect(templateNamed(name).markets).toEqual(['IN', 'US', 'GB', 'CA', 'AE', 'EU']);
  });
});

describe('US-TPL-006 exact shipped WhatsApp photo sets', () => {
  const templateNamed = (name: string): StarterCanvasTemplate => {
    const template = PREMIUM_CANVAS_TEMPLATES.find((candidate) => candidate.name === name);
    expect(template, `shipped template ${name}`).toBeDefined();
    return template!;
  };

  it('AC3 Post has exactly the five thumbnail/wp-hero sets', () => {
    expect(templateNamed('WhatsApp Listing Post').photoSets).toEqual({
      us: {
        thumbnail: '/template-assets/us/warm-daytime-square.jpg',
        'wp-hero': '/template-assets/us/warm-daytime-square.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/warm-daytime-square.jpg',
        'wp-hero': '/template-assets/in/warm-daytime-square.jpg',
      },
      gb: {
        thumbnail: '/template-assets/gb/warm-daytime-square.jpg',
        'wp-hero': '/template-assets/gb/warm-daytime-square.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/warm-daytime-square.jpg',
        'wp-hero': '/template-assets/ae/warm-daytime-square.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/warm-daytime-square.jpg',
        'wp-hero': '/template-assets/eu/warm-daytime-square.jpg',
      },
    });
  });

  it('AC3 Status has exactly the five thumbnail/ws-hero sets', () => {
    expect(templateNamed('WhatsApp Listing Status').photoSets).toEqual({
      us: {
        thumbnail: '/template-assets/us/ps-hero.jpg',
        'ws-hero': '/template-assets/us/ps-hero.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/luxury-portrait-alt.jpg',
        'ws-hero': '/template-assets/in/luxury-portrait-alt.jpg',
      },
      gb: {
        thumbnail: '/template-assets/gb/luxury-portrait-alt.jpg',
        'ws-hero': '/template-assets/gb/luxury-portrait-alt.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/luxury-portrait-alt.jpg',
        'ws-hero': '/template-assets/ae/luxury-portrait-alt.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/luxury-portrait-alt.jpg',
        'ws-hero': '/template-assets/eu/luxury-portrait-alt.jpg',
      },
    });
  });

  it('AC3 resolves the shipped Status thumbnail and ws-hero for IN without mutating US defaults', () => {
    const template = templateNamed('WhatsApp Listing Status');
    // The seed writes image as thumbnail; the resolver consumes that API shape.
    const projected = { ...template, thumbnail: template.image };
    const before = structuredClone(projected);

    const resolved = resolveTemplateForMarket(projected, 'IN');

    expect(resolved.thumbnail).toBe('/template-assets/in/luxury-portrait-alt.jpg');
    expect(resolved.canvasData.elements.find((element) => element.id === 'ws-hero'))
      .toEqual(expect.objectContaining({
        id: 'ws-hero', type: 'image', src: '/template-assets/in/luxury-portrait-alt.jpg',
      }));
    expect(projected).toEqual(before);
    expect(projected.thumbnail).toBe('/template-assets/us/ps-hero.jpg');
    expect(template.image).toBe('/template-assets/us/ps-hero.jpg');
    expect(template.canvasData.elements.find((element) => element.id === 'ws-hero'))
      .toEqual(expect.objectContaining({
        id: 'ws-hero', type: 'image', src: '/template-assets/us/ps-hero.jpg',
      }));
  });
});

describe.each(['us', 'in', 'eu', 'gb', 'ae'] as const)('US-TPL-004 validator photoSets.%s', (set) => {
  let assetRoot: string;

  beforeEach(() => {
    assetRoot = mkdtempSync(path.join(tmpdir(), 'seed-photo-sets-'));
    writeFileSync(path.join(assetRoot, 'thumbnail.jpg'), 'thumbnail fixture');
  });

  afterEach(() => {
    rmSync(assetRoot, { recursive: true, force: true });
  });

  describe.each(['thumbnail', 'ps-hero'])('key %s', (key) => {
    // A bad value at this exact set/key must produce the same reason as a
    // canvas image, with the full metadata path as the reported element ID.
    it.each([
      ['svg-data-url', 'data:image/svg+xml;utf8,<svg/>'],
      ['missing-file', `/template-assets/${set}/missing.jpg`],
      ['outside-template-assets', 'https://example.com/photo.jpg'],
      ['outside-template-assets', '/template-assets/../secret.jpg'],
    ] as const)('reports %s for %s', (reason, src) => {
      const tpl = templateWith([]);
      tpl.photoSets = { [set]: { [key]: src } };

      expect(validateTemplateImages([tpl], assetRoot)).toEqual([
        { template: 'Validator fixture', elementId: `photoSets.${set}.${key}`, src, reason },
      ]);
    });
  });
});

describe('US-TPL-004 validator checks every photo-set entry', () => {
  it('reports a later IN hero and EU thumbnail even when earlier set/slot files exist', () => {
    const assetRoot = path.resolve(__dirname, '../../../client/public/template-assets');
    const tpl = templateWith([], '/template-assets/us/ps-hero.jpg');
    tpl.photoSets = {
      us: {
        thumbnail: '/template-assets/us/ps-hero.jpg',
        'ps-hero': '/template-assets/us/ps-hero.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/luxury-portrait-alt.jpg',
        'ps-hero': '/template-assets/in/missing.jpg',
      },
      eu: { thumbnail: '/template-assets/eu/missing.jpg' },
    };

    expect(validateTemplateImages([tpl], assetRoot)).toEqual([
      {
        template: 'Validator fixture', elementId: 'photoSets.in.ps-hero',
        src: '/template-assets/in/missing.jpg', reason: 'missing-file',
      },
      {
        template: 'Validator fixture', elementId: 'photoSets.eu.thumbnail',
        src: '/template-assets/eu/missing.jpg', reason: 'missing-file',
      },
    ]);
  });

  it('validates shipped image slots, thumbnails and all shipped photo sets with no problems', () => {
    const assetRoot = path.resolve(__dirname, '../../../client/public/template-assets');

    expect(validateTemplateImages(PREMIUM_CANVAS_TEMPLATES, assetRoot)).toEqual([]);
  });
});

describe('US-TPL-004 seed metadata wiring (static AST, seed never imported or executed)', () => {
  const seedPath = path.resolve(__dirname, '../../scripts/seed-premium-templates.ts');
  const source = ts.createSourceFile(seedPath, readFileSync(seedPath, 'utf8'), ts.ScriptTarget.Latest, true);
  const objectProperty = (node: ts.Node | undefined, key: string): ts.Expression | undefined => {
    if (!node || !ts.isObjectLiteralExpression(node)) return undefined;
    const property = node.properties.find((item) => ts.isPropertyAssignment(item)
      && (ts.isIdentifier(item.name) || ts.isStringLiteral(item.name)) && item.name.text === key);
    return property && ts.isPropertyAssignment(property) ? property.initializer : undefined;
  };

  it.each(['create', 'update'])('persists tpl.markets and tpl.photoSets inside the %s canvasDesign payload', (method) => {
    const designs: ts.Expression[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && node.expression.getText(source) === `prisma.infographic.${method}`) {
        const data = objectProperty(node.arguments[0], 'data');
        const design = objectProperty(objectProperty(data, 'propertyData'), 'canvasDesign');
        // The refresh writes canvasData; the later tag-backfill update does not.
        if (design && objectProperty(design, 'canvasData')) designs.push(design);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);

    expect(designs).toHaveLength(1);
    expect(objectProperty(designs[0], 'markets')?.getText(source)).toBe('tpl.markets');
    expect(objectProperty(designs[0], 'photoSets')?.getText(source)).toBe('tpl.photoSets');
  });

  it('validates shipped images first in main and exits 1 on problems before any database operation', () => {
    const main = source.statements.find((node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === 'main');
    const first = main?.body?.statements[0];
    const guard = main?.body?.statements[1];
    const declaration = first && ts.isVariableStatement(first) ? first.declarationList.declarations[0] : undefined;
    const validation = declaration?.initializer;

    expect(declaration?.name.getText(source)).toBe('imageProblems');
    expect(validation && ts.isCallExpression(validation) ? validation.expression.getText(source) : undefined)
      .toBe('validateTemplateImages');
    expect(validation && ts.isCallExpression(validation) ? validation.arguments.map(arg => arg.getText(source)) : [])
      .toEqual(['PREMIUM_CANVAS_TEMPLATES', "path.resolve(__dirname, '../../client/public/template-assets')"]);
    expect(guard && ts.isIfStatement(guard) ? guard.expression.getText(source) : undefined)
      .toBe('imageProblems.length > 0');
    const last = guard && ts.isIfStatement(guard) && ts.isBlock(guard.thenStatement)
      ? guard.thenStatement.statements[guard.thenStatement.statements.length - 1] : undefined;
    expect(last?.getText(source)).toBe('process.exit(1);');
    // The guard contains only diagnostic logging and exit; no DB operation can
    // precede it in main's first two statements. This is static evidence only.
    expect(guard && ts.isIfStatement(guard) ? guard.thenStatement.getText(source) : '')
      .toMatch(/^\{\s*for\s*\(const problem of imageProblems\)\s*\{\s*console\.error\([\s\S]*?\);\s*\}\s*process\.exit\(1\);\s*\}$/);
  });
});

// Contract: the shipped story resolves both its thumbnail and ps-hero to the
// exact owner-approved regional file; every declared regional slot is on disk.
describe('US-TPL-004 R5 owner-approved regional photos', () => {
  it.each([
    ['GB', 'gb', '/template-assets/gb/luxury-portrait-alt.jpg'],
    ['AE', 'ae', '/template-assets/ae/luxury-portrait-alt.jpg'],
  ] as const)('%s resolves the shipped story and all %s references exist', (market, set, src) => {
    const template = PREMIUM_CANVAS_TEMPLATES[0];
    const result = resolveTemplateForMarket({ ...template, thumbnail: template.image }, market);
    expect(result.thumbnail).toBe(src);
    expect(result.canvasData.elements.find((element) => element.id === 'ps-hero')?.src).toBe(src);
    // US-TPL-012: a template for one market carries no photo sets for the others.
    for (const shipped of PREMIUM_CANVAS_TEMPLATES.filter((tpl) => tpl.markets!.includes(market))) {
      for (const source of Object.values(shipped.photoSets![set]!)) {
        expect(statSync(path.resolve(__dirname, '../../../client/public', source.slice(1))).isFile(), source).toBe(true);
      }
    }
  });

  it.each(['GB', 'AE'] as const)('%s without its set falls back to US, then the original source', (market) => {
    const template = PREMIUM_CANVAS_TEMPLATES[0];
    const projected = { ...template, thumbnail: template.image, photoSets: { us: template.photoSets!.us } };
    const us = resolveTemplateForMarket(projected, market);
    expect(us.thumbnail).toBe('/template-assets/us/ps-hero.jpg');
    expect(us.canvasData.elements.find((element) => element.id === 'ps-hero')?.src).toBe('/template-assets/us/ps-hero.jpg');
    const original = resolveTemplateForMarket({ ...projected, thumbnail: '/original.jpg', photoSets: {},
      canvasData: { ...projected.canvasData, elements: [{ id: 'ps-hero', type: 'image', src: '/original-hero.jpg' }] } }, market);
    expect(original.thumbnail).toBe('/original.jpg');
    expect(original.canvasData.elements[0].src).toBe('/original-hero.jpg');
  });
});

// Contract: all canonical sets carry only thumbnail/hero keys, using the supplied
// dusk default and blue alternate, with no new photo-set or market identifiers.
describe('India Tower Story photo sets', () => {
  it('pins every photo-set source and validates the two supplied plates', () => {
    const template = PREMIUM_CANVAS_TEMPLATES.find(t => t.id === 'premium-in-tower-story')!;
    const dusk = '/template-assets/in/tower-story-dusk.jpg';
    const blue = '/template-assets/in/tower-story-blue.jpg';
    expect(template.photoSets).toEqual({
      us: { thumbnail: dusk, 'its-hero': dusk },
      in: { thumbnail: dusk, 'its-hero': dusk },
      gb: { thumbnail: blue, 'its-hero': blue },
      ae: { thumbnail: blue, 'its-hero': blue },
      eu: { thumbnail: blue, 'its-hero': blue },
    });
    expect(validateTemplateImages([template], path.resolve(__dirname, '../../../client/public/template-assets'))).toEqual([]);
  });
});
