// US-EDIT-047 AC2-AC5 (TC-EDIT-047-02 / -05) client resolver contract.
// The resolver must now be async (it loads templates): the panel awaits `resolveResult('design-ideas', data)`;
// these tests `await` so a sync-or-async return both work at runtime.
//  Ready result (extends ResolvedResult 'ready'): + `onKeep(): {kept:boolean}` which Keeps the previewed variant
//   (keepCandidate) and calls setCanvasOrigin({templateId: <chosen template id>}).
//  Notice result: { status:'notice', message:string, actions:{label:string}[] }  (no candidates are built).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyListing, formatListingPrice } from '@shared/listingWorkflow';
import { createShapeElement, createTextElement } from '../../../../../lib/canvasUtils';
import { createListingSnapshot } from '../../../../../lib/v3ListingWorkflow';
import { useV3ListingStore, v3ListingActions } from '../../../../../hooks/useV3ListingWorkflow';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { discardPreview, pickVariant, startPreview, useV3DesignPreview } from '../../../../../hooks/useV3DesignPreview';
import * as workflow from '../../../../../lib/v3TemplateWorkflow';
import { loadTemplateById } from '../../../../../lib/storage';
import { resolveResult } from '../resolvers';

vi.mock('../../../../../lib/storage', async importOriginal => ({ ...(await importOriginal<object>()), loadTemplateById: vi.fn() }));

