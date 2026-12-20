// US-EDIT-051 T2 — the generate-background resolver on the US-EDIT-062/063 server contract.
//   start:   generationsApi.generate({ prompt, backdrop: { propertyId, mood?, requestId } }) → { id }   (never a photo)
//   follow:  generationsApi.getStatus(id) (stepLabel reported as it changes) until completed | failed
//   result:  generationsApi.getVariations(id) → ≤3 candidates; creditsCharged + getCredits().remaining → cost line
//
//   TC-EDIT-051-02   sends backdrop { propertyId, mood, requestId }; no photoReference, URL or data:
//   TC-EDIT-051-03   candidate vs committed: every text element deep-equal; only the background layer differs
//   TC-EDIT-051-06   a retry of the same press reuses requestId; a remount starts nothing
//   TC-EDIT-051-08   no saved Property → "save the listing first", no request
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { discardPreview, pickVariant, startPreview, useV3DesignPreview } from '../../../../../hooks/useV3DesignPreview';
import { ApiError } from '../../../../../lib/queryClient';
import { generationsApi } from '../../../../../lib/api';
import { resolveResult } from '../resolvers';
import { BACKDROPS_FAILED, BACKDROPS_NEED_LISTING, BACKDROPS_NO_PHOTO_NOTE, forgetBackdropRuns } from '../resolvers/background';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { createListingSnapshot } from '../../../../../lib/v3ListingWorkflow';

vi.mock('../../../../../lib/api', async importOriginal => {
  const real = await importOriginal<any>();
  return { ...real, generationsApi: { ...real.generationsApi, generate: vi.fn(), getStatus: vi.fn(), getVariations: vi.fn(), getCredits: vi.fn() } };
});
const api = generationsApi as unknown as Record<'generate' | 'getStatus' | 'getVariations' | 'getCredits', ReturnType<typeof vi.fn>>;

const REQUEST_ID = '9b2f6c1e-4d3a-4f2b-8e1c-7a6b5c4d3e2f';
const SERVER = (extra: object = {}) => ({ kind: 'background', propertyId: 'prop-1', mood: 'a Diwali evening', requestId: REQUEST_ID, names: ['Diya glow', 'Rangoli warmth', 'Lantern evening'], ...extra });
const variations = (n = 3, extra: object = { creditsCharged: 5, backdropUsedPhoto: true, auditId: 'audit-bg-1' }) => Array.from({ length: n }, (_, i) => ({
  id: `v${i}`, imageUrl: `https://media.example.com/infographics/gen1/image-v${i}.jpg`, title: `t${i}`, description: '', composition: 'background', ...extra,
}));
const bgImage = (extra: object = {}) => ({ ...createTextElement(0, 0, ''), type: 'image', id: 'bg', name: 'Background', src: 'data:image/png;base64,OLD', isAiImport: true,
  aiComposition: 'background', aiSourceUrl: 'https://old.example.com/bg.png', width: 800, height: 600, zIndex: 0, objectFit: 'cover', cornerRadius: 0, flipHorizontal: false,
  flipVertical: false, colorOverlay: null, filters: { brightness: 100, contrast: 100, saturation: 100 }, ...extra });
const photo = () => bgImage({ id: 'photo', name: 'Photo', aiComposition: undefined, isAiImport: false, aiSourceUrl: undefined, src: 'https://p.example.com/p.jpg', zIndex: 1, width: 300, height: 200 });
const texts = () => [
  { ...createTextElement(10, 10, '₹4.2 Cr'), id: 't-price', slot: 'property.price', zIndex: 2 },
  { ...createTextElement(10, 80, 'Call 98200 12345 now'), id: 't-free', zIndex: 3 },
];
const seed = (elements: any[]) => useCanvasStore.setState({ elements, canvasWidth: 800, canvasHeight: 600, canvasOrigin: null, history: { past: [], future: [] } } as never);
const setPhotos = (srcs: string[]) => {
  const snap = createListingSnapshot();
  snap.applied.photos = srcs.map((src, i) => ({ id: `ph${i}`, name: `p${i}`, src }));
  useV3ListingStore.setState({ snapshot: snap });
};
const run = async (data: unknown, onProgress?: (s: string) => void) => {
  const p = Promise.resolve(resolveResult('generate-background', data, onProgress)) as Promise<any>;
  await vi.runAllTimersAsync();
  return await p;
};
const isText = (e: any) => e.type === 'text';

