import { describe, expect, it } from 'vitest';
import { isValidElementPatch } from '@/hooks/useV3ElementPreview';
import type { ImageElement } from '@/lib/canvasTypes';
import { brightenPatch, warmerPatch, focalPointToCrop } from '@/lib/v3PhotoAdjust';

// Expected exports of client/src/lib/v3PhotoAdjust.ts (see report):
//   brightenPatch(el: ImageElement): Partial<ImageElement>   -> { filters: {...el.filters, brightness: +18, saturation: +8} } clamped to [0,200]
//   warmerPatch(el: ImageElement):   Partial<ImageElement>   -> { colorOverlay: { color: warm hex, opacity: 0 < o <= 0.25 } }
//   focalPointToCrop(focal:{x,y} (0-1), image:{width,height} natural px, box:{width,height} element px)
//        -> {x,y,width,height} | null   (original-image pixel coords; null for an invalid focal point or degenerate sizes)
// Filter scale follows AdjustmentsPanel: percent, 100 = neutral, 0..200.

const el = (over: Partial<ImageElement> = {}): ImageElement => ({
  id: 'i1', type: 'image', x: 0, y: 0, width: 400, height: 300, rotation: 0, opacity: 1, locked: false, visible: true,
  src: 'https://x/y.jpg', cornerRadius: 0, flipHorizontal: false, flipVertical: false, colorOverlay: null,
  filters: { brightness: 100, contrast: 100, saturation: 100 },
  ...over,
} as unknown as ImageElement);

describe('brightenPatch', () => {
  it('skips curated SVG icons for both light corrections', () => {
    const icon = el({ icon: { id: 'house', color: '#000000', strokeWidth: 1, version: 1 } });
    expect(brightenPatch(icon)).toEqual({});
    expect(warmerPatch(icon)).toEqual({});
  });
  // AC1 Contract: brightness +18, saturation +8, contrast untouched; patch passes isValidElementPatch.
  it('adds 18 to brightness and 8 to saturation, leaving contrast', () => {
    const p = brightenPatch(el());
    expect(p.filters).toEqual({ brightness: 118, contrast: 100, saturation: 108 });
    expect(isValidElementPatch(p as any)).toBe(true);
  });
  it('is relative to the current filters', () => {
    expect(brightenPatch(el({ filters: { brightness: 110, contrast: 90, saturation: 95 } })).filters)
      .toEqual({ brightness: 128, contrast: 90, saturation: 103 });
  });
  it('clamps to the 0-200 range', () => {
    const p = brightenPatch(el({ filters: { brightness: 195, contrast: 100, saturation: 199 } }));
    expect(p.filters).toEqual({ brightness: 200, contrast: 100, saturation: 200 });
  });
  it('does not mutate the element', () => {
    const e = el(); brightenPatch(e);
    expect(e.filters).toEqual({ brightness: 100, contrast: 100, saturation: 100 });
  });
});

