import { useEffect } from 'react';
import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getApiUrl } from '../../../../lib/api';

// ─── Shared state (module-level, pub/sub for useSyncExternalStore) ───────────

export interface FairUseState {
  dailyLimitReached: boolean;
  burstLimitActive: boolean;
  /** ISO string from server; set when daily limit is active. */
  resetsAt: string | undefined;
  remaining: number | undefined;
  limit: number | undefined;
}

const DEFAULT_STATE: FairUseState = {
  dailyLimitReached: false,
  burstLimitActive: false,
  resetsAt: undefined,
  remaining: undefined,
  limit: undefined,
};

let moduleState: FairUseState = { ...DEFAULT_STATE };
const listeners = new Set<() => void>();
let resetTimer: ReturnType<typeof setTimeout> | undefined;
let burstTimer: ReturnType<typeof setTimeout> | undefined;

function notifyListeners() {
  listeners.forEach(l => l());
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

const getSnapshot = (): FairUseState => moduleState;

// ─── Auto-reset when resetsAt passes (AC7) ───────────────────────────────────

function scheduleReset(resetsAt: string) {
  if (resetTimer !== undefined) clearTimeout(resetTimer);
  const ms = new Date(resetsAt).getTime() - Date.now();
  if (ms <= 0) {
    clearDailyLimit();
    return;
  }
  resetTimer = setTimeout(clearDailyLimit, ms);
}

function clearDailyLimit() {
  if (resetTimer !== undefined) { clearTimeout(resetTimer); resetTimer = undefined; }
  if (!moduleState.dailyLimitReached) return; // already clear — avoid spurious re-renders
  moduleState = { ...moduleState, dailyLimitReached: false, resetsAt: undefined };
  notifyListeners();
}

// ─── Public notification helpers (called by QuickEdit / AskCard / Panel) ─────

/** Call when a run returns 429 `daily_limit` (AC1–AC3). */
export function notifyDailyLimit(resetsAt: string): void {
  moduleState = { ...moduleState, dailyLimitReached: true, resetsAt };
  notifyListeners();
  scheduleReset(resetsAt);
}

/** Call when a run returns 429 `burst_limit` (AC6). The UI clears after retryAfterSeconds. */
export function notifyBurstLimit(retryAfterSeconds: number): void {
  if (burstTimer !== undefined) clearTimeout(burstTimer);
  moduleState = { ...moduleState, burstLimitActive: true };
  notifyListeners();
  burstTimer = setTimeout(() => {
    burstTimer = undefined;
    moduleState = { ...moduleState, burstLimitActive: false };
    notifyListeners();
  }, retryAfterSeconds * 1000);
}

// ─── React Query fetch ────────────────────────────────────────────────────────

export const FAIR_USE_QUERY_KEY = ['/api/v1/assistant/fair-use'] as const;

interface FairUseResponse {
  limit: number;
  used: number;
  remaining: number;
  resetsAt: string;
}

async function fetchFairUse(): Promise<FairUseResponse> {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('auth_token') : null;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(getApiUrl('/assistant/fair-use'), { headers });
  if (!res.ok) throw new Error(`fair-use ${res.status}`);
  return res.json() as Promise<FairUseResponse>;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Subscribe to the fair-use module state without fetching — safe to use in components that may
 * render outside a QueryClientProvider (e.g. QuickEdit in isolated tests). The state is updated by
 * notifyDailyLimit / notifyBurstLimit and by useFairUse when the GET endpoint returns.
 */
export function useFairUseState(): FairUseState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * AC4 (US-PAY-122): Reads /api/v1/assistant/fair-use on editor load.
 * When remaining=0 the surfaces start in the limit state without the user hitting an error first.
 * AC7: When resetsAt passes, the limit state clears without a reload.
 * Requires QueryClientProvider in the tree — mount this in the editor shell (V3AssistantPanel,
 * or any component that is always rendered inside App's QueryClientProvider).
 */
export function useFairUse(): FairUseState {
  const externalState = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const { data } = useQuery({
    queryKey: FAIR_USE_QUERY_KEY,
    queryFn: fetchFairUse,
    staleTime: 30_000,
    // 401 (signed out) is expected and should not retry — just fall through gracefully.
    retry: false,
  });

  useEffect(() => {
    if (!data) return;
    const next: FairUseState = {
      ...moduleState,
      remaining: data.remaining,
      limit: data.limit,
    };
    if (data.remaining === 0 && data.resetsAt) {
      next.dailyLimitReached = true;
      next.resetsAt = data.resetsAt;
    }
    moduleState = next;
    notifyListeners();
    if (data.remaining === 0 && data.resetsAt) {
      scheduleReset(data.resetsAt);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  return externalState;
}
