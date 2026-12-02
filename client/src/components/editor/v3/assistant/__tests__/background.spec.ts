// US-EDIT-051 client resolver contract (AC1-AC6). Names fixed by these tests:
//  resolver file: resolvers/background.ts  (RESULT_RESOLVERS['generate-background'])
//  start:   generationsApi.generate({ prompt, photoReference?, idempotencyKey })  -> {id}
//  follow:  generationsApi.getStatus(id) until 'completed' | 'failed'; then generationsApi.getVariations(id)
//  credit:  generationsApi.getUsageQuota() AFTER start -> costLabel `1 credit used · ${remaining} left`
//  quota error (ApiError status 402|403) -> {status:'notice', message contains '0 left this month',
//           actions:[{label:'See plans', action:'see-plans'}]}   (new notice action id 'see-plans')
//  failure -> {status:'notice', message:"The backdrops didn't finish. Your design is unchanged.", actions:[]}
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { discardPreview, pickVariant, startPreview, useV3DesignPreview } from '../../../../../hooks/useV3DesignPreview';
import { ApiError } from '../../../../../lib/queryClient';
import { generationsApi } from '../../../../../lib/api';
import { resolveResult } from '../resolvers';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { createListingSnapshot } from '../../../../../lib/v3ListingWorkflow';

vi.mock('../../../../../lib/api', async importOriginal => {
  const real = await importOriginal<any>();
  return { ...real, generationsApi: { ...real.generationsApi, generate: vi.fn(), getStatus: vi.fn(), getVariations: vi.fn(), getUsageQuota: vi.fn() } };
});
const api = generationsApi as unknown as Record<'generate' | 'getStatus' | 'getVariations' | 'getUsageQuota', ReturnType<typeof vi.fn>>;

const PHOTO = 'https://cdn.example.com/listing/main.jpg';
const SERVER = (extra: object = {}) => ({ kind: 'background', prompt: 'Text-free warm dusk backdrop, no words', names: ['Warm dusk', 'Diya glow', 'Soft sky'], photoReference: PHOTO, ...extra });
const variations = (n = 3) => Array.from({ length: n }, (_, i) => ({ id: `v${i}`, imageUrl: `https://img.example.com/bg-${i}.png`, title: `t${i}`, description: '', composition: 'background' }));
const bgImage = (extra: object = {}) => ({ ...createTextElement(0, 0, ''), type: 'image', id: 'bg', name: 'Background', src: 'data:image/png;base64,OLD', isAiImport: true,
  aiComposition: 'background', aiSourceUrl: 'https://old.example.com/bg.png', width: 800, height: 600, zIndex: 0, objectFit: 'cover', cornerRadius: 0, flipHorizontal: false,
  flipVertical: false, colorOverlay: null, filters: { brightness: 100, contrast: 100, saturation: 100 }, ...extra });
const photo = () => bgImage({ id: 'photo', name: 'Photo', aiComposition: undefined, isAiImport: false, aiSourceUrl: undefined, src: 'https://p.example.com/p.jpg', zIndex: 1, width: 300, height: 200 });
const texts = () => [
  { ...createTextElement(10, 10, '$900,000'), id: 't-price', slot: 'property.price', zIndex: 2 },
  { ...createTextElement(10, 80, 'Call 555-0100 now'), id: 't-free', zIndex: 3 },
];
const seed = (elements: any[]) => useCanvasStore.setState({ elements, canvasWidth: 800, canvasHeight: 600, canvasOrigin: null, history: { past: [], future: [] } } as never);
const run = async (data: unknown) => {
  const p = (resolveResult as unknown as (a: string, d: unknown) => unknown)('generate-background', data) as Promise<any>;
  await vi.runAllTimersAsync();
  return await p;
};
const isText = (e: any) => e.type === 'text';

