// US-EDIT-059 T5 — the footer's Ask summary and Run N asks: one run per written Ask (ADR-005 rule 9), each failing on
// its own, shown as one activity group; a paid batch asks once with the total before anything runs.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { addAskMessage, getAsk, resetAsks, setAskDesign, startAsk, closeAsk, updateAsk, useV3Asks } from '../asks/askStore';
import { setAskTransport } from '../asks/askSync';
import { AskStatus } from '../asks/AskStatus';

// Typed words that mention a "background" read as paid here (the real reading is off while the background action is).
vi.mock('../assistantCost', async importOriginal => {
  const actual = await importOriginal<typeof import('../assistantCost')>();
  return { ...actual, detectTypedCost: (text: string) => /background/i.test(text) ? { actionId: 'generate-background', label: '5 credits' } : { actionId: null, label: 'Free' } };
});

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let node: HTMLDivElement, root: Root, client: QueryClient, fetchMock: ReturnType<typeof vi.fn>;
const els = ['a', 'b', 'c'].map((id, i) => ({ ...createTextElement(10, 10 + i * 80, `Text ${id}`), id, name: `Text ${id.toUpperCase()}` }));
const result = (id: string) => ({ type: 'result', actionId: 'rewrite-text', data: { kind: 'element-patches', variants: [{ name: 'Option 1', patches: [{ id, patch: { content: `New ${id}` } }] }] } });
const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const flush = async () => { for (let i = 0; i < 20; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const runs = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/assistant/runs')).map(([, init]) => JSON.parse(String((init as RequestInit).body)));
const status = () => node.querySelector<HTMLElement>('[role="group"][aria-label="Asks"]');
const button = (label: string) => Array.from(node.querySelectorAll<HTMLButtonElement>('button')).find(b => b.getAttribute('aria-label') === label || b.textContent?.replace(/⏎|Esc/g, '').trim() === label);
const click = async (el: Element | undefined) => { await act(async () => { (el as HTMLElement).click(); }); await flush(); };
const write = (elementId: string, text: string) => { const id = startAsk(elementId, { x: 0, y: 0 }); addAskMessage(id, { id: `u-${elementId}`, role: 'user', content: [{ type: 'text', text }], createdAt: Date.now() }); closeAsk(); return id; };

beforeEach(() => {
  resetAsks(); setAskDesign('d1');
  setAskTransport({ create: vi.fn().mockResolvedValue({}), append: vi.fn().mockResolvedValue({}), patch: vi.fn().mockResolvedValue({}) });
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: {}, detached: [] } }));
  fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    const id = JSON.parse(String(init.body)).selection[0].id;
    return id === 'b' ? sse([{ type: 'error', code: 'internal', message: 'x' }, { type: 'done' }]) : sse([{ type: 'meta', runId: `run-${id}` }, result(id), { type: 'done' }]);
  });
  vi.stubGlobal('fetch', fetchMock);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useCanvasStore.setState({ elements: els as never, selectedElementIds: [] });
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
});
afterEach(() => { act(() => root.unmount()); node.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
const mount = () => act(() => root.render(<QueryClientProvider client={client}><AskStatus /></QueryClientProvider>));

describe('Ask summary', () => {
  it('hidden with no Asks; reads "N asks · M open" with written included and kept / discarded counted as asks only when not discarded', () => {
    mount();
    expect(status()).toBeNull();
    const a = write('a', 'one'); write('b', 'two');
    const c = write('c', 'three');
    act(() => { updateAsk(a, { status: 'kept' }); updateAsk(c, { status: 'discarded' }); });
    expect(status()?.textContent).toContain('2 asks · 1 open');
    expect(button('Run 1 ask')).toBeDefined();
  });

  it('Show asks toggles kept markers', async () => {
    write('a', 'one'); mount();
    expect(button('Show asks')?.getAttribute('aria-pressed')).toBe('false');
    await click(button('Show asks'));
    expect(useV3Asks.getState().showAsks).toBe(true);
    expect(button('Show asks')?.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('Run N asks', () => {
  it('runs one run per written Ask, one after another; each fails on its own; one activity group shows them', async () => {
    const ids = [write('a', 'Make it premium'), write('b', 'Shorter please'), write('c', 'Warmer')];
    mount();
    await click(button('Run 3 asks'));
    expect(runs().map(body => [body.surface, body.selection[0].id, body.request.text])).toEqual([
      ['ask', 'a', 'Make it premium'], ['ask', 'b', 'Shorter please'], ['ask', 'c', 'Warmer'],
    ]);
    const group = node.querySelector('section[aria-label="Run 3 asks"]')!;
    expect(group.textContent).toContain('Ran 3 asks');
    expect(group.textContent).toContain('1 didn’t finish');
    expect(Array.from(group.querySelectorAll('.v3-activity-row')).map(row => row.className.match(/--(\w+)/)?.[1])).toEqual(['done', 'failed', 'done']);
    expect(group.textContent).toContain('@Text A — Make it premium');
    // Results wait on their markers: the user message is not repeated, the reply is added.
    expect(getAsk(ids[0])!.messages.map(m => m.role)).toEqual(['user', 'assistant']);
    expect(button('Run 3 asks')).toBeUndefined();
    await click(Array.from(group.querySelectorAll('button')).find(b => b.textContent === 'Open'));
    expect(useV3Asks.getState().openId).toBe(ids[0]);
    expect(useCanvasStore.getState().selectedElementIds).toEqual(['a']);
  });

  it('a paid batch asks once with the total before anything runs; Cancel sends nothing', async () => {
    write('a', 'Make the background a sunset'); write('b', 'Warmer'); write('c', 'New background please');
    mount();
    await click(button('Run 3 asks'));
    expect(runs()).toHaveLength(0);
    const bar = node.querySelector('.v3-preview-bar')!;
    expect(bar.textContent).toContain('Uses 10 credits in total');
    expect(bar.textContent).toContain('Each ask runs and is charged on its own');
    await click(button('Cancel'));
    expect(runs()).toHaveLength(0);
    expect(node.querySelector('.v3-preview-bar')).toBeNull();
    await click(button('Run 3 asks'));
    await click(Array.from(node.querySelectorAll<HTMLButtonElement>('.v3-preview-bar button')).find(b => b.textContent?.startsWith('Run')));
    expect(runs()).toHaveLength(3);
  });

  it('a free batch runs without a confirm', async () => {
    write('a', 'one'); write('c', 'two');
    mount();
    await click(button('Run 2 asks'));
    expect(node.querySelector('.v3-preview-bar')).toBeNull();
    expect(runs()).toHaveLength(2);
  });
});
