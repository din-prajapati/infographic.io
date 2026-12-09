// US-PAY-129 — credits in the editor and in Settings → Usage.
//   AC1  "N credits left · ≈ M designs" (M = N ÷ 10, rounded down), from GET /usage/credits
//   AC2  a paid confirm shows the cost and the balance after it
//   AC3  a 402 out_of_credits reads "Out of credits · refills on <date>" with See plans; an unknown balance blocks nothing
//   AC4  the Usage pane shows granted, used, remaining and the refill date
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CREDITS_KEY, creditsLeftLabel, notifyOutOfCredits, outOfCreditsLabel, resetOutOfCredits, usePaidGate,
} from '../../../../../hooks/useAssistantQuota';
import { streamAssistantRun } from '../assistantAdapter';

vi.mock('@/lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('../../../../../lib/api')>();
  return { ...actual, usageAnalyticsApi: { ...actual.usageAnalyticsApi, getMonthlyUsage: vi.fn(async () => ({ data: [] })) } };
});

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, React });
const END = '2026-12-20T06:00:00.000Z';
let node: HTMLDivElement, root: Root, client: QueryClient, gate: ReturnType<typeof usePaidGate> | undefined;
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const Probe = ({ cost }: { cost: number }) => { gate = usePaidGate(cost); return null; };
const setBalance = (remaining: number, granted = 250) => client.setQueryData(CREDITS_KEY, { remaining, granted, used: granted - remaining, cycleEnd: END });
const render = (el: React.ReactElement) => act(() => root.render(<QueryClientProvider client={client}>{el}</QueryClientProvider>));

beforeEach(() => {
  resetOutOfCredits();
  // A refetch never answers, so the balance a test sets stays the one shown.
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
  gate = undefined;
});
afterEach(() => { act(() => root.unmount()); node.remove(); vi.unstubAllGlobals(); resetOutOfCredits(); });

describe('US-PAY-129 labels', () => {
  it('TC-PAY-129-01 240 credits → "240 credits left · ≈ 24 designs"', () => {
    expect(creditsLeftLabel({ remaining: 240 })).toBe('240 credits left · ≈ 24 designs');
    expect(creditsLeftLabel({ remaining: 19 })).toBe('19 credits left · ≈ 1 design');
    expect(creditsLeftLabel({ remaining: 1 })).toBe('1 credit left · ≈ 0 designs');
    expect(creditsLeftLabel({ remaining: -1, unlimited: true })).toBe('Unlimited credits');
  });

  it('AC3 the refill date reads day and month', () => {
    expect(outOfCreditsLabel(END)).toBe('Out of credits · refills on 20 Dec');
  });
});

describe('US-PAY-129 paid gate', () => {
  it('AC2 a known balance gives the balance after the action', async () => {
    setBalance(250);
    render(<Probe cost={10} />); await flush();
    expect(gate).toMatchObject({ blocked: false, balanceAfter: 240 });
  });

  it('AC3 a short balance is blocked with the refill date', async () => {
    setBalance(4);
    render(<Probe cost={5} />); await flush();
    expect(gate).toMatchObject({ blocked: true, blockedLabel: 'Out of credits · refills on 20 Dec' });
    expect(gate!.balanceAfter).toBeUndefined();
  });

  it('AC3 an unknown balance blocks nothing', async () => {
    render(<Probe cost={5} />); await flush();
    expect(gate).toMatchObject({ blocked: false });
  });

  it('AC3 a 402 blocks every paid confirm until a newer balance arrives, even with an old cached balance', async () => {
    setBalance(200);
    render(<Probe cost={5} />); await flush();
    act(() => notifyOutOfCredits('2027-01-20T06:00:00.000Z'));
    await flush();
    // The cached 200 is older than the 402, so it does not unblock.
    expect(gate).toMatchObject({ blocked: true, blockedLabel: 'Out of credits · refills on 20 Jan' });
    // The 402 makes the editor fetch the balance again; that newer balance replaces the 402.
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ organizationId: 'o', planTier: 'SOLO', granted: 250, used: 150, remaining: 100, cycleStart: 'x', cycleEnd: END }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    await act(async () => { await client.refetchQueries({ queryKey: CREDITS_KEY }); });
    await flush();
    expect(gate).toMatchObject({ blocked: false, balanceAfter: 95 });
  });
});

describe('US-PAY-129 402 from the Assistant run', () => {
  it('AC3 is read as out_of_credits with the refill time', async () => {
    const fetch402 = vi.fn(async () => new Response(JSON.stringify({ code: 'out_of_credits', remaining: 0, needed: 5, resetsAt: END }), { status: 402 }));
    let last: unknown[] = [];
    for await (const parts of streamAssistantRun({ surface: 'panel', selection: [], request: { kind: 'action', actionId: 'generate-background', args: {} } } as any, { fetch: fetch402 as any })) last = parts;
    expect(last).toEqual([expect.objectContaining({ type: 'error', code: 'out_of_credits', message: 'Out of credits', resetsAt: END })]);
  });
});

describe('US-PAY-129 Settings → Usage', () => {
  it('AC4 shows used of granted, what is left in designs, and the refill date', async () => {
    const { default: UsagePane } = await import('../../../../../features/settings/panes/UsagePane');
    setBalance(240, 250);
    render(<UsagePane />); await flush();
    const row = node.querySelector('[data-setting-id="credits"]') ?? node;
    expect(row.textContent).toContain('10 of 250 used');
    expect(row.textContent).toContain('240 credits left · ≈ 24 designs');
    expect(node.textContent).toContain('Credits refill on 20 Dec.');
    expect(node.textContent).not.toMatch(/Editable credits|Design credits/);
  });
});
