// US-EDIT-088 AC1 — each tag once, without the template's own country.
import { describe, expect, it } from 'vitest';
import { displayTags, hasTag, tagKey } from '../templateTags';

describe('US-EDIT-088 template tags', () => {
  it('TC-EDIT-088-01 repeats in any case or spacing show once with the first spelling; the market tag is gone', () => {
    expect(displayTags(['Luxury', 'luxury', 'Real Estate', 'real-estate', ' LUXURY ', 'India', 'IN', 'Story'], 'IN')).toEqual(['Luxury', 'Real Estate', 'Story']);
    expect(displayTags(['United States', 'USA', 'Open House'], 'US')).toEqual(['Open House']);
    expect(displayTags(['WhatsApp Status', 'Whatsapp Status', 'India'], 'IN')).toEqual(['WhatsApp Status']);
    // A country that is not the template's own market stays.
    expect(displayTags(['India', 'Story'], 'US')).toEqual(['India', 'Story']);
    expect(displayTags(['India'], undefined)).toEqual(['India']);
    expect(displayTags(['', 3, null, 'Ok'], 'IN')).toEqual(['Ok']);
    expect(displayTags(undefined, 'IN')).toEqual([]);
  });
  it('a tag chip matches whatever the case or spacing', () => {
    expect(hasTag(['Real Estate'], 'real-estate')).toBe(true);
    expect(hasTag(['Luxury'], 'story')).toBe(false);
    expect(tagKey(' Open_House ')).toBe('open house');
  });
});
