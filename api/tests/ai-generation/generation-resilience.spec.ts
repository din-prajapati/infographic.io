import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

const { db, ledger, charge, trial, refund } = vi.hoisted(() => ({
  db: {
    infographic: { findUnique: vi.fn(), update: vi.fn() },
    organization: { findUnique: vi.fn() },
    usageRecord: { upsert: vi.fn() },
  },
  ledger: vi.fn(), charge: vi.fn(), trial: vi.fn(), refund: vi.fn(),
}));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));
vi.mock('../../src/modules/usage/usage-ledger.service', () => ({ UsageLedgerService: class { record = ledger; } }));
vi.mock('../../src/modules/usage/credits.service', () => ({ CreditsService: class { charge = charge; recordTrial = trial; refund = refund; } }));

import { AiOrchestrator } from '../../src/modules/ai-generation/services/ai-orchestrator.service';
import { InfographicProcessor } from '../../src/modules/ai-generation/services/infographic.processor';
import { getTotalCost } from '../../src/config/ai-models.config';

const URLS = ['https://provider.test/0.jpg', 'https://provider.test/1.jpg', 'https://provider.test/2.jpg'];
const PROP = {
  aiModel: 'ideogram-3', qualityTier: 'standard', imageKind: 'illustrative-property', headline: 'Test home',
  illustrativeProperty: { answers: { view: 'exterior', homeType: 'villa', style: 'modern', features: [] } },
};
const pending = <T>() => new Promise<T>(() => {});
const body = () => ({ ok: true, arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8)) });
function build() {
  let next = 0;
  const ideogram = { generateImage: vi.fn(async () => URLS[next++]) };
  const storage = { isConfigured: vi.fn(() => true), upload: vi.fn(async (_b, key) => 'https://owned.test/' + key) };
  const orch = new AiOrchestrator({} as never, ideogram as never, db as never, {} as never, storage as never);
  return { orch, ideogram, storage };
}
const finalUrls = () => db.infographic.update.mock.calls.find(c => c[0].data.propertyData)?.[0].data.propertyData.variations.map(v => v.imageUrl);

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  delete process.env.DEMO_MODE;
  db.infographic.findUnique.mockResolvedValue({ userId: 'u1', organizationId: 'o1' });
  db.organization.findUnique.mockResolvedValue({ planTier: 'free' });
  db.infographic.update.mockResolvedValue({});
  db.usageRecord.upsert.mockResolvedValue({ id: 'usage1' });
  ledger.mockResolvedValue(true); charge.mockResolvedValue(true); trial.mockResolvedValue(true); refund.mockResolvedValue(true);
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => body()));
  for (const method of ['log', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation(() => {});
    vi.spyOn(Logger.prototype, method).mockImplementation(() => {});
  }
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('US-EDIT-073 generation completion and spend', () => {
  // Contract: spend is durable with creditsUsed 0 before the first CDN request; delivery promotes it once.
  it('records provider spend before rehosting and charges only after design persistence', async () => {
    const { orch } = build();
    vi.mocked(fetch).mockImplementation(async () => {
      expect(db.usageRecord.upsert).toHaveBeenCalledWith(expect.objectContaining({
        where: { infographicId: 'inf1' }, create: expect.objectContaining({ costUsd: getTotalCost('ideogram-3', 3), creditsUsed: 0 }),
      }));
      expect(charge).toHaveBeenCalledTimes(0);
      return body() as never;
    });
    await orch.generateInfographic('inf1', PROP, { variations: 3 });
    expect(db.usageRecord.upsert).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { infographicId: 'inf1' }, update: expect.objectContaining({ creditsUsed: 1 }),
    }));
    expect(ledger).toHaveBeenCalledTimes(1);
    expect(ledger).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'ok', providerCostUsd: getTotalCost('ideogram-3', 3) }));
    expect(charge).toHaveBeenCalledTimes(1);
    expect(charge).toHaveBeenCalledWith(expect.objectContaining({ credits: 10, idempotencyKey: 'inf1' }));
  });

  // Contract: one total 20,000ms deadline covers headers/body/upload, including promises that ignore cancellation.
  it.each(['headers', 'body', 'upload'])('completes with fallback and aborts a hung %s operation at 20 seconds', async stage => {
    const { orch, storage, ideogram } = build();
    if (stage === 'headers') vi.mocked(fetch).mockImplementation(() => pending<Response>());
    if (stage === 'body') vi.mocked(fetch).mockResolvedValue({ ok: true, arrayBuffer: () => pending<ArrayBuffer>() } as never);
    if (stage === 'upload') storage.upload.mockImplementation(() => pending<string>());
    let settled = false;
    const run = orch.generateInfographic('inf1', PROP).then(() => { settled = true; });
    await vi.advanceTimersByTimeAsync(19_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
    await run;
    const signal = vi.mocked(fetch).mock.calls[0][1]?.signal;
    expect(signal?.aborted).toBe(true);
    if (stage === 'upload') expect(storage.upload.mock.calls[0][3]).toBe(signal);
    expect(finalUrls()).toEqual([URLS[0]]);
    expect(ideogram.generateImage).toHaveBeenCalledTimes(1);
  });

  // Contract: one timed-out sibling does not discard the owned URLs or reorder the three options.
  it('preserves successful siblings and provider fallback in variation order', async () => {
    const { orch } = build();
    vi.mocked(fetch).mockImplementation(async url => url === URLS[1]
      ? { ok: true, arrayBuffer: () => pending<ArrayBuffer>() } as never : body() as never);
    const run = orch.generateInfographic('inf1', PROP, { variations: 3 });
    await vi.advanceTimersByTimeAsync(20_000);
    await run;
    expect(finalUrls()).toEqual(['https://owned.test/infographics/inf1/image-v0.jpg', URLS[1], 'https://owned.test/infographics/inf1/image-v2.jpg']);
  });

  // Contract: the budget is shared across stages, rather than restarting after headers or the body.
  it('uses one deadline for download plus upload and never adopts a late upload result', async () => {
    const { orch, storage } = build();
    vi.mocked(fetch).mockImplementation(() => new Promise(resolve => setTimeout(() => resolve(body() as never), 12_000)));
    let finishUpload!: (url: string) => void;
    storage.upload.mockImplementation(() => new Promise(resolve => { finishUpload = resolve; }));
    const run = orch.generateInfographic('inf1', PROP);
    await vi.advanceTimersByTimeAsync(20_000);
    await run;
    expect(finalUrls()).toEqual([URLS[0]]);
    const writesBeforeLateUpload = db.infographic.update.mock.calls.length;
    finishUpload('https://owned.test/late.jpg');
    await vi.advanceTimersByTimeAsync(0);
    expect(db.infographic.update).toHaveBeenCalledTimes(writesBeforeLateUpload);
    expect(finalUrls()).toEqual([URLS[0]]);
    const logs = vi.mocked(Logger.prototype.error).mock.calls.map(c => String(c[0])).join('\n');
    expect(logs).toContain('storage:orphan');
    expect(logs).toContain('infographics/inf1/image-v0.jpg');
  });

  // Contract: cancellation of a late response body prevents a new storage request after fallback.
  it('does not start an upload when a timed-out response body eventually arrives', async () => {
    const { orch, storage } = build();
    let finishBody!: (buffer: ArrayBuffer) => void;
    vi.mocked(fetch).mockResolvedValue({ ok: true, arrayBuffer: () => new Promise(resolve => { finishBody = resolve; }) } as never);
    const run = orch.generateInfographic('inf1', PROP);
    await vi.advanceTimersByTimeAsync(20_000);
    await run;
    finishBody(new ArrayBuffer(8));
    await vi.advanceTimersByTimeAsync(0);
    expect(storage.upload).toHaveBeenCalledTimes(0);
    expect(finalUrls()).toEqual([URLS[0]]);
  });

  // Contract: early and final writes address one unique receipt and set absolute amounts, so spend cannot double.
  it('promotes one cost receipt without accumulating cost or counting an undelivered run', async () => {
    const { orch } = build();
    const receipts = new Map();
    db.usageRecord.upsert.mockImplementation(async ({ where, create, update }) => {
      receipts.set(where.infographicId, receipts.has(where.infographicId) ? { ...receipts.get(where.infographicId), ...update } : create);
      return receipts.get(where.infographicId);
    });
    await orch.generateInfographic('inf1', PROP, { variations: 3 });
    expect(receipts.size).toBe(1);
    expect(receipts.get('inf1')).toMatchObject({ costUsd: getTotalCost('ideogram-3', 3), creditsUsed: 1 });
    expect(db.usageRecord.upsert.mock.calls[0][0].create.creditsUsed).toBe(0);
    expect(ledger).toHaveBeenCalledTimes(1);
    expect(charge).toHaveBeenCalledTimes(1);
    expect(trial).toHaveBeenCalledTimes(0);
  });

  // Contract: already-submitted successful siblings are metered even when another call rejects first.
  it('settles a partially failed provider batch and preserves the spend without charging', async () => {
    const { orch, ideogram } = build();
    let resolveLast!: (url: string) => void;
    ideogram.generateImage.mockRejectedValueOnce(new Error('provider failed'))
      .mockResolvedValueOnce(URLS[1]).mockImplementationOnce(() => new Promise(resolve => { resolveLast = resolve; }));
    let settled = false;
    const run = orch.generateInfographic('inf1', PROP, { variations: 3 }).catch(e => { settled = true; return e; });
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBe(false);
    resolveLast(URLS[2]);
    await run;
    expect(db.usageRecord.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ costUsd: getTotalCost('ideogram-3', 2), creditsUsed: 0 }) }));
    expect(ledger).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'failed', providerCalled: true, providerCostUsd: getTotalCost('ideogram-3', 2) }));
    expect(charge).toHaveBeenCalledTimes(0);
    expect(trial).toHaveBeenCalledTimes(0);
  });

  // Contract: downstream persistence failure cannot erase already-recorded provider cost or charge for a missing design.
  it('retains provider cost and zero customer charge when design persistence fails', async () => {
    const { orch } = build();
    db.infographic.update.mockRejectedValue(new Error('constraint failed'));
    await expect(orch.generateInfographic('inf1', PROP, { variations: 3 })).rejects.toThrow('constraint failed');
    expect(db.usageRecord.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ costUsd: getTotalCost('ideogram-3', 3), creditsUsed: 0 }) }));
    expect(ledger).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'failed', providerCostUsd: getTotalCost('ideogram-3', 3) }));
    expect(charge).toHaveBeenCalledTimes(0);
  });

  // Contract (TC-EDIT-051-07 photo path, 2026-12-19): a client reads the result as soon as status is `completed`, so the
  // options and the charge must already be there.
  it('announces completion only after every option is saved and the charge is written', async () => {
    const { orch } = build();
    const order: string[] = [];
    db.infographic.update.mockImplementation(async ({ data }) => {
      if (data.propertyData) { expect(data.status).toBeUndefined(); order.push(`saved ${data.propertyData.variations.length}`); }
      if (data.status) order.push(data.status);
      return {};
    });
    charge.mockImplementation(async () => { order.push('charged'); return true; });
    await orch.generateInfographic('inf1', PROP, { variations: 3 });
    expect(order).toEqual(['saved 3', 'charged', 'completed']);
  });

  it('gives the charge back when the run cannot be marked completed', async () => {
    const { orch } = build();
    db.infographic.update.mockImplementation(async ({ data }) => { if (data.status) throw new Error('db down'); return {}; });
    const run = expect(orch.generateInfographic('inf1', PROP, { variations: 3 })).rejects.toThrow('completing the generation');
    await vi.advanceTimersByTimeAsync(600);
    await run;
    expect(charge).toHaveBeenCalledTimes(1);
    expect(refund).toHaveBeenCalledWith('o1', 'inf1');
  });

  // Contract: best-effort metering does not discard images that the provider already generated during a DB outage.
  it('delivers the design when only the provider-spend receipt write fails', async () => {
    const { orch } = build();
    db.usageRecord.upsert.mockRejectedValue(new Error('database unavailable'));
    await orch.generateInfographic('inf1', PROP);
    expect(finalUrls()).toEqual(['https://owned.test/infographics/inf1/image-v0.jpg']);
    expect(ledger).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'ok', providerCostUsd: getTotalCost('ideogram-3') }));
  });

  // Contract: the legacy queue uses the same bounded storage path and records cost before waiting on it.
  it('finishes a queued generation after a hung upload with the provider URL and one charge', async () => {
    const { storage, ideogram } = build();
    storage.upload.mockImplementation(() => pending<string>());
    const processor = new InfographicProcessor({ analyzeProperty: vi.fn().mockResolvedValue('Home') } as never, ideogram as never, storage as never);
    const run = processor.handleInfographicGeneration({ data: { infographicId: 'inf1', propertyData: PROP } } as never);
    await vi.advanceTimersByTimeAsync(19_999);
    expect(db.usageRecord.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ costUsd: getTotalCost('ideogram-3'), creditsUsed: 0 }) }));
    expect(charge).toHaveBeenCalledTimes(0);
    await vi.advanceTimersByTimeAsync(1);
    await run;
    expect(storage.upload.mock.calls[0][3]?.aborted).toBe(true);
    expect(db.infographic.update).toHaveBeenCalledWith(expect.objectContaining({ data: { imageUrl: URLS[0], status: 'completed' } }));
    expect(charge).toHaveBeenCalledTimes(1);
    expect(ledger).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'ok', providerCostUsd: getTotalCost('ideogram-3') }));
  });

  // Contract: absent storage configuration skips all rehosting network work in both entry points.
  it.each(['orchestrator', 'processor'])('skips downloads when storage is unconfigured in the %s', async caller => {
    const { orch, storage, ideogram } = build();
    storage.isConfigured.mockReturnValue(false);
    if (caller === 'orchestrator') await orch.generateInfographic('inf1', PROP);
    else await new InfographicProcessor({ analyzeProperty: vi.fn().mockResolvedValue('Home') } as never, ideogram as never, storage as never)
      .handleInfographicGeneration({ data: { infographicId: 'inf1', propertyData: PROP } } as never);
    expect(fetch).toHaveBeenCalledTimes(0);
    expect(storage.upload).toHaveBeenCalledTimes(0);
    // The orchestrator saves the image first and completes in a later write; the legacy queue does both at once.
    const written = Object.assign({}, ...db.infographic.update.mock.calls.map(c => c[0].data));
    expect(written).toMatchObject({ imageUrl: URLS[0], status: 'completed' });
  });
});
