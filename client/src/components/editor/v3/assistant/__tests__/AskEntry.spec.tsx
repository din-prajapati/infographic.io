// US-EDIT-059 T3 — ways into an Ask (Ctrl / ⌘ J, toolbar button, right-click, Ask mode click) and the ✦ markers.
import React, { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { createImageElement, createTextElement } from '../../../../../lib/canvasUtils';
import { addAskMessage, getAsk, resetAsks, setShowAsks, startAsk, updateAsk, useV3Asks, type AskMessage } from '../asks/askStore';
import { askOnElement, toggleAskEntry, ASK_TEXT_ONLY } from '../asks/askEntry';
import { AskHint, AskLayer, askNumbers, useAskCanvasEntry } from '../asks/AskLayer';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let node: HTMLDivElement, root: Root;
const headline = { ...createTextElement(100, 50), id: 'headline', name: 'Headline', width: 400, height: 60, content: 'Spacious 3 BHK' };
const photo = { ...createImageElement('https://example.test/a.jpg', 0, 200), id: 'photo' };
const user = (id: string, text: string): AskMessage => ({ id, role: 'user', content: [{ type: 'text', text }], createdAt: 1 });
const setCanvas = (selected: string[] = []) => useCanvasStore.setState({ elements: [headline, photo] as never, selectedElementIds: selected });
const keydown = (init: KeyboardEventInit, target: EventTarget = window) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  act(() => { target.dispatchEvent(event); });
  return event;
};

beforeEach(() => { resetAsks(); setCanvas(); node = document.createElement('div'); document.body.appendChild(node); root = createRoot(node); });
afterEach(() => { act(() => root.unmount()); node.remove(); localStorage.clear(); });

describe('entry', () => {
  it('with one text selected, Ctrl J opens an Ask on it at its top-right corner', () => {
    setCanvas(['headline']);
    act(() => toggleAskEntry());
    const { openId, asks, armed } = useV3Asks.getState();
    expect(armed).toBe(false);
    expect(asks).toHaveLength(1);
    expect(getAsk(openId)).toMatchObject({ elementId: 'headline', anchor: { x: 500, y: 50 }, status: 'draft' });
  });

  it('with nothing (or a photo) selected it arms Ask mode; pressing again disarms', () => {
    act(() => toggleAskEntry());
    expect(useV3Asks.getState()).toMatchObject({ armed: true, hint: 'Click a text to ask about it · Esc cancels' });
    act(() => toggleAskEntry());
    expect(useV3Asks.getState()).toMatchObject({ armed: false, hint: null });
    setCanvas(['photo']);
    act(() => toggleAskEntry());
    expect(useV3Asks.getState().armed).toBe(true);
  });

  it('asking on a photo explains Asks are for text and opens nothing', () => {
    expect(askOnElement('photo')).toBeNull();
    expect(useV3Asks.getState()).toMatchObject({ hint: ASK_TEXT_ONLY, asks: [] });
  });

  it('asking selects the element and reuses its empty Ask', () => {
    const first = askOnElement('headline');
    expect(useCanvasStore.getState().selectedElementIds).toEqual(['headline']);
    expect(askOnElement('headline')).toBe(first);
    expect(useV3Asks.getState().asks).toHaveLength(1);
  });

  it('Ctrl J and ⌘ J are taken from the browser; never while typing in a field or editing text inline', () => {
    act(() => root.render(<AskLayer zoom={1} />));
    setCanvas(['headline']);
    const field = document.createElement('input'); document.body.appendChild(field);
    const inline = document.createElement('div'); inline.setAttribute('contenteditable', 'true'); document.body.appendChild(inline);
    expect(keydown({ key: 'j', ctrlKey: true }, field).defaultPrevented).toBe(true);
    expect(keydown({ key: 'j', ctrlKey: true }, inline).defaultPrevented).toBe(true);
    expect(useV3Asks.getState().asks).toHaveLength(0);
    expect(keydown({ key: 'J', metaKey: true }).defaultPrevented).toBe(true);
    expect(useV3Asks.getState().asks).toHaveLength(1);
    expect(keydown({ key: 'j' }).defaultPrevented).toBe(false);
    field.remove(); inline.remove();
  });

  it('Esc disarms Ask mode', () => {
    act(() => root.render(<AskLayer zoom={1} />));
    act(() => toggleAskEntry());
    expect(keydown({ key: 'Escape' }).defaultPrevented).toBe(true);
    expect(useV3Asks.getState().armed).toBe(false);
  });
});

