// US-EDIT-051 AC1 (M-EDIT-13, 2026-12-16): GENERATE_BACKGROUND_ENABLED is removed and Generate a background ships on.
// Contract change: this file used to assert the D8 hidden state (pill absent, typed backdrop Free). With no feature flag
// mocked, the real panel now shows the pill with its cost, and typed backdrop wording is priced before Send.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { V3AssistantPanel } from '../V3AssistantPanel';
import { detectTypedCost } from '../assistantCost';
import { openAssistant, resetAssistantSession } from '../../../../../hooks/useV3Assistant';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>, remaining = 0;
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
// Contract change (US-PAY-129): the panel reads GET /usage/credits; `remaining` designs = remaining × 10 credits.
const quotaJson = () => new Response(JSON.stringify({ organizationId: 'o1', planTier: 'FREE', granted: 30, used: 30 - remaining * 10, remaining: remaining * 10, cycleStart: '2026-11-20T06:00:00.000Z', cycleEnd: '2026-12-20T06:00:00.000Z' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
const done = () => new Response('data: {"type":"done"}\n\n', { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const input = () => node.querySelector('textarea') as HTMLTextAreaElement;
const sendBtn = () => node.querySelector('.v3-assistant-send') as HTMLButtonElement;
const posts = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST');
const type = (value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input(), value);
  input().dispatchEvent(new Event('input', { bubbles: true }));
});
const pillLabels = () => Array.from(node.querySelectorAll('.v3-assistant-card')).map(b => b.textContent ?? '');

const mount = async (emptyCanvas: boolean) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() => root.render(<QueryClientProvider client={queryClient}>
    <V3AssistantPanel designId="d1" propertyId="p1" listingName="12 Oak" photoCount={3} emptyCanvas={emptyCanvas} onPickTemplate={vi.fn()} />
  </QueryClientProvider>));
  await flush();
};

beforeEach(() => {
  resetAssistantSession(); openAssistant();
  remaining = 0;
  fetchMock = vi.fn(async (u: unknown) => (String(u).includes('/usage/credits') ? quotaJson() : done()));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  Element.prototype.scrollTo = Element.prototype.scrollTo ?? (() => {});
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
});
afterEach(() => { act(() => root.unmount()); node.remove(); vi.unstubAllGlobals(); resetAssistantSession(); });

describe('US-EDIT-051: Generate a background ships enabled', () => {
  it.each([false, true])('the "Generate a background" pill shows with "5 credits" (emptyCanvas=%s); the free pills still show', async emptyCanvas => {
    remaining = 3;
    await mount(emptyCanvas);
    const pill = pillLabels().find(label => label.includes('Generate a background'));
    expect(pill).toBeDefined();
    expect(pill).toContain('5 credits');
    expect(pillLabels().some(label => /Design (ideas )?from my listing/.test(label))).toBe(true);
  });
  it('typed "a Diwali backdrop" shows "5 credits" on Send and starts nothing until Send', async () => {
    remaining = 3;
    await mount(false);
    type('a Diwali backdrop'); await flush();
    expect(sendBtn().textContent).toContain('5 credits');
    expect(posts()).toHaveLength(0);
  });
  it('at 0 left, the pill and a typed backdrop are blocked; free pills stay enabled', async () => {
    await mount(false);
    expect(node.textContent).toContain('Out of credits');
    const pill = Array.from(node.querySelectorAll<HTMLButtonElement>('.v3-assistant-card')).find(b => b.textContent?.includes('Generate a background'));
    expect(pill?.disabled).toBe(true);
    type('a Diwali backdrop'); await flush();
    expect(sendBtn().disabled).toBe(true);
    act(() => sendBtn().click()); await flush();
    expect(posts()).toHaveLength(0);
  });
  it('detectTypedCost prices backdrop wording; design ideas stay free', () => {
    expect(detectTypedCost('a Diwali backdrop')).toEqual({ actionId: 'generate-background', label: '5 credits' });
    expect(detectTypedCost('generate a background')).toEqual({ actionId: 'generate-background', label: '5 credits' });
    expect(detectTypedCost('design ideas for a sunset')).toEqual({ actionId: null, label: 'Free' });
  });
});