beforeEach(() => {
  vi.useFakeTimers();
  forgetBackdropRuns();
  discardPreview();
  (['generate', 'getStatus', 'getVariations', 'getCredits'] as const).forEach(k => api[k].mockReset());
  api.generate.mockResolvedValue({ id: 'gen1', status: 'processing' });
  api.getStatus
    .mockResolvedValueOnce({ id: 'gen1', status: 'processing', step: 1, stepLabel: 'Analyzing property details...', progress: 20 })
    .mockResolvedValueOnce({ id: 'gen1', status: 'processing', step: 3, stepLabel: 'Generating 3 images...', progress: 60 })
    .mockResolvedValue({ id: 'gen1', status: 'completed', step: 5, stepLabel: 'Generation complete!', progress: 100 });
  api.getVariations.mockResolvedValue(variations());
  api.getCredits.mockResolvedValue({ remaining: 245, granted: 300, used: 55, cycleEnd: '2026-12-20T06:00:00.000Z' });
  seed([bgImage(), photo(), ...texts()]);
  setPhotos(['https://media.example.com/design-media/org-1/front.jpg']);
});
afterEach(() => { vi.useRealTimers(); useV3ListingStore.setState({ snapshot: createListingSnapshot() }); });

describe('TC-EDIT-051-02 the start', () => {
  it('starts one generation with backdrop { propertyId, mood, requestId } and nothing else photo-like', async () => {
    await run(SERVER());
    expect(api.generate).toHaveBeenCalledTimes(1);
    const body = api.generate.mock.calls[0][0];
    expect(body.backdrop).toEqual({ propertyId: 'prop-1', mood: 'a Diwali evening', requestId: REQUEST_ID });
    expect(body).not.toHaveProperty('photoReference');
    expect(JSON.stringify(body)).not.toMatch(/https?:|data:|photo/i);
  });

  it('an empty mood is left out', async () => {
    await run(SERVER({ mood: '' }));
    expect(api.generate.mock.calls[0][0].backdrop).toEqual({ propertyId: 'prop-1', requestId: REQUEST_ID });
  });

  it('follows status, reporting each new step label, before reading variations', async () => {
    const steps: string[] = [];
    await run(SERVER(), s => steps.push(s));
    expect(steps).toEqual(['Analyzing property details...', 'Generating 3 images...', 'Generation complete!']);
    expect(Math.min(...api.getVariations.mock.invocationCallOrder)).toBeGreaterThan(Math.max(...api.getStatus.mock.invocationCallOrder));
  });

  it('malformed results start nothing', async () => {
    for (const bad of [null, { kind: 'design-ideas' }, SERVER({ requestId: undefined }), SERVER({ requestId: 'press-1' })]) {
      expect((await run(bad)).status).toBe('unavailable');
    }
    expect(api.generate).not.toHaveBeenCalled();
  });
});

describe('TC-EDIT-051-12 the canvas shape and the pictures to choose from', () => {
  it.each([[1080, 1350, 'portrait'], [1080, 1080, 'square'], [1600, 900, 'landscape']])('%i × %i → %s', async (canvasWidth, canvasHeight, orientation) => {
    useCanvasStore.setState({ canvasWidth, canvasHeight } as never);
    await run(SERVER());
    expect(api.generate.mock.calls[0][0].orientation).toBe(orientation);
  });

  it('each option shows its own image', async () => {
    const r = await run(SERVER());
    expect(r.variants.map((v: any) => v.thumbnail)).toEqual(variations().map(v => v.imageUrl));
  });
});

describe('TC-EDIT-051-15 a feature the agent chose to keep', () => {
  it('is sent to the start, labelled and explained, even without a photo', async () => {
    api.getVariations.mockResolvedValue(variations().map(v => ({ ...v, backdropUsedPhoto: false, addedFeatures: ['pool'], auditId: 'audit-1' })));
    const r = await run({ ...SERVER(), acceptedFeatures: ['pool'] });
    expect(api.generate.mock.calls[0][0].backdrop.acceptedFeatures).toEqual(['pool']);
    expect(r.note).toContain('You chose to include pool');
    for (const c of r.candidates) expect(c.elements.find((el: any) => el.aiComposition === 'background').aiLabel).toEqual({ kind: 'illustrative', on: true, auditId: 'audit-1' });
  });

  it('without an audit id nothing is shown', async () => {
    api.getVariations.mockResolvedValue(variations().map(({ auditId: _a, ...v }: any) => ({ ...v, backdropUsedPhoto: false, addedFeatures: ['pool'] })));
    expect((await run({ ...SERVER(), acceptedFeatures: ['pool'] })).status).toBe('notice');
  });
});

