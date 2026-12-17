/**
 * US-EDIT-014 — one binding contract for listing facts (M-EDIT-05 Foundation).
 * Real stores, no mocks: the contract is "what the stores and the canvas hold".
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { createEmptyListing } from '@shared/listingWorkflow';
import { applyListingSnapshot, createListingSnapshot } from '../v3ListingWorkflow';
import {
  FIELD_TO_SLOT,
  FIELD_TO_SLOTS,
  SLOT_TO_FIELD,
  formatStatsLine,
  hydrateStoresFromCanvas,
  isPlaceholder,
  writeCanvasToField,
  writeFieldToCanvas,
  applySavedListing,
  fillStoresFromPrintedListing,
  resolveSlotFormat,
  applySlotFormat,
  stripSlotFormat,
} from '../listingBindings';
import { useCanvasStore } from '../../hooks/useCanvasStore';
import { usePropertyStore } from '../../hooks/usePropertyStore';
import { useAgentStore } from '../../hooks/useAgentStore';
import { useV3ListingStore } from '../../hooks/useV3ListingWorkflow';
import type { CanvasElement } from '../canvasTypes';

const text = (id: string, slot: string | undefined, content: string, extra: Record<string, unknown> = {}) =>
  ({
    id, type: 'text', content, slot, x: 0, y: 0, width: 100, height: 20, rotation: 0,
    opacity: 1, locked: false, visible: true, zIndex: 1, name: id, ...extra,
  }) as unknown as CanvasElement;

const shape = (id: string, extra: Record<string, unknown>) =>
  ({ id, type: 'shape', fill: '#fde68a', x: 0, y: 0, width: 10, height: 10, rotation: 0,
     opacity: 1, locked: false, visible: true, zIndex: 1, name: id, ...extra }) as unknown as CanvasElement;

const setCanvas = (elements: CanvasElement[]) =>
  useCanvasStore.setState({ elements, history: { past: [], future: [] } });
const contentOf = (id: string) =>
  (useCanvasStore.getState().elements.find((e) => e.id === id) as { content?: string })?.content;

beforeEach(() => {
  setCanvas([]);
  usePropertyStore.getState().resetProperty();
  useAgentStore.getState().resetAgent();
});

// TC-EDIT-014-01 · AC1
describe('one map', () => {
  it('canvasState.ts and connectLayout.ts no longer declare their own map', () => {
    const src = (p: string) => readFileSync(resolve(__dirname, p), 'utf8');
    expect(src('../canvasState.ts')).not.toMatch(/const LISTING_FIELD_TO_SLOT/);
    expect(src('../layout/connectLayout.ts')).not.toMatch(/const FIELD_TO_SLOT/);
    expect(src('../canvasState.ts')).toMatch(/from '\.\/listingBindings'/);
    expect(src('../layout/connectLayout.ts')).toMatch(/from '\.\.\/listingBindings'/);
  });

  it('keeps the existing canonical slots, so extracted elements are tagged as before', () => {
    expect(FIELD_TO_SLOT).toMatchObject({
      headline: 'property.headline', address: 'property.location', price: 'property.price',
      stats: 'property.specs', agentName: 'agent.name', brokerage: 'brand.name',
    });
  });
});

// TC-EDIT-014-02 · AC2
describe('stats binds to both ids (D5)', () => {
  it('maps both property.specs and property.facts back to stats', () => {
    expect(FIELD_TO_SLOTS.stats).toEqual(['property.specs', 'property.facts']);
    expect(SLOT_TO_FIELD['property.specs']).toBe('stats');
    expect(SLOT_TO_FIELD['property.facts']).toBe('stats');
  });

  it('writes the specs line into a Story-style (facts) and an MLS-style (specs) element', () => {
    setCanvas([text('story', 'property.facts', '[Key fact]'), text('mls', 'property.specs', '[Specs]')]);
    writeFieldToCanvas('stats', '3 BHK · 2,400 SQ FT');
    expect(contentOf('story')).toBe('3 BHK · 2,400 SQ FT');
    expect(contentOf('mls')).toBe('3 BHK · 2,400 SQ FT');
  });
});

// TC-EDIT-014-03 · AC3
describe('writeFieldToCanvas', () => {
  it('updates every element carrying the slot, in exactly one history entry', () => {
    setCanvas([text('p1', 'property.price', '[Price]'), text('p2', 'property.price', '[Price]'), text('h', 'property.headline', 'x')]);
    expect(writeFieldToCanvas('price', '₹85,00,000')).toBe(true);
    expect(contentOf('p1')).toBe('₹85,00,000');
    expect(contentOf('p2')).toBe('₹85,00,000');
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    useCanvasStore.getState().undo();
    expect(contentOf('p1')).toBe('[Price]');
  });

  it('is a no-op, with no history entry, when nothing carries the slot', () => {
    setCanvas([text('h', 'property.headline', 'x')]);
    expect(writeFieldToCanvas('price', '₹1')).toBe(false);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('writes the agency name from Brokerage into brand.name (Q2)', () => {
    setCanvas([text('brand', 'brand.name', '[YOUR BRAND]')]);
    writeFieldToCanvas('brokerage', 'Skyline Realty');
    expect(contentOf('brand')).toBe('Skyline Realty');
  });
});

// TC-EDIT-014-04 · AC4
describe('hydrateStoresFromCanvas', () => {
  it('fills real values as themselves and bracketed placeholders as empty', () => {
    setCanvas([
      text('h', 'property.headline', '[Property\nname]'),
      text('p', 'property.price', '₹1.9 Cr'),
      text('a', 'agent.name', '[Your name]'),
      text('b', 'brand.name', 'Meridian Realty'),
      text('f', 'property.features', 'Sea view\n\nPool '),
    ]);
    usePropertyStore.getState().setProperty({ headline: 'old' });
    expect(hydrateStoresFromCanvas()).toBe(true);
    const { property } = usePropertyStore.getState();
    const { agent } = useAgentStore.getState();
    expect(property.headline).toBe('');
    expect(property.price).toBe('₹1.9 Cr');
    expect(property.features).toEqual(['Sea view', 'Pool']);
    expect(agent.name).toBe('');
    expect(agent.brokerage).toBe('Meridian Realty');
  });

  it('recognises the placeholder forms the templates use', () => {
    expect(isPlaceholder('[Price]')).toBe(true);
    expect(isPlaceholder('[Property\nname]')).toBe(true);
    expect(isPlaceholder(' [Key fact] ')).toBe(true);
    expect(isPlaceholder('₹1.9 Cr')).toBe(false);
    expect(isPlaceholder('Priya Shah  ·  RERA PRM/KA/1')).toBe(false);
  });

  // Found in Chrome (MV-05-03): templates mix labels with tokens in one line.
  it('treats a line with any bracketed token as unfilled, so labels never land in a field', () => {
    for (const v of ['RERA [Your RERA number]', 'By [Your name] · [Your brand]',
      '• [Feature]\n• [Feature]', '[Your name]  ·  RERA [Your RERA number]', '[PERIOD] MARKET REPORT']) {
      expect(isPlaceholder(v)).toBe(true);
    }
    setCanvas([text('l', 'agent.rera', 'RERA [Your RERA number]'), text('a', 'agent.name', 'By [Your name] · [Your brand]')]);
    useAgentStore.getState().setAgent({ license: 'x', name: 'y' });
    hydrateStoresFromCanvas();
    expect(useAgentStore.getState().agent.license).toBe('');
    expect(useAgentStore.getState().agent.name).toBe('');
  });

  // TC-EDIT-014-05 · AC5
  it('leaves the stores alone on a canvas with no slot text (e.g. after a poster placement)', () => {
    usePropertyStore.getState().setProperty({ price: '₹1.9 Cr', headline: 'Bayfront' });
    useAgentStore.getState().setAgent({ name: 'Priya' });
    setCanvas([shape('bg', {}), text('note', undefined, 'my note')]);
    expect(hydrateStoresFromCanvas()).toBe(false);
    expect(usePropertyStore.getState().property.price).toBe('₹1.9 Cr');
    expect(usePropertyStore.getState().property.headline).toBe('Bayfront');
    expect(useAgentStore.getState().agent.name).toBe('Priya');
  });

  it('does not hydrate beds/baths/sqft from the specs line (Q1)', () => {
    usePropertyStore.getState().setProperty({ beds: 3, sqft: '2400' });
    setCanvas([text('s', 'property.specs', '5 BHK · 9,999 SQ FT')]);
    hydrateStoresFromCanvas();
    expect(usePropertyStore.getState().property.beds).toBe(3);
    expect(usePropertyStore.getState().property.sqft).toBe('2400');
  });
});

// TC-EDIT-014-06 · AC6
describe('fields and slots with no counterpart', () => {
  it('a slot with no field is a no-op, and never throws', () => {
    expect(writeCanvasToField('openHouse.date', 'Sat 12 Jul')).toBe(false);
    expect(writeCanvasToField('report.kpis', 'x')).toBe(false);
    expect(writeCanvasToField('not.a.slot', 'x')).toBe(false);
    expect(SLOT_TO_FIELD['openHouse.date' as never]).toBeUndefined();
  });

  it('website and property type have no slot', () => {
    expect((FIELD_TO_SLOTS as Record<string, unknown>).website).toBeUndefined();
    expect((FIELD_TO_SLOTS as Record<string, unknown>).type).toBeUndefined();
  });

  it('a canvas edit writes the field back (D3), except the specs line (Q1)', () => {
    expect(writeCanvasToField('property.headline', 'Bayfront Bliss')).toBe(true);
    expect(usePropertyStore.getState().property.headline).toBe('Bayfront Bliss');
    expect(writeCanvasToField('agent.rera', 'PRM/KA/1')).toBe(true);
    expect(useAgentStore.getState().agent.license).toBe('PRM/KA/1');
    expect(writeCanvasToField('property.specs', '4 BHK')).toBe(false);
  });
});

// TC-EDIT-014-07 · AC7
describe('frames and non-text elements are never slot values', () => {
  it('ignores a frameOf shape and a shape carrying a text slot', () => {
    usePropertyStore.getState().setProperty({ price: '₹1.9 Cr' });
    setCanvas([
      shape('pill', { frameOf: 'property.price' }),
      shape('odd', { slot: 'property.price' }),
    ]);
    expect(hydrateStoresFromCanvas()).toBe(false);
    expect(writeFieldToCanvas('price', '₹2 Cr')).toBe(false);
    expect(usePropertyStore.getState().property.price).toBe('₹1.9 Cr');
  });
});

describe('formatStatsLine', () => {
  it('formats rooms and area for the locale, skipping what is missing', () => {
    expect(formatStatsLine({ beds: 3, baths: 0, sqft: '2400', locale: 'en-IN' })).toMatch(/3 BHK · 2,400/);
    expect(formatStatsLine({ beds: 0, baths: 0, sqft: '', locale: '' })).toBe('');
  });
});

// TC-EDIT-014-09 · AC10
describe('Undo and Redo move the fields with the canvas', () => {
  it('one Undo after a field write reverts canvas and field; Redo re-applies both', () => {
    setCanvas([text('p', 'property.price', '₹1 Cr')]);
    usePropertyStore.getState().setProperty({ price: '₹2 Cr' });
    writeFieldToCanvas('price', '₹2 Cr');

    useCanvasStore.getState().undo();
    expect(contentOf('p')).toBe('₹1 Cr');
    expect(usePropertyStore.getState().property.price).toBe('₹1 Cr');

    useCanvasStore.getState().redo();
    expect(contentOf('p')).toBe('₹2 Cr');
    expect(usePropertyStore.getState().property.price).toBe('₹2 Cr');
  });

  it('a normal edit, a history push and a design load do not trigger it', () => {
    usePropertyStore.getState().setProperty({ price: 'typed' });
    setCanvas([text('p', 'property.price', '[Price]')]); // history reset, no undo
    useCanvasStore.getState().pushToHistory();
    useCanvasStore.getState().updateElement('p', { content: 'x' } as never);
    expect(usePropertyStore.getState().property.price).toBe('typed');
  });

  it('an Undo that restores a placeholder empties the field', () => {
    setCanvas([text('a', 'agent.name', '[Your name]')]);
    writeFieldToCanvas('agentName', 'Priya');
    useAgentStore.getState().setAgent({ name: 'Priya' });
    useCanvasStore.getState().undo();
    expect(useAgentStore.getState().agent.name).toBe('');
  });
});

// TC-EDIT-014-10 · AC11
describe('typing in one field is one Undo step', () => {
  it('keystroke-by-keystroke writes to one field make one history entry', () => {
    setCanvas([text('p', 'property.price', '[Price]')]);
    for (const v of ['₹', '₹8', '₹85', '₹85,00,000']) writeFieldToCanvas('price', v);
    expect(contentOf('p')).toBe('₹85,00,000');
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    useCanvasStore.getState().undo();
    expect(contentOf('p')).toBe('[Price]');
    expect(usePropertyStore.getState().property.price).toBe('');
  });

  it('a different field, or any other canvas change, starts a new step', () => {
    setCanvas([text('p', 'property.price', '[Price]'), text('h', 'property.headline', '[Name]')]);
    writeFieldToCanvas('price', '₹1');
    writeFieldToCanvas('headline', 'Bayfront');
    expect(useCanvasStore.getState().history.past).toHaveLength(2);
    useCanvasStore.getState().updateElement('h', { content: 'Bay' } as never);
    writeFieldToCanvas('headline', 'Bayview');
    expect(useCanvasStore.getState().history.past).toHaveLength(4);
  });

  it('after an Undo, typing again is a new step (redo is not silently lost into the old one)', () => {
    setCanvas([text('p', 'property.price', '[Price]')]);
    writeFieldToCanvas('price', '₹1');
    useCanvasStore.getState().undo();
    writeFieldToCanvas('price', '₹2');
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    useCanvasStore.getState().undo();
    expect(contentOf('p')).toBe('[Price]');
  });
});

// TC-EDIT-014-08 · AC9
describe('restoreCanvasData fills the stores on load', () => {
  it('a reopened design shows its own values; a canvas with no slot text changes nothing', async () => {
    const { restoreCanvasData } = await import('../canvasState');

    restoreCanvasData({ elements: [text('p', 'property.price', '₹85,00,000'), text('n', 'agent.name', 'Priya Shah')] });
    expect(usePropertyStore.getState().property.price).toBe('₹85,00,000');
    expect(useAgentStore.getState().agent.name).toBe('Priya Shah');

    restoreCanvasData({ elements: [shape('bg', {})] });
    expect(usePropertyStore.getState().property.price).toBe('₹85,00,000');
    expect(useAgentStore.getState().agent.name).toBe('Priya Shah');
  });
});

/* ── US-EDIT-019 — slotFormat ─────────────────────────────────────────────── */
describe('slotFormat keeps a fixed label around the value', () => {
  // TC-EDIT-019-02
  it('renders the label around a written value, and writes empty for an empty value', () => {
    setCanvas([text('r', 'agent.rera', 'RERA [Your RERA number]', { slotFormat: 'RERA {}' })]);
    writeFieldToCanvas('agentLicense', 'PRM/KA/1');
    expect(contentOf('r')).toBe('RERA PRM/KA/1');
    writeFieldToCanvas('agentLicense', '');
    expect(contentOf('r')).toBe('');
  });

  // TC-EDIT-019-03
  it('applies per line for a multi-line value', () => {
    setCanvas([text('f', 'property.features', '• [Feature]\n• [Feature]', { slotFormat: '• {}' })]);
    writeFieldToCanvas('features', 'Pool\nGarage');
    expect(contentOf('f')).toBe('• Pool\n• Garage');
  });

  // TC-EDIT-019-04
  it('strips the label on hydration; a labelled placeholder fills as empty', () => {
    useAgentStore.getState().setAgent({ license: 'old' });
    setCanvas([text('r', 'agent.rera', 'RERA [Your RERA number]', { slotFormat: 'RERA {}' })]);
    hydrateStoresFromCanvas();
    expect(useAgentStore.getState().agent.license).toBe('');
    setCanvas([
      text('r', 'agent.rera', 'RERA PRM/KA/1', { slotFormat: 'RERA {}' }),
      text('f', 'property.features', '• Pool\n• Garage', { slotFormat: '• {}' }),
    ]);
    hydrateStoresFromCanvas();
    expect(useAgentStore.getState().agent.license).toBe('PRM/KA/1');
    expect(usePropertyStore.getState().property.features).toEqual(['Pool', 'Garage']);
  });

  it('a canvas edit stores the bare value', () => {
    expect(writeCanvasToField('agent.name', 'By Priya Shah', 'By {}')).toBe(true);
    expect(useAgentStore.getState().agent.name).toBe('Priya Shah');
  });

  // TC-EDIT-019-05
  it('text that no longer matches its label is stored as typed', () => {
    expect(writeCanvasToField('agent.rera', 'Reg. no PRM/KA/9', 'RERA {}')).toBe(true);
    expect(useAgentStore.getState().agent.license).toBe('Reg. no PRM/KA/9');
  });

  it('a label with regex characters is matched literally', () => {
    expect(writeCanvasToField('property.price', 'Price (est.): ₹2 Cr', 'Price (est.): {}')).toBe(true);
    expect(usePropertyStore.getState().property.price).toBe('₹2 Cr');
  });
});