describe('warmerPatch', () => {
  // AC1 Contract: warm colorOverlay at low opacity; valid patch.
  it('sets a warm, low-opacity colour overlay', () => {
    const p = warmerPatch(el());
    expect(p.colorOverlay).toBeTruthy();
    const { color, opacity } = p.colorOverlay!;
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThanOrEqual(0.25);
    expect(color).toMatch(/^#[0-9a-fA-F]{6}$/);
    const [r, , b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    expect(r).toBeGreaterThan(b); // warm = red-leaning
    expect(isValidElementPatch(p as any)).toBe(true);
  });
  it('does not touch filters', () => {
    expect('filters' in warmerPatch(el())).toBe(false);
  });
});

describe('focalPointToCrop', () => {
  const img = { width: 2000, height: 1000 };
  // AC2 Contract: crop has the element aspect ratio, is centred on the focal point, and lies inside the image.
  it('centres focal (0.7,0.4) at the element aspect ratio', () => {
    const c = focalPointToCrop({ x: 0.7, y: 0.4 }, img, { width: 400, height: 300 })!;
    expect(c.width / c.height).toBeCloseTo(400 / 300, 3);
    expect(c.x + c.width / 2).toBeCloseTo(1400, 0);
    expect(c.y + c.height / 2).toBeCloseTo(400, 0);
    expect(c.x).toBeGreaterThanOrEqual(0);
    expect(c.y).toBeGreaterThanOrEqual(0);
    expect(c.x + c.width).toBeLessThanOrEqual(2000 + 1e-6);
    expect(c.y + c.height).toBeLessThanOrEqual(1000 + 1e-6);
  });
  it('uses the largest crop that fits (full height for a wide image into a 4:3 box)', () => {
    const c = focalPointToCrop({ x: 0.5, y: 0.5 }, img, { width: 400, height: 300 })!;
    expect(c.height).toBeCloseTo(1000, 0);
    expect(c.width).toBeCloseTo(1333.33, 0);
  });
  // Contract: near an edge the crop is shifted to stay inside, never extends past the image.
  it.each([[0, 0], [1, 1], [0.02, 0.97], [1, 0]])('stays inside the image for focal (%s,%s)', (x, y) => {
    const c = focalPointToCrop({ x, y }, img, { width: 400, height: 300 })!;
    expect(c.x).toBeGreaterThanOrEqual(0);
    expect(c.y).toBeGreaterThanOrEqual(0);
    expect(c.x + c.width).toBeLessThanOrEqual(2000 + 1e-6);
    expect(c.y + c.height).toBeLessThanOrEqual(1000 + 1e-6);
    expect(c.width / c.height).toBeCloseTo(400 / 300, 3);
  });
  it('handles a tall image into a wide box (full width, shifted vertically)', () => {
    const c = focalPointToCrop({ x: 0.5, y: 0.8 }, { width: 1000, height: 2000 }, { width: 400, height: 200 })!;
    expect(c.width).toBeCloseTo(1000, 0);
    expect(c.height).toBeCloseTo(500, 0);
    expect(c.y + c.height / 2).toBeCloseTo(1600, 0);
  });
  // Negative: invalid input -> null, never NaN.
  it.each([
    [{ x: 1.2, y: 0.5 }, img, { width: 400, height: 300 }],
    [{ x: -0.1, y: 0.5 }, img, { width: 400, height: 300 }],
    [{ x: NaN, y: 0.5 }, img, { width: 400, height: 300 }],
    [{ x: 0.5, y: 0.5 }, { width: 0, height: 1000 }, { width: 400, height: 300 }],
    [{ x: 0.5, y: 0.5 }, img, { width: 0, height: 300 }],
  ])('returns null for invalid input %#', (f, i, b) => {
    expect(focalPointToCrop(f as any, i as any, b as any)).toBeNull();
  });
});

// Opus review bug 1 Contract: never zoom extremely. Crop height >= 60% of the max crop height for the aspect
// (width correspondingly), inside the image, and continuous near the edge (focal 0 vs 0.001 within 5%).
describe('focalPointToCrop never zooms extremely', () => {
  const box = { width: 400, height: 300 };
  const maxH = (im: { width: number; height: number }) => Math.min(im.height, im.width / (box.width / box.height));
  const images = [{ width: 2000, height: 1000 }, { width: 1000, height: 2000 }];
  const focals: Array<[number, number]> = [[0.02, 0.97], [0, 0], [1, 1], [0.5, 0]];
  it.each(images.flatMap(im => focals.map(f => [im, f] as const)))('image %j focal %j keeps >=60% of max crop', (im, [x, y]) => {
    const c = focalPointToCrop({ x, y }, im, box)!;
    expect(c).not.toBeNull();
    expect(c.height).toBeGreaterThanOrEqual(0.6 * maxH(im) - 1e-6);
    expect(c.width).toBeGreaterThanOrEqual(0.6 * maxH(im) * (box.width / box.height) - 1e-6);
    expect(c.x).toBeGreaterThanOrEqual(-1e-6);
    expect(c.y).toBeGreaterThanOrEqual(-1e-6);
    expect(c.x + c.width).toBeLessThanOrEqual(im.width + 1e-6);
    expect(c.y + c.height).toBeLessThanOrEqual(im.height + 1e-6);
  });
  it.each(images)('is continuous: focal 0.0 vs 0.001 heights differ < 5% (%j)', im => {
    for (const [a, b] of [[{ x: 0, y: 0 }, { x: 0.001, y: 0.001 }], [{ x: 0, y: 0.5 }, { x: 0.001, y: 0.5 }], [{ x: 0.5, y: 0 }, { x: 0.5, y: 0.001 }]]) {
      const c0 = focalPointToCrop(a, im, box)!, c1 = focalPointToCrop(b, im, box)!;
      expect(Math.abs(c0.height - c1.height) / c0.height).toBeLessThan(0.05);
    }
  });
});
