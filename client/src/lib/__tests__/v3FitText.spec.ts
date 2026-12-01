import { describe, expect, it, vi } from 'vitest';
import type { TextElement } from '@/lib/canvasTypes';
import { fitTextToBox, FIT_TEXT_MIN_SIZE } from '@/lib/v3FitText';

// Expected exports of client/src/lib/v3FitText.ts (see report):
//   FIT_TEXT_MIN_SIZE = 8
//   fitTextToBox(element: TextElement, measure?: (el: TextElement) => number): FitTextResult
//     `measure` returns the laid-out text HEIGHT in px for the element AS GIVEN (its fontSize and width), using the
//     renderer's wrap/measure path; production default wires the canvasExport renderer (not exported today as a
//     height function - only wrapTextToWidth is). Tests inject a deterministic fake.
//   FitTextResult =
//     | { status: 'fitted';        fontSize: number }          // largest integer in [8, current-1] that fits
//     | { status: 'already-fits';  fontSize: number }          // fontSize === element.fontSize, nothing to preview
//     | { status: 'too-long';      fontSize: 8 }               // still overflows at 8px: preview 8 with a note
//     | { status: 'error' }                                    // cannot measure; no fontSize

const el = (over: Partial<TextElement> = {}): TextElement => ({
  id: 't1', type: 'text', x: 0, y: 0, width: 300, height: 100, rotation: 0, opacity: 1, locked: false, visible: true,
  content: 'Hello', fontFamily: 'Inter', fontSize: 40, fontWeight: 400, bold: false, italic: false, underline: false,
  strikethrough: false, color: '#000', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none',
  ...over,
} as unknown as TextElement);

/** Height grows linearly with font size: height = size * k. */
const linear = (k: number) => (e: TextElement) => e.fontSize * k;

describe('fitTextToBox', () => {
  // AC1 Contract: largest integer size s in [8,current] with measure(s) <= box height. linear k=3, box 100 -> floor(100/3)=33.
  it('returns the largest integer font size that fits', () => {
    const r = fitTextToBox(el({ fontSize: 40, height: 100 }), linear(3));
    expect(r).toEqual({ status: 'fitted', fontSize: 33 });
  });

  it('is exact at the boundary (measured height equals box height fits)', () => {
    // k=2.5, box 100 -> 40 fits exactly, so from 60 the answer is 40
    expect(fitTextToBox(el({ fontSize: 60, height: 100 }), linear(2.5))).toEqual({ status: 'fitted', fontSize: 40 });
  });

  it('one pixel larger would overflow (maximality)', () => {
    const measure = linear(3);
    const r: any = fitTextToBox(el({ fontSize: 80, height: 100 }), measure);
    expect(measure(el({ fontSize: r.fontSize }))).toBeLessThanOrEqual(100);
    expect(measure(el({ fontSize: r.fontSize + 1 }))).toBeGreaterThan(100);
  });

  // Contract: measurement happens at the element's current width/box, only fontSize varies.
  it('measures candidates with the element\'s own width and other properties', () => {
    const measure = vi.fn((e: TextElement) => e.fontSize * 3);
    fitTextToBox(el({ fontSize: 40, height: 100, width: 222, content: 'Price' }), measure);
    expect(measure).toHaveBeenCalled();
    for (const [arg] of measure.mock.calls) {
      expect(arg.width).toBe(222);
      expect(arg.content).toBe('Price');
      expect(Number.isInteger(arg.fontSize)).toBe(true);
      expect(arg.fontSize).toBeGreaterThanOrEqual(8);
      expect(arg.fontSize).toBeLessThanOrEqual(40);
    }
  });

  // Contract: stepwise (non-linear) measure, e.g. line wrapping jumps. Fits only at <=21 (heights jump).
  it('handles non-linear measures (wrapping steps)', () => {
    const stepped = (e: TextElement) => (e.fontSize <= 21 ? 90 : 400);
    expect(fitTextToBox(el({ fontSize: 48, height: 100 }), stepped)).toEqual({ status: 'fitted', fontSize: 21 });
  });

  it('does not mutate the element', () => {
    const e = el({ fontSize: 40 });
    fitTextToBox(e, linear(3));
    expect(e.fontSize).toBe(40);
  });

  // AC2 Contract: already fits -> current size, flagged, no change.
  it('reports already-fits with the current size', () => {
    expect(fitTextToBox(el({ fontSize: 30, height: 100 }), linear(3))).toEqual({ status: 'already-fits', fontSize: 30 });
  });
  it('treats exactly-equal height as already fitting', () => {
    expect(fitTextToBox(el({ fontSize: 20, height: 100 }), linear(5)).status).toBe('already-fits');
  });

  // AC3 Contract: never fits -> 8 with a flag.
  it('returns the 8px floor flagged too-long when even 8px overflows', () => {
    expect(FIT_TEXT_MIN_SIZE).toBe(8);
    expect(fitTextToBox(el({ fontSize: 40, height: 20 }), linear(3))).toEqual({ status: 'too-long', fontSize: 8 });
  });
  it('fits at exactly 8 when 8 is the largest that fits (not too-long)', () => {
    // k=12.5, box 100 -> 8*12.5 = 100 fits, 9*12.5 = 112.5 does not
    expect(fitTextToBox(el({ fontSize: 40, height: 100 }), linear(12.5))).toEqual({ status: 'fitted', fontSize: 8 });
  });

  // Contract: a current size at or below 8 that overflows can't shrink; never returns a size above current.
  it('never returns a size larger than the current one', () => {
    const r: any = fitTextToBox(el({ fontSize: 10, height: 100 }), linear(50));
    expect(r.fontSize === undefined || r.fontSize <= 10).toBe(true);
  });

  // AC6 Contract: unmeasurable -> error result, no fontSize, never throws.
  it('returns an error result when measure throws', () => {
    const r: any = fitTextToBox(el(), () => { throw new Error('font not loaded'); });
    expect(r.status).toBe('error');
    expect(r.fontSize).toBeUndefined();
  });
  it('returns an error result for a zero-width box without measuring', () => {
    const measure = vi.fn(() => 10);
    const r: any = fitTextToBox(el({ width: 0 }), measure);
    expect(r.status).toBe('error');
    expect(r.fontSize).toBeUndefined();
    expect(measure).not.toHaveBeenCalled();
  });
  it.each([[NaN], [Infinity], [-1]])('returns an error result when measure yields %s', (bad) => {
    expect((fitTextToBox(el(), () => bad as number) as any).status).toBe('error');
  });
  it('returns an error result for a non-finite or zero font size', () => {
    expect((fitTextToBox(el({ fontSize: 0 }), linear(1)) as any).status).toBe('error');
    expect((fitTextToBox(el({ fontSize: NaN as any }), linear(1)) as any).status).toBe('error');
  });

  // AC5 Contract: linked facts get the same treatment; content is never changed (result carries no content).
  it('works on a linked listing-fact element and returns only a size', () => {
    const linked = el({ slot: 'price', content: '₹ 1,20,00,000' } as any);
    const r: any = fitTextToBox(linked, linear(3));
    expect(r.status).toBe('fitted');
    expect(Object.keys(r).sort()).toEqual(['fontSize', 'status']);
  });
});
