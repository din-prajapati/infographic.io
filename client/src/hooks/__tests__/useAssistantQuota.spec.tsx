// US-EDIT-008 AC2 / AC3 / AC5 contract, carried over to credits (module: ../useAssistantQuota).
// Contract change (US-PAY-129 AC1): useAssistantQuota became useCredits, reading GET /usage/credits via
// generationsApi.getCredits(); it exposes { remaining, granted, used, cycleEnd } instead of { remaining, limit }, and
// invalidateAssistantQuota became invalidateCredits. Every behaviour below is the same as before.
//    - null while loading, on error, or when the payload is malformed: never a guessed number
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generationsApi } from '../../lib/api';
import { invalidateCredits, useCredits } from '../useAssistantQuota';

vi.mock('../../lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('../../lib/api')>();
  return { ...actual, generationsApi: { ...actual.generationsApi, getCredits: vi.fn() } };
});

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let node: HTMLDivElement, root: Root, qc: QueryClient, seen: unknown;
const END = '2026-12-20T06:00:00.000Z';
const payload = (remaining: number, limit = 30) => ({ organizationId: 'o1', planTier: 'FREE', granted: limit, used: limit - remaining, remaining, cycleStart: '2026-11-20T06:00:00.000Z', cycleEnd: END });
const shape = (remaining: number, limit = 30) => ({ remaining, granted: limit, used: limit - remaining, cycleEnd: END });
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const Probe = () => { seen = useCredits(); return null; };
const mockApi = () => vi.mocked(generationsApi.getCredits);

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
  seen = undefined; mockApi().mockReset();
});
afterEach(() => { act(() => root.unmount()); node.remove(); qc.clear(); });
const mount = () => act(() => root.render(<QueryClientProvider client={qc}><Probe /></QueryClientProvider>));

describe('useCredits', () => {
  it('returns the balance from the credits endpoint', async () => {
    mockApi().mockResolvedValue(payload(20, 30));
    mount(); await flush();
    expect(seen).toEqual(shape(20));
    expect(mockApi()).toHaveBeenCalledTimes(1);
  });
  it('is null before the response arrives (never a guess)', async () => {
    mockApi().mockReturnValue(new Promise(() => {}));
    mount(); await flush();
    expect(seen).toBeNull();
  });
  it('is null when the request fails', async () => {
    mockApi().mockRejectedValue(new Error('500'));
    mount(); await flush();
    expect(seen).toBeNull();
  });
  it('is null when the payload has no numeric balance', async () => {
    mockApi().mockResolvedValue({ planTier: 'FREE' } as never);
    mount(); await flush();
    expect(seen).toBeNull();
  });
  it('0 remaining is reported as 0, not null', async () => {
    mockApi().mockResolvedValue(payload(0));
    mount(); await flush();
    expect(seen).toEqual(shape(0));
  });
  it('invalidateCredits refetches from the server and shows the new count', async () => {
    mockApi().mockResolvedValueOnce(payload(30)).mockResolvedValueOnce(payload(20));
    mount(); await flush();
    expect(seen).toEqual(shape(30));
    await act(async () => { await invalidateCredits(qc); });
    await flush();
    expect(mockApi()).toHaveBeenCalledTimes(2);
    expect(seen).toEqual(shape(20));
  });
  it('a failed refetch after a paid run drops the count instead of showing a stale number', async () => {
    mockApi().mockResolvedValueOnce(payload(30)).mockRejectedValueOnce(new Error('boom'));
    mount(); await flush();
    await act(async () => { await invalidateCredits(qc); });
    await flush();
    expect(seen).toBeNull();
  });
  // PR #106 review AC5: a stalled refetch must not keep a cached 0 blocking paid actions.
  // Guessed shape: during an in-flight refetch the hook returns null, or { remaining, limit, stale: true }.
  it('cached 0 left + a refetch that never resolves: the 0 is not reported as a current block', async () => {
    mockApi().mockResolvedValueOnce(payload(0)).mockReturnValueOnce(new Promise(() => {}));
    mount(); await flush();
    expect(seen).toEqual(shape(0));
    act(() => { void invalidateCredits(qc); });
    await flush();
    expect(mockApi()).toHaveBeenCalledTimes(2);
    expect(seen === null || (seen as { stale?: boolean }).stale === true).toBe(true);
  });
});
