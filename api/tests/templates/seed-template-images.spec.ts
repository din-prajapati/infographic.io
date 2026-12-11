import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { MarketId, PhotoSetId } from '../../../shared/locale';
import {
  PREMIUM_CANVAS_TEMPLATES,
  type StarterCanvasTemplate,
} from '../../scripts/data/premium-templates.data';
import {
  templateImageFields,
  validateTemplateImages,
} from '../../scripts/lib/template-images';

const EXPECTED_THUMBNAILS = [
  ['Premium Listing — Story', '/template-assets/us/ps-hero.jpg'],
  ['Luxury Home Showcase', '/template-assets/us/sq-hero.jpg'],
  ['Open House Flyer — Print Ready', '/template-assets/us/oh-hero.jpg'],
  ['Market Report — Email Header', '/template-assets/us/professional-market-square.jpg'],
  ['MLS Listing Sheet', '/template-assets/us/ml-hero.jpg'],
] as const;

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
] as const;

function templateWith(
  elements: Array<Record<string, unknown>>,
  image = '/template-assets/thumbnail.jpg',
  name = 'Validator fixture',
): StarterCanvasTemplate {
  return {
    ...PREMIUM_CANVAS_TEMPLATES[0],
    name,
    image,
    canvasData: { ...PREMIUM_CANVAS_TEMPLATES[0].canvasData, elements },
  };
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

  it('AC1/AC2 ships exactly the five curated templates', () => {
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
  it('AC1 Premium Listing — Story has exactly the three thumbnail/ps-hero sets', () => {
    expect(templateNamed('Premium Listing — Story').photoSets).toEqual({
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
    });
  });

  it('AC1 Luxury Home Showcase has exactly the three thumbnail/sq-hero sets', () => {
    expect(templateNamed('Luxury Home Showcase').photoSets).toEqual({
      us: {
        thumbnail: '/template-assets/us/sq-hero.jpg',
        'sq-hero': '/template-assets/us/sq-hero.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/warm-daytime-square.jpg',
        'sq-hero': '/template-assets/in/warm-daytime-square.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/warm-daytime-square.jpg',
        'sq-hero': '/template-assets/eu/warm-daytime-square.jpg',
      },
    });
  });

  it('AC1 Open House Flyer — Print Ready has exactly the three thumbnail/oh-hero sets', () => {
    expect(templateNamed('Open House Flyer — Print Ready').photoSets).toEqual({
      us: {
        thumbnail: '/template-assets/us/oh-hero.jpg',
        'oh-hero': '/template-assets/us/oh-hero.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/twilight-cover-landscape.jpg',
        'oh-hero': '/template-assets/in/twilight-cover-landscape.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/twilight-cover-landscape.jpg',
        'oh-hero': '/template-assets/eu/twilight-cover-landscape.jpg',
      },
    });
  });

  it('AC1 MLS Listing Sheet pins all three hero/gallery sets including the shared US gallery path', () => {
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
      eu: { thumbnail: '/template-assets/eu/professional-market-square.jpg' },
    });
  });

  it.each(EXPECTED_THUMBNAILS)('AC1 %s is available in all six markets in the specified order', (name) => {
    expect(templateNamed(name).markets).toEqual(['IN', 'US', 'GB', 'CA', 'AE', 'EU']);
  });
});
