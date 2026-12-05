// US-EDIT-060 (board C2-5, ADR-005 rule 3) — Ask → Assistant: Open in Assistant and Continue in Assistant copy the Ask
// into a panel conversation (no run, no charge), open the dock on it with the @element chip and the option the Ask
// showed; the marker stays as "Continued in Assistant" and leads back to that conversation; a repeat is idempotent.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ElementPreview } from '../../../../../hooks/useV3ElementPreview';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { resetAssistantSession, useV3Assistant } from '../../../../../hooks/useV3Assistant';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { getAsk, resetAsks, setAskDesign, useV3Asks } from '../asks/askStore';
import { setAskTransport } from '../asks/askSync';
import { setHandoffApi, HANDOFF_FAILED, HANDOFF_UNSAVED } from '../asks/askHandoff';
import { askOnElement } from '../asks/askEntry';
import { AskLayer } from '../asks/AskLayer';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const VARIANTS = ['Refined 3 BHK by the park', 'Premium park-side 3 BHK'];
let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>, continueInPanel: ReturnType<typeof vi.fn>;
let api: { create: ReturnType<typeof vi.fn>; append: ReturnType<typeof vi.fn>; patch: ReturnType<typeof vi.fn> };
const headline = { ...createTextElement(100, 100, 'Spacious 3 BHK home near the park'), id: 'headline', name: 'Headline' };
const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const result = { type: 'result', actionId: 'rewrite-text', data: { kind: 'element-patches', variants: VARIANTS.map((content, i) => ({ name: `Option ${i + 1}`, patches: [{ id: 'headline', patch: { content } }] })) } };
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const runs = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/assistant/runs'));
const card = () => document.querySelector<HTMLElement>('[data-v3-ask-card]');
const btn = (label: string) => Array.from(card()?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(b => b.getAttribute('aria-label') === label || b.textContent?.trim() === label);
const click = async (el: Element | undefined | null) => { await act(async () => { (el as HTMLElement).click(); }); await flush(); };
const ask = async (text: string) => {
  const input = card()!.querySelector<HTMLInputElement>('input[aria-label="Reply to refine"]')!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text); input.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { input.form!.requestSubmit(); }); await flush();
};
const askId = () => useV3Asks.getState().asks[0].id;

beforeEach(async () => {
  resetAsks(); resetAssistantSession(); setAskDesign('d1');
  api = { create: vi.fn().mockResolvedValue({}), append: vi.fn().mockResolvedValue({}), patch: vi.fn().mockResolvedValue({}) };
  setAskTransport(api);
  continueInPanel = vi.fn(async (_id: string, body: { targetId: string; title?: string }) => ({ id: body.targetId, title: body.title ?? 'Ask' }));
  setHandoffApi({ continueInPanel } as never);
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: {}, detached: [] } }));
  fetchMock = vi.fn(async () => sse([{ type: 'meta', runId: 'run-1' }, result, { type: 'done' }]));
  vi.stubGlobal('fetch', fetchMock);
  useCanvasStore.setState({ elements: [headline] as never, selectedElementIds: ['headline'], history: { past: [], future: [] } });
  node = document.createElement('div'); node.className = 'v3-editor'; document.body.append(node); root = createRoot(node);
  act(() => root.render(<QueryClientProvider client={new QueryClient()}><AskLayer zoom={1} /></QueryClientProvider>));
  await act(async () => { askOnElement('headline'); }); await flush();
});
afterEach(() => { act(() => root.unmount()); node.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals(); useV3ElementPreview.setState({ preview: null }); });

