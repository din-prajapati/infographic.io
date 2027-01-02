import { describe, expect, it } from 'vitest';
import { chatTitle } from '../chatTitle';

// Owner request 2027-01-02: every chat about one home had the same name, "<listing> story".
describe('US-EDIT-089 chat names come from the request', () => {
  const name = 'Sunrise Residency';
  it.each([
    ['An open house flyer for Sunrise Residency, Sunday 4 to 6 PM', 'Open house flyer, Sunday 4 to 6 PM · Sunrise Residency'],
    ['Can you please create a festive Diwali story for Sunrise Residency', 'Festive Diwali story · Sunrise Residency'],
    ["I'd like to make a post about the sea view and big balcony", 'Post about the sea view and big balcony · Sunrise Residency'],
    ['Use India Tower Story for Sunrise Residency', 'India Tower Story · Sunrise Residency'],
    ['दिवाली के लिए पोस्ट', 'दिवाली के लिए पोस्ट · Sunrise Residency'],
  ])('%s', (text, title) => expect(chatTitle(text, name, 'Any template')).toBe(title));
  it('tells requests that only name a kind of design apart by their template', () => {
    expect(chatTitle('A story for Sunrise Residency', name, 'India Tower Story')).toBe('Story · India Tower Story · Sunrise Residency');
    expect(chatTitle('A just listed post for Sunrise Residency', name, 'Skyline')).toBe('Just listed post · Skyline · Sunrise Residency');
    expect(chatTitle('A story for Sunrise Residency', name)).toBe('Story · Sunrise Residency');
  });
  it('leaves out stray letters and words the template name already says', () => {
    expect(chatTitle('sd', name, 'India Tower Story')).toBe('India Tower Story · Sunrise Residency');
    expect(chatTitle('An open house flyer for Sunrise Residency', name, 'Open House Flyer — Print Ready')).toBe('Open House Flyer — Print Ready · Sunrise Residency');
  });
  it('always gives a name the server accepts', () => {
    for (const text of ['', '   ', 'please', '...', 'x'.repeat(4000), 'A very long wish '.repeat(40)]) {
      for (const listing of [undefined, name, 'L'.repeat(200)]) {
        const title = chatTitle(text, listing, 'T'.repeat(120));
        expect(title.trim().length).toBeGreaterThan(0);
        expect(title.length).toBeLessThanOrEqual(80);
      }
    }
  });
});