describe('US-TPL-005 T1 — market registration format contracts', () => {
  let previousWorkspace: ReturnType<typeof useV3ListingStore.getState>;

  beforeEach(() => {
    previousWorkspace = useV3ListingStore.getState();
    useV3ListingStore.setState({ active: false });
  });

  afterEach(() => {
    useV3ListingStore.setState(previousWorkspace);
  });

  it.each([
    ['IN', 'RERA {}'],
    ['US', 'Lic. # {}'],
    ['GB', ''],
    ['AE', 'DLD Permit {}'],
  ] as const)('TC-TPL-005-T1-01 [P0] resolver returns %s format %s', (market, expected) => {
    expect(resolveSlotFormat('{label} {}', market)).toBe(expected);
  });

  it.each([
    ['IN', 'RERA 12345'],
    ['US', 'Lic. # 12345'],
    ['GB', ''],
    ['AE', 'DLD Permit 12345'],
  ] as const)('TC-TPL-005-T1-02 [P0] applySlotFormat in %s returns %s', (market, expected) => {
    expect(applySlotFormat('{label} {}', '12345', market)).toBe(expected);
  });

  it('TC-TPL-005-T1-03 [P0] IN colon format resolves to RERA: 12345', () => {
    expect(resolveSlotFormat('{label}: {}', 'IN')).toBe('RERA: {}');
    expect(applySlotFormat('{label}: {}', '12345', 'IN')).toBe('RERA: 12345');
  });

  it('TC-TPL-005-T1-04 [P0] literal RERA format remains RERA 12345 in GB', () => {
    expect(resolveSlotFormat('RERA {}', 'GB')).toBe('RERA {}');
    expect(applySlotFormat('RERA {}', '12345', 'GB')).toBe('RERA 12345');
  });

  it('TC-TPL-005-T1-05 [P0] GB reverse parser preserves the hidden empty line', () => {
    expect(stripSlotFormat('{label} {}', '', 'GB')).toBe('');
  });

  it('TC-TPL-005-T1-06 [P0] legacy en-US field write projects Lic. # 12345 onto agent.rera', () => {
    usePropertyStore.getState().setProperty({ locale: 'en-US' });
    setCanvas([text('registration', 'agent.rera', 'RERA [Your RERA number]', { slotFormat: '{label} {}' })]);

    expect(writeFieldToCanvas('agentLicense', '12345')).toBe(true);
    expect(contentOf('registration')).toBe('Lic. # 12345');
  });

  it('TC-TPL-005-T1-07 [P0] legacy en-US canvas edit stores bare licence 98765', () => {
    usePropertyStore.getState().setProperty({ locale: 'en-US' });

    expect(writeCanvasToField('agent.rera', 'Lic. # 98765', '{label} {}')).toBe(true);
    expect(useAgentStore.getState().agent.license).toBe('98765');
  });

  it('TC-TPL-005-T1-08 [P0] legacy en-US hydration stores bare licence 98765 and preserves canvas text', () => {
    usePropertyStore.getState().setProperty({ locale: 'en-US' });
    setCanvas([text('registration', 'agent.rera', 'Lic. # 98765', { slotFormat: '{label} {}' })]);

    expect(hydrateStoresFromCanvas()).toBe(true);
    expect(useAgentStore.getState().agent.license).toBe('98765');
    expect(contentOf('registration')).toBe('Lic. # 98765');
  });
});

