// US-EDIT-048 client contract tests (written before implementation).
// Required API (resolvers/makeVersion.ts, via resolveResult('make-version', data)):
//   ready:  { status:'ready', title, candidates:[{kind:'design', elements}], variants, changed, notTouched,
//             assumed?, note?, commit(): {kept:boolean, skipped?:string[]} }
//           `note` carries "Button wording left as it was" when ctaText is absent; `commit` is the Keep path
//           (v3ListingActions.setPending + applyToDesign) and replaces keepCandidate for this result.
//   notice: { status:'notice', message, actions:[{label}] } (no candidates) for AC3/AC5 - nothing previewed or changed.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatListingPrice, type ListingRecord } from '@shared/listingWorkflow';
import { resolveResult } from '../resolvers';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { activateV3ListingWorkflow, resetV3ListingWorkflow, useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { listingPendingChanges } from '../../../../../lib/v3ListingWorkflow';
import { createTextElement } from '../../../../../lib/canvasUtils';
import type { CanvasElement } from '../../../../../lib/canvasTypes';

const text = (id: string, slot: string | undefined, content: string): CanvasElement =>
  ({ ...createTextElement(10, 10, content), id, name: id, ...(slot ? { slot } : {}) } as CanvasElement);
const record = (over: Partial<ListingRecord['property']> = {}): ListingRecord => ({
  property: { name: 'Lake View Villa', headline: '', address: '1 Lake Road', description: '', type: 'residential', country: 'US', currency: 'USD', amount: '900000', transaction: 'sale', rentalPeriod: 'month', beds: '3', baths: '2', area: '1800', areaUnit: 'sq ft', status: 'Active', features: [], ...over },
  agent: { name: 'Ann Agent', phone: '555-0100', email: 'ann@example.test', agency: '', license: '', photo: '' },
  brand: { name: '', logo: '', tagline: 'Call me today', accent: '' }, photos: [],
});
const content = (els: CanvasElement[], id: string) => (els.find(e => e.id === id) as any).content;
const withStatus = () => [text('status', 'property.status', 'Active'), text('price', 'property.price', '$900,000'), text('phone', 'agent.phone', '555-0100'), text('cta', 'agent.cta', 'Call me today')];
const load = (elements: CanvasElement[], rec = record()) => {
  useCanvasStore.setState({ elements, selectedElementIds: [], history: { past: [], future: [] } });
  activateV3ListingWorkflow();
  resetV3ListingWorkflow(rec);
};
const ready = (data: unknown) => { const r: any = resolveResult('make-version', data); expect(r.status).toBe('ready'); return r; };
const candidate = (r: any) => r.candidates[0].elements as CanvasElement[];
const snap = () => JSON.stringify([useCanvasStore.getState().elements, useV3ListingStore.getState().snapshot]);

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(() => { fetchSpy = vi.fn(); vi.stubGlobal('fetch', fetchSpy); load(withStatus()); });

describe('US-EDIT-048 make-version resolver', () => {
  // AC1 Contract: Expected exact status text, price/contact identical; Location: candidate elements; Condition: result.status from open-house answer
  it('TC-01 open house previews the exact status, price/contact identical, no store writes during preview', () => {
    const before = snap();
    const r = ready({ kind: 'make-version', status: 'OPEN HOUSE · Sun 15 Nov · 4–6 pm', ctaText: 'Come and see it' });
    const els = candidate(r);
    expect(content(els, 'status')).toBe('OPEN HOUSE · Sun 15 Nov · 4–6 pm');
    for (const id of ['price', 'phone']) expect(els.find(e => e.id === id)).toEqual(useCanvasStore.getState().elements.find(e => e.id === id));
    expect(snap()).toBe(before);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });
  it('TC-02 skipped time: status OPEN HOUSE and the assumed line is carried through', () => {
    const r = ready({ kind: 'make-version', status: 'OPEN HOUSE', assumed: 'the open house time left off' });
    expect(content(candidate(r), 'status')).toBe('OPEN HOUSE');
    expect(r.assumed).toBe('the open house time left off');
  });
  it('AC2 applies ctaText to the agent.cta element', () => {
    expect(content(candidate(ready({ kind: 'make-version', status: 'SOLD', ctaText: 'Thinking of selling?' })), 'cta')).toBe('Thinking of selling?');
  });
  // AC7 Contract: status previews, CTA unchanged, note "Button wording left as it was" when ctaText absent
  it('TC-07 without ctaText the CTA is unchanged and the note is shown (server note or not)', () => {
    const r = ready({ kind: 'make-version', status: 'SOLD' });
    expect(content(candidate(r), 'status')).toBe('SOLD');
    expect(content(candidate(r), 'cta')).toBe('Call me today');
    expect(r.note).toBe('Button wording left as it was');
  });
  // AC4 Contract: Keep = setPending + applyToDesign; one undo step; Listing store pending status; no Property save
  it('AC4 Keep stages a pending status edit as exactly one undo step and never saves the Property', () => {
    const r = ready({ kind: 'make-version', status: 'SOLD', ctaText: 'Thinking of selling?' });
    expect(r.commit()).toMatchObject({ kept: true });
    const s = useCanvasStore.getState();
    expect(content(s.elements, 'status')).toBe('SOLD');
    expect(content(s.elements, 'cta')).toBe('Thinking of selling?');
    expect(s.history.past).toHaveLength(1);
    expect(useV3ListingStore.getState().snapshot.pending.property.status).toBe('SOLD');
    expect(fetchSpy).not.toHaveBeenCalled();
    s.undo();
    expect(content(useCanvasStore.getState().elements, 'status')).toBe('Active');
    expect(content(useCanvasStore.getState().elements, 'cta')).toBe('Call me today');
  });
  // AC5
  // M-EDIT-09: no dead end. A design without a status label gets one added (linked to Listing → Status) in the preview.
  it('TC-06 no property.status element: the preview adds a linked status label; the canvas is unchanged until Keep', () => {
    load([text('headline', 'property.name', 'Lake View Villa'), text('price', 'property.price', '$900,000')]);
    const before = snap();
    const r: any = resolveResult('make-version', { kind: 'make-version', status: 'SOLD', ctaText: 'x' });
    expect(r.status).toBe('ready');
    expect(r.changed).toContain('Status label (added)');
    const elements = r.candidates[0].elements;
    expect(elements).toHaveLength(3);
    const label = elements[2];
    expect(label).toMatchObject({ type: 'text', slot: 'property.status', content: 'SOLD' });
    expect(snap()).toBe(before);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });
  it('TC-06b Keep adds the linked status label in one undo step; Undo removes it', () => {
    load([text('headline', 'property.name', 'Lake View Villa'), text('price', 'property.price', '$900,000')]);
    const before = useCanvasStore.getState().elements;
    const r: any = resolveResult('make-version', { kind: 'make-version', status: 'SOLD', ctaText: 'x' });
    expect(r.commit().kept).toBe(true);
    const after = useCanvasStore.getState().elements;
    expect(after).toHaveLength(3);
    const label = after[2];
    expect(label).toMatchObject({ slot: 'property.status', content: 'SOLD' });
    expect(useV3ListingStore.getState().snapshot.bindings[label.id]).toEqual({ slot: 'property.status' });
    expect(useCanvasStore.getState().history.past.at(-1)).toBe(before);
    useCanvasStore.getState().undo();
    expect(useCanvasStore.getState().elements.map(el => el.id)).toEqual(before.map(el => el.id));
  });
  // AC3
  it('TC-05 price improved with a pending price: candidate shows the new price and PRICE IMPROVED, canvas unchanged', () => {
    const pending = record({ amount: '850000' });
    useV3ListingStore.setState({ snapshot: { ...useV3ListingStore.getState().snapshot, pending } });
    expect(listingPendingChanges(useV3ListingStore.getState().snapshot)).toBeGreaterThan(0);
    const r = ready({ kind: 'make-version', status: 'PRICE IMPROVED', price: formatListingPrice(pending.property) });
    // Fixture corrected 2026-12-02 (orchestrator): the app formats USD as "US$850,000"; assert with the same formatter.
    expect(content(candidate(r), 'price')).toBe(formatListingPrice(pending.property));
    expect(content(candidate(r), 'status')).toBe('PRICE IMPROVED');
    expect(content(useCanvasStore.getState().elements, 'price')).toBe('$900,000');
  });
  it('negative: malformed data is unavailable and never throws or previews', () => {
    expect((resolveResult('make-version', { kind: 'make-version' }) as any).status).toBe('unavailable');
    expect((resolveResult('make-version', null) as any).status).toBe('unavailable');
  });
});

// ---- PR #103 Codex review blockers (added 2026-12-02) ----
describe('US-EDIT-048 Codex review: unrelated pending edits are not applied', () => {
  const stage = (over: Partial<ListingRecord['property']>, agentPhone?: string) => {
    const pending = record(over);
    if (agentPhone) pending.agent.phone = agentPhone;
    useV3ListingStore.setState({ snapshot: { ...useV3ListingStore.getState().snapshot, pending } });
    return pending;
  };
  const untouched = ['price', 'phone'];
  // Contract: Expected: Sold/Open house preview changes ONLY status (+CTA when ctaText); price/contact identical to committed design; Condition: pending price+contact+beds edits exist
  for (const [name, data] of [['Sold', { kind: 'make-version', status: 'SOLD', ctaText: 'Thinking of selling?' }], ['Open house', { kind: 'make-version', status: 'OPEN HOUSE · Sun 4 pm', ctaText: 'Come and see it' }]] as const) {
    it(`TC-09 ${name} preview ignores pending price/contact/specs edits`, () => {
      load([...withStatus(), text('specs', 'property.specs', '3 bd · 2 ba · 1,800 sq ft')]);
      stage({ amount: '700000', beds: '9' }, '555-9999');
      const r = ready(data);
      const els = candidate(r);
      for (const id of [...untouched, 'specs']) expect(els.find(e => e.id === id)).toEqual(useCanvasStore.getState().elements.find(e => e.id === id));
      expect(content(els, 'status')).toBe(data.status);
      expect(content(els, 'cta')).toBe(data.ctaText);
    });
    it(`TC-09 ${name} Keep changes only status/CTA and leaves other pending edits pending`, () => {
      load([...withStatus(), text('specs', 'property.specs', '3 bd · 2 ba · 1,800 sq ft')]);
      const pending = stage({ amount: '700000', beds: '9' }, '555-9999');
      const committed = useCanvasStore.getState().elements;
      expect(ready(data).commit()).toMatchObject({ kept: true });
      const now = useCanvasStore.getState().elements;
      for (const id of [...untouched, 'specs']) expect(now.find(e => e.id === id)).toEqual(committed.find(e => e.id === id));
      expect(content(now, 'status')).toBe(data.status);
      const s = useV3ListingStore.getState().snapshot;
      // other edits stay pending, not applied
      expect(s.pending.property.amount).toBe(pending.property.amount);
      expect(s.pending.property.beds).toBe('9');
      expect(s.pending.agent.phone).toBe('555-9999');
      expect(s.applied.property.amount).toBe('900000');
      expect(s.applied.property.beds).toBe('3');
      expect(s.applied.agent.phone).toBe('555-0100');
      expect(s.applied.property.status).toBe(data.status);
      expect(listingPendingChanges(s)).toBeGreaterThan(0);
    });
  }
  // Contract: Expected: overridden price element shows the new pending price (preview and after Keep); Condition: snapshot.overrides has the price element id
  it('TC-05b Price improved updates an OVERRIDDEN price element in preview and after Keep', () => {
    load(withStatus());
    useV3ListingStore.setState({ snapshot: { ...useV3ListingStore.getState().snapshot, overrides: { price: 'Custom $900k' } } });
    const pending = stage({ amount: '850000' });
    const price = formatListingPrice(pending.property);
    const r = ready({ kind: 'make-version', status: 'PRICE IMPROVED', price });
    expect(content(candidate(r), 'price')).toBe(price);
    expect(r.commit()).toMatchObject({ kept: true });
    expect(content(useCanvasStore.getState().elements, 'price')).toBe(price);
    expect(content(useCanvasStore.getState().elements, 'status')).toBe('PRICE IMPROVED');
  });
  it('negative: non-price versions keep an overridden price element as drawn', () => {
    load(withStatus());
    useV3ListingStore.setState({ snapshot: { ...useV3ListingStore.getState().snapshot, overrides: { price: 'Custom $900k' } } });
    stage({ amount: '850000' });
    expect(candidate(ready({ kind: 'make-version', status: 'SOLD' })).find(e => e.id === 'price')).toEqual(useCanvasStore.getState().elements.find(e => e.id === 'price'));
  });
  // Notice payload from the server (shape: {kind:'make-version-notice', message, action:'open-listing'})
  it('server make-version-notice renders as a notice with an Open Listing action and no candidates', () => {
    const r: any = resolveResult('make-version', { kind: 'make-version-notice', message: 'Update the price in Listing first.', action: 'open-listing' });
    expect(r.status).toBe('notice');
    expect(r.message).toContain('Update the price in Listing first');
    expect(r.actions).toEqual([expect.objectContaining({ label: 'Open Listing', action: 'open-listing' })]);
    expect(r.candidates).toBeUndefined();
  });
});

// ---- PR #103 Codex round-3 review (added 2026-12-02) ----
describe('US-EDIT-048 Codex round 3: stale Keep and one-step Undo', () => {
  const setPendingAmount = (amount: string) => {
    const s = useV3ListingStore.getState().snapshot;
    useV3ListingStore.setState({ snapshot: { ...s, pending: record({ amount }) } });
  };
  // (a) Contract: Expected: Keep never draws the unpreviewed price (reject as stale, or apply exactly the previewed price);
  //   Location: canvas price element; Condition: pending price changes between preview and Keep
  it('Keep after the pending price changed never shows the unpreviewed price', () => {
    load(withStatus());
    setPendingAmount('850000');
    const previewed = formatListingPrice(record({ amount: '850000' }).property);
    const unpreviewed = formatListingPrice(record({ amount: '700000' }).property);
    const r = ready({ kind: 'make-version', status: 'PRICE IMPROVED', price: previewed });
    setPendingAmount('700000');
    const seen: string[] = [];
    const unsub = useCanvasStore.subscribe(s => { seen.push(content(s.elements, 'price')); });
    let result: any;
    try { result = r.commit(); } finally { unsub(); }
    expect(seen).not.toContain(unpreviewed);
    expect(content(useCanvasStore.getState().elements, 'price')).not.toBe(unpreviewed);
    if (result.kept) expect(content(useCanvasStore.getState().elements, 'price')).toBe(previewed);
    else expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });
  // (b) AC4 Contract: Expected: Keep then ONE undo restores artwork AND listing snapshot metadata; Condition: existing status/CTA overrides
  it('AC4 Keep then one Undo restores the artwork and the listing snapshot (overrides/bindings/pending)', () => {
    load(withStatus());
    useV3ListingStore.setState({ snapshot: { ...useV3ListingStore.getState().snapshot, overrides: { status: 'Custom status', cta: 'Custom call' } } });
    const elementsBefore = JSON.stringify(useCanvasStore.getState().elements);
    const snapBefore = structuredClone(useV3ListingStore.getState().snapshot);
    expect(ready({ kind: 'make-version', status: 'SOLD', ctaText: 'Thinking of selling?' }).commit()).toMatchObject({ kept: true });
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    useCanvasStore.getState().undo();
    const after = useV3ListingStore.getState().snapshot;
    expect(JSON.stringify(useCanvasStore.getState().elements)).toBe(elementsBefore);
    expect(after.overrides).toEqual(snapBefore.overrides);
    expect(after.bindings).toEqual(snapBefore.bindings);
    expect(after.pending).toEqual(snapBefore.pending);
    expect(after.applied).toEqual(snapBefore.applied);
  });
});

// ---- PR #103 Codex round-4 review (added 2026-12-02) ----
describe('US-EDIT-048 Codex round 4: Keep undo keeps later edits; stale price eligibility', () => {
  // (a) AC4 Contract: Expected: Undo restores version artwork + version-touched metadata (status/cta) but a LATER unrelated pending
  //   contact edit survives Undo and Redo; property id unchanged. Condition: Keep, then set pending phone, then undo/redo.
  it('AC4 Undo/Redo after Keep preserve a later unrelated pending contact edit', () => {
    load(withStatus());
    const idBefore = (useV3ListingStore.getState().snapshot as any).propertyId;
    const elementsBefore = JSON.stringify(useCanvasStore.getState().elements);
    expect(ready({ kind: 'make-version', status: 'SOLD', ctaText: 'Thinking of selling?' }).commit()).toMatchObject({ kept: true });
    const s0 = useV3ListingStore.getState().snapshot;
    useV3ListingStore.setState({ snapshot: { ...s0, pending: { ...s0.pending, agent: { ...s0.pending.agent, phone: '555-7777' } } } });
    useCanvasStore.getState().undo();
    let after = useV3ListingStore.getState().snapshot;
    expect(JSON.stringify(useCanvasStore.getState().elements)).toBe(elementsBefore);
    expect(after.pending.property.status).toBe('Active');
    expect(after.applied.property.status).toBe('Active');
    expect(after.pending.agent.phone).toBe('555-7777');
    expect((after as any).propertyId).toBe(idBefore);
    useCanvasStore.getState().redo();
    after = useV3ListingStore.getState().snapshot;
    expect(content(useCanvasStore.getState().elements, 'status')).toBe('SOLD');
    expect(after.pending.property.status).toBe('SOLD');
    expect(after.pending.agent.phone).toBe('555-7777');
    expect((after as any).propertyId).toBe(idBefore);
  });
  // Opus round-4 NB1 (orchestrator, 2026-12-02): a version that did not rewrite the button wording must not roll back a
  // tagline edit made after Keep.
  it('AC4 Undo/Redo after a status-only Keep preserve a later pending tagline edit', () => {
    load(withStatus());
    expect(ready({ kind: 'make-version', status: 'SOLD' }).commit()).toMatchObject({ kept: true });
    const s0 = useV3ListingStore.getState().snapshot;
    useV3ListingStore.setState({ snapshot: { ...s0, pending: { ...s0.pending, brand: { ...s0.pending.brand, tagline: 'Book a viewing now' } } } });
    useCanvasStore.getState().undo();
    expect(useV3ListingStore.getState().snapshot.pending.brand.tagline).toBe('Book a viewing now');
    expect(useV3ListingStore.getState().snapshot.pending.property.status).toBe('Active');
    useCanvasStore.getState().redo();
    expect(useV3ListingStore.getState().snapshot.pending.brand.tagline).toBe('Book a viewing now');
    expect(useV3ListingStore.getState().snapshot.pending.property.status).toBe('SOLD');
  });
  // (b) AC3 Contract: Expected: notice with Open Listing (action 'open-listing'), no candidates; Condition: price-improved result but pending price == applied
  it('AC3 Price improved result with pending price equal to applied yields an Open Listing notice', () => {
    load(withStatus());
    const before = snap();
    const r: any = resolveResult('make-version', { kind: 'make-version', status: 'PRICE IMPROVED', price: 'US$850,000' });
    expect(r.status).toBe('notice');
    expect(r.candidates).toBeUndefined();
    expect(r.actions).toEqual([expect.objectContaining({ label: 'Open Listing', action: 'open-listing' })]);
    expect(snap()).toBe(before);
  });
});

// ---- M-EDIT-08 final verify (Codex): selected listing differs from the one on the design ----
describe('M-EDIT-08 final verify: Keep never switches the applied listing', () => {
  // Contract: Expected: appliedListingId stays 'A'; selected listing B is untouched (selectedListingId 'B', B's pending record has no SOLD);
  //   Location: useV3ListingStore snapshot after commit(); Condition: A applied to design, B selected in Listing panel, Sold version kept.
  //   Either Keep is rejected (kept:false) or applies to A only - both satisfy this.
  it('Sold Keep with a different listing selected leaves the applied identity and B pending untouched', () => {
    load(withStatus());
    const s0 = useV3ListingStore.getState().snapshot;
    const bPending = record({ name: 'Other Listing B', status: 'Active', amount: '123000' });
    useV3ListingStore.setState({ snapshot: { ...s0, appliedListingId: 'A', selectedListingId: 'B', selectedListingVersion: 2, pending: bPending } });
    const r: any = resolveResult('make-version', { kind: 'make-version', status: 'SOLD' });
    const result = r.status === 'ready' ? r.commit() : { kept: false };
    const s = useV3ListingStore.getState().snapshot;
    expect(s.appliedListingId).toBe('A');
    expect(s.selectedListingId).toBe('B');
    expect(s.pending).toEqual(bPending);
    expect(s.pending.property.status).not.toBe('SOLD');
    expect(s.pending.property.name).toBe('Other Listing B');
    if (!result.kept) expect(content(useCanvasStore.getState().elements, 'status')).toBe('Active');
  });
});
