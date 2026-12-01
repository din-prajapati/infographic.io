import type { ImageElement } from './canvasTypes';

const clampFilter = (value: number) => Math.max(0, Math.min(200, value));

/** Pure draft patches; the caller owns preview/Keep and its single undo step. */
export function brightenPatch(element: ImageElement): Partial<ImageElement> {
  if (element.icon) return {};
  return { filters: {
    ...element.filters,
    brightness: clampFilter(element.filters.brightness + 18),
    saturation: clampFilter(element.filters.saturation + 8),
  } };
}

export function warmerPatch(element: ImageElement): Partial<ImageElement> {
  if (element.icon) return {};
  return { colorOverlay: { color: '#FFAD66', opacity: 0.12 } };
}

interface Size { width: number; height: number }
interface FocalPoint { x: number; y: number }

/** Original-image pixels, at the current element aspect ratio; never changes the box. */
export function focalPointToCrop(focal: FocalPoint, image: Size, box: Size): ImageElement['crop'] | null {
  if (![focal.x, focal.y, image.width, image.height, box.width, box.height].every(Number.isFinite)
    || focal.x < 0 || focal.x > 1 || focal.y < 0 || focal.y > 1
    || image.width <= 0 || image.height <= 0 || box.width <= 0 || box.height <= 0) return null;
  const aspect = box.width / box.height;
  const maxHeight = Math.min(image.height, image.width / aspect);
  const cx = focal.x * image.width;
  const cy = focal.y * image.height;
  // Prefer exact centring. At a boundary, retain the largest crop and shift it inside.
  const centredHeight = Math.min(maxHeight, 2 * Math.min(cx, image.width - cx) / aspect,
    2 * Math.min(cy, image.height - cy));
  const height = centredHeight > 0 ? centredHeight : maxHeight;
  const width = height * aspect;
  if (![width, height].every(v => Number.isFinite(v) && v > 0)) return null;
  return {
    x: Math.max(0, Math.min(image.width - width, cx - width / 2)),
    y: Math.max(0, Math.min(image.height - height, cy - height / 2)),
    width, height,
  };
}
