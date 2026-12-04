// US-EDIT-055 AC7 — Quick edit records what happened to each previewed result: a server run is marked kept or
// discarded by id; a preset that ran in the browser is recorded as a local quick-edit run. Never typed text.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { V3ElementToolbar } from '../../V3ElementToolbar';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ElementPreview } from '../../../../../hooks/useV3ElementPreview';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { resetAssistantSession } from '../../../../../hooks/useV3Assistant';
import { createImageElement, createTextElement } from '../../../../../lib/canvasUtils';
import { resetToolbarMode } from '../quick-edit/toolbarMode';

vi.mock('../../../../../lib/v3MediaUpload', () => ({ uploadV3Image: vi.fn() }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>;
let element: { id: string } & Record<string, unknown>;
const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const box = () => document.querySelector<HTMLElement>('[data-v3-quick-edit]');
const labelled = (scope: ParentNode, label: string) => Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find(b => b.getAttribute('aria-label') === label || b.textContent?.trim() === label);
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); };
const labelText = (i: Element) => { const c = i.cloneNode(true) as Element; c.querySelectorAll('.v3-cost').forEach(e => e.remove()); return c.textContent?.trim(); };
const menuItem = (label: string) => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(i => labelText(i) === label);
const mount = () => act(() => root.render(<V3ElementToolbar element={element as never} onEditImage={() => {}} />));
const aiBar = () => document.querySelector<HTMLElement>('[data-v3-ai-bar]');
// US-EDIT-056 (board C2-1): Quick edit lives in the toolbar's ✦ AI mode; options sit in "⋯ All AI actions", grouped.
const openBox = async () => { await click(document.querySelector<HTMLButtonElement>('[role="radiogroup"][aria-label="Toolbar mode"] [role="radio"]:last-child')!); expect(aiBar()).not.toBeNull(); };
const allMenu = () => document.querySelector<HTMLElement>('[role="menu"][aria-label="All AI actions"]');
const openAll = async () => { if (!allMenu()) await click(document.querySelector<HTMLButtonElement>('button[aria-label="All AI actions"]')!); };
const group = (label: string) => document.querySelector<HTMLElement>(`[role="menu"][aria-label="All AI actions"] [role="group"][aria-label="${label}"]`);
const pickAi = async (label: string) => { await openAll(); await click(menuItem(label)!); await flush(); };
const promptInput = () => document.querySelector<HTMLInputElement>('[data-v3-ai-describe]')!;
const submitTyped = async () => { await act(async () => { promptInput().form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); await flush(); };
const choose = async (_menu: string, option: string) => { await pickAi(option); };
const decisions = () => fetchMock.mock.calls
  .filter(([url]) => String(url).includes('/assistant/runs/'))
  .map(([url, init]) => [(init as RequestInit).method, String(url).replace(/^.*\/assistant/, ''), JSON.parse((init as RequestInit).body as string)]);

const variants = (id: string) => ({ type: 'result', actionId: 'rewrite-text', data: { kind: 'element-patches', variants: ['Bright 3 BHK by the park', 'Premium 3 BHK'].map((content, i) => ({ name: `Option ${i + 1}`, patches: [{ id, patch: { content } }] })) } });

beforeEach(() => {
  resetAssistantSession();
  resetToolbarMode();
  window.history.replaceState({}, '', '/editor?designId=d1');
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: {}, detached: [] } }));
  fetchMock = vi.fn(async (url: unknown) => String(url).includes('/assistant/runs/') ? json({ decision: 'kept' }) : sse([{ type: 'done' }]));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
});
afterEach(() => {
  act(() => root.unmount()); node.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals();
  useV3ElementPreview.setState({ preview: null }); window.history.replaceState({}, '', '/');
});