describe('US-TPL-005 T2 — empty registration line contracts', () => {
  it.each(['CA', 'EU'] as const)(
    'TC-TPL-005-T2-01 [P0] %s hides tokenized registration with a nonempty licence',
    (market) => {
      expect(applySlotFormat('{label} {}', '12345', market)).toBe('');
      expect(applySlotFormat('{label}: {}', '12345', market)).toBe('');
    },
  );

  it.each(['IN', 'US', 'GB', 'CA', 'AE', 'EU'] as const)(
    'TC-TPL-005-T2-02 [P0] %s empty licence leaves no tokenized or literal label',
    (market) => {
      expect(applySlotFormat('{label} {}', '', market)).toBe('');
      expect(applySlotFormat('{label}: {}', '', market)).toBe('');
      expect(applySlotFormat('RERA {}', '', market)).toBe('');
    },
  );

  it.each([
    ['IN', '{label} {}', 'RERA 12345\nRERA 98765'],
    ['CA', '• {}', '• 12345\n• 98765'],
    ['EU', 'RERA {}', 'RERA 12345\nRERA 98765'],
  ] as const)(
    'TC-TPL-005-T2-03 [P1] %s multiline format %s preserves each value on forward/reverse formatting',
    (market, format, expected) => {
      expect(applySlotFormat(format, '12345\n98765', market)).toBe(expected);
      expect(stripSlotFormat(format, expected, market)).toBe('12345\n98765');
      expect(applySlotFormat(undefined, '12345\n98765', market)).toBe('12345\n98765');
    },
  );

  it.each([null, undefined])(
    'TC-TPL-005-T2-04 [P0] unresolved market %s hides the tokenized registration without inventing a label',
    (market) => {
      expect(applySlotFormat('{label} {}', '12345', market)).toBe('');
      expect(applySlotFormat('{label}: {}', '12345', market)).toBe('');
      expect(applySlotFormat('RERA {}', '12345', market)).toBe('RERA 12345');
    },
  );
});