const SERVER = (ids: string[]) => ({ kind: 'design-ideas', templates: ids.map(id => ({ id, name: `Name ${id}` })), assumed: 'a Just Listed post' });
const templateDoc = (id: string) => {
  const price = { ...createTextElement(10, 10, '[Price]'), id: `${id}-price`, slot: 'property.price' };
  return { id, name: `Name ${id}`, canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#fff', elements: [price] } };
};
const record = (amount: string) => { const r = createEmptyListing(); r.property.amount = amount; r.property.currency = 'USD'; r.property.name = `L${amount}`; return r; };
const resolve = async (data: unknown) => (await (resolveResult as unknown as (a: string, d: unknown) => unknown)('design-ideas', data)) as any;
const mockedLoad = vi.mocked(loadTemplateById);

beforeEach(() => {
  vi.restoreAllMocks();
  discardPreview();
  useV3ListingStore.setState({ active: false });
  mockedLoad.mockReset();
  mockedLoad.mockImplementation(async id => templateDoc(id) as never);
  const prior = { ...createTextElement(0, 0, 'Original design'), id: 'orig' };
  useCanvasStore.setState({ elements: [prior], canvasWidth: 800, canvasHeight: 600, canvasOrigin: null, history: { past: [], future: [] } } as never);
});
const applyListing = () => {
  const snap = createListingSnapshot(record('900000'), [], 'L1');
  snap.pending = record('111111'); // unapplied edits must NOT leak into candidates
  snap.selectedListingVersion = 4;
  useV3ListingStore.setState({ snapshot: snap });
};
const noListing = () => useV3ListingStore.setState({ snapshot: createListingSnapshot() });

describe('US-EDIT-047 design-ideas resolver', () => {
  // AC2: Expected 3 candidates named by template, built from APPLIED record, price == formatted applied price.
  it('loads each template and builds three named design candidates from the applied record', async () => {
    applyListing();
    const build = vi.spyOn(workflow, 'createDesignFromTemplate');
    const r = await resolve(SERVER(['t1', 't2', 't3']));
    expect(r.status).toBe('ready');
    expect(mockedLoad.mock.calls.map(c => c[0])).toEqual(['t1', 't2', 't3']);
    expect(build).toHaveBeenCalledTimes(3);
    for (const call of build.mock.calls) {
      expect(call[1].property.amount).toBe('900000');
      expect(call[2]).toBe('L1');
      expect(call[3]).toBe(4);
    }
    expect(r.variants.map((v: any) => v.name)).toEqual(['Name t1', 'Name t2', 'Name t3']);
    expect(r.candidates).toHaveLength(3);
    const expected = formatListingPrice(record('900000').property);
    expect(expected).not.toBe('');
    for (const c of r.candidates) {
      expect(c.kind).toBe('design');
      expect(c.elements[0].content).toBe(expected);
      expect(c.elements[0].content).not.toContain('111');
    }
    // Contract change (owner decision 2026-12-29, US-EDIT-086): each idea says what it changes; no fixed "Layout, Colours".
    expect(r.changed).toEqual([]);
    expect(r.variants[0].changed[0]).toBe('Template: Name t1');
    expect(r.notTouched).toEqual(['your listing facts']);
    expect(r.assumed).toBe('a Just Listed post');
  });

  // AC3: Keep replaces canvas with chosen candidate as ONE undo step + origin.
  it('Keep applies the picked candidate as one undo step and records the template origin', async () => {
    applyListing();
    const r = await resolve(SERVER(['t1', 't2', 't3']));
    startPreview(r.candidates);
    pickVariant(1);
    const out = await r.onKeep();
    expect(out.kept).toBe(true);
    const s = useCanvasStore.getState();
    expect(s.elements.map(e => e.id)).toEqual(['t2-price']);
    expect(s.canvasOrigin).toEqual({ templateId: 't2' });
    expect(s.history.past).toHaveLength(1);
    s.undo();
    expect(useCanvasStore.getState().elements.map(e => e.id)).toEqual(['orig']);
  });

  it('kept price fields stay linked and receive later applied listing updates', async () => {
    applyListing();
    useV3ListingStore.setState({ active: true });
    const r = await resolve(SERVER(['t1', 't2']));
    startPreview(r.candidates);
    pickVariant(1);
    expect((await r.onKeep()).kept).toBe(true);
    const snapshot = useV3ListingStore.getState().snapshot;
    expect(snapshot.bindings['t2-price']).toEqual({ slot: 'property.price' });
    expect(snapshot.appliedBindings['t2-price']).toEqual({ slot: 'property.price' });
    expect(snapshot.appliedListingId).toBe('L1');
    expect(snapshot.pending.property.amount).toBe('111111');
    v3ListingActions.setPending(record('950000'));
    expect(v3ListingActions.applyToDesign()).toEqual({ ok: true });
    expect(useCanvasStore.getState().elements[0]).toMatchObject({
      id: 't2-price', content: formatListingPrice(record('950000').property),
    });
    useV3ListingStore.setState({ active: false });
  });

  it('a stale preview cannot Keep or change the canvas origin', async () => {
    applyListing();
    const r = await resolve(SERVER(['t1']));
    startPreview(r.candidates);
    useCanvasStore.setState({ backgroundColor: '#123456' });
    expect((await r.onKeep()).kept).toBe(false);
    expect(useCanvasStore.getState().canvasOrigin).toBeNull();
    expect(useCanvasStore.getState().elements.map(e => e.id)).toEqual(['orig']);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  // AC5: one failing template is dropped.
  it('drops a template that fails to load and still offers the other two', async () => {
    applyListing();
    mockedLoad.mockImplementation(async id => { if (id === 't2') throw new Error('boom'); return templateDoc(id) as never; });
    const r = await resolve(SERVER(['t1', 't2', 't3']));
    expect(r.status).toBe('ready');
    expect(r.variants.map((v: any) => v.name)).toEqual(['Name t1', 'Name t3']);
    expect(r.candidates).toHaveLength(2);
  });
  it('treats a template that loads as null or without canvasData as failed', async () => {
    applyListing();
    mockedLoad.mockImplementation(async id => (id === 't1' ? null : id === 't2' ? { id } : templateDoc(id)) as never);
    const r = await resolve(SERVER(['t1', 't2', 't3']));
    expect(r.variants.map((v: any) => v.name)).toEqual(['Name t3']);
  });
  it('zero usable templates -> a notice offering "Pick a template", no candidates', async () => {
    applyListing();
    mockedLoad.mockRejectedValue(new Error('down'));
    const r = await resolve(SERVER(['t1', 't2']));
    expect(r.status).toBe('notice');
    expect(r.candidates).toBeUndefined();
    expect(r.actions.map((a: any) => a.label)).toContain('Pick a template');
    expect(r.message).toMatch(/couldn.t|no .*template|usable/i);
  });
  it('an empty server template list also offers "Pick a template"', async () => {
    applyListing();
    const r = await resolve(SERVER([]));
    expect(r.status).toBe('notice');
    expect(r.actions.map((a: any) => a.label)).toContain('Pick a template');
  });

  // AC4: no applied listing -> one question, Open Listing, nothing built.
  it('with no listing applied asks "Which listing?" with Open Listing and builds nothing', async () => {
    noListing();
    const build = vi.spyOn(workflow, 'createDesignFromTemplate');
    const r = await resolve(SERVER(['t1', 't2', 't3']));
    expect(r.status).toBe('notice');
    expect(r.message).toBe('Which listing?');
    expect(r.actions.map((a: any) => a.label)).toContain('Open Listing');
    expect(build).not.toHaveBeenCalled();
    expect(r.candidates).toBeUndefined();
  });
  // AC3 (Opus review PR #102, BLOCKING) Contract:
  //   Expected: ONE undo restores elements AND listing bindings/appliedBindings AND canvasOrigin; later listing update still hits orig-price
  //   Location: useCanvasStore.undo(), listing snapshot, canvasOrigin
  //   Condition: orig-price bound (property.price), origin {templateId:'orig'}, Keep variant t2
  it('one undo after Keep restores elements, listing bindings and the previous origin', async () => {
    applyListing();
    const origPrice = { ...createTextElement(0, 0, 'old price'), id: 'orig-price', slot: 'property.price' };
    useCanvasStore.setState({ elements: [origPrice], canvasOrigin: { templateId: 'orig' }, history: { past: [], future: [] } } as never);
    const snap = useV3ListingStore.getState().snapshot;
    useV3ListingStore.setState({
      active: true,
      snapshot: { ...snap, bindings: { 'orig-price': { slot: 'property.price' } }, appliedBindings: { 'orig-price': { slot: 'property.price' } } },
    });
    const r = await resolve(SERVER(['t1', 't2']));
    startPreview(r.candidates);
    pickVariant(1);
    expect((await r.onKeep()).kept).toBe(true);
    expect(useV3ListingStore.getState().snapshot.bindings['t2-price']).toBeDefined();
    useCanvasStore.getState().undo();
    expect(useCanvasStore.getState().elements.map(e => e.id)).toEqual(['orig-price']);
    expect(useCanvasStore.getState().canvasOrigin).toEqual({ templateId: 'orig' });
    const after = useV3ListingStore.getState().snapshot;
    expect(after.bindings['orig-price']).toEqual({ slot: 'property.price' });
    expect(after.appliedBindings['orig-price']).toEqual({ slot: 'property.price' });
    expect(after.bindings['t2-price']).toBeUndefined();
    expect(after.appliedBindings['t2-price']).toBeUndefined();
    v3ListingActions.setPending(record('950000'));
    expect(v3ListingActions.applyToDesign()).toEqual({ ok: true });
    expect(useCanvasStore.getState().elements[0]).toMatchObject({ id: 'orig-price', content: formatListingPrice(record('950000').property) });
    useV3ListingStore.setState({ active: false });
  });
  it('a malformed server payload is not a ready result', async () => {
    applyListing();
    const r = await resolve({ kind: 'design-ideas' });
    expect(r.status).not.toBe('ready');
    expect(useV3DesignPreview.getState().variants).toHaveLength(0);
  });
});

// M-EDIT-08 verify (Codex): a template whose artboard differs from the current canvas must stay inside its artboard.
describe('M-EDIT-08 verify: template with a different artboard size', () => {
  const portrait = (id: string) => {
    const price = { ...createTextElement(900, 1800, '[Price]'), id: `${id}-price`, slot: 'property.price', width: 150, height: 80 };
    return { id, name: `Name ${id}`, canvasData: { canvasWidth: 1080, canvasHeight: 1920, backgroundColor: '#fff', elements: [price] } };
  };
  const inside = () => {
    const s = useCanvasStore.getState();
    for (const e of s.elements) {
      expect(e.x + (e.width ?? 0), `${e.id} right edge`).toBeLessThanOrEqual(s.canvasWidth);
      expect(e.y + (e.height ?? 0), `${e.id} bottom edge`).toBeLessThanOrEqual(s.canvasHeight);
    }
  };
  it('after preview and after Keep no element is outside the artboard and the size matches the preview', async () => {
    applyListing();
    mockedLoad.mockImplementation(async id => portrait(id) as never);
    const r = await resolve(SERVER(['t1']));
    const committedBefore = JSON.stringify(useCanvasStore.getState().elements);
    startPreview(r.candidates);
    const previewSize = { w: useCanvasStore.getState().canvasWidth, h: useCanvasStore.getState().canvasHeight };
    // Codex review (PR #108): the RENDERED preview document must fit the artboard, and the committed design is untouched.
    const previewDoc = useV3DesignPreview.getState().document!;
    expect(previewDoc.elements.length).toBeGreaterThan(0);
    for (const e of previewDoc.elements) {
      expect(e.x + (e.width ?? 0), `preview ${e.id} right edge`).toBeLessThanOrEqual(previewSize.w);
      expect(e.y + (e.height ?? 0), `preview ${e.id} bottom edge`).toBeLessThanOrEqual(previewSize.h);
    }
    expect(JSON.stringify(useCanvasStore.getState().elements)).toBe(committedBefore);
    inside();
    expect((await r.onKeep()).kept).toBe(true);
    const s = useCanvasStore.getState();
    expect({ w: s.canvasWidth, h: s.canvasHeight }).toEqual(previewSize);
    inside();
  });
});

// M-EDIT-08 final verify (Codex): scaling a template up must not push cornerRadius past the candidate validator (0..100).
describe('M-EDIT-08 final verify: scaled corner radius stays valid', () => {
  // Contract: Expected: ready result with 1 candidate whose shape cornerRadius <= 100 (validator max, hooks/useV3ElementPreview.ts cornerRadius:[0,100]);
  //   Condition: template 1080x1080 shape cornerRadius 68 fitted to a 2160x2160 canvas (scale 2 -> 136 unclamped).
  it('a 68px-radius template on a 2x canvas is still usable with radius <= 100', async () => {
    applyListing();
    useCanvasStore.setState({ canvasWidth: 2160, canvasHeight: 2160 } as never);
    const price = { ...createTextElement(10, 10, '[Price]'), id: 'rr-price', slot: 'property.price' };
    const card = { ...createShapeElement('rectangle', 20, 20), id: 'rr-card', width: 400, height: 300, cornerRadius: 68 };
    mockedLoad.mockImplementation(async id => ({ id, name: `Name ${id}`, canvasData: { canvasWidth: 1080, canvasHeight: 1080, backgroundColor: '#fff', elements: [card, price] } }) as never);
    const r = await resolve(SERVER(['t1']));
    expect(r.status).toBe('ready');
    expect(r.candidates).toHaveLength(1);
    const shape = r.candidates[0].elements.find((e: any) => e.id === 'rr-card');
    expect(shape.cornerRadius).toBeLessThanOrEqual(100);
    expect(shape.cornerRadius).toBeGreaterThan(0);
  });
});

// US-EDIT-086 — what keeping an idea changes, worked out in code.
import { ideaChanges } from '../resolvers/designIdeas';
describe('US-EDIT-086 what an idea changes', () => {
  const photo = (src: string) => ({ type: 'image', slot: 'property.heroImage', src });
  it('TC-EDIT-086-01 names the template change and a size change, and never the fixed "Layout, Colours"', () => {
    const lines = ideaChanges('Premium Listing — Story', { elements: [{ type: 'text', slot: 'property.price' }, photo('https://cdn.example.com/p1.jpg')], canvasWidth: 1080, canvasHeight: 1350 },
      { templateName: 'India Tower Story', canvasWidth: 1080, canvasHeight: 1920 });
    expect(lines).toEqual(['Template: India Tower Story → Premium Listing — Story', 'Layout fitted from 1080 × 1350 to your 1080 × 1920', 'Photos: from your listing', 'Listing text: filled from your listing']);
    const sameSize = ideaChanges('Premium Listing — Story', { elements: [], canvasWidth: 1080, canvasHeight: 1920 }, { templateName: null, canvasWidth: 1080, canvasHeight: 1920 });
    expect(sameSize).toEqual(['Template: Premium Listing — Story']);
    expect(lines.join(' ')).not.toMatch(/Layout, Colours|Colours/);
  });
  it('TC-EDIT-086-05 a design that cannot be read names the template only', () => {
    expect(ideaChanges('WhatsApp Listing Post', { elements: [{ type: 'text', slot: 'property.price' }] }, null)).toEqual(['Template: WhatsApp Listing Post']);
  });
});

describe('US-EDIT-086 current template from the server (browser walk 2026-12-30)', () => {
  it('a design with no canvas origin names the template the server says it came from', async () => {
    applyListing();
    useCanvasStore.getState().setCanvasOrigin(null);
    const r = await resolve({ ...SERVER(['t1']), currentTemplate: 'India Tower Story' });
    expect(r.variants[0].changed[0]).toBe('Template: India Tower Story → Name t1');
  });
});
