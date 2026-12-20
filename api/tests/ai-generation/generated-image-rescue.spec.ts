/**
 * US-EDIT-073 AC6 (owner decision 2026-12-20) — images whose copy to our storage failed during the run are saved later.
 *   TC-EDIT-073-06  a failed copy marks the run and schedules a retry; a saved one doesn't
 *   TC-EDIT-073-07  a retry replaces the temporary link in the run, its editable version and the saved designs
 *   TC-EDIT-073-08  retries back off, stop at the link's expiry, and resume after a restart
 */
import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GeneratedImageRescueService, PROVIDER_LINK_LIFETIME_MS, RESCUE_DELAYS_MS } from '../../src/modules/ai-generation/services/generated-image-rescue.service';
import { hasTemporaryImage, isTemporaryImageUrl, swapImageUrls } from '../../src/modules/ai-generation/services/temporary-image-url';
import { composeCacheKey } from '../../src/modules/ai-generation/services/compose-cache-key';

const OWNED = 'https://assets.buildographic.com';
const temp = (n: number) => `https://ideogram.ai/api/images/ephemeral/${n}.png?format=png&exp=1797856507&sig=ab${n}`;
const owned = (i: number) => `${OWNED}/infographics/run-1/image-v${i}.jpg`;

function setup(over: { run?: object; designs?: any[]; upload?: any } = {}) {
  const rows = new Map<string, any>();
  rows.set('run-1', {
    id: 'run-1', organizationId: 'org-1', aiModel: 'ideogram-4', status: 'completed', imageUrl: temp(0), composedDesigns: null,
    createdAt: new Date(), updatedAt: new Date(1),
    propertyData: { imagesUnsaved: true, variations: [0, 1, 2].map(i => ({ id: `v${i}`, imageUrl: temp(i) })) }, ...over.run,
  });
  for (const design of over.designs ?? []) rows.set(design.id, { aiModel: 'canvas-editor', organizationId: 'org-1', imageUrl: '', updatedAt: new Date(1), ...design });
  const infographic = {
    findUnique: vi.fn(async ({ where }: any) => (rows.has(where.id) ? structuredClone(rows.get(where.id)) : null)),
    findMany: vi.fn(async ({ where }: any) => [...rows.values()].filter(r => (where.aiModel ? r.aiModel === where.aiModel && r.organizationId === where.organizationId : r.status === 'completed' && r.aiModel !== 'canvas-editor')).map(r => structuredClone(r))),
    updateMany: vi.fn(async ({ where, data }: any) => {
      const row = rows.get(where.id);
      if (!row || row.updatedAt.getTime() !== where.updatedAt.getTime()) return { count: 0 };
      rows.set(where.id, { ...row, ...data, updatedAt: new Date(row.updatedAt.getTime() + 1) });
      return { count: 1 };
    }),
  };
  const storage = { isConfigured: vi.fn(() => true), upload: over.upload ?? vi.fn(async (_b: Buffer, key: string) => `${OWNED}/${key}`) };
  return { service: new GeneratedImageRescueService({ infographic } as any, storage as any), rows, infographic, storage };
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) })));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('TC-EDIT-073-07 a retry saves the images and replaces the links', () => {
  it('updates every option and the main image, and clears the mark', async () => {
    const { service, rows } = setup();
    expect(await service.rescue('run-1')).toBe('done');
    const run = rows.get('run-1');
    expect(run.imageUrl).toBe(owned(0));
    expect(run.propertyData.variations.map((v: any) => v.imageUrl)).toEqual([owned(0), owned(1), owned(2)]);
    expect(run.propertyData).not.toHaveProperty('imagesUnsaved');
    expect(run.propertyData.savedImages).toEqual([0, 1, 2].map(i => ({ from: temp(i), to: owned(i) })));
  });

  it('only the missing image is copied, under its own number; one that fails again stays for the next attempt', async () => {
    const upload = vi.fn(async (_b: Buffer, key: string) => { if (key.endsWith('v2.jpg')) throw new Error('down'); return `${OWNED}/${key}`; });
    const { service, rows } = setup({ upload, run: { imageUrl: owned(0), propertyData: { imagesUnsaved: true, variations: [owned(0), temp(1), temp(2)].map(imageUrl => ({ imageUrl })) } } });
    expect(await service.rescue('run-1')).toBe('retry');
    expect(upload.mock.calls.map(c => c[1])).toEqual(['infographics/run-1/image-v1.jpg', 'infographics/run-1/image-v2.jpg']);
    expect(rows.get('run-1').propertyData.variations.map((v: any) => v.imageUrl)).toEqual([owned(0), owned(1), temp(2)]);
    expect(rows.get('run-1').propertyData.imagesUnsaved).toBe(true);
    upload.mockImplementation(async (_b: Buffer, key: string) => `${OWNED}/${key}`);
    expect(await service.rescue('run-1')).toBe('done');
    expect(rows.get('run-1').propertyData.savedImages).toEqual([{ from: temp(1), to: owned(1) }, { from: temp(2), to: owned(2) }]);
  });

  it('replaces the link in saved designs of the same organization only', async () => {
    const canvas = (src: string) => ({ canvasDesign: { name: 'D', canvasData: { elements: [{ type: 'image', src, aiSourceUrl: src }, { type: 'text', content: 'Happy Diwali' }] } } });
    const { service, rows } = setup({ designs: [
      { id: 'mine', propertyData: canvas(temp(1)) }, { id: 'other-image', propertyData: canvas('https://media.example/a.jpg') },
      { id: 'other-org', organizationId: 'org-2', propertyData: canvas(temp(1)) },
    ] });
    await service.rescue('run-1');
    expect(rows.get('mine').propertyData).toEqual(canvas(owned(1)));
    expect(rows.get('other-image').updatedAt).toEqual(new Date(1));
    expect(rows.get('other-org').propertyData).toEqual(canvas(temp(1)));
  });

  it('a save made at the same moment is kept', async () => {
    const { service, rows, infographic } = setup({ designs: [{ id: 'mine', propertyData: { canvasDesign: { name: 'Old', canvasData: { src: temp(1) } } } }] });
    const write = infographic.updateMany.getMockImplementation()!;
    let raced = false;
    infographic.updateMany.mockImplementation(async (args: any) => {
      if (args.where.id === 'mine' && !raced) { raced = true; rows.set('mine', { ...rows.get('mine'), updatedAt: new Date(99), propertyData: { canvasDesign: { name: 'New', canvasData: { src: temp(1) } } } }); }
      return write(args);
    });
    await service.rescue('run-1');
    expect(rows.get('mine').propertyData.canvasDesign).toEqual({ name: 'New', canvasData: { src: owned(1) } });
  });

  it('an editable version already paid for is found under the new link', async () => {
    const { service, rows } = setup({ run: { composedDesigns: { [composeCacheKey(temp(0))]: { elements: [1] } } } });
    await service.rescue('run-1');
    expect(rows.get('run-1').composedDesigns[composeCacheKey(owned(0))]).toEqual({ elements: [1] });
  });
});