describe('US-TPL-005 T7 — saved registration text changes only on explicit Apply', () => {
  let previousWorkspace: ReturnType<typeof useV3ListingStore.getState>;

  beforeEach(() => {
    previousWorkspace = useV3ListingStore.getState();
    useV3ListingStore.setState({ active: true });
  });

  afterEach(() => {
    useV3ListingStore.setState(previousWorkspace);
  });

  async function openSavedDesign() {
    const { restoreCanvasData } = await import('../canvasState');
    const record = createEmptyListing();
    record.property.country = 'GB';
    record.agent.license = '12345';
    const artwork = [
      text('legacy-registration', 'agent.rera', 'RERA 12345', { slotFormat: 'RERA {}' }),
      text('token-registration', 'agent.rera', 'RERA 12345', { slotFormat: '{label} {}' }),
    ];
    const snapshot = createListingSnapshot(record, artwork);
    snapshot.pending.agent.license = '98765';
    const saved = JSON.parse(JSON.stringify({ elements: artwork, v3Listing: snapshot }));

    expect(restoreCanvasData(saved)).toBe(true);
    return {
      snapshot: useV3ListingStore.getState().snapshot,
      artwork: useCanvasStore.getState().elements,
    };
  }

  it('TC-TPL-005-T7-01 [P0] opening a saved GB design preserves RERA 12345 and both saved formats exactly', async () => {
    const opened = await openSavedDesign();

    expect(contentOf('legacy-registration')).toBe('RERA 12345');
    expect(contentOf('token-registration')).toBe('RERA 12345');
    expect(opened.artwork).toMatchObject([
      { id: 'legacy-registration', slotFormat: 'RERA {}', content: 'RERA 12345' },
      { id: 'token-registration', slotFormat: '{label} {}', content: 'RERA 12345' },
    ]);
    expect(opened.snapshot.pending.property.country).toBe('GB');
    expect(opened.snapshot.pending.agent.license).toBe('98765');
    expect(opened.snapshot.applied.agent.license).toBe('12345');
  });

  it('TC-TPL-005-T7-02 [P0] explicit GB Apply updates the literal saved line to RERA 98765', async () => {
    const opened = await openSavedDesign();

    const result = applyListingSnapshot(opened.snapshot, opened.artwork);

    expect(result.elements.find(element => element.id === 'legacy-registration')).toMatchObject({
      slotFormat: 'RERA {}', content: 'RERA 98765',
    });
    expect(result.snapshot.applied.agent.license).toBe('98765');
    expect(contentOf('legacy-registration')).toBe('RERA 12345');
  });

  it('TC-TPL-005-T7-03 [P0] explicit GB Apply hides the tokenized sibling', async () => {
    const opened = await openSavedDesign();

    const result = applyListingSnapshot(opened.snapshot, opened.artwork);

    expect(result.elements.find(element => element.id === 'token-registration')).toMatchObject({
      slotFormat: '{label} {}', content: '',
    });
    expect(result.snapshot.applied.agent.license).toBe('98765');
    expect(contentOf('token-registration')).toBe('RERA 12345');
  });
});