describe('TC-EDIT-051-17 a typical home made from words', () => {
  it('is labelled, says it is not the property, and never asks for a photo', async () => {
    api.getVariations.mockResolvedValue(variations().map(v => ({ ...v, backdropUsedPhoto: false, backdropShowsHome: true })));
    const r = await run(SERVER());
    expect(r.note).toBe('These show a typical home, not your property.');
    for (const c of r.candidates) expect(c.elements.find((el: any) => el.aiComposition === 'background').aiLabel).toMatchObject({ kind: 'illustrative', on: true });
  });
});

describe('TC-EDIT-051-19 a 4:5 canvas', () => {
  it.each([[1080, 1350, '4x5'], [1080, 1920, undefined], [1080, 1080, undefined], [1600, 900, undefined]])('%i × %i → %s', async (canvasWidth, canvasHeight, shape) => {
    useCanvasStore.setState({ canvasWidth, canvasHeight });
    await run(SERVER());
    expect(api.generate.mock.calls[0][0].backdrop.shape).toBe(shape);
  });
});

describe('TC-EDIT-051-03 only the background layer changes', () => {
  it('three named candidates; every text element and the photo are the committed objects', async () => {
    const committed = structuredClone(useCanvasStore.getState().elements);
    const r = await run(SERVER());
    expect(r.status).toBe('ready');
    expect(r.variants.map((v: any) => v.name)).toEqual(['Diya glow', 'Rangoli warmth', 'Lantern evening']);
    expect(r.candidates).toHaveLength(3);
    r.candidates.forEach((c: any, i: number) => {
      expect(JSON.stringify(c.elements.filter(isText))).toBe(JSON.stringify(committed.filter(isText)));
      expect(c.elements.find((e: any) => e.id === 'photo')).toEqual(committed.find(e => e.id === 'photo'));
      const bg = c.elements.find((e: any) => e.id === 'bg');
      expect(bg).toMatchObject({ aiSourceUrl: `https://media.example.com/infographics/gen1/image-v${i}.jpg`, aiComposition: 'background', isAiImport: true });
      expect(c.elements.map((e: any) => e.id)).toEqual(committed.map(e => e.id));
    });
    expect(r.changed).toEqual(['Backdrop']);
    expect(r.notTouched).toEqual(['photo', 'wording', 'facts']);
  });

  it('adds a backdrop below every element when the design has none; texts untouched', async () => {
    seed([photo(), ...texts()]);
    const committed = structuredClone(useCanvasStore.getState().elements);
    const r = await run(SERVER());
    for (const c of r.candidates) {
      expect(JSON.stringify(c.elements.filter(isText))).toBe(JSON.stringify(committed.filter(isText)));
      const bg = c.elements.find((e: any) => e.aiComposition === 'background');
      expect(bg.zIndex).toBeLessThan(Math.min(...committed.map(e => e.zIndex)));
      expect(c.elements[0]).toBe(bg);
    }
  });

  it('Keep applies the picked backdrop as one undo step; Undo restores the previous one', async () => {
    const before = structuredClone(useCanvasStore.getState().elements);
    const r = await run(SERVER());
    startPreview(r.candidates);
    pickVariant(1);
    expect(useCanvasStore.getState().elements).toEqual(before); // a preview never commits
    expect(r.onKeep().kept).toBe(true);
    const s = useCanvasStore.getState();
    expect(s.history.past).toHaveLength(1);
    expect(s.elements.find(e => e.id === 'bg')).toMatchObject({ aiSourceUrl: 'https://media.example.com/infographics/gen1/image-v1.jpg' });
    expect(JSON.stringify(s.elements.filter(isText))).toBe(JSON.stringify(before.filter(isText)));
    s.undo();
    expect(useCanvasStore.getState().elements).toEqual(before);
  });

  it('caps at three; fewer variations → fewer candidates; non-https images are dropped', async () => {
    api.getVariations.mockResolvedValue([...variations(2), { id: 'x', imageUrl: 'data:image/png;base64,AAAA', creditsCharged: 5 }, ...variations(3)]);
    const r = await run(SERVER());
    expect(r.candidates).toHaveLength(3);
    expect(JSON.stringify(r.candidates)).not.toContain('data:image/png;base64,AAAA');
  });
});

describe('AC4 the receipt', () => {
  it('"5 credits used · N left" from creditsCharged and the balance read after the run', async () => {
    const r = await run(SERVER());
    expect(r.costLabel).toBe('5 credits used · 245 left');
    expect(Math.min(...api.getCredits.mock.invocationCallOrder)).toBeGreaterThan(Math.max(...api.getVariations.mock.invocationCallOrder));
  });

  it('no remaining count is invented when the balance read fails', async () => {
    api.getCredits.mockRejectedValue(new Error('boom'));
    expect((await run(SERVER())).costLabel).toBe('5 credits used');
  });
});

