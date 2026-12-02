import { useQuery, type QueryClient } from '@tanstack/react-query';
import { generationsApi } from '../lib/api';

export const ASSISTANT_QUOTA_KEY = ['/api/v1/infographics/generations/usage/quota'] as const; // shared with UsagePane
export interface AssistantQuota { remaining: number; limit: number }

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** Monthly allowance for display (US-EDIT-008). null while loading, on error or on a malformed payload: never a guess. */
export function useAssistantQuota(): AssistantQuota | null {
  const { data, isError } = useQuery({
    queryKey: ASSISTANT_QUOTA_KEY,
    queryFn: () => generationsApi.getUsageQuota(),
    staleTime: 30_000,
  });
  if (isError || !data || !isCount(data.remaining) || !isCount(data.limit)) return null;
  return { remaining: data.remaining, limit: data.limit };
}

/** Refetch the allowance from the server after a paid run; a failed refetch drops the count. */
export function invalidateAssistantQuota(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: ASSISTANT_QUOTA_KEY });
}