describe('TC-EDIT-073-08 when it retries', () => {
  it('waits longer each time and stops once saved', async () => {
    vi.useFakeTimers();
    const upload = vi.fn().mockRejectedValue(new Error('down'));
    const { service } = setup({ upload });
    service.schedule('run-1');
    await vi.advanceTimersByTimeAsync(RESCUE_DELAYS_MS[0]);
    expect(upload).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(RESCUE_DELAYS_MS[1] - 1);
    expect(upload).toHaveBeenCalledTimes(3);
    upload.mockImplementation(async (_b: Buffer, key: string) => `${OWNED}/${key}`);
    await vi.advanceTimersByTimeAsync(1);
    expect(upload).toHaveBeenCalledTimes(6);
    await vi.advanceTimersByTimeAsync(PROVIDER_LINK_LIFETIME_MS);
    expect(upload).toHaveBeenCalledTimes(6);
  });

  it('a database error is an attempt, not the end', async () => {
    vi.useFakeTimers();
    const { service, infographic, rows } = setup();
    infographic.findUnique.mockRejectedValueOnce(new Error('connection reset'));
    service.schedule('run-1');
    await vi.advanceTimersByTimeAsync(RESCUE_DELAYS_MS[0] + RESCUE_DELAYS_MS[1]);
    expect(rows.get('run-1').imageUrl).toBe(owned(0));
  });

  it('gives up after the link has expired, without downloading', async () => {
    const { service, storage } = setup({ run: { createdAt: new Date(Date.now() - PROVIDER_LINK_LIFETIME_MS - 1000) } });
    expect(await service.rescue('run-1')).toBe('done');
    expect(storage.upload).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('picks up unfinished runs after a restart, and nothing without storage', async () => {
    vi.useFakeTimers();
    const { service, rows, storage, infographic } = setup();
    storage.isConfigured.mockReturnValueOnce(false);
    await service.resume();
    expect(infographic.findMany).not.toHaveBeenCalled();
    await service.resume();
    await vi.advanceTimersByTimeAsync(RESCUE_DELAYS_MS[0]);
    expect(rows.get('run-1').imageUrl).toBe(owned(0));
  });

  it('does nothing after the app has shut down', async () => {
    vi.useFakeTimers();
    const { service, storage } = setup();
    service.schedule('run-1');
    service.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(PROVIDER_LINK_LIFETIME_MS);
    expect(storage.upload).not.toHaveBeenCalled();
  });
});

describe('temporary links', () => {
  it('only the provider\'s own https host counts', () => {
    expect(isTemporaryImageUrl(temp(0))).toBe(true);
    for (const url of [owned(0), 'https://evil-ideogram.ai/a.png', 'http://ideogram.ai/a.png', 'https://x.test/?u=https://ideogram.ai/', '', null]) expect(isTemporaryImageUrl(url)).toBe(false);
  });

  it('swaps whole links only', () => {
    const saved = [{ from: temp(1), to: owned(1) }];
    expect(swapImageUrls({ a: [temp(1), temp(2)], text: `see ${temp(1)}` }, saved)).toEqual({ a: [owned(1), temp(2)], text: `see ${temp(1)}` });
    expect(hasTemporaryImage({ a: temp(2) }, saved)).toBe(false);
    expect(hasTemporaryImage({ a: temp(2) })).toBe(true);
  });
});
