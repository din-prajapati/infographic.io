// US-EDIT-023 AC4 (PR #100 review) contract.
//  (a) Paid starter pill fills the composer; editing works without a render loop; Send => exactly ONE POST, edited text.
//  (b) `question` event with options => one chip per option + Skip; chip => exactly one follow-up POST carrying that text;
//      Skip => exactly one follow-up POST; question without options => Skip only.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { V3AssistantPanel } from '../V3AssistantPanel';
import { openAssistant, resetAssistantSession } from '../../../../../hooks/useV3Assistant';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let node: HTMLDivElement, root: Root, fetchMock: ReturnType<typeof vi.fn>, errors: ReturnType<typeof vi.spyOn>;

const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) { const enc = new TextEncoder(); for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const posts = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST');
const bodyOf = (i: number) => JSON.parse((posts()[i][1] as RequestInit).body as string);
const buttons = () => Array.from(node.querySelectorAll('button'));
const find = (label: string) => buttons().find(b => b.textContent?.trim().startsWith(label) || b.getAttribute('aria-label')?.startsWith(label)) as HTMLButtonElement | undefined;
const input = () => node.querySelector('textarea') as HTMLTextAreaElement;
const type = (value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input(), value);
  input().dispatchEvent(new Event('input', { bubbles: true }));
});
const send = () => act(() => (node.querySelector('.v3-assistant-send') as HTMLButtonElement).click());
const depthErrors = () => errors.mock.calls.flat().join(' ');

beforeEach(() => {
  resetAssistantSession(); openAssistant();
  fetchMock = vi.fn(async () => sse([{ type: 'done' }]));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  Element.prototype.scrollTo = Element.prototype.scrollTo ?? (() => {});
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
  act(() => root.render(<V3AssistantPanel designId="d1" propertyId="p1" listingName="12 Oak" photoCount={3} emptyCanvas={false} onPickTemplate={vi.fn()} />));
});
afterEach(() => { act(() => root.unmount()); node.remove(); vi.unstubAllGlobals(); errors.mockRestore(); resetAssistantSession(); });

describe('US-EDIT-023 AC4 paid starter pill', () => {
  it('fills the composer, allows editing without a render loop, and Send issues exactly one POST with the edited text', async () => {
    act(() => find('Generate a background')!.click());
    expect(input().value).toBe('Generate a background');
    type('Generate a background of a sunny lounge');
    await flush();
    expect(input().value).toBe('Generate a background of a sunny lounge');
    expect(depthErrors()).not.toMatch(/Maximum update depth/);
    expect(posts()).toHaveLength(0);
    send();
    await flush();
    expect(posts()).toHaveLength(1);
    expect(JSON.stringify(bodyOf(0).request)).toContain('Generate a background of a sunny lounge');
    expect(depthErrors()).not.toMatch(/Maximum update depth/);
  });
});

describe('US-EDIT-023 AC4 question options', () => {
  const OPTIONS = ['Sun 15 Nov · 4–6 pm', 'Sat 21 Nov · 11 am–1 pm'];
  const ask = async (question: object) => {
    fetchMock.mockImplementationOnce(async () => sse([question, { type: 'done' }]));
    act(() => find('Design ideas from my listing')!.click()); // free starter: sends immediately, no composer typing
    await flush();
  };
  const chipLabels = () => Array.from(node.querySelectorAll('.v3-assistant-chips button')).map(b => b.textContent?.trim());

  it('renders one chip per option plus Skip', async () => {
    await ask({ type: 'question', text: 'When is the open house?', options: OPTIONS });
    expect(chipLabels()).toEqual([...OPTIONS, 'Skip']);
  });
  it('choosing a chip sends exactly one follow-up request carrying that text', async () => {
    await ask({ type: 'question', text: 'When is the open house?', options: OPTIONS });
    act(() => find(OPTIONS[1])!.click());
    await flush();
    expect(posts()).toHaveLength(2);
    expect(bodyOf(1).request).toMatchObject({ kind: 'message', text: OPTIONS[1] });
  });
  it('Skip sends exactly one follow-up request', async () => {
    await ask({ type: 'question', text: 'When is the open house?', options: OPTIONS });
    act(() => find('Skip')!.click());
    await flush();
    expect(posts()).toHaveLength(2);
  });
  it('a question without options renders Skip only', async () => {
    await ask({ type: 'question', text: 'Which room?' });
    expect(chipLabels()).toEqual(['Skip']);
  });
});
