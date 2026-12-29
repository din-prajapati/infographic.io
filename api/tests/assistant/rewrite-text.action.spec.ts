// US-AI-015 T1 — rewrite-text action (TC-04, TC-11, TC-12; AC2, AC3, AC7, AC10, AC11).
//
// Result shape the implementation must emit (one `result` event, actionId 'rewrite-text'):
//   { kind: 'element-patches', variants: [{ name: string, patches: [{ id: <targetId>, patch: { content: string } }] }, x3] }
// Model contract: ONE AssistantLlmService.streamText call whose concatenated output is a JSON array of 3 strings.
// Args contract: { targetId?, instruction?, tone? } where tone ∈ shorter | premium | warmer | translate:<lang>
//   (lang ∈ हिन्दी | मराठी | ગુજરાતી | Hinglish); no tone => free prompt from `instruction`.
// LLM wiring: the handler may use `input.llm` or construct `new AssistantLlmService()`; both are the same mock here.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AssistantEvent } from '@shared/assistant';

const h = vi.hoisted(() => {
  const streamText = vi.fn();
  const db = { infographic: { findFirst: vi.fn(), findUnique: vi.fn() } };
  return { streamText, db };
});
vi.mock('../../src/database/prisma.client', () => ({ prisma: h.db }));
vi.mock('../../src/modules/assistant/assistant-llm.service', () => ({
  PROMPT_BUDGET_CHARS: 8000,
  AssistantLlmService: class { streamText = h.streamText; route = vi.fn(); },
}));

import { rewriteTextAction } from '../../src/modules/assistant/actions/rewrite-text.action';

const ORIGINAL = 'Spacious 3 BHK home near the park';
const user = { id: 'u1', organizationId: 'org1', planTier: 'free' };
const llm = () => ({ streamText: h.streamText, route: vi.fn() });

const chunks = (text: string) => (async function* () { for (let i = 0; i < text.length; i += 7) yield text.slice(i, i + 7); })();
const modelReturns = (variants: unknown) => h.streamText.mockImplementation(() => chunks(JSON.stringify(variants)));

async function run(args: unknown, selection: object[], design: { id: string } | undefined = { id: 'd1' }) {
  const events: AssistantEvent[] = [];
  let thrown: unknown;
  try {
    for await (const e of rewriteTextAction({
      args, user, signal: new AbortController().signal,
      context: { surface: 'quick-edit', selection, ...(design ? { design } : {}) } as never,
      llm: llm(),
    } as never)) events.push(e);
  } catch (err) { thrown = err; }
  return { events, thrown, results: events.filter(e => e.type === 'result') as Extract<AssistantEvent, { type: 'result' }>[] };
}
const free = { id: 't1', type: 'text', text: ORIGINAL };
const storedDesign = (canvasData: unknown) => {
  const row = { id: 'd1', canvasData };
  h.db.infographic.findFirst.mockResolvedValue(row);
  h.db.infographic.findUnique.mockResolvedValue(row);
};

beforeEach(() => {
  h.streamText.mockReset();
  h.db.infographic.findFirst.mockReset();
  h.db.infographic.findUnique.mockReset();
  storedDesign({ elements: [{ id: 't1', type: 'text', content: ORIGINAL }] });
  modelReturns(['One', 'Two', 'Three']);
});