function Board() {
  const artboard = useRef<HTMLDivElement>(null);
  const entry = useAskCanvasEntry(artboard, 2);
  return <div ref={artboard} data-testid="artboard" onClickCapture={entry.onClickCapture} onContextMenu={entry.onContextMenu}>
    <div data-element-id="headline" data-testid="headline">Spacious</div>
    <div data-element-id="photo" data-testid="photo">Photo</div>
    {entry.contextMenu}
  </div>;
}
const byTest = (id: string) => node.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

describe('canvas entry', () => {
  it('in Ask mode a click on a text opens an Ask at the click point (design pixels) and does not reach the element', () => {
    act(() => root.render(<Board />));
    const onClick = vi.fn();
    byTest('headline').addEventListener('click', onClick);
    act(() => toggleAskEntry());
    act(() => { byTest('headline').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 300, clientY: 140 })); });
    expect(onClick).not.toHaveBeenCalled();
    expect(getAsk(useV3Asks.getState().openId)).toMatchObject({ elementId: 'headline', anchor: { x: 150, y: 70 } });
    expect(useV3Asks.getState().armed).toBe(false);
  });

  it('outside Ask mode clicks pass through untouched', () => {
    act(() => root.render(<Board />));
    const onClick = vi.fn();
    byTest('headline').addEventListener('click', onClick);
    act(() => { byTest('headline').click(); });
    expect(onClick).toHaveBeenCalled();
    expect(useV3Asks.getState().asks).toHaveLength(0);
  });

  it('right-click on a text offers Ask Buildographic; a photo keeps the browser menu', () => {
    act(() => root.render(<Board />));
    const photoMenu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    act(() => { byTest('photo').dispatchEvent(photoMenu); });
    expect(photoMenu.defaultPrevented).toBe(false);
    const textMenu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 200, clientY: 100 });
    act(() => { byTest('headline').dispatchEvent(textMenu); });
    expect(textMenu.defaultPrevented).toBe(true);
    const item = document.querySelector<HTMLButtonElement>('[role="menu"][aria-label="Ask"] [role="menuitem"]')!;
    expect(item.textContent).toContain('Ask Buildographic');
    act(() => { item.click(); });
    expect(getAsk(useV3Asks.getState().openId)).toMatchObject({ elementId: 'headline', anchor: { x: 100, y: 50 } });
    expect(document.querySelector('[role="menu"][aria-label="Ask"]')).toBeNull();
  });
});

describe('markers', () => {
  const markers = () => Array.from(node.querySelectorAll<HTMLButtonElement>('.v3-ask-marker'));
  it('numbers Asks in the order they started; states open, written and kept; kept only with Show asks', () => {
    const a = startAsk('headline', { x: 120, y: 60 }); addAskMessage(a, user('u1', 'one'));
    addAskMessage(a, { id: 'r1', role: 'assistant', createdAt: 2, content: [{ type: 'text', text: 'ok' }] });
    const b = startAsk('headline', { x: 140, y: 60 }); addAskMessage(b, user('u2', 'Make it warmer'));
    const c = startAsk('headline', { x: 160, y: 60 }); addAskMessage(c, user('u3', 'three')); updateAsk(c, { status: 'kept' });
    updateAsk(a, { createdAt: 1 }); updateAsk(b, { createdAt: 2 }); updateAsk(c, { createdAt: 3 });
    useV3Asks.setState({ openId: null });
    act(() => root.render(<AskLayer zoom={2} />));
    expect(markers().map(m => [m.dataset.askState, m.textContent])).toEqual([['open', '1'], ['written', '2']]);
    expect(markers()[1].getAttribute('aria-label')).toBe('Ask 2: Make it warmer · written, not run');
    expect(markers()[0].style.left).toBe('240px');
    act(() => setShowAsks(true));
    expect(markers().map(m => m.dataset.askState)).toEqual(['open', 'written', 'kept']);
    expect(askNumbers(useV3Asks.getState().asks).get(c)).toBe(3);
  });

  it('a marker stays inside its element if the element moved; clicking it selects the element and opens the Ask', () => {
    const a = startAsk('headline', { x: 900, y: 10 }); addAskMessage(a, user('u1', 'one'));
    useV3Asks.setState({ openId: null });
    act(() => root.render(<AskLayer zoom={1} />));
    expect(markers()[0].style.left).toBe('500px');
    expect(markers()[0].style.top).toBe('50px');
    act(() => { markers()[0].click(); });
    expect(useV3Asks.getState().openId).toBe(a);
    expect(useCanvasStore.getState().selectedElementIds).toEqual(['headline']);
  });

  it('the hint shows while Ask mode is armed', () => {
    act(() => root.render(<AskHint />));
    act(() => toggleAskEntry());
    expect(node.querySelector('[role="status"]')?.textContent).toContain('Click a text to ask about it · Esc cancels');
  });
});