/* ── US-EDIT-018 — listing facts persist with the design ──────────────────── */
describe('the listing is saved with the design and restored on reopen', () => {
  // TC-EDIT-018-01
  it('restores a fact that has no element on the canvas', async () => {
    const { captureCanvasData, restoreCanvasData } = await import('../canvasState');
    setCanvas([text('h', 'property.headline', 'Bayfront Bliss')]);
    useAgentStore.getState().setAgent({ brokerage: 'Skyline Realty', website: 'skyline.in', logoPreview: 'data:big' });
    usePropertyStore.getState().setProperty({ headline: 'Bayfront Bliss', type: 'commercial' as never });
    const saved = JSON.parse(JSON.stringify(captureCanvasData()));
    expect(saved.listing.agent.logoPreview).toBeUndefined();

    useAgentStore.getState().resetAgent();
    usePropertyStore.getState().resetProperty();
    restoreCanvasData(saved);
    expect(useAgentStore.getState().agent.brokerage).toBe('Skyline Realty');
    expect(useAgentStore.getState().agent.website).toBe('skyline.in');
    expect(usePropertyStore.getState().property.type).toBe('commercial');
  });

  // TC-EDIT-018-02
  it('a design with its own listing gets nothing from the design open before it', async () => {
    const { restoreCanvasData } = await import('../canvasState');
    useAgentStore.getState().setAgent({ phone: '+91 98', brokerage: 'Old Realty', logoPreview: 'data:logo' });
    usePropertyStore.getState().setProperty({ price: '₹9 Cr' });
    restoreCanvasData({ elements: [], listing: { property: { headline: 'B' }, agent: { name: 'Asha' } } });
    expect(useAgentStore.getState().agent.phone).toBe('');
    expect(useAgentStore.getState().agent.brokerage).toBe('');
    expect(useAgentStore.getState().agent.name).toBe('Asha');
    expect(usePropertyStore.getState().property.price).toBe('');
    expect(useAgentStore.getState().agent.logoPreview).toBe('data:logo'); // the session's upload stays
  });

  it('slot text wins over the saved listing where both exist', async () => {
    const { restoreCanvasData } = await import('../canvasState');
    restoreCanvasData({
      elements: [text('p', 'property.price', '₹2 Cr')],
      listing: { property: { price: '₹1 Cr' }, agent: {} },
    });
    expect(usePropertyStore.getState().property.price).toBe('₹2 Cr');
  });

  // TC-EDIT-018-03
  it('canvas data without a listing restores exactly as before (no reset)', async () => {
    const { restoreCanvasData } = await import('../canvasState');
    useAgentStore.getState().setAgent({ phone: '+91 98' });
    expect(applySavedListing(undefined)).toBe(false);
    restoreCanvasData({ elements: [text('n', 'agent.name', '[Your name]')] });
    expect(useAgentStore.getState().agent.phone).toBe('+91 98');
    expect(useAgentStore.getState().agent.name).toBe('');
  });
});