// AC2 Contract:
//   Expected: exactly 3 variants, each patching only the target's `content`
//   Location: the single `result` event's data
//   Condition: free text target, any of shorter/premium/warmer
describe('AC2 free text wording modes', () => {
  for (const tone of ['shorter', 'premium', 'warmer']) {
    it(`${tone}: returns 3 element-patch variants for the target, one model call`, async () => {
      modelReturns([`${tone} A`, `${tone} B`, `${tone} C`]);
      const { results, thrown } = await run({ targetId: 't1', tone }, [free]);
      expect(thrown).toBeUndefined();
      expect(results).toHaveLength(1);
      expect(results[0].actionId).toBe('rewrite-text');
      const data = results[0].data as { kind: string; variants: { name: string; patches: { id: string; patch: Record<string, unknown> }[] }[] };
      expect(data.kind).toBe('element-patches');
      expect(data.variants).toHaveLength(3);
      expect(data.variants.map(v => v.patches)).toEqual([
        [{ id: 't1', patch: { content: `${tone} A` } }],
        [{ id: 't1', patch: { content: `${tone} B` } }],
        [{ id: 't1', patch: { content: `${tone} C` } }],
      ]);
      expect(data.variants.every(v => typeof v.name === 'string' && v.name.length > 0)).toBe(true);
      expect(h.streamText).toHaveBeenCalledTimes(1);
      expect(h.streamText.mock.calls[0][0]).toContain(ORIGINAL);
    });
  }

  it('the prompt differs per mode (shorter vs warmer are not the same request)', async () => {
    await run({ targetId: 't1', tone: 'shorter' }, [free]);
    await run({ targetId: 't1', tone: 'warmer' }, [free]);
    expect(h.streamText.mock.calls[0][0]).not.toBe(h.streamText.mock.calls[1][0]);
  });

  it('free prompt: the typed instruction reaches the model and yields 3 variants', async () => {
    const { results } = await run({ targetId: 't1', instruction: 'mention the rooftop terrace' }, [free]);
    expect(results).toHaveLength(1);
    expect((results[0].data as { variants: unknown[] }).variants).toHaveLength(3);
    expect(h.streamText.mock.calls[0][0]).toContain('mention the rooftop terrace');
  });

  it('uses the single selected element when targetId is omitted', async () => {
    const { results } = await run({ tone: 'shorter' }, [free]);
    expect((results[0].data as { variants: { patches: { id: string }[] }[] }).variants[0].patches[0].id).toBe('t1');
  });
});

// AC2 translate Contract:
//   Expected: translate:<lang> for the 4 supported languages => 3 variants, lang named in the prompt
//   Condition: free text target
describe('AC2 language modes', () => {
  for (const lang of ['हिन्दी', 'मराठी', 'ગુજરાતી', 'Hinglish']) {
    it(`translate:${lang} returns 3 variants and asks the model for that language`, async () => {
      const { results } = await run({ targetId: 't1', tone: `translate:${lang}` }, [free]);
      expect(results).toHaveLength(1);
      expect((results[0].data as { variants: unknown[] }).variants).toHaveLength(3);
      expect(h.streamText.mock.calls[0][0]).toContain(lang);
    });
  }

  // Found in manual TC-06 (2026-12-02): "Translate it into हिन्दी" came back romanized ("Do bar click karke edit
  // karein"). The prompt must name the language in English AND its script, and forbid Latin letters.
  for (const [lang, name, script] of [['हिन्दी', 'Hindi', 'Devanagari'], ['मराठी', 'Marathi', 'Devanagari'], ['ગુજરાતી', 'Gujarati', 'Gujarati script']] as const) {
    it(`translate:${lang} asks for ${name} written in ${script}, not Latin letters`, async () => {
      await run({ targetId: 't1', tone: `translate:${lang}` }, [free]);
      const prompt = String(h.streamText.mock.calls[0][0]);
      expect(prompt).toContain(name);
      expect(prompt).toContain(script);
      expect(prompt).toMatch(/not .*Latin|no Latin/i);
    });
  }
  it('translate:Hinglish still asks for Hindi in Latin letters', async () => {
    await run({ targetId: 't1', tone: 'translate:Hinglish' }, [free]);
    expect(String(h.streamText.mock.calls[0][0])).toMatch(/Latin letters/);
  });

  it('negative: an unsupported language is refused as unsupported, no model call, no result', async () => {
    const { events, results } = await run({ targetId: 't1', tone: 'translate:Klingon' }, [free]);
    expect(results).toHaveLength(0);
    expect(events.find(e => e.type === 'error')).toMatchObject({ type: 'error', code: 'unsupported' });
    expect(h.streamText).not.toHaveBeenCalled();
  });

  it('negative: translate with no language is unsupported', async () => {
    const { events, results } = await run({ targetId: 't1', tone: 'translate:' }, [free]);
    expect(results).toHaveLength(0);
    expect(events.find(e => e.type === 'error')).toMatchObject({ code: 'unsupported' });
    expect(h.streamText).not.toHaveBeenCalled();
  });
});

