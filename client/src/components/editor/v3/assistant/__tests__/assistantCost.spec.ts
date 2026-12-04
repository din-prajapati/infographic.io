// US-EDIT-008 AC1 / AC6 contract (module: ../assistantCost).
//  costLabelFor(actionId): string  - "Free" when ASSISTANT_CREDITS[id] === 0, "1 credit" when 1, "N credits" when N > 1.
//  detectTypedCost(text): { actionId: AssistantActionId | null; label: string }
//    paid wording (background/backdrop/diwali/festival/sunset/texture, any case) => actionId 'generate-background', label "5 credits"
//    otherwise => actionId null, label "Free".
//  No number is hard-coded: both read ASSISTANT_CREDITS at call time.
import { describe, expect, it, vi } from 'vitest';
import { ASSISTANT_ACTION_IDS, ASSISTANT_CREDITS } from '@shared/assistant';
import { costLabelFor, detectTypedCost } from '../assistantCost';

const mockCredits = vi.hoisted(() => ({ value: undefined as undefined | Record<string, number> }));
// D8: Generate a background ships off; these tests cover the enabled path.
vi.mock('../assistantFeatures', () => ({ GENERATE_BACKGROUND_ENABLED: true }));
vi.mock('@shared/assistant', async importOriginal => {
  const actual = await importOriginal<typeof import('@shared/assistant')>();
  return { ...actual, ASSISTANT_CREDITS: new Proxy(actual.ASSISTANT_CREDITS, { get: (t, k) => (mockCredits.value && k in mockCredits.value ? mockCredits.value[k as string] : (t as any)[k]) }) };
});

describe('costLabelFor (AC1)', () => {
  it.each(ASSISTANT_ACTION_IDS.map(id => [id]))('%s label follows ASSISTANT_CREDITS', id => {
    const credits = ASSISTANT_CREDITS[id];
    expect(costLabelFor(id)).toBe(credits === 0 ? 'Free' : credits === 1 ? '1 credit' : `${credits} credits`);
  });
  it('generate-background is "5 credits" (US-EDIT-058 credit table; was 1) and design-ideas is "Free"', () => {
    expect(costLabelFor('generate-background')).toBe('5 credits');
    expect(costLabelFor('design-ideas')).toBe('Free');
  });
  it('reads the table, not a constant: changing credits changes the label', () => {
    mockCredits.value = { 'generate-background': 2, 'design-ideas': 1 };
    try {
      expect(costLabelFor('generate-background')).toBe('2 credits');
      expect(costLabelFor('design-ideas')).toBe('1 credit');
      expect(detectTypedCost('a diwali backdrop').label).toBe('2 credits');
    } finally { mockCredits.value = undefined; }
  });
  it('negative: an unknown action id never yields a made-up price', () => {
    expect(() => costLabelFor('nope' as never)).not.toThrow();
    expect(costLabelFor('nope' as never)).not.toMatch(/\d/);
  });
});

describe('detectTypedCost (AC6)', () => {
  it.each(['background', 'backdrop'])('"%s" wording is paid generate-background', word => {
    expect(detectTypedCost(`make me a ${word} please`)).toMatchObject({ actionId: 'generate-background', label: '5 credits' });
    expect(detectTypedCost(word.toUpperCase())).toMatchObject({ actionId: 'generate-background', label: '5 credits' });
  });
  // Re-scoped 2026-12-02 (orchestrator, Codex round 2): theme words alone are free; only an explicit background/backdrop request is paid.
  it.each(['diwali', 'festival', 'sunset', 'texture'])('"%s" theme word alone is free', word => {
    expect(detectTypedCost(`make me a ${word} please`)).toEqual({ actionId: null, label: 'Free' });
    expect(detectTypedCost(word.toUpperCase())).toEqual({ actionId: null, label: 'Free' });
  });
  it('"a Diwali backdrop" is paid', () => {
    expect(detectTypedCost('a Diwali backdrop')).toMatchObject({ actionId: 'generate-background', label: '5 credits' });
  });
  it.each(['make the price bigger', 'three design ideas please', 'shorter headline', '', '   '])('"%s" is free', text => {
    expect(detectTypedCost(text)).toEqual({ actionId: null, label: 'Free' });
  });
});

// Codex review PR #106 (AC4/AC6): only text that clearly asks for a background/backdrop and does NOT ask for design ideas is paid.
describe('detectTypedCost: design-ideas wording is not paid (PR #106 review)', () => {
  it.each(['design ideas for a sunset', 'Design Ideas for a festival', 'give me design ideas with a diwali theme'])('"%s" is free', text => {
    expect(detectTypedCost(text)).toEqual({ actionId: null, label: 'Free' });
  });
  it.each(['a Diwali backdrop', 'generate a background', 'a sunset background', 'Generate a Background'])('"%s" stays paid', text => {
    expect(detectTypedCost(text)).toMatchObject({ actionId: 'generate-background', label: '5 credits' });
  });
});

// Codex round 2 (orchestrator, 2026-12-02)
describe('detectTypedCost: theme words are free, explicit background/backdrop is paid', () => {
  it.each(['Rewrite headline to Golden sunset', 'sunset', 'design ideas with a sunset background'])('"%s" is free', text => {
    expect(detectTypedCost(text)).toEqual({ actionId: null, label: 'Free' });
  });
  it.each(['a Diwali backdrop', 'generate a background'])('"%s" is paid', text => {
    expect(detectTypedCost(text)).toMatchObject({ actionId: 'generate-background', label: '5 credits' });
  });
});
