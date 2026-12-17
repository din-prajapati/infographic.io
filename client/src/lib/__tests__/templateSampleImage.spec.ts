import { describe, expect, it } from 'vitest';
import { isTemplateSampleImage } from '../templateSampleImage';

describe('isTemplateSampleImage', () => {
  it.each([
    ['data:image/svg+xml;utf8,<svg/>', true],
    ['/template-assets/agent-1.jpg', true],
    ['data:image/jpeg;base64,...', false],
    ['https://x/template-assets/a.jpg', false],
    ['/uploads/template-assets.jpg', false],
    ['', false],
    [undefined, false],
    [null, false],
    [42, false],
  ])('classifies %j as template sample = %s', (src, expected) => {
    expect(isTemplateSampleImage(src)).toBe(expected);
  });
});
