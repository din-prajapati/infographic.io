// US-EDIT-008 AC2 / AC3 / AC5 contract (module: ../useAssistantQuota).
//  useAssistantQuota(): { remaining: number; limit: number } | null
//    - data from generationsApi.getUsageQuota() (the existing endpoint) via React Query; only remaining + limit are exposed
//    - null while loading, on error, or when the payload is malformed: never a guessed number
//  invalidateAssistantQuota(queryClient): refetches from the server (called after a paid run completes)
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generationsApi } from '../../lib/api';
import { invalidateAssistantQuota, useAssistantQuota } from '../useAssistantQuota';

vi.mock('../../lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('../../lib/api')>();
  return { ...actual, generationsApi: { ...actual.generationsApi, getUsageQuota: vi.fn() } };
});

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let node: HTMLDivElement, root: Root, qc: QueryClient, seen: unknown;
const payload = (remaining: number, limit = 3) => ({ organizationId: 'o1', planTier: 'FREE', current: limit - remaining, limit, remaining });
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const Probe = () => { seen = useAssistantQuota(); return null; };
const mockApi = () => vi.mocked(generationsApi.getUsageQuota);

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
  seen = undefined; mockApi().mockReset();
});
afterEach(() => { act(() => root.unmount()); node.remove(); qc.clear(); });
const mount = () => act(() => root.render(<QueryClientProvider client={qc}><Probe /></QueryClientProvider>));

describe('useAssistantQuota', () => {
  it('returns { remaining, limit } from the existing quota endpoint', async () => {
    mockApi().mockResolvedValue(payload(2, 3));
    mount(); await flush();
    expect(seen).toEqual({ remaining: 2, limit: 3 });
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
  it('is null when the payload has no numeric remaining/limit', async () => {
    mockApi().mockResolvedValue({ planTier: 'FREE' } as never);
    mount(); await flush();
    expect(seen).toBeNull();
  });
  it('0 remaining is reported as 0, not null', async () => {
    mockApi().mockResolvedValue(payload(0, 3));
    mount(); await flush();
    expect(seen).toEqual({ remaining: 0, limit: 3 });
  });
  it('invalidateAssistantQuota refetches from the server and shows the new count', async () => {
    mockApi().mockResolvedValueOnce(payload(3)).mockResolvedValueOnce(payload(2));
    mount(); await flush();
    expect(seen).toEqual({ remaining: 3, limit: 3 });
    await act(async () => { await invalidateAssistantQuota(qc); });
    await flush();
    expect(mockApi()).toHaveBeenCalledTimes(2);
    expect(seen).toEqual({ remaining: 2, limit: 3 });
  });
  it('a failed refetch after a paid run drops the count instead of showing a stale number', async () => {
    mockApi().mockResolvedValueOnce(payload(3)).mockRejectedValueOnce(new Error('boom'));
    mount(); await flush();
    await act(async () => { await invalidateAssistantQuota(qc); });
    await flush();
    expect(seen).toBeNull();
  });
  // PR #106 review AC5: a stalled refetch must not keep a cached 0 blocking paid actions.
  // Guessed shape: during an in-flight refetch the hook returns null, or { remaining, limit, stale: true }.
  it('cached 0 left + a refetch that never resolves: the 0 is not reported as a current block', async () => {
    mockApi().mockResolvedValueOnce(payload(0)).mockReturnValueOnce(new Promise(() => {}));
    mount(); await flush();
    expect(seen).toEqual({ remaining: 0, limit: 3 });
    act(() => { void invalidateAssistantQuota(qc); });
    await flush();
    expect(mockApi()).toHaveBeenCalledTimes(2);
    expect(seen === null || (seen as { stale?: boolean }).stale === true).toBe(true);
  });
});