describe('AC5 errors', () => {
  it('402 out_of_credits → "Not enough credits · See plans"; no preview, no follow-up, no retry', async () => {
    api.generate.mockReset();
    api.generate.mockRejectedValue(new ApiError('Not enough credits for this action.', 402, 'out_of_credits'));
    const r = await run(SERVER());
    expect(r).toEqual({ status: 'notice', message: 'Not enough credits', actions: [{ label: 'See plans', action: 'see-plans' }] });
    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.getStatus).not.toHaveBeenCalled();
  });

  it('a failed run → the unchanged-design message saying no credits were used; canvas untouched', async () => {
    const before = structuredClone(useCanvasStore.getState().elements);
    api.getStatus.mockReset();
    api.getStatus.mockResolvedValue({ id: 'gen1', status: 'failed', errorMessage: 'Image generation failed — please try again.' });
    const r = await run(SERVER());
    expect(r).toEqual({ status: 'notice', message: BACKDROPS_FAILED, actions: [] });
    expect(BACKDROPS_FAILED).toBe("The backdrops didn't finish. Your design is unchanged. No credits were used.");
    expect(useCanvasStore.getState().elements).toEqual(before);
  });

  it('a deception refusal shows the server\'s reason', async () => {
    api.generate.mockReset();
    api.generate.mockRejectedValue(new ApiError('I can’t help hide that an image is generated.', 400, 'refused'));
    const r = await run(SERVER());
    expect(r).toMatchObject({ status: 'notice', message: 'I can’t help hide that an image is generated.' });
  });

  it('completed with no usable variations → the failure message', async () => {
    api.getVariations.mockResolvedValue([]);
    expect((await run(SERVER())).message).toBe(BACKDROPS_FAILED);
  });
});

