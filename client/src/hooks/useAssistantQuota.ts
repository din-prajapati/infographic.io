import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { generationsApi } from '../lib/api';
import { CREDIT_COSTS } from '@shared/credits';

/**
 * US-PAY-129 — the organization's credit balance for the editor (replaces US-EDIT-008's "N of M AI designs left").
 *
 * `useCredits` reads GET /api/v1/usage/credits. Like the old quota it is null while loading, on error, on a malformed
 * payload or while a refetch is slower than CREDITS_SLOW_MS: never a guess, and an unknown balance blocks nothing (the
 * server still refuses with 402). A 402 `out_of_credits` from any paid run is remembered here until its refill time,
 * so the preview bar, Ask card and panel all show "Out of credits · refills on <date>" with See plans.
 */
export const CREDITS_KEY = ['/api/v1/usage/credits'] as const;
/** The old designs-shaped quota. Still read for `planTier` (export watermark); the balance comes from CREDITS_KEY. */
export const ASSISTANT_QUOTA_KEY = ['/api/v1/infographics/generations/usage/quota'] as const;
/** A refetch slower than this hides the balance instead of showing a possibly outdated number. */
export const CREDITS_SLOW_MS = 1500;

/** stale: a refetch is in flight; the balance is the last known one and must not block anything. */
export interface Credits { remaining: number; granted: number; used: number; cycleEnd: string; stale?: true; unlimited?: true }

const slowClients = new WeakSet<QueryClient>();
const slowListeners = new Set<() => void>();
const setSlow = (client: QueryClient, slow: boolean) => {
  if (slowClients.has(client) === slow) return;
  if (slow) slowClients.add(client); else slowClients.delete(client);
  slowListeners.forEach(listener => listener());
};
const subscribeSlow = (listener: () => void) => { slowListeners.add(listener); return () => { slowListeners.delete(listener); }; };

async function fetchCredits({ client }: { client: QueryClient }) {
  const timer = setTimeout(() => setSlow(client, true), CREDITS_SLOW_MS);
  try { return await generationsApi.getCredits(); }
  finally { clearTimeout(timer); setSlow(client, false); }
}

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

// ─── Out of credits (a 402 from the server) ─────────────────────────────────
let outOfCredits: { resetsAt: string; at: number } | null = null;
let outTimer: ReturnType<typeof setTimeout> | null = null;
const outListeners = new Set<() => void>();
const setOut = (next: { resetsAt: string; at: number } | null) => {
  outOfCredits = next;
  if (outTimer) { clearTimeout(outTimer); outTimer = null; }
  if (next) {
    const ms = new Date(next.resetsAt).getTime() - Date.now();
    // Clear at the refill; a far-off or bad date is left to the next balance read instead of a huge timer.
    if (Number.isFinite(ms) && ms < 2 ** 31 - 1) outTimer = setTimeout(() => setOut(null), Math.max(0, ms));
  }
  outListeners.forEach(listener => listener());
};

/** Call when a paid run is refused with 402 `out_of_credits`. */
export function notifyOutOfCredits(resetsAt: string): void { setOut({ resetsAt, at: Date.now() }); }
/** Test hook: forget the remembered 402. */
export function resetOutOfCredits(): void { setOut(null); }

export function useOutOfCredits(): { resetsAt: string; at: number } | null {
  return useSyncExternalStore(
    listener => { outListeners.add(listener); return () => { outListeners.delete(listener); }; },
    () => outOfCredits, () => outOfCredits,
  );
}

export function useCredits(): Credits | null {
  const queryClient = useQueryClient();
  const { data, isError, isFetching, dataUpdatedAt } = useQuery({ queryKey: CREDITS_KEY, queryFn: fetchCredits, staleTime: 30_000 });
  const out = useOutOfCredits();
  const getSlow = useCallback(() => slowClients.has(queryClient), [queryClient]);
  const slow = useSyncExternalStore(subscribeSlow, getSlow, getSlow);
  // A remembered 402 makes the balance stale, so it is fetched again; a balance fetched after the 402 replaces it
  // (the cost check in usePaidGate still blocks if that balance is short).
  useEffect(() => { if (out) void queryClient.invalidateQueries({ queryKey: CREDITS_KEY }); }, [out, queryClient]);
  useEffect(() => { if (out && data && !isFetching && dataUpdatedAt > out.at) setOut(null); }, [out, data, isFetching, dataUpdatedAt]);
  if (isError || slow || !data) return null;
  const stale = isFetching ? { stale: true as const } : {};
  if (data.remaining === -1) return { remaining: -1, granted: -1, used: isCount(data.used) ? data.used : 0, cycleEnd: data.cycleEnd, unlimited: true, ...stale };
  if (!isCount(data.remaining) || !isCount(data.granted) || !isCount(data.used) || typeof data.cycleEnd !== 'string') return null;
  return { remaining: data.remaining, granted: data.granted, used: data.used, cycleEnd: data.cycleEnd, ...stale };
}

/** Refetch the balance (and the old quota) after a paid run; a failed refetch drops the number. */
export function invalidateCredits(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: CREDITS_KEY }),
    queryClient.invalidateQueries({ queryKey: ASSISTANT_QUOTA_KEY }),
  ]);
}

/** AC1: "240 credits left · ≈ 24 designs" (designs = credits ÷ 10, rounded down). */
export function creditsLeftLabel(credits: Pick<Credits, 'remaining' | 'unlimited'>): string {
  if (credits.unlimited) return 'Unlimited credits';
  const n = credits.remaining;
  const designs = Math.floor(n / CREDIT_COSTS['ai-design']);
  return `${n} ${n === 1 ? 'credit' : 'credits'} left · ≈ ${designs} ${designs === 1 ? 'design' : 'designs'}`;
}

/** "20 Dec" in the viewer's locale; India-first, so day before month. */
export function refillDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'your next cycle' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** AC3: "Out of credits · refills on 20 Dec". */
export function outOfCreditsLabel(resetsAt: string): string {
  return `Out of credits · refills on ${refillDate(resetsAt)}`;
}

/**
 * The one rule for a paid confirm (preview bar, Ask card, batch, panel): blocked after a 402, or when a known, fresh
 * balance is short of the cost; otherwise it shows the balance after the action. Unknown balance → not blocked.
 */
export function usePaidGate(cost: number): { blocked: boolean; balanceAfter?: number; blockedLabel: string } {
  const credits = useCredits();
  const out = useOutOfCredits();
  const known = !!credits && !credits.stale && !credits.unlimited;
  const short = known && credits!.remaining < cost;
  const resetsAt = out?.resetsAt ?? credits?.cycleEnd;
  return {
    blocked: !!out || short,
    ...(known && !short ? { balanceAfter: credits!.remaining - cost } : {}),
    blockedLabel: resetsAt ? outOfCreditsLabel(resetsAt) : 'Out of credits',
  };
}