// AC11 / TC-12 Contract:
//   Expected: Listing refusal (text event mentioning Listing), NO model call, NO result
//   Location: handler output + streamText mock
//   Condition: body selection says the target is FREE (slot omitted) but the STORED design binds it
describe('AC11 slot resolved from the stored design, not the client', () => {
  const expectRefused = (events: AssistantEvent[], results: unknown[]) => {
    expect(results).toHaveLength(0);
    expect(events.some(e => e.type === 'text' && /listing/i.test(e.text))).toBe(true);
    expect(h.streamText).not.toHaveBeenCalled();
  };

  it('stored v3Listing.bindings binds the target to property.price => refused', async () => {
    storedDesign({
      elements: [{ id: 't1', type: 'text', content: '₹1.45 Cr' }],
      v3Listing: { bindings: { t1: { slot: 'property.price' } }, appliedBindings: { t1: { slot: 'property.price' } } },
    });
    const { events, results } = await run({ targetId: 't1', tone: 'shorter' }, [{ id: 't1', type: 'text', text: '₹1.45 Cr' }]);
    expectRefused(events, results);
  });

  it('stored element.slot binds the target to agent.phone => refused, even with a direct instruction', async () => {
    storedDesign({ elements: [{ id: 't1', type: 'text', content: '98765 43210', slot: 'agent.phone' }] });
    const { events, results } = await run({ targetId: 't1', instruction: 'make it friendlier' }, [free]);
    expectRefused(events, results);
  });

  it('single selected element (no targetId) that is stored-bound => refused', async () => {
    storedDesign({ elements: [{ id: 't1', type: 'text', content: 'x', slot: 'property.address' }] });
    const { events, results } = await run({ tone: 'warmer' }, [free]);
    expectRefused(events, results);
  });

  it('the design is loaded by context.design.id', async () => {
    await run({ targetId: 't1', tone: 'shorter' }, [free], { id: 'design-xyz' });
    const calls = [...h.db.infographic.findFirst.mock.calls, ...h.db.infographic.findUnique.mock.calls];
    expect(calls.length).toBeGreaterThan(0);
    expect(JSON.stringify(calls[0][0])).toContain('design-xyz');
  });

  it('negative: a target that is free in the stored design still runs', async () => {
    const { results } = await run({ targetId: 't1', tone: 'shorter' }, [free]);
    expect(results).toHaveLength(1);
    expect(h.streamText).toHaveBeenCalledTimes(1);
  });
});

// Owner decision 2026-12-29 Contract:
//   Expected: a stored-linked target runs ONE model call only with listingChange 'confirmed'; the result carries
//   listingSlot = the stored slot and the prompt names it a listing field; 'declined' or absent stays refused.
//   Location: result event data + streamText mock
describe('confirmed listing-field rewrite', () => {
  const priceDesign = () => storedDesign({
    elements: [{ id: 't1', type: 'text', content: '₹1.45 Cr' }],
    v3Listing: { bindings: { t1: { slot: 'property.price' } }, appliedBindings: { t1: { slot: 'property.price' } } },
  });

  it('confirmed: one model call, 3 variants, listingSlot property.price', async () => {
    priceDesign();
    const { results } = await run({ targetId: 't1', instruction: 'make the price 1.1 Cr', listingChange: 'confirmed' }, [{ id: 't1', type: 'text', text: '₹1.45 Cr' }]);
    expect(h.streamText).toHaveBeenCalledTimes(1);
    expect(String(h.streamText.mock.calls[0][0])).toMatch(/listing field and the user agreed/);
    expect((results[0].data as any).listingSlot).toBe('property.price');
    expect((results[0].data as any).variants).toHaveLength(3);
  });

  it('confirmed on an element-slot target reports that slot', async () => {
    storedDesign({ elements: [{ id: 't1', type: 'text', content: 'Lake-view living', slot: 'property.headline' }] });
    const { results } = await run({ targetId: 't1', tone: 'premium', listingChange: 'confirmed' }, [free]);
    expect((results[0].data as any).listingSlot).toBe('property.headline');
  });

  it.each([['declined'], [undefined]])('listingChange %s on a linked target is still refused, no model call', async listingChange => {
    priceDesign();
    const { events, results } = await run({ targetId: 't1', tone: 'shorter', ...(listingChange ? { listingChange } : {}) }, [{ id: 't1', type: 'text', text: '₹1.45 Cr' }]);
    expect(results).toHaveLength(0);
    expect(events.some(e => e.type === 'text' && /listing/i.test(e.text))).toBe(true);
    expect(h.streamText).not.toHaveBeenCalled();
  });

  it('negative: a free target never reports listingSlot, even with confirmed', async () => {
    const { results } = await run({ targetId: 't1', tone: 'shorter', listingChange: 'confirmed' }, [free]);
    expect((results[0].data as any).listingSlot).toBeUndefined();
    expect(String(h.streamText.mock.calls[0][0])).toMatch(/Do not add facts/);
  });
});