describe('Ask → Assistant', () => {
  it('Open in Assistant appears once something was asked', async () => {
    expect(btn('Open in Assistant ↗')).toBeUndefined();
    await ask('Make it feel more premium');
    expect(btn('Open in Assistant ↗')).toBeDefined();
  });

  it('AC1 + AC3: stores the Ask, continues it into a new panel conversation, opens the dock with the chip and the option; no run', async () => {
    await ask('Make it feel more premium');
    await click(btn('Next option'));
    const before = runs().length;
    await click(btn('Open in Assistant ↗'));
    expect(continueInPanel).toHaveBeenCalledTimes(1);
    const [id, body] = continueInPanel.mock.calls[0];
    expect(id).toBe(askId());
    expect(body).toEqual({ targetId: expect.stringMatching(/^c_[A-Za-z0-9]+$/), title: 'Make it feel more premium' });
    // Everything the Ask holds was stored before the copy.
    expect(api.append.mock.calls.map(call => call[1].role)).toEqual(['user', 'assistant']);
    expect(getAsk(askId())).toMatchObject({ status: 'continued', continuedInId: body.targetId });
    expect(card()).toBeNull();
    expect(useV3ElementPreview.getState().preview).toBeNull();
    expect(useV3Assistant.getState()).toMatchObject({
      open: true, handoffs: 1,
      handoff: { conversationId: body.targetId, title: 'Make it feel more premium', mention: { id: 'headline', label: 'Headline', role: 'target' }, variantIndex: 1 },
    });
    expect(runs().length).toBe(before);
  });

  it('AC2: Continue in Assistant from the suggestion carries the words that reached beyond the element, unsent', async () => {
    fetchMock.mockImplementation(async () => sse([{ type: 'handover', text: 'Also make the whole poster feel warmer.' }, { type: 'done' }]));
    await ask('Also make the whole poster feel warmer.');
    await click(btn('Continue in Assistant ↗'));
    expect(useV3Assistant.getState().handoff).toMatchObject({ draft: 'Also make the whole poster feel warmer.', mention: { id: 'headline', role: 'reference' }, variantIndex: 0 });
    expect(runs()).toHaveLength(1);
  });

  it('AC4 + AC5: the marker stays as "Continued in Assistant" (Show asks off) and opens that conversation with no server call', async () => {
    await ask('premium');
    await click(btn('Open in Assistant ↗'));
    const target = continueInPanel.mock.calls[0][1].targetId;
    act(() => useV3Assistant.setState({ handoff: null, open: false }));
    const marker = document.querySelector<HTMLButtonElement>('.v3-ask-marker')!;
    expect(useV3Asks.getState().showAsks).toBe(false);
    expect(marker.dataset.askState).toBe('continued');
    expect(marker.textContent).toContain('Continued in Assistant');
    expect(marker.getAttribute('aria-label')).toBe('Ask 1: premium · Continued in Assistant');
    await click(marker);
    expect(continueInPanel).toHaveBeenCalledTimes(1);
    expect(card()).toBeNull();
    expect(useV3Assistant.getState()).toMatchObject({ open: true, handoff: { conversationId: target } });
  });

  it('AC5 + AC6: a failed handoff keeps the card with an error; the retry reuses the same target', async () => {
    await ask('premium');
    continueInPanel.mockRejectedValueOnce(Object.assign(new Error('offline'), { status: 0 }));
    await click(btn('Open in Assistant ↗'));
    expect(card()?.querySelector('[role="alert"]')?.textContent).toBe(HANDOFF_FAILED);
    expect(getAsk(askId())?.status).toBe('open');
    expect(useV3Assistant.getState().open).toBe(false);
    await click(btn('Open in Assistant ↗'));
    expect(continueInPanel.mock.calls[1][1].targetId).toBe(continueInPanel.mock.calls[0][1].targetId);
    expect(getAsk(askId())?.status).toBe('continued');
  });

  it('AC6: on an unsaved design nothing is sent; the card says to save first', async () => {
    await ask('premium');
    act(() => useV3Asks.setState({ designId: null }));
    await click(btn('Open in Assistant ↗'));
    expect(continueInPanel).not.toHaveBeenCalled();
    expect(card()?.querySelector('[role="alert"]')?.textContent).toBe(HANDOFF_UNSAVED);
  });
});
