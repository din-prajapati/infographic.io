import { describe, expect, it } from 'vitest';
import { CREDIT_COSTS, creditsLabel, designsWorth } from '@shared/credits';
import { ASSISTANT_ACTION_IDS, ASSISTANT_CREDITS } from '@shared/assistant';

// US-EDIT-058 AC1 / AC3 — one credit cost table; Assistant credits derive from it.
describe('shared credit cost table', () => {
  // Contract change (US-PAY-127 AC3): make editable is 2 credits and each extra editable version 6.
  it('holds the proposed costs', () => {
    expect(CREDIT_COSTS).toEqual({
      'ai-design': 10, 'regenerate-design': 10, 'make-editable': 2, 'extra-editable': 6, 'background-image': 5,
      'photo-pixel-action': 5, 'listing-kit': 20, 'premium-design': 85,
    });
  });

  it('Assistant credits come from the table: the background costs a background image, everything else is free', () => {
    expect(ASSISTANT_CREDITS['generate-background']).toBe(CREDIT_COSTS['background-image']);
    for (const id of ASSISTANT_ACTION_IDS.filter(i => i !== 'generate-background')) expect(ASSISTANT_CREDITS[id]).toBe(0);
  });

  it('labels a cost as Free, 1 credit or N credits', () => {
    expect([0, -1, Number.NaN, undefined, 1, 5].map(creditsLabel)).toEqual(['Free', 'Free', 'Free', 'Free', '1 credit', '5 credits']);
  });

  it('reads a cost above two designs in designs: 85 is "about 8 designs\' worth"', () => {
    expect(designsWorth(CREDIT_COSTS['premium-design'])).toBe("about 8 designs' worth");
    expect(designsWorth(21)).toBe("about 2 designs' worth");
    expect([5, 10, 20, Number.NaN].map(designsWorth)).toEqual([null, null, null, null]);
  });
});
