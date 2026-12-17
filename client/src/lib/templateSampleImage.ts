/** Curated sample assets and legacy SVG placeholders are unfilled template images. */
export function isTemplateSampleImage(src: unknown): boolean {
  return typeof src === 'string' && (
    src.startsWith('data:image/svg') || src.startsWith('/template-assets/')
  );
}