beforeEach(() => {
  vi.useFakeTimers();
  discardPreview();
  (['generate', 'getStatus', 'getVariations', 'getUsageQuota'] as const).forEach(k => api[k].mockReset());
  api.generate.mockResolvedValue({ id: 'gen1', status: 'pending' });
  api.getStatus.mockResolvedValueOnce({ id: 'gen1', status: 'processing' }).mockResolvedValue({ id: 'gen1', status: 'completed' });
  api.getVariations.mockResolvedValue(variations());
  api.getUsageQuota.mockResolvedValue({ organizationId: 'o', planTier: 'SOLO', current: 39, limit: 50, remaining: 11 });
  seed([bgImage(), photo(), ...texts()]);
});
afterEach(() => vi.useRealTimers());

describe('US-EDIT-051 generate-background resolver', () => {
  // AC1: exactly ONE generation, server prompt + https photoReference.
  it('starts exactly one generation with the server prompt and photoReference', async () => {
    await run(SERVER());
    expect(api.generate).toHaveBeenCalledTimes(1);
    const body = api.generate.mock.calls[0][0];
    expect(body.prompt).toBe('Text-free warm dusk backdrop, no words');
    expect(body.photoReference).toBe(PHOTO);
  });

  // AC1/AC6 (TC-02): only https photo references are ever sent; data: never.
  it.each([['data:image/png;base64,AAAA'], ['http://insecure.example.com/a.jpg'], ['']])('never sends photoReference %s', async ref => {
    await run(SERVER({ photoReference: ref }));
    const body = api.generate.mock.calls[0]?.[0];
    expect(body === undefined || body.photoReference === undefined).toBe(true);
    expect(JSON.stringify(api.generate.mock.calls)).not.toContain('data:image');
  });

  // AC1: follows status until done, THEN variations.
  it('polls status until completed before loading variations', async () => {
    await run(SERVER());
    expect(api.getStatus.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(api.getStatus).toHaveBeenCalledWith('gen1');
    expect(api.getVariations).toHaveBeenCalledWith('gen1');
    expect(Math.min(...api.getVariations.mock.invocationCallOrder)).toBeGreaterThan(Math.max(...api.getStatus.mock.invocationCallOrder));
  });

  // AC4 (TC-06) — re-scoped 2026-12-02 (orchestrator): the generation endpoint has no idempotency support, so a paid
  // start is NEVER retried automatically (no double charge). A failed start shows the failure notice; trying again is
  // a new explicit press with its cost shown. Server-side de-duplication is backlog BL-63.
  it('never auto-retries a failed paid start and shows the failure notice', async () => {
    api.generate.mockReset();
    api.generate.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue({ id: 'gen1', status: 'pending' });
    const r: any = await run(SERVER());
    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.getStatus).not.toHaveBeenCalled();
    expect(r.status).toBe('notice');
    expect(String(r.message)).toContain("didn't finish");
  });

  // AC2/AC3: up to 3 candidates, named from `names`, swapping ONLY the background layer.
  it('builds three named candidates; every text element is byte-identical to the committed design', async () => {
    const committed = structuredClone(useCanvasStore.getState().elements);
    const r = await run(SERVER());
    expect(r.status).toBe('ready');
    expect(r.variants.map((v: any) => v.name)).toEqual(['Warm dusk', 'Diya glow', 'Soft sky']);
    expect(r.candidates).toHaveLength(3);
    r.candidates.forEach((c: any, i: number) => {
      expect(c.kind).toBe('design');
      expect(JSON.stringify(c.elements.filter(isText))).toBe(JSON.stringify(committed.filter(isText)));
      expect(c.elements.find((e: any) => e.id === 'photo')).toEqual(committed.find(e => e.id === 'photo'));
      const bg = c.elements.find((e: any) => e.id === 'bg');
      expect(bg.aiSourceUrl).toBe(`https://img.example.com/bg-${i}.png`);
      expect(bg.aiComposition).toBe('background');
      expect(bg.isAiImport).toBe(true);
      expect(c.elements.map((e: any) => e.id)).toEqual(committed.map(e => e.id));
    });
    expect(r.changed).toEqual(['Backdrop']);
    expect(r.notTouched).toEqual(['photo', 'wording', 'facts']);
  });

  it('adds a background image BELOW all text when the design has none; texts untouched', async () => {
    seed([photo(), ...texts()]);
    const committed = structuredClone(useCanvasStore.getState().elements);
    const r = await run(SERVER());
    expect(r.candidates.length).toBeGreaterThan(0);
    for (const c of r.candidates) {
      expect(JSON.stringify(c.elements.filter(isText))).toBe(JSON.stringify(committed.filter(isText)));
      const bg = c.elements.find((e: any) => e.aiComposition === 'background');
      expect(bg).toBeTruthy();
      const idx = (id: string) => c.elements.findIndex((e: any) => e.id === id);
      expect(idx(bg.id)).toBeLessThan(Math.min(...c.elements.filter(isText).map((e: any) => idx(e.id))));
      expect(bg.zIndex).toBeLessThan(Math.min(...c.elements.filter(isText).map((e: any) => e.zIndex)));
    }
  });

  it('caps at three candidates even if more variations or names come back', async () => {
    api.getVariations.mockResolvedValue(variations(5));
    const r = await run(SERVER({ names: ['a', 'b', 'c', 'd', 'e'] }));
    expect(r.candidates).toHaveLength(3);
  });

  it('builds fewer candidates when fewer variations return', async () => {
    api.getVariations.mockResolvedValue(variations(2));
    const r = await run(SERVER());
    expect(r.candidates).toHaveLength(2);
    expect(r.variants.map((v: any) => v.name)).toEqual(['Warm dusk', 'Diya glow']);
  });

  // AC2: Keep = one undo step; Undo restores previous background.
  it('Keep applies the picked backdrop as one undo step and Undo restores the previous background', async () => {
    const before = structuredClone(useCanvasStore.getState().elements);
    const r = await run(SERVER());
    startPreview(r.candidates);
    pickVariant(1);
    expect(useV3DesignPreview.getState().document).toBeTruthy();
    expect(useCanvasStore.getState().elements).toEqual(before); // preview never commits
    const out = await r.onKeep();
    expect(out.kept).toBe(true);
    const s = useCanvasStore.getState();
    expect(s.history.past).toHaveLength(1);
    expect(s.elements.find(e => e.id === 'bg')).toMatchObject({ aiSourceUrl: 'https://img.example.com/bg-1.png' });
    expect(s.elements.filter(isText)).toEqual(before.filter(isText));
    s.undo();
    expect(useCanvasStore.getState().elements).toEqual(before);
    expect((useCanvasStore.getState().elements.find(e => e.id === 'bg') as any).aiSourceUrl).toBe('https://old.example.com/bg.png');
  });

  // AC4: credit line from the refreshed quota.
  it('exposes "1 credit used · N left" from the quota fetched after the generation started', async () => {
    const r = await run(SERVER());
    expect(r.costLabel).toBe('1 credit used · 11 left');
    expect(Math.min(...api.getUsageQuota.mock.invocationCallOrder)).toBeGreaterThan(api.generate.mock.invocationCallOrder[0]);
  });

  it('still shows the result (without inventing a remaining count) when the quota refresh fails', async () => {
    api.getUsageQuota.mockRejectedValue(new Error('boom'));
    const r = await run(SERVER());
    expect(r.status).toBe('ready');
    expect(r.costLabel ?? '').not.toMatch(/\d+ left/);
  });

  // AC5
  it.each([402, 403])('quota error %i -> "0 left this month · See plans", no preview, no follow-up', async status => {
    api.generate.mockReset();
    api.generate.mockRejectedValue(new ApiError('Monthly limit reached', status));
    const r = await run(SERVER());
    expect(r.status).toBe('notice');
    expect(r.message).toContain('0 left this month');
    expect(r.actions.find((a: any) => a.label === 'See plans')?.action).toBe('see-plans');
    expect(r.candidates).toBeUndefined();
    expect(api.generate).toHaveBeenCalledTimes(1); // 402/403 is not a retryable network error
    expect(api.getStatus).not.toHaveBeenCalled();
    expect(api.getVariations).not.toHaveBeenCalled();
  });

  it('generation failure -> exact unchanged-design message; canvas untouched; no refund promise', async () => {
    const before = structuredClone(useCanvasStore.getState().elements);
    api.getStatus.mockReset();
    api.getStatus.mockResolvedValue({ id: 'gen1', status: 'failed', errorMessage: 'provider down' });
    const r = await run(SERVER());
    expect(r.status).toBe('notice');
    expect(r.message).toBe("The backdrops didn't finish. Your design is unchanged.");
    expect(r.message).not.toMatch(/refund/i);
    expect(r.candidates).toBeUndefined();
    expect(useCanvasStore.getState().elements).toEqual(before);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('completed but zero usable variations -> same failure notice', async () => {
    api.getVariations.mockResolvedValue([]);
    const r = await run(SERVER());
    expect(r.status).toBe('notice');
    expect(r.message).toBe("The backdrops didn't finish. Your design is unchanged.");
  });

  it('malformed server result (wrong kind / no prompt) starts no generation', async () => {
    for (const bad of [null, { kind: 'design-ideas' }, { kind: 'background', names: [] }]) {
      const r = await run(bad);
      expect(r.status).not.toBe('ready');
    }
    expect(api.generate).not.toHaveBeenCalled();
  });

  // Retired 2026-12-02 (orchestrator, Codex review): without a photo the pipeline picks the text-baked poster
  // composition, so AC6 asks for a photo instead — pinned by the "no usable photo" tests below.
});

// ---- Codex follow-up (2026-12-02): photo fallback from the applied listing, no-photo notice, progress steps ----
// Shape guessed: resolveResult(actionId, data, onProgress?: (step: string) => void) passes onProgress to the resolver.
const setApplied = (srcs: string[]) => {
  const snap = createListingSnapshot();
  snap.applied.photos = srcs.map((src, i) => ({ id: `ph${i}`, name: `p${i}`, src }));
  useV3ListingStore.setState({ snapshot: snap });
};
const runWith = async (data: unknown, onProgress?: (s: string) => void) => {
  const p = (resolveResult as unknown as (a: string, d: unknown, o?: unknown) => unknown)('generate-background', data, onProgress) as Promise<any>;
  await vi.runAllTimersAsync();
  return await p;
};

describe('US-EDIT-051 photo fallback, no-photo notice, progress', () => {
  afterEach(() => { useV3ListingStore.setState({ snapshot: createListingSnapshot() }); });

  // AC1/AC6 Contract: Expected generate() gets the applied main https photo; Condition: payload has no photoReference
  it('falls back to the applied listing main https photo when the payload has none', async () => {
    setApplied([PHOTO, 'https://cdn.example.com/second.jpg']);
    const data: any = SERVER(); delete data.photoReference;
    await runWith(data);
    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.generate.mock.calls[0][0].photoReference).toBe(PHOTO);
  });

  // AC6 Contract: Expected no generate call + notice asking for a photo with Open Listing; Condition: no usable photo anywhere
  it.each([
    ['no photos', []],
    ['only a data: photo', ['data:image/png;base64,AAAA']],
    ['only an http photo', ['http://insecure.example.com/a.jpg']],
  ])('does not generate and asks for a photo (%s)', async (_n, photos) => {
    setApplied(photos as string[]);
    const data: any = SERVER(); delete data.photoReference;
    const r = await runWith(data);
    expect(api.generate).not.toHaveBeenCalled();
    expect(r.status).toBe('notice');
    expect(String(r.message)).toMatch(/photo/i);
    expect(r.actions.find((a: any) => a.label === 'Open Listing')?.action).toBe('open-listing');
  });

  // AC1 Contract: Expected onProgress gets 'Generating image' then 'Finishing', in order, before completion
  it('reports getStatus currentStep values in order through the progress callback', async () => {
    api.getStatus.mockReset();
    api.getStatus
      .mockResolvedValueOnce({ id: 'gen1', status: 'processing', currentStep: 'Generating image', progress: 30 })
      .mockResolvedValueOnce({ id: 'gen1', status: 'processing', currentStep: 'Finishing', progress: 90 })
      .mockResolvedValue({ id: 'gen1', status: 'completed' });
    const steps: string[] = [];
    const r = await runWith(SERVER(), s => steps.push(s));
    expect(r.status).toBe('ready');
    expect(steps).toEqual(['Generating image', 'Finishing']);
  });
});