describe('TC-EDIT-051-06 one press, one run', () => {
  it('a network error on the start is retried with the same requestId', async () => {
    api.generate.mockReset();
    api.generate.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue({ id: 'gen1', status: 'processing' });
    const r = await run(SERVER());
    expect(r.status).toBe('ready');
    expect(api.generate).toHaveBeenCalledTimes(2);
    expect(api.generate.mock.calls.map(c => c[0].backdrop.requestId)).toEqual([REQUEST_ID, REQUEST_ID]);
  });

  it('a server error is retried at most twice, then the failure message', async () => {
    api.generate.mockReset();
    api.generate.mockRejectedValue(new ApiError('Bad gateway', 502));
    expect((await run(SERVER())).message).toBe(BACKDROPS_FAILED);
    expect(api.generate).toHaveBeenCalledTimes(3);
    expect(new Set(api.generate.mock.calls.map(c => c[0].backdrop.requestId))).toEqual(new Set([REQUEST_ID]));
  });

  it('a remounted card (same result) joins the run: no second start, and it gets the latest step', async () => {
    const first = await run(SERVER());
    const steps: string[] = [];
    const again = await run(SERVER(), s => steps.push(s));
    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.getVariations).toHaveBeenCalledTimes(1);
    expect(again).toBe(first);
    expect(steps).toEqual(['Generation complete!']);
  });

  it('a new press (new requestId) is a new run', async () => {
    await run(SERVER());
    await run(SERVER({ requestId: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f' }));
    expect(api.generate).toHaveBeenCalledTimes(2);
  });
});

describe('TC-EDIT-051-08 / AC6 the listing', () => {
  it('no saved Property → "save the listing first" with Open Listing; nothing starts', async () => {
    const r = await run(SERVER({ propertyId: undefined }));
    expect(r).toEqual({ status: 'notice', message: BACKDROPS_NEED_LISTING, actions: [{ label: 'Open Listing', action: 'open-listing' }] });
    expect(api.generate).not.toHaveBeenCalled();
  });

  // Contract change (owner decision 2026-12-17): the server says whether the photo was used (backdropUsedPhoto); the
  // browser no longer guesses from the applied listing.
  it('the server says no photo was used → the card says so, even if the applied listing shows one', async () => {
    api.getVariations.mockResolvedValue(variations(3, { creditsCharged: 5, backdropUsedPhoto: false }));
    const r = await run(SERVER());
    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(r.status).toBe('ready');
    expect(r.note).toBe(BACKDROPS_NO_PHOTO_NOTE);
  });

  it('the server says the photo was used → no such note, even if the applied listing shows none', async () => {
    setPhotos(['data:image/png;base64,AAAA']);
    expect((await run(SERVER())).note).toBeUndefined();
  });

  it('a Property the server can\'t find → the save-the-listing notice', async () => {
    api.generate.mockReset();
    api.generate.mockRejectedValue(new ApiError('Property not found', 404));
    expect((await run(SERVER())).message).toBe(BACKDROPS_NEED_LISTING);
  });
});

describe('preview ownership', () => {
  it('an old card cannot keep another result\'s proposal', async () => {
    const r = await run(SERVER());
    startPreview([{ kind: 'design', elements: [] }]);
    expect(r.onKeep()).toEqual({ kept: false, skipped: [] });
    expect(useV3DesignPreview.getState().variants).toHaveLength(1);
  });
});

// Owner decision 2026-12-17 (ADR-007 §2a): a backdrop made with the listing photo as a style reference is an
// Illustrative image — labelled, on by default, recorded against the run's audit. A decorative one has no label.
//   TC-EDIT-051-09   photo-based → aiLabel { kind: 'illustrative', on: true, auditId } on the backdrop only
//   TC-EDIT-051-10   no photo → no label (and a previous backdrop's label is not carried over)
describe('TC-EDIT-051-09/10 the Illustrative label', () => {
  const labelOf = (c: any) => c.elements.find((e: any) => e.aiComposition === 'background')?.aiLabel;

  it('photo-based: every candidate backdrop carries the Illustrative label with the run\'s audit id; nothing else is labelled', async () => {
    const r = await run(SERVER());
    for (const c of r.candidates) {
      expect(labelOf(c)).toEqual({ kind: 'illustrative', on: true, auditId: 'audit-bg-1' });
      expect(c.elements.filter((e: any) => e.aiLabel).map((e: any) => e.id)).toEqual(['bg']);
    }
  });

  it('photo-based, added backdrop (design had none) is labelled too', async () => {
    seed([photo(), ...texts()]);
    const r = await run(SERVER());
    for (const c of r.candidates) expect(labelOf(c)).toEqual({ kind: 'illustrative', on: true, auditId: 'audit-bg-1' });
  });

  it('decorative (no photo): no label, and an old label on the replaced backdrop is dropped', async () => {
    seed([bgImage({ aiLabel: { kind: 'illustrative', on: true, auditId: 'old-audit' } }), photo(), ...texts()]);
    api.getVariations.mockResolvedValue(variations(3, { creditsCharged: 5, backdropUsedPhoto: false }));
    const r = await run(SERVER());
    for (const c of r.candidates) expect(labelOf(c)).toBeUndefined();
  });

  it('photo-based but no audit id → the failure message, never an unlabelled photo-based image', async () => {
    api.getVariations.mockResolvedValue(variations(3, { creditsCharged: 5, backdropUsedPhoto: true }));
    expect((await run(SERVER())).message).toBe(BACKDROPS_FAILED);
  });

  it('Keep commits the labelled backdrop', async () => {
    const r = await run(SERVER());
    startPreview(r.candidates);
    expect(r.onKeep().kept).toBe(true);
    expect((useCanvasStore.getState().elements.find(e => e.id === 'bg') as any).aiLabel).toEqual({ kind: 'illustrative', on: true, auditId: 'audit-bg-1' });
  });
});

//   TC-EDIT-051-11   features the server left out of the mood → the card says which, and why
describe('TC-EDIT-051-11 the agent is told what was left out', () => {
  const withLeftOut = (leftOutFeatures: unknown, backdropUsedPhoto = true) =>
    api.getVariations.mockResolvedValue(variations(3, { creditsCharged: 5, backdropUsedPhoto, auditId: 'audit-bg-1', leftOutFeatures }));

  it('one feature, said once although every variation carries it', async () => {
    withLeftOut(['pool']);
    expect((await run(SERVER())).note).toBe("I left out the pool: it isn't in your listing.");
  });

  it('several features', async () => {
    withLeftOut(['pool', 'garden']);
    expect((await run(SERVER())).note).toBe("I left out the pool and the garden: they aren't in your listing.");
  });

  it('no photo and a left-out feature → both are said', async () => {
    withLeftOut(['pool'], false);
    expect((await run(SERVER())).note).toBe(`I left out the pool: it isn't in your listing. ${BACKDROPS_NO_PHOTO_NOTE}`);
  });

  it.each([[[]], [undefined], ['pool']])('nothing left out (%j) → no note', async value => {
    withLeftOut(value);
    expect((await run(SERVER())).note).toBeUndefined();
  });
});