// Review gap 1 Contract: server uses stored FULL text; summary truncated at 500
describe('long text (>500 chars) uses the stored full text', () => {
  it('prompt contains the tail of the stored 800-char text; selection summary is truncated', async () => {
    const full = 'a'.repeat(792) + 'TAILMARK';
    storedDesign({ elements: [{ id: 't1', type: 'text', content: full }] });
    const summary = { id: 't1', type: 'text', text: full.slice(0, 500) };
    expect(summary.text).not.toContain('TAILMARK');
    const { results } = await run({ targetId: 't1', tone: 'shorter' }, [summary]);
    expect(results).toHaveLength(1);
    expect(h.streamText.mock.calls[0][0]).toContain('TAILMARK');
  });
});

// Review gap 2 Contract: binding under propertyData.canvasDesign.canvasData is honoured (AC11)
describe('AC11 binding under propertyData.canvasDesign.canvasData', () => {
  const nested = (cd: unknown) => {
    const row = { id: 'd1', canvasData: null, propertyData: { canvasDesign: { canvasData: cd } } };
    h.db.infographic.findFirst.mockResolvedValue(row);
    h.db.infographic.findUnique.mockResolvedValue(row);
  };
  const refused = (events: AssistantEvent[], results: unknown[]) => {
    expect(results).toHaveLength(0);
    expect(events.some(e => e.type === 'text' && /listing/i.test(e.text))).toBe(true);
    expect(h.streamText).not.toHaveBeenCalled();
  };
  it('elements[].slot nested => refused', async () => {
    nested({ elements: [{ id: 't1', type: 'text', content: 'x', slot: 'property.price' }] });
    const { events, results } = await run({ targetId: 't1', tone: 'shorter' }, [free]);
    refused(events, results);
  });
  it('v3Listing.bindings nested => refused', async () => {
    nested({ elements: [{ id: 't1', type: 'text', content: 'x' }], v3Listing: { bindings: { t1: { slot: 'agent.phone' } } } });
    const { events, results } = await run({ targetId: 't1', tone: 'shorter' }, [free]);
    refused(events, results);
  });
});

// Review gap 3 Contract: a detached element is free text
describe('detached element is free text', () => {
  it('v3Listing.detached containing the id (stale binding + slot present) => rewrite proceeds', async () => {
    storedDesign({
      elements: [{ id: 't1', type: 'text', content: ORIGINAL, slot: 'property.price' }],
      v3Listing: { bindings: { t1: { slot: 'property.price' } }, detached: ['t1'] },
    });
    const { results } = await run({ targetId: 't1', tone: 'shorter' }, [free]);
    expect(h.streamText).toHaveBeenCalledTimes(1);
    expect(results).toHaveLength(1);
    expect((results[0].data as { variants: unknown[] }).variants).toHaveLength(3);
  });
  it('negative: detached lists a different id => still refused', async () => {
    storedDesign({
      elements: [{ id: 't1', type: 'text', content: 'x' }],
      v3Listing: { bindings: { t1: { slot: 'property.price' } }, detached: ['other'] },
    });
    const { results } = await run({ targetId: 't1', tone: 'shorter' }, [free]);
    expect(results).toHaveLength(0);
    expect(h.streamText).not.toHaveBeenCalled();
  });
});