describe('server runs', () => {
  beforeEach(() => {
    element = createTextElement(100, 100, 'Spacious 3 BHK home near the park') as never;
    useCanvasStore.setState({ elements: [element as never], selectedElementIds: [element.id], history: { past: [], future: [] } });
    fetchMock.mockImplementation(async (url: unknown) => String(url).includes('/assistant/runs/')
      ? json({ decision: 'kept' })
      : sse([{ type: 'meta', runId: 'run-1' }, variants(element.id), { type: 'done' }]));
  });

  it('TC-01 Keep marks the run kept, once, and tells History to refresh', async () => {
    const heard = vi.fn();
    window.addEventListener('v3:quick-edit-recorded', heard);
    mount(); await openBox(); await choose('Wording', 'Shorter');
    await click(labelled(box()!, 'Keep')!); await flush();
    expect(decisions()).toEqual([['PATCH', '/runs/run-1', { decision: 'kept' }]]);
    expect(heard).toHaveBeenCalledTimes(1);
    window.removeEventListener('v3:quick-edit-recorded', heard);
  });

  it('TC-02 Discard marks the run discarded', async () => {
    mount(); await openBox(); await choose('Wording', 'Shorter');
    await click(labelled(box()!, 'Discard')!); await flush();
    expect(decisions()).toEqual([['PATCH', '/runs/run-1', { decision: 'discarded' }]]);
  });

  // US-EDIT-057 AC4 (board C2-2): starting the next action keeps the open preview first.
  it('TC-03 running another preset over a preview keeps the first', async () => {
    mount(); await openBox(); await choose('Wording', 'Shorter');
    const second = { ...variants(element.id), data: { kind: 'element-patches', variants: [{ name: 'Option 1', patches: [{ id: element.id, patch: { content: 'Park-facing premium 3 BHK' } }] }] } };
    fetchMock.mockImplementation(async (url: unknown) => String(url).includes('/assistant/runs/')
      ? json({ decision: 'kept' })
      : sse([{ type: 'meta', runId: 'run-2' }, second, { type: 'done' }]));
    await choose('Wording', 'More premium');
    await click(labelled(box()!, 'Keep')!); await flush();
    expect(decisions()).toEqual([['PATCH', '/runs/run-1', { decision: 'kept' }], ['PATCH', '/runs/run-2', { decision: 'kept' }]]);
  });

  it('TC-04 a result with no preview records nothing', async () => {
    fetchMock.mockImplementation(async () => sse([{ type: 'meta', runId: 'run-3' }, { type: 'error', code: 'internal', message: 'x' }, { type: 'done' }]));
    mount(); await openBox(); await choose('Wording', 'Shorter');
    expect(decisions()).toEqual([]);
  });
});

describe('browser presets', () => {
  beforeEach(() => {
    element = { ...createImageElement('https://cdn.example.com/home.jpg'), width: 300, height: 200 } as never;
    useCanvasStore.setState({ elements: [element as never], selectedElementIds: [element.id], history: { past: [], future: [] } });
  });

  it('TC-05 keeping Brighten records a local run with its preset, element and decision', async () => {
    mount(); await openBox(); await choose('Light', 'Brighten');
    await click(labelled(box()!, 'Keep')!); await flush();
    const [[method, path, body]] = decisions();
    expect([method, path]).toEqual(['POST', '/runs/local']);
    expect(body).toMatchObject({ designId: 'd1', elementId: element.id, variant: 'brighten', decision: 'kept' });
    expect(typeof body.idempotencyKey).toBe('string');
  });

  it('TC-06 discarding Warmer tone records it as discarded', async () => {
    mount(); await openBox(); await choose('Light', 'Warmer tone');
    await click(labelled(box()!, 'Discard')!); await flush();
    expect(decisions().map(([method, path, body]) => [method, path, body.variant, body.decision])).toEqual([['POST', '/runs/local', 'warmer-tone', 'discarded']]);
  });

  it('TC-07 an unsaved design records nothing', async () => {
    window.history.replaceState({}, '', '/editor');
    mount(); await openBox(); await choose('Light', 'Brighten');
    await click(labelled(box()!, 'Keep')!); await flush();
    expect(decisions()).toEqual([]);
  });
});
