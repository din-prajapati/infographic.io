/**
 * US-EDIT-068 — "Design from my listing" in V3 (ADR-007 §3).
 *
 *   TC-EDIT-068-01   Property with a durable photo → real-photo path, no question card
 *   TC-EDIT-068-02   no photo → Upload / Generate instead; nothing sent before a choice
 *   TC-EDIT-068-03   Generate sends illustrativeProperty with the answers and acknowledged: true
 *   TC-EDIT-068-04   feature chips come only from the Listing
 *   TC-EDIT-068-04b  note names an unlisted feature → inline message + Add to Listing; Generate still enabled
 *   TC-EDIT-068-04c  leftOutFeatures on the result → "I left out …" with Add to Listing
 *   TC-EDIT-068-06   Skip sends the defaults
 *   TC-EDIT-068-07   Replace with real photo removes the label
 *   AC5 labelled options, Keep one undo step; AC7 errors and the 422 guard
 *
 * The US-EDIT-068 tests above run without curated layouts (`layoutTemplates = []`), the path where the picture still
 * goes behind the current design. US-EDIT-074 (layouts, picture choice, confirmation) is tested at the end of the file:
 *   TC-EDIT-074-03..09
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { getProperty, saveProperty } = vi.hoisted(() => ({ getProperty: vi.fn(), saveProperty: vi.fn() }));
vi.mock('../../../../../lib/listingApi', () => ({ propertiesApi: { get: getProperty, save: saveProperty, list: vi.fn() } }));
const { uploadV3Image } = vi.hoisted(() => ({ uploadV3Image: vi.fn() }));
vi.mock('../../../../../lib/v3MediaUpload', () => ({ uploadV3Image }));

import { DesignFromListingCard } from '../DesignFromListingCard';
import {
  ACKNOWLEDGEMENT_LINE, AI_DESIGN_COST_LABEL, AS_IT_IS_LABEL, DEFAULT_ANSWERS, FAILED_RUN_MESSAGE, MAKE_PICTURES_LABEL, NEW_LIGHT_LABEL, NO_LAYOUTS_MESSAGE, buildIllustrativeRequest, leftOutMessage, resolveDesignFromListing, runAiDesign, uploadListingPhoto,
  unlistedNoteFeatures,
} from '../resolvers/designFromListing';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3DesignPreview, discardPreview } from '../../../../../hooks/useV3DesignPreview';
import { ApiError } from '../../../../../lib/queryClient';
import { createEmptyListing, type ListingRecord, type SavedProperty } from '@shared/listingWorkflow';
import type { GenerateFromChatInput, ResultVariation } from '../../../../../lib/api';
import type { ImageElement, TextElement } from '../../../../../lib/canvasTypes';
import { PREMIUM_CANVAS_TEMPLATES } from '../../../../../../../api/scripts/data/premium-templates.data';
import { PLACEHOLDER_PHOTO, type LayoutTemplate } from '../resolvers/listingLayouts';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function saved(patch: { features?: string[]; photos?: ListingRecord['photos'] } = {}): SavedProperty {
  const record = createEmptyListing();
  Object.assign(record.property, { name: 'Sea Breeze', headline: 'Sunlit home', address: '12 Carter Road', amount: '42000000', beds: '3', baths: '2', features: patch.features ?? ['Garden', 'Covered parking'] });
  record.photos = patch.photos ?? [];
  return { id: 'prop-1', version: 4, record, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' };
}
const headline: TextElement = {
  id: 'text-1', type: 'text', name: 'Headline', x: 40, y: 40, width: 400, height: 60, rotation: 0, opacity: 1, zIndex: 2, visible: true, locked: false,
  content: 'Sunlit home', fontFamily: 'Arial', fontSize: 32, fontWeight: 700, bold: true, italic: false, underline: false, strikethrough: false,
  color: '#111111', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none', slot: 'property.headline',
} as TextElement;
const variations = (extra: Partial<ResultVariation> = {}): ResultVariation[] => [1, 2, 3].map(i => ({
  id: `inf-1_var_${i}`, imageUrl: `https://cdn.example.test/inf-1/v${i}.jpg`, title: `Variation ${i}`, description: '', composition: 'background',
  imageKind: 'illustrative-property', leftOutFeatures: [], auditId: 'audit-1', ...extra,
}));

let host: HTMLDivElement | undefined;
let root: ReturnType<typeof createRoot> | undefined;
let run: ReturnType<typeof vi.fn>;
let uploadPhoto: ReturnType<typeof vi.fn>;
let onOpenListing: ReturnType<typeof vi.fn>;
let loadLayouts: ReturnType<typeof vi.fn>;
let layoutTemplates: LayoutTemplate[];
async function render(propertyId: string | null = 'prop-1') {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  await act(async () => root!.render(<QueryClientProvider client={new QueryClient()}>
    <DesignFromListingCard propertyId={propertyId ?? undefined} onClose={() => undefined} onOpenListing={onOpenListing} run={run as any} uploadPhoto={uploadPhoto as any}
      loadLayouts={loadLayouts as any} />
  </QueryClientProvider>));
  await act(async () => { await Promise.resolve(); });
  await act(async () => { await Promise.resolve(); });
}
const button = (name: string | RegExp) => [...document.querySelectorAll<HTMLButtonElement>('button')]
  .find(b => typeof name === 'string' ? (b.textContent === name || b.getAttribute('aria-label') === name) : name.test(b.textContent ?? ''));
const click = async (name: string | RegExp) => { const b = button(name); if (!b) throw new Error(`no button ${name}`); await act(async () => { b.click(); }); };
const sent = () => run.mock.calls.map(call => call[0] as GenerateFromChatInput);
function type(el: HTMLTextAreaElement, value: string) {
  act(() => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value); el.dispatchEvent(new Event('input', { bubbles: true })); });
}

beforeEach(() => {
  getProperty.mockReset().mockResolvedValue(saved());
  saveProperty.mockReset();
  run = vi.fn().mockResolvedValue({ status: 'ready', generationId: 'inf-1', variations: variations() });
  uploadPhoto = vi.fn().mockResolvedValue('3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f.jpg');
  onOpenListing = vi.fn();
  layoutTemplates = [];
  loadLayouts = vi.fn(async () => layoutTemplates);
  discardPreview();
  useCanvasStore.getState().loadCanvas({ elements: [headline], canvasWidth: 1080, canvasHeight: 1080, history: { past: [], future: [] } });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = undefined; document.body.innerHTML = ''; discardPreview(); });

describe('US-EDIT-068 entry and photo first', () => {
  it('AC1 without a saved Property it asks to save the listing first and starts nothing', async () => {
    await render(null);
    expect(document.body.textContent).toContain('Save this listing first');
    await click('Open Listing');
    expect(onOpenListing).toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
    expect(getProperty).not.toHaveBeenCalled();
  });

  it('TC-EDIT-068-01 a durable listing photo runs the real-photo path, with no question card', async () => {
    getProperty.mockResolvedValue(saved({ photos: [{ id: 'p1', name: 'Front', src: 'https://assets.example.test/p1.jpg' }] }));
    await render();
    // Contract change (owner decision 2026-12-24): opening the card no longer starts the paid photo run. The photo is
    // uploaded and the run sent only after "Your photo in new light" and the "Make 3 pictures · 10 credits" press.
    expect(uploadPhoto).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
    await click(NEW_LIGHT_LABEL);
    expect(run).not.toHaveBeenCalled();
    await click(MAKE_PICTURES_LABEL);
    expect(uploadPhoto).toHaveBeenCalledWith('https://assets.example.test/p1.jpg');
    expect(sent()).toHaveLength(1);
    expect(sent()[0].photoReference).toBe('3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f.jpg');
    expect(sent()[0].illustrativeProperty).toBeUndefined();
    expect(sent()[0].prompt).toContain('12 Carter Road');
    expect(document.querySelector('[aria-label="Describe the home"]')).toBeNull();
  });

  it('TC-EDIT-068-12 a 4:5 canvas and the listing type are sent; each option shows its own name', async () => {
    useCanvasStore.setState({ canvasWidth: 1080, canvasHeight: 1350 });
    const listing = saved({ photos: [{ id: 'p1', name: 'Front', src: 'https://assets.example.test/p1.jpg' }] });
    listing.record.property.type = 'Villa';
    getProperty.mockResolvedValue(listing);
    await render();
    // Contract change (owner decision 2026-12-24): the run starts only after the confirmation press. Without a
    // layout (this test) the picture still follows the canvas shape; with one it follows the hero slot (TC-EDIT-074-06).
    await click(NEW_LIGHT_LABEL); await click(MAKE_PICTURES_LABEL);
    expect(sent()[0]).toMatchObject({ orientation: 'portrait', shape: '4x5', homeType: 'Villa' });
    const named = resolveDesignFromListing(variations().map((v, i) => ({ ...v, optionName: ['Golden hour', 'Blue dusk', 'Clear morning'][i] })));
    expect(named.status === 'ready' && named.variants.map(v => v.name)).toEqual(['Golden hour', 'Blue dusk', 'Clear morning']);
    const older = resolveDesignFromListing(variations());
    expect(older.status === 'ready' && older.variants.map(v => v.name)).toEqual(['Option 1', 'Option 2', 'Option 3']);
  });

  it('TC-EDIT-068-13 any listing photo is sent as a JPEG of a sensible size; one the browser cannot read goes as it is', async () => {
    const sentFiles: File[] = [];
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/api/proxy-image')) return { ok: true, blob: async () => new Blob(['avif bytes'], { type: 'image/png' }) };
      sentFiles.push((init!.body as FormData).get('photo') as File);
      return { ok: true, json: async () => ({ photoId: 'id.jpg' }) };
    }) as unknown as typeof fetch;
    const drawn: number[][] = [];
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 5328, height: 3552, close: vi.fn() })));
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect: vi.fn(), drawImage: (_: unknown, x: number, y: number, w: number, h: number) => drawn.push([x, y, w, h]) } as never);
    const encode = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) => done(new Blob(['jpeg'], { type })));
    try {
      await expect(uploadListingPhoto('https://assets.example.test/p1.png', fetcher)).resolves.toBe('id.jpg');
      expect(drawn).toEqual([[0, 0, 2560, 1707]]);
      expect([sentFiles[0].name, sentFiles[0].type]).toEqual(['listing.jpg', 'image/jpeg']);
      vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('unsupported')));
      await uploadListingPhoto('https://assets.example.test/p1.png', fetcher);
      expect([sentFiles[1].name, sentFiles[1].type]).toEqual(['listing.png', 'image/png']);
    } finally { context.mockRestore(); encode.mockRestore(); vi.unstubAllGlobals(); }
  });

  it('TC-EDIT-068-02 no photo → Upload photo / Generate an image instead; nothing sent before a choice', async () => {
    getProperty.mockResolvedValue(saved({ photos: [{ id: 'p1', name: 'Inline', src: 'data:image/png;base64,AAAA' }] }));
    await render();
    expect(document.body.textContent).toContain('Add a listing photo for the best result');
    expect(button('Upload photo')).toBeTruthy();
    expect(button('Generate an image instead')).toBeTruthy();
    expect(run).not.toHaveBeenCalled();
    expect(uploadPhoto).not.toHaveBeenCalled();
    await click('Upload photo');
    expect(onOpenListing).toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });
});

describe('US-EDIT-068 question card', () => {
  async function openQuestions() { await render(); await click('Generate an image instead'); }

  it('TC-EDIT-068-04 feature chips come only from the Listing, pre-chosen', async () => {
    await openQuestions();
    const chips = [...document.querySelectorAll('[aria-label="Listing features"] button')];
    expect(chips.map(c => c.textContent)).toEqual(['Garden', 'Covered parking']);
    expect(chips.every(c => c.getAttribute('aria-pressed') === 'true')).toBe(true);
  });

  it('TC-EDIT-068-03/AC4 the acknowledgement line sits above Generate (with the cost); Generate sends the answers and acknowledged: true', async () => {
    await openQuestions();
    const ack = document.querySelector('.v3-dfl-ack')!;
    expect(ack.textContent).toBe(ACKNOWLEDGEMENT_LINE);
    expect(ACKNOWLEDGEMENT_LINE).toBe("This creates an illustrative image, not a photo of the property. I'll disclose it where required.");
    const generate = button(`Generate · ${AI_DESIGN_COST_LABEL}`)!;
    expect(AI_DESIGN_COST_LABEL).toBe('10 credits');
    expect(ack.nextElementSibling?.contains(generate)).toBe(true);
    expect(document.querySelector('[aria-label="Describe the home"] input[type=checkbox]')).toBeNull();
    await click('Living room');
    await click('Villa');
    await click('Traditional Indian');
    act(() => { const s = document.querySelector<HTMLSelectElement>('[aria-label="Storeys"]')!; s.value = '2'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await click('Covered parking'); // un-choose
    type(document.querySelector('textarea')!, 'Evening light, warm');
    await click(`Generate · ${AI_DESIGN_COST_LABEL}`);
    expect(sent()).toEqual([expect.objectContaining({
      illustrativeProperty: { propertyId: 'prop-1', acknowledged: true, note: 'Evening light, warm',
        answers: { view: 'living-room', homeType: 'villa', style: 'traditional-indian', storeys: 2, features: ['Garden'] } },
    })]);
    expect(sent()[0].photoReference).toBeUndefined();
  });

  it('TC-EDIT-068-06 Skip sends the defaults', async () => {
    await openQuestions();
    await click('Bedroom');
    await click('Skip');
    await click(`Generate · ${AI_DESIGN_COST_LABEL}`);
    expect(sent()[0].illustrativeProperty).toEqual({ propertyId: 'prop-1', acknowledged: true, answers: DEFAULT_ANSWERS });
    expect(DEFAULT_ANSWERS).toEqual({ view: 'exterior', homeType: 'apartment', style: 'modern', features: [] });
  });

  it('TC-EDIT-068-04b an unlisted feature in the note shows a message and Add to Listing; Generate stays enabled', async () => {
    await openQuestions();
    type(document.querySelector('textarea')!, 'Sunset with a swimming pool by the garden');
    expect(document.body.textContent).toContain("Your listing doesn't have a pool, so it won't be in the image.");
    expect(document.body.textContent).not.toContain("doesn't have a garden");
    expect(button(`Generate · ${AI_DESIGN_COST_LABEL}`)!.disabled).toBe(false);

    const updated = saved({ features: ['Garden', 'Covered parking', 'pool'] });
    getProperty.mockResolvedValue(saved());
    saveProperty.mockResolvedValue({ ...updated, version: 5 });
    await click('Add pool to Listing');
    expect(saveProperty).toHaveBeenCalledWith(expect.objectContaining({ property: expect.objectContaining({ features: ['Garden', 'Covered parking', 'pool'] }) }), { id: 'prop-1', expectedVersion: 4 });
    const chips = [...document.querySelectorAll('[aria-label="Listing features"] button')];
    expect(chips.map(c => c.textContent)).toContain('pool');
    expect(document.body.textContent).not.toContain("doesn't have a pool");
  });

  it('the note check matches the server rule (shared vocabulary)', () => {
    expect(unlistedNoteFeatures('rooftop jacuzzi and lawn', ['Garden'])).toEqual(['rooftop', 'jacuzzi']);
  });
});

describe('US-EDIT-068 results', () => {
  async function generateIllustrative() {
    await render(); await click('Generate an image instead'); await click(`Generate · ${AI_DESIGN_COST_LABEL}`);
  }

  it('AC5 three options preview, each labelled and keeping the design’s linked text; Keep is one undo step', async () => {
    await generateIllustrative();
    const preview = useV3DesignPreview.getState();
    expect(preview.variants).toHaveLength(3);
    for (const candidate of preview.variants) {
      if (candidate.kind !== 'design') throw new Error('design candidate expected');
      const image = candidate.elements.find(el => el.type === 'image') as ImageElement;
      expect(image.aiLabel).toEqual({ kind: 'illustrative-property', on: true, auditId: 'audit-1' });
      expect(image.zIndex).toBeLessThan(headline.zIndex);
      expect(candidate.elements.find(el => el.id === 'text-1')).toEqual(headline);
    }
    expect(useCanvasStore.getState().elements).toEqual([headline]); // preview only
    await click('Keep');
    const kept = useCanvasStore.getState();
    expect(kept.elements).toHaveLength(2);
    expect(kept.history.past).toHaveLength(1);
    act(() => kept.undo());
    expect(useCanvasStore.getState().elements).toEqual([headline]);
  });

  it('TC-EDIT-068-04c leftOutFeatures → "I left out the pool" with Add pool to Listing', async () => {
    run.mockResolvedValue({ status: 'ready', generationId: 'inf-1', variations: variations({ leftOutFeatures: ['pool'] }) });
    await generateIllustrative();
    expect(document.body.textContent).toContain(leftOutMessage(['pool']));
    expect(leftOutMessage(['pool'])).toBe("I left out the pool: it isn't in your listing.");
    expect(button('Add pool to Listing')).toBeTruthy();
  });

  it('AC7 402 → Not enough credits · See plans, no preview', async () => {
    run.mockResolvedValue({ status: 'out-of-credits' });
    await generateIllustrative();
    expect(document.body.textContent).toContain('Not enough credits · See plans');
    expect(document.querySelector('a[href="/pricing"]')).not.toBeNull();
    expect(useV3DesignPreview.getState().variants).toHaveLength(0);
  });

  it('AC7 a failed run says the design is unchanged and no credits were used', async () => {
    run.mockResolvedValue({ status: 'failed' });
    await generateIllustrative();
    expect(document.body.textContent).toContain(FAILED_RUN_MESSAGE);
    expect(FAILED_RUN_MESSAGE).toBe("The designs didn't finish. Your design is unchanged. No credits were used.");
    expect(useCanvasStore.getState().elements).toEqual([headline]);
  });

  it('AC7 guard: every request this flow sends has a photo or the illustrative choice (422 cannot occur)', async () => {
    getProperty.mockResolvedValue(saved({ photos: [{ id: 'p1', name: 'Front', src: 'https://assets.example.test/p1.jpg' }] }));
    await render();
    // Contract change (owner decision 2026-12-24): the photo run is sent on "Make 3 pictures", not on opening.
    await click(NEW_LIGHT_LABEL); await click(MAKE_PICTURES_LABEL);
    await act(async () => root!.unmount()); root = undefined; host?.remove();
    getProperty.mockResolvedValue(saved());
    await generateIllustrative();
    expect(sent()).toHaveLength(2);
    for (const input of sent()) expect(!!input.photoReference !== !!input.illustrativeProperty).toBe(true);
    expect(buildIllustrativeRequest('p', DEFAULT_ANSWERS, '  ').acknowledged).toBe(true);
  });

  it('runAiDesign: 402 is out of credits; a failed status is failed; completed returns the variations', async () => {
    const wait = () => Promise.resolve();
    const api = { generate: vi.fn().mockRejectedValue(new ApiError('Not enough credits', 402, 'out_of_credits')), getStatus: vi.fn(), getVariations: vi.fn() };
    await expect(runAiDesign({ prompt: 'x' }, { api, wait })).resolves.toEqual({ status: 'out-of-credits' });
    api.generate.mockResolvedValue({ id: 'inf-9', status: 'processing' });
    api.getStatus.mockResolvedValueOnce({ id: 'inf-9', status: 'processing' }).mockResolvedValueOnce({ id: 'inf-9', status: 'failed' });
    await expect(runAiDesign({ prompt: 'x' }, { api, wait })).resolves.toEqual({ status: 'failed' });
    api.getStatus.mockResolvedValue({ id: 'inf-9', status: 'completed' });
    api.getVariations.mockResolvedValue(variations());
    await expect(runAiDesign({ prompt: 'x' }, { api, wait })).resolves.toMatchObject({ status: 'ready', generationId: 'inf-9' });
  });
});

describe('TC-EDIT-068-07 Replace with real photo', () => {
  it('appears on a kept generated property image and removes its label', async () => {
    const { V3ElementToolbar } = await import('../../V3ElementToolbar');
    const image = {
      id: 'ai-1', type: 'image', name: 'Illustrative image', x: 0, y: 0, width: 1080, height: 1080, rotation: 0, opacity: 1, zIndex: 0, visible: true, locked: false,
      src: 'https://cdn.example.test/v1.jpg', isAiImport: true, aiComposition: 'background', objectFit: 'cover', cornerRadius: 0, flipHorizontal: false, flipVertical: false,
      colorOverlay: null, filters: { brightness: 100, contrast: 100, saturation: 100 }, aiLabel: { kind: 'illustrative-property', on: true, auditId: 'audit-1' },
    } as ImageElement;
    useCanvasStore.getState().loadCanvas({ elements: [image, headline], selectedElementIds: ['ai-1'], history: { past: [], future: [] } });
    uploadV3Image.mockResolvedValue({ src: 'https://assets.example.test/real.jpg', name: 'real.jpg' });
    host = document.createElement('div'); document.body.append(host); root = createRoot(host);
    await act(async () => root!.render(<V3ElementToolbar element={image} onEditImage={() => undefined} />));
    const replace = button('Replace with real photo')!;
    expect(replace).toBeTruthy();
    const input = document.querySelector<HTMLInputElement>('input[type=file]')!;
    const file = new File(['x'], 'real.jpg', { type: 'image/jpeg' });
    Object.defineProperty(input, 'files', { value: [file] });
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    await act(async () => { await Promise.resolve(); });
    const after = useCanvasStore.getState().elements.find(el => el.id === 'ai-1') as ImageElement;
    expect(after.src).toBe('https://assets.example.test/real.jpg');
    expect(after.aiLabel).toBeUndefined();
    expect(after.isAiImport).toBeUndefined();
  });
});

describe('US-EDIT-074 layouts, picture choice and confirmation', () => {
  const PHOTO = 'https://assets.example.test/p1.jpg';
  // Contract change (owner feedback 2026-12-26): between layouts of the same shape, fewer empty fields wins. A listing
  // with the brand and contact an agent normally has keeps these tests on the same first layout as before.
  const complete = (listing: ReturnType<typeof saved>) => {
    Object.assign(listing.record.agent, { name: 'Asha Rao', phone: '+91 98200 00000' });
    listing.record.brand.name = 'Skyline Realty';
    return listing;
  };
  const withPhoto = () => getProperty.mockResolvedValue(complete(saved({ photos: [{ id: 'p1', name: 'Front', src: PHOTO }] })));
  const photoVariations = () => [1, 2, 3].map(i => ({
    id: `inf-1_var_${i}`, imageUrl: `https://cdn.example.test/inf-1/v${i}.jpg`, title: '', description: '', composition: 'background',
    optionName: ['Golden hour', 'Blue dusk', 'Clear morning'][i - 1], leftOutFeatures: [],
  })) as ResultVariation[];
  const heroOf = (candidate: unknown) => (candidate as { elements: ImageElement[] }).elements.find(el => el.type === 'image' && el.slot === 'property.heroImage')!;
  const layoutNames = () => [...document.querySelectorAll('[aria-label="Layouts"] button')].map(b => b.textContent);
  beforeEach(() => {
    layoutTemplates = PREMIUM_CANVAS_TEMPLATES.map(t => ({ id: t.id, name: t.name, thumbnail: t.image, canvasData: structuredClone(t.canvasData), proven: t.proven }));
    getProperty.mockResolvedValue(complete(saved()));
  });

  it('TC-EDIT-074-03 the card opens on three ranked layouts filled with the listing, previewed with its photo; nothing is sent', async () => {
    withPhoto();
    await render();
    expect(loadLayouts).toHaveBeenCalledTimes(1);
    // Contract change (owner decision 2026-12-29): the new portrait post is closer to square than the MLS sheet.
    expect(layoutNames()).toEqual(['Luxury Home Showcase', 'WhatsApp Listing Post', 'Luxury Home Showcase — Portrait Post']);
    expect(document.querySelectorAll('[aria-label="Layouts"] img')).toHaveLength(3);
    const preview = useV3DesignPreview.getState();
    expect(preview.variants).toHaveLength(3);
    for (const candidate of preview.variants) expect(heroOf(candidate).src).toBe(PHOTO);
    const firstHeadline = (preview.variants[0] as { elements: TextElement[] }).elements.find(el => el.slot === 'property.headline')!;
    expect(firstHeadline.content).toBe('Sunlit home');
    expect(useCanvasStore.getState().elements).toEqual([headline]); // preview only
    await click('WhatsApp Listing Post');
    expect(useV3DesignPreview.getState().variantIndex).toBe(1);
    expect(button('WhatsApp Listing Post')!.getAttribute('aria-pressed')).toBe('true');
    expect(run).not.toHaveBeenCalled();
    expect(uploadPhoto).not.toHaveBeenCalled();
    await click('Use this layout');
    expect(button(AS_IT_IS_LABEL)).toBeTruthy();
    expect(button(NEW_LIGHT_LABEL)).toBeTruthy();
    expect(NEW_LIGHT_LABEL).toBe('Your photo in new light · 10 credits');
    expect(run).not.toHaveBeenCalled();
  });

  it('TC-EDIT-074-03 without a photo the hero shows the grey placeholder; after the layout comes the existing photo-first choice', async () => {
    await render();
    expect(heroOf(useV3DesignPreview.getState().variants[0]).src).toBe(PLACEHOLDER_PHOTO);
    await click('Use this layout');
    expect(document.body.textContent).toContain('Add a listing photo for the best result');
    expect(document.body.textContent).not.toContain(NO_LAYOUTS_MESSAGE);
    expect(button('Generate an image instead')).toBeTruthy();
    expect(run).not.toHaveBeenCalled();
  });

  it('TC-EDIT-074-04 "Your photo as it is" finishes free in the chosen layout; Keep is one undo step and links the listing', async () => {
    withPhoto();
    await render();
    await click('Use this layout');
    await click(AS_IT_IS_LABEL);
    expect(run).not.toHaveBeenCalled();
    expect(uploadPhoto).not.toHaveBeenCalled();
    const options = [...document.querySelectorAll('[aria-label="Result options"] button')];
    expect(options.map(o => o.textContent)).toEqual(['Your photo']);
    expect(options[0].querySelector('img')!.getAttribute('src')).toBe(PHOTO);
    expect(document.querySelector('.v3-result-cost')).toBeNull(); // Free
    expect(heroOf(useV3DesignPreview.getState().variants[0])).toMatchObject({ src: PHOTO });
    expect(heroOf(useV3DesignPreview.getState().variants[0]).aiLabel).toBeUndefined();
    await click('Keep');
    const kept = useCanvasStore.getState();
    expect(kept.history.past).toHaveLength(1);
    expect(heroOf({ elements: kept.elements }).src).toBe(PHOTO);
    expect(kept.canvasOrigin).toEqual({ templateId: 'premium-square-listing' });
    expect(useV3ListingStore.getState().snapshot.appliedListingId).toBe('prop-1');
    act(() => kept.undo());
    expect(useCanvasStore.getState().elements).toEqual([headline]);
  });

  it('TC-EDIT-074-05 "Your photo in new light" asks to confirm; Back sends nothing; the photo is uploaded and sent only on "Make 3 pictures · 10 credits"', async () => {
    withPhoto();
    await render();
    await click('Use this layout');
    await click(NEW_LIGHT_LABEL);
    expect(document.body.textContent).toContain('Golden hour, Blue dusk and Clear morning');
    expect(MAKE_PICTURES_LABEL).toBe('Make 3 pictures · 10 credits');
    await click('Back');
    expect(button(AS_IT_IS_LABEL)).toBeTruthy();
    expect(uploadPhoto).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
    await click(NEW_LIGHT_LABEL);
    await click(MAKE_PICTURES_LABEL);
    expect(uploadPhoto).toHaveBeenCalledTimes(1);
    expect(uploadPhoto).toHaveBeenCalledWith(PHOTO);
    expect(sent()).toHaveLength(1);
    expect(sent()[0]).toMatchObject({ photoReference: '3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f.jpg', quality: 'standard' });
    expect(sent()[0].illustrativeProperty).toBeUndefined();
  });

  it('TC-EDIT-074-06 the picture is asked for in the hero slot shape (Luxury: tall hero on a square canvas → portrait, no 4x5)', async () => {
    withPhoto();
    await render();
    await click('Use this layout');
    await click(NEW_LIGHT_LABEL); await click(MAKE_PICTURES_LABEL);
    expect(sent()[0].orientation).toBe('portrait');
    expect(sent()[0].shape).toBeUndefined();
  });

  it('TC-EDIT-074-07 three results in the chosen layout: picture in the hero slot, thumbnails and option names, no label on photo versions', async () => {
    withPhoto();
    run.mockResolvedValue({ status: 'ready', generationId: 'inf-1', variations: photoVariations() });
    await render();
    await click('WhatsApp Listing Post');
    await click('Use this layout');
    await click(NEW_LIGHT_LABEL); await click(MAKE_PICTURES_LABEL);
    expect(sent()[0].orientation).toBe('landscape'); // WhatsApp Post hero: 1080 × 620
    const options = [...document.querySelectorAll('[aria-label="Result options"] button')];
    expect(options.map(o => o.textContent)).toEqual(['Golden hour', 'Blue dusk', 'Clear morning']);
    expect(options.map(o => o.querySelector('img')!.getAttribute('src'))).toEqual([1, 2, 3].map(i => `https://cdn.example.test/inf-1/v${i}.jpg`));
    const preview = useV3DesignPreview.getState();
    expect(preview.variants).toHaveLength(3);
    preview.variants.forEach((candidate, i) => {
      const hero = heroOf(candidate);
      expect(hero.src).toBe(`https://cdn.example.test/inf-1/v${i + 1}.jpg`);
      expect(hero.aiLabel).toBeUndefined();
      expect(hero.isAiImport).toBeUndefined();
    });
    await click('Blue dusk');
    await click('Keep');
    const kept = useCanvasStore.getState();
    expect(kept.history.past).toHaveLength(1);
    expect(heroOf({ elements: kept.elements }).src).toBe('https://cdn.example.test/inf-1/v2.jpg');
    expect(kept.canvasOrigin).toEqual({ templateId: 'premium-whatsapp-listing-post' });
  });

  it('TC-EDIT-074-07 Discard leaves the design unchanged', async () => {
    withPhoto();
    await render();
    await click('Use this layout');
    await click(AS_IT_IS_LABEL);
    await click('Discard');
    expect(useV3DesignPreview.getState().variants).toHaveLength(0);
    expect(useCanvasStore.getState().elements).toEqual([headline]);
  });

  it('TC-EDIT-074-08 no photo: layout, then the illustrative card; the labelled picture lands in the hero slot', async () => {
    await render();
    await click('Use this layout');
    await click('Generate an image instead');
    await click(`Generate · ${AI_DESIGN_COST_LABEL}`);
    expect(sent()).toHaveLength(1);
    expect(sent()[0].illustrativeProperty).toMatchObject({ propertyId: 'prop-1', acknowledged: true });
    expect(sent()[0].orientation).toBe('portrait');
    for (const candidate of useV3DesignPreview.getState().variants)
      expect(heroOf(candidate).aiLabel).toEqual({ kind: 'illustrative-property', on: true, auditId: 'audit-1' });
  });

  it('TC-EDIT-074-09 a failed run or no credits ends the layout preview; the design is unchanged', async () => {
    withPhoto();
    run.mockResolvedValue({ status: 'failed' });
    await render();
    await click('Use this layout');
    await click(NEW_LIGHT_LABEL); await click(MAKE_PICTURES_LABEL);
    expect(document.body.textContent).toContain(FAILED_RUN_MESSAGE);
    expect(useV3DesignPreview.getState().variants).toHaveLength(0);
    expect(useCanvasStore.getState().elements).toEqual([headline]);
    await act(async () => root!.unmount()); root = undefined; host?.remove();
    run.mockResolvedValue({ status: 'out-of-credits' });
    await render();
    await click('Use this layout');
    await click(NEW_LIGHT_LABEL); await click(MAKE_PICTURES_LABEL);
    expect(document.body.textContent).toContain('Not enough credits · See plans');
    expect(useV3DesignPreview.getState().variants).toHaveLength(0);
  });

  it('TC-EDIT-074-01 no usable layout: the card says so and the photo choice works on the current design', async () => {
    withPhoto();
    layoutTemplates = [];
    await render();
    expect(document.body.textContent).toContain(NO_LAYOUTS_MESSAGE);
    expect(button(AS_IT_IS_LABEL)).toBeUndefined();
    expect(button(NEW_LIGHT_LABEL)).toBeTruthy();
    loadLayouts.mockRejectedValue(new Error('offline'));
    await act(async () => root!.unmount()); root = undefined; host?.remove();
    await render();
    expect(document.body.textContent).toContain(NO_LAYOUTS_MESSAGE);
  });
});
