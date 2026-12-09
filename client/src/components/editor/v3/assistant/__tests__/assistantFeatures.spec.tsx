// US-EDIT-008 / D8 (owner, 2026-12-02): with the real GENERATE_BACKGROUND_ENABLED (false) the paid pill is hidden,
// and a typed backdrop request is Free and sendable even at 0 left (the server stub answers "This isn't available yet").
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { V3AssistantPanel } from '../V3AssistantPanel';
import { GENERATE_BACKGROUND_ENABLED } from '../assistantFeatures';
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

describe('D8: Generate a background ships disabled', () => {
  it('the real flag is off', () => {
    expect(GENERATE_BACKGROUND_ENABLED).toBe(false);
  });
  it.each([false, true])('no "Generate a background" pill (emptyCanvas=%s); the free pills still show', async emptyCanvas => {
    await mount(emptyCanvas);
    expect(pillLabels().some(label => label.includes('Generate a background'))).toBe(false);
    expect(pillLabels().some(label => /Design (ideas )?from my listing/.test(label))).toBe(true);
  });
  it('typed "a Diwali backdrop" is free on Send (no cost shown) and stays enabled at 0 left', async () => {
    await mount(false);
    // Contract change (US-PAY-129 AC1): the pill reads the credit balance with designs' worth.
    expect(node.textContent).toContain('0 credits left · ≈ 0 designs');
    type('a Diwali backdrop'); await flush();
    expect(sendBtn().textContent).not.toMatch(/Free|credit/);
    expect(sendBtn().getAttribute('aria-label')).toBe('Send');
    expect(sendBtn().disabled).toBe(false);
    act(() => sendBtn().click()); await flush();
    expect(posts()).toHaveLength(1);
  });
  it('detectTypedCost treats backdrop wording as Free while the flag is off', () => {
    expect(detectTypedCost('a Diwali backdrop')).toEqual({ actionId: null, label: 'Free' });
    expect(detectTypedCost('generate a background')).toEqual({ actionId: null, label: 'Free' });
  });
});
