import type { TextElement } from './canvasTypes';
import { measureTextElementHeight } from './canvasExport';

export const FIT_TEXT_MIN_SIZE = 8;

export type FitTextResult =
  | { status: 'fitted'; fontSize: number }
  | { status: 'already-fits'; fontSize: number }
  | { status: 'too-long'; fontSize: typeof FIT_TEXT_MIN_SIZE }
  | { status: 'error' };

export function fitTextToBox(
  element: TextElement,
  measure: (element: TextElement) => number = measureTextElementHeight,
): FitTextResult {
  if (!Number.isFinite(element.width) || element.width <= 0 ||
      !Number.isFinite(element.height) || element.height < 0 ||
      !Number.isFinite(element.fontSize) || element.fontSize <= 0 ||
      !Number.isFinite(element.lineHeight) || element.lineHeight <= 0) {
    return { status: 'error' };
  }

  try {
    const fits = (fontSize: number): boolean => {
      const height = measure({ ...element, fontSize });
      if (!Number.isFinite(height) || height < 0) throw new Error('Invalid measured text height');
      return height <= element.height;
    };
    if (fits(element.fontSize)) return { status: 'already-fits', fontSize: element.fontSize };
    // An overflowing size below the floor cannot shrink without breaking the range.
    if (element.fontSize < FIT_TEXT_MIN_SIZE) return { status: 'error' };
    if (!fits(FIT_TEXT_MIN_SIZE)) return { status: 'too-long', fontSize: FIT_TEXT_MIN_SIZE };

    let low = FIT_TEXT_MIN_SIZE;
    let high = Math.ceil(element.fontSize) - 1;
    while (low < high) {
      const candidate = low + Math.ceil((high - low) / 2);
      if (fits(candidate)) low = candidate;
      else high = candidate - 1;
    }
    return { status: 'fitted', fontSize: low };
  } catch {
    return { status: 'error' };
  }
}