// AC3/AC10 Contract: a slot-bound selection item (client-reported) is also refused, no model call.
describe('AC10 client-reported linked target', () => {
  it('selection item with slot property.price => refused, no model call', async () => {
    const { events, results } = await run({ targetId: 't1', tone: 'shorter' }, [{ id: 't1', type: 'text', slot: 'property.price' }]);
    expect(results).toHaveLength(0);
    expect(events.some(e => e.type === 'text' && /listing/i.test(e.text))).toBe(true);
    expect(h.streamText).not.toHaveBeenCalled();
  });
});

// TC-04 Contract: target must be a FREE TEXT element
describe('target validation', () => {
  it('an image target is unsupported, no model call', async () => {
    storedDesign({ elements: [{ id: 'i1', type: 'image' }] });
    const { events, results } = await run({ targetId: 'i1', tone: 'shorter' }, [{ id: 'i1', type: 'image' }]);
    expect(results).toHaveLength(0);
    expect(events.find(e => e.type === 'error')).toMatchObject({ code: 'unsupported' });
    expect(h.streamText).not.toHaveBeenCalled();
  });

  it('a targetId not in the selection is unsupported, no model call', async () => {
    const { events, results } = await run({ targetId: 'ghost', tone: 'shorter' }, [free]);
    expect(results).toHaveLength(0);
    expect(events.find(e => e.type === 'error')).toMatchObject({ code: 'unsupported' });
    expect(h.streamText).not.toHaveBeenCalled();
  });

  it('no targetId and several selected elements is unsupported (ambiguous target)', async () => {
    const { results } = await run({ tone: 'shorter' }, [free, { id: 't2', type: 'text', text: 'other' }]);
    expect(results).toHaveLength(0);
    expect(h.streamText).not.toHaveBeenCalled();
  });
});

// AC7 Contract: model failure => error, no result (client keeps element/history untouched)
describe('AC7 model failure', () => {
  it('provider throws => no result event; failure surfaces as an error event or a thrown error', async () => {
    h.streamText.mockImplementation(() => (async function* () { throw new Error('provider down'); yield ''; })());
    const { events, results, thrown } = await run({ targetId: 't1', tone: 'shorter' }, [free]);
    expect(results).toHaveLength(0);
    expect(thrown !== undefined || events.some(e => e.type === 'error')).toBe(true);
  });

  it('malformed model output (not 3 strings) => error, no result', async () => {
    modelReturns(['only one']);
    const { events, results, thrown } = await run({ targetId: 't1', tone: 'shorter' }, [free]);
    expect(results).toHaveLength(0);
    expect(thrown !== undefined || events.some(e => e.type === 'error')).toBe(true);
  });

  it('non-JSON model output => error, no result', async () => {
    h.streamText.mockImplementation(() => chunks('sorry, here you go: nice home'));
    const { events, results, thrown } = await run({ targetId: 't1', tone: 'shorter' }, [free]);
    expect(results).toHaveLength(0);
    expect(thrown !== undefined || events.some(e => e.type === 'error')).toBe(true);
  });

  it('a variant that equals blank text is not offered as a patch', async () => {
    modelReturns(['', 'ok', 'fine']);
    const { results, events, thrown } = await run({ targetId: 't1', tone: 'shorter' }, [free]);
    const offered = results.flatMap(r => (r.data as { variants: { patches: { patch: { content: string } }[] }[] }).variants.map(v => v.patches[0].patch.content));
    expect(offered.every(c => c.trim().length > 0)).toBe(true);
    if (!results.length) expect(thrown !== undefined || events.some(e => e.type === 'error')).toBe(true);
  });
});

