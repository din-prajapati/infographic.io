import { beforeEach, describe, expect, it } from 'vitest';
import { CUSTOM_SIZE, formatDisplayName, searchFormats } from '@/lib/formatTaxonomy';
import { getRecentFormats, rememberFormat, setLastFormat } from '@/lib/storage';
import { buildV3EditorUrl, parseV3EditorParams, studioPath, V3_CANVAS_SIZE_LIMITS } from '@/lib/v3EditorUrl';

describe('Create a design (US-EDIT-092)', () => {
  beforeEach(() => localStorage.clear());
  it('searches every kind, with everyday words; all words must match', () => {
    const names = (query: string) => searchFormats(query).map(format => formatDisplayName(format.id));
    expect(names('story')).toEqual(['Listing Story', 'Instagram story', 'Facebook story']);
    expect(names('reel')).toEqual(['Instagram story', 'Instagram reel cover', 'Facebook story']);
    expect(names('instagram square')).toEqual(['Instagram post']);
    expect(names('FLYER')).toEqual(['Property Flyer', 'Flyer']);
    expect(names('zebra')).toEqual([]);
    expect(names('  ')).toEqual([]);
  });
  it('keeps the last four formats, newest first, starting from the one saved before', () => {
    setLastFormat('print-flyer');
    expect(getRecentFormats()).toEqual(['print-flyer']);
    for (const id of ['instagram-post', 'facebook-post', 'print-flyer', 'email-header-banner', 'whatsapp-post']) rememberFormat(id);
    expect(getRecentFormats()).toEqual(['whatsapp-post', 'email-header-banner', 'print-flyer', 'facebook-post']);
  });
  it('every size the popup accepts reaches the editor', () => {
    expect(V3_CANVAS_SIZE_LIMITS.max).toBeGreaterThanOrEqual(CUSTOM_SIZE.max);
    const url = buildV3EditorUrl({ canvasSize: { width: CUSTOM_SIZE.max, height: CUSTOM_SIZE.min } });
    expect(parseV3EditorParams(url.split('?')[1]).canvasSize).toEqual({ width: 10000, height: 100 });
  });
});

describe('the way back to Studio (US-EDIT-093)', () => {
  it('keeps the chat and the format, and ignores anything that is not one', () => {
    const url = buildV3EditorUrl({ canvasSize: { width: 1080, height: 1080 }, format: 'instagram-post', studio: 'c_12345678-abcd' });
    expect(parseV3EditorParams(url.split('?')[1])).toMatchObject({ format: 'instagram-post', studio: 'c_12345678-abcd' });
    expect(parseV3EditorParams('designId=c1&studio=new&format=instagram-post')).toMatchObject({ designId: 'c1', studio: 'new' });
    for (const bad of ['../listings', 'https://evil.test', 'short', 'a/b/c/d/e/f']) expect(parseV3EditorParams(`designId=c1&studio=${encodeURIComponent(bad)}`)).not.toHaveProperty('studio');
    expect(parseV3EditorParams('width=100&height=100&format=nope')).not.toHaveProperty('format');
    expect(studioPath('new')).toBe('/studio');
    expect(studioPath('c_12345678')).toBe('/studio/c/c_12345678');
  });
});
