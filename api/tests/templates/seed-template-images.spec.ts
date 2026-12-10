import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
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