// Codex round-2 AC11 Contract: ANY stored source binding (element.slot OR v3Listing.bindings) refuses, even if they conflict.
describe('AC11 conflicting stored sources', () => {
  const refused = (events: AssistantEvent[], results: unknown[]) => {
    expect(results).toHaveLength(0);
    expect(events.some(e => e.type === 'text' && /listing/i.test(e.text))).toBe(true);
    expect(h.streamText).not.toHaveBeenCalled();
  };
  for (const [label, elSlot] of [['non-listing slot brand.accentColor', 'brand.accentColor'], ['no element slot', undefined]] as const) {
    it(`element has ${label} but v3Listing.bindings says property.price => refused`, async () => {
      storedDesign({
        elements: [{ id: 't1', type: 'text', content: 'x', ...(elSlot ? { slot: elSlot } : {}) }],
        v3Listing: { bindings: { t1: { slot: 'property.price' } } },
      });
      const { events, results } = await run({ targetId: 't1', tone: 'shorter' }, [free]);
      refused(events, results);
    });
  }
  it('reverse: element.slot = property.price with empty bindings => refused', async () => {
    storedDesign({ elements: [{ id: 't1', type: 'text', content: 'x', slot: 'property.price' }], v3Listing: { bindings: {} } });
    const { events, results } = await run({ targetId: 't1', tone: 'shorter' }, [free]);
    refused(events, results);
  });
});

// Codex round-2 AC2 Contract: args.sourceText (current unsaved text) wins over stored text; capped at 5000.
describe('AC2 current text wins (args.sourceText)', () => {
  it('prompt uses the unsaved sourceText incl. its tail, not the stored old wording', async () => {
    storedDesign({ elements: [{ id: 't1', type: 'text', content: 'OLD WORDING ' + 'o'.repeat(600) }] });
    const sourceText = 'NEW UNSAVED WORDING ' + 'n'.repeat(600) + 'TAILMARK2';
    const { results } = await run({ targetId: 't1', tone: 'shorter', sourceText }, [{ id: 't1', type: 'text', text: sourceText.slice(0, 500) }]);
    expect(results).toHaveLength(1);
    const prompt = h.streamText.mock.calls[0][0] as string;
    expect(prompt).toContain('NEW UNSAVED WORDING');
    expect(prompt).toContain('TAILMARK2');
    expect(prompt).not.toContain('OLD WORDING');
  });

  it('negative: sourceText over 5000 chars is unsupported, no model call', async () => {
    const { events, results } = await run({ targetId: 't1', tone: 'shorter', sourceText: 'z'.repeat(5001) }, [free]);
    expect(results).toHaveLength(0);
    expect(events.find(e => e.type === 'error')).toMatchObject({ code: 'unsupported' });
    expect(h.streamText).not.toHaveBeenCalled();
  });

  it('sourceText of exactly 5000 chars is accepted', async () => {
    const { results } = await run({ targetId: 't1', tone: 'shorter', sourceText: 'z'.repeat(5000) }, [free]);
    expect(results).toHaveLength(1);
  });
});

// Codex r3 Contract: variants are never silently truncated; >5000 chars rejects that response with an error.
describe('variant length', () => {
  it('returns a 1500-character variant complete', async () => {
    const long = 'w'.repeat(1500);
    modelReturns([long, 'Two', 'Three']);
    const { results, thrown } = await run({ targetId: 't1', tone: 'premium' }, [free]);
    expect(thrown).toBeUndefined();
    const data = results[0].data as { variants: { patches: { patch: { content: string } }[] }[] };
    expect(data.variants[0].patches[0].patch.content).toBe(long);
  });
  it('rejects a response with a variant over 5000 characters (never cut)', async () => {
    modelReturns(['v'.repeat(5001), 'Two', 'Three']);
    const { results, events, thrown } = await run({ targetId: 't1', tone: 'premium' }, [free]);
    expect(results).toHaveLength(0);
    expect(Boolean(thrown) || events.some(e => e.type === 'error')).toBe(true);
  });
});