describe('a placed poster fills the fields with what it printed', () => {
  // TC-EDIT-018-05 (store side)
  it('replaces each field the poster printed and keeps the rest', () => {
    usePropertyStore.getState().setProperty({ price: '₹85,00,000', address: 'typed address' });
    useAgentStore.getState().setAgent({ phone: '+91 98', name: 'Old' });
    expect(fillStoresFromPrintedListing({
      headline: 'Sea-View Living', price: '₹4.2 Cr', agentName: 'Priya Shah', beds: 3, sqft: 1850, address: '',
    })).toBe(true);
    const { property } = usePropertyStore.getState();
    expect(property.price).toBe('₹4.2 Cr');
    expect(property.headline).toBe('Sea-View Living');
    expect(property.beds).toBe(3);
    expect(property.sqft).toBe('1850');
    expect(property.address).toBe('typed address');
    expect(useAgentStore.getState().agent.name).toBe('Priya Shah');
    expect(useAgentStore.getState().agent.phone).toBe('+91 98');
  });

  // TC-EDIT-018-06
  it('no listing changes nothing', () => {
    usePropertyStore.getState().setProperty({ price: '₹85,00,000' });
    expect(fillStoresFromPrintedListing(undefined)).toBe(false);
    expect(fillStoresFromPrintedListing({})).toBe(false);
    expect(usePropertyStore.getState().property.price).toBe('₹85,00,000');
  });
});

