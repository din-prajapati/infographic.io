import { useCallback, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { generationsApi } from '../lib/api';

export const ASSISTANT_QUOTA_KEY = ['/api/v1/infographics/generations/usage/quota'] as const; // shared with UsagePane
/** A refetch slower than this hides the count instead of showing a possibly outdated number (AC5). */
export const ASSISTANT_QUOTA_SLOW_MS = 1500;

/** stale: a refetch is in flight; the count is the last known one and must not block anything (AC5). */
export interface AssistantQuota { remaining: number; limit: number; stale?: true; unlimited?: true }

// Slow-request flag per QueryClient, timed from the request itself: React Query notifies observers on its own
// scheduler, so a timer started from a render could start late.
const slowClients = new WeakSet<QueryClient>();
const slowListeners = new Set<() => void>();
const setSlow = (client: QueryClient, slow: boolean) => {
  if (slowClients.has(client) === slow) return;
  if (slow) slowClients.add(client); else slowClients.delete(client);
  slowListeners.forEach(listener => listener());
};
const subscribeSlow = (listener: () => void) => { slowListeners.add(listener); return () => { slowListeners.delete(listener); }; };

async function fetchQuota({ client }: { client: QueryClient }) {
  const timer = setTimeout(() => setSlow(client, true), ASSISTANT_QUOTA_SLOW_MS);
  try { return await generationsApi.getUsageQuota(); }
  finally { clearTimeout(timer); setSlow(client, false); }
}

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/**
 * Monthly allowance for display (US-EDIT-008). null while loading, on error, on a malformed payload or while a
 * refetch is slower than ASSISTANT_QUOTA_SLOW_MS: never a guess.
 */
export function useAssistantQuota(): AssistantQuota | null {
  const queryClient = useQueryClient();
  const { data, isError, isFetching } = useQuery({
    queryKey: ASSISTANT_QUOTA_KEY,
    queryFn: fetchQuota,
    staleTime: 30_000,
  });
  const getSlow = useCallback(() => slowClients.has(queryClient), [queryClient]);
  const slow = useSyncExternalStore(subscribeSlow, getSlow, getSlow);
  if (isError || slow || !data) return null;
  // Unlimited plans: the server reports remaining = limit = -1 (Codex round 3).
  if (data.remaining === -1 && data.limit === -1) return isFetching ? { remaining: -1, limit: -1, unlimited: true, stale: true } : { remaining: -1, limit: -1, unlimited: true };
  if (!isCount(data.remaining) || !isCount(data.limit)) return null;
  return isFetching ? { remaining: data.remaining, limit: data.limit, stale: true } : { remaining: data.remaining, limit: data.limit };
}

/** Refetch the allowance from the server after a paid run; a failed refetch drops the count. */
export function invalidateAssistantQuota(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: ASSISTANT_QUOTA_KEY });
}