// Contract: D20 changes only tokenized labels; saved literal MLS# text retains its format.
it('T30 literal saved MLS# format stays verbatim for US and GB', () => {
  for (const market of ['US', 'GB'] as const) {
    expect(resolveSlotFormat('MLS# {}', market)).toBe('MLS# {}');
    expect(applySlotFormat('MLS# {}', '12345', market)).toBe('MLS# 12345');
    expect(stripSlotFormat('MLS# {}', 'MLS# 12345', market)).toBe('12345');
  }
});

// Contract: reopening saved V3 artwork never fills an empty slot from a sample.
it('R6 saved V3 design with an empty property image reopens byte-for-byte unchanged', async () => {
  const { restoreCanvasData } = await import('../canvasState');
  const previousCanvas = useCanvasStore.getState();
  const previousWorkspace = useV3ListingStore.getState();
  const image = { id: 'saved-empty', type: 'image' as const, slot: 'property.heroImage', src: '',
    x: 0, y: 0, width: 100, height: 100, visible: true };
  const snapshot = createListingSnapshot(createEmptyListing(), [image as any]);
  const saved = { elements: [image], canvasWidth: 800, canvasHeight: 600, v3Listing: snapshot };
  const before = structuredClone(saved);
  try {
    useV3ListingStore.setState({ active: true });
    expect(restoreCanvasData(saved)).toBe(true);
    expect(useCanvasStore.getState().elements).toEqual([image]);
    expect(useV3ListingStore.getState().snapshot).toEqual(snapshot);
    expect(saved).toEqual(before);
  } finally {
    useCanvasStore.setState(previousCanvas);
    useV3ListingStore.setState(previousWorkspace);
  }
});
