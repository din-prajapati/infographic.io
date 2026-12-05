// US-EDIT-056 (board C2-1) — one element toolbar, Design | ✦ AI: who gets AI mode, what it shows first, the last-used
// mode, the keyboard, and the bar's width budget.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { V3ElementToolbar } from '../../V3ElementToolbar';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { resetAssistantSession, useV3Assistant } from '../../../../../hooks/useV3Assistant';
import { createImageElement, createShapeElement, createTextElement } from '../../../../../lib/canvasUtils';
import { aiAvailable, fitTopActions, topActions } from '../quick-edit/aiActions';
import { getToolbarMode, resetToolbarMode, setToolbarMode } from '../quick-edit/toolbarMode';

vi.mock('../../../../../lib/v3MediaUpload', () => ({ uploadV3Image: vi.fn() }));
const measure = vi.hoisted(() => ({ height: 10 }));
vi.mock('../../../../../lib/canvasExport', async importOriginal => ({
  ...(await importOriginal<object>()),
  measureTextElementHeight: () => measure.height,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let node: HTMLDivElement, root: Root;
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const wait = (ms: number) => act(async () => { await new Promise(r => setTimeout(r, ms)); });
const radios = () => Array.from(node.querySelectorAll<HTMLButtonElement>('[role="radiogroup"][aria-label="Toolbar mode"] [role="radio"]'));
const bar = () => node.querySelector<HTMLElement>('[data-v3-ai-bar]');
const chipLabels = () => Array.from(bar()!.querySelectorAll('.v3-ai-chip, .v3-ai-link')).map(chip => chip.textContent);
const describeBox = () => node.querySelector<HTMLInputElement>('[data-v3-ai-describe]');
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); };
const key = (target: Element, k: string) => act(() => { target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });
const render = (element: ReturnType<typeof createTextElement> | object) => act(() => root.render(<V3ElementToolbar element={element as never} onEditImage={() => {}} />));
const select = (elements: object[], ids = [(elements[0] as { id: string }).id]) => useCanvasStore.setState({ elements: elements as never, selectedElementIds: ids, history: { past: [], future: [] } });

beforeEach(() => {
  resetAssistantSession(); resetToolbarMode(); measure.height = 10;
  useV3ListingStore.setState(s => ({ snapshot: { ...s.snapshot, bindings: {}, detached: [] } }));
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  // A 1200 px canvas viewport, as at 1440 px wide: the toolbar measures it to size the AI bar.
  const viewport = document.createElement('div');
  viewport.setAttribute('data-canvas-viewport', '');
  viewport.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 1200, bottom: 800, width: 1200, height: 800, toJSON() {} }) as DOMRect;
  document.body.append(viewport);
  node = document.createElement('div'); document.body.append(node); root = createRoot(node);
});
afterEach(() => { act(() => root.unmount()); node.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

describe('top actions (pure)', () => {
  it('TC-01 free text, overflowing text, linked text and photos get their own first actions', () => {
    const labels = (info: Parameters<typeof topActions>[0]) => topActions(info).map(action => action.type === 'option' ? action.label : action.type);
    expect(labels({ type: 'text', linked: false, overflows: false })).toEqual(['Shorter', 'More premium', 'translate']);
    expect(labels({ type: 'text', linked: false, overflows: true })).toEqual(['Fit to box', 'Shorter', 'More premium']);
    expect(labels({ type: 'text', linked: true, overflows: true })).toEqual(['Fit to box', 'listing']);
    expect(labels({ type: 'image', linked: false, overflows: false })).toEqual(['Brighten', 'Re-centre on the home', 'Warmer tone']);
  });

  it('TC-02 AI mode exists for one text or photo only', () => {
    expect(aiAvailable({ type: 'text' }, 1)).toBe(true);
    expect(aiAvailable({ type: 'image' }, 1)).toBe(true);
    expect(aiAvailable({ type: 'image', icon: { id: 'house' } }, 1)).toBe(false);
    expect(aiAvailable({ type: 'shape' }, 1)).toBe(false);
    expect(aiAvailable({ type: 'text' }, 2)).toBe(false);
  });

  it('TC-03 a narrow bar shows fewer top actions; the Listing link always stays', () => {
    const free = topActions({ type: 'text', linked: false, overflows: false });
    expect([700, 600, 500, 400].map(width => fitTopActions(free, width).length)).toEqual([3, 2, 1, 0]);
    expect(fitTopActions(topActions({ type: 'text', linked: true, overflows: false }), 400)).toEqual([{ type: 'listing' }]);
  });
});

describe('the switch', () => {
  it('TC-04 one text gets Design | AI; a shape and a multi-selection do not', async () => {
    const text = createTextElement(0, 0, 'Spacious 3 BHK');
    select([text]); render(text);
    expect(radios().map(radio => [radio.textContent, radio.getAttribute('aria-checked')])).toEqual([['Design', 'true'], ['AI', 'false']]);
    const shape = createShapeElement('rectangle', 0, 0);
    select([shape]); render(shape);
    expect(radios()).toHaveLength(0);
    const other = createTextElement(0, 0, 'second');
    select([text, other], [text.id, other.id]); render(text);
    expect(radios()).toHaveLength(0);
  });

  it('TC-05 AI mode replaces the formatting controls in the same toolbar and shows the C2-1 order', async () => {
    const text = createTextElement(0, 0, 'Spacious 3 BHK');
    select([text]); render(text);
    expect(node.querySelector('[aria-label="Font size"]')).not.toBeNull();
    await click(radios()[1]); await flush();
    expect(node.querySelectorAll('[role="toolbar"]')).toHaveLength(1);
    expect(node.querySelector('[aria-label="Font size"]')).toBeNull();
    expect(node.querySelector('[aria-label="Delete"]')).toBeNull();
    expect(chipLabels()).toEqual(['Shorter', 'More premium', 'Translate']);
    const order = Array.from(bar()!.children).map(child => child.className.split(' ')[0]);
    expect(order).toEqual(['v3-ai-chip', 'v3-ai-chip', 'v3-ai-chip', 'v3-ai-describe', 'v3-ai-all']);
  });

  it('TC-06 overflowing text leads with Fit to box', async () => {
    measure.height = 999;
    const text = createTextElement(0, 0, 'A very long headline that will not fit');
    select([text]); setToolbarMode('ai'); render(text); await flush();
    expect(chipLabels()).toEqual(['Fit to box', 'Shorter', 'More premium']);
  });

  it('TC-07 the last-used mode carries over to the next selection and is remembered', async () => {
    const first = createTextElement(0, 0, 'one');
    select([first]); render(first);
    await click(radios()[1]); await flush();
    expect(getToolbarMode()).toBe('ai');
    expect(localStorage.getItem('v3.toolbarMode')).toBe('ai');
    const photo = { ...createImageElement('https://cdn.example.com/a.jpg'), width: 300, height: 200 };
    select([photo]); render(photo); await flush();
    expect(radios()[1].getAttribute('aria-checked')).toBe('true');
    expect(chipLabels()).toEqual(['Brighten', 'Re-centre on the home', 'Warmer tone']);
  });

  it('TC-08 without browser storage the toolbar still works and opens in Design', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    const text = createTextElement(0, 0, 'one');
    select([text]); render(text);
    await click(radios()[1]); await flush();
    expect(bar()).not.toBeNull();
    vi.restoreAllMocks();
  });

  it('TC-09 arrow keys move between the two options', async () => {
    const text = createTextElement(0, 0, 'one');
    select([text]); render(text);
    await key(radios()[0], 'ArrowRight'); await wait(30);
    expect(radios()[1].getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(radios()[1]);
    await key(radios()[1], 'ArrowLeft'); await wait(30);
    expect(radios()[0].getAttribute('aria-checked')).toBe('true');
  });
});

describe('keyboard and menus', () => {
  it('TC-10 Escape closes the ⋯ menu first, then returns to Design with focus on Design', async () => {
    const text = createTextElement(0, 0, 'one');
    select([text]); setToolbarMode('ai'); render(text); await flush();
    await click(node.querySelector('button[aria-label="All AI actions"]')!);
    const menu = document.querySelector<HTMLElement>('[role="menu"][aria-label="All AI actions"]')!;
    expect(menu).not.toBeNull();
    await key(menu, 'Escape');
    expect(document.querySelector('[role="menu"][aria-label="All AI actions"]')).toBeNull();
    expect(bar()).not.toBeNull();
    await key(describeBox()!, 'Escape'); await wait(30);
    expect(bar()).toBeNull();
    expect(document.activeElement).toBe(radios()[0]);
  });

  it('TC-11 ⋯ ends with "Whole design? Ask Assistant", which opens the panel with a draft about this element', async () => {
    const text = { ...createTextElement(0, 0, 'one'), name: 'Headline' };
    select([text]); setToolbarMode('ai'); render(text); await flush();
    await click(node.querySelector('button[aria-label="All AI actions"]')!);
    const items = Array.from(document.querySelectorAll('[role="menu"][aria-label="All AI actions"] [role="menuitem"]'));
    expect(items.at(-1)!.textContent).toBe('Whole design? Ask Assistant→');
    await click(items.at(-1)!);
    expect(useV3Assistant.getState().open).toBe(true);
    expect(useV3Assistant.getState().draft).toBe('Change the selected Headline: ');
  });

  it('TC-13 the bar itself drops top actions on a narrow canvas (3 → 1)', async () => {
    const viewport = document.querySelector<HTMLElement>('[data-canvas-viewport]')!;
    viewport.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 650, bottom: 800, width: 650, height: 800, toJSON() {} }) as DOMRect;
    const text = createTextElement(0, 0, 'one');
    select([text]); setToolbarMode('ai'); render(text); await flush();
    expect(chipLabels()).toEqual(['Shorter']);
    expect(describeBox()).not.toBeNull();
    expect(node.querySelector('button[aria-label="All AI actions"]')).not.toBeNull();
  });

  it('TC-12 Translate ▾ lists the languages', async () => {
    const text = createTextElement(0, 0, 'one');
    select([text]); setToolbarMode('ai'); render(text); await flush();
    await click(Array.from(bar()!.querySelectorAll('button')).find(button => button.textContent === 'Translate')!);
    expect(Array.from(document.querySelectorAll('[role="menu"][aria-label="Translate"] [role="menuitem"]')).map(item => item.textContent)).toEqual(['हिन्दी', 'मराठी', 'ગુજરાતી', 'Hinglish']);
  });
});

// US-EDIT-059 AC1: Design mode offers ✦ Ask for one text (it gives way first when the toolbar is short); AI mode and
// photos do not.
describe('✦ Ask button', () => {
  const askButton = () => node.querySelector<HTMLButtonElement>('button[aria-label="Ask Buildographic"]');
  it('TC-ASK-01 one text in Design mode shows "✦ Ask Ctrl J"; clicking it opens an Ask on that text', async () => {
    const { useV3Asks, resetAsks } = await import('../asks/askStore');
    resetAsks();
    const text = createTextElement(0, 0, 'Spacious 3 BHK');
    select([text]); render(text);
    expect(askButton()?.textContent).toMatch(/✦Ask(Ctrl|⌘) J/);
    await click(askButton()!);
    expect(useV3Asks.getState().asks.map(ask => ask.elementId)).toEqual([text.id]);
    expect(useV3Asks.getState().openId).toBe(useV3Asks.getState().asks[0].id);
  });
  it('TC-ASK-02 no Ask button in AI mode or for a photo', async () => {
    const text = createTextElement(0, 0, 'Spacious 3 BHK');
    setToolbarMode('ai');
    select([text]); render(text);
    expect(askButton()).toBeNull();
    setToolbarMode('design');
    const photo = createImageElement('https://example.test/a.jpg');
    select([photo]); render(photo);
    expect(askButton()).toBeNull();
  });
});

// US-EDIT-061 AC2: AI mode's ⋯ All AI actions offers ✦ Ask about this text for a free text, just before the Assistant.
describe('✦ Ask in All AI actions', () => {
  const aiItems = () => Array.from(document.querySelectorAll<HTMLElement>('[role="menu"][aria-label="All AI actions"] [role="menuitem"]'));
  it('TC-ASK-03 a free text gets "✦ Ask about this text" before "Whole design? Ask Assistant"; it opens an Ask', async () => {
    const { useV3Asks, resetAsks } = await import('../asks/askStore');
    resetAsks();
    const text = { ...createTextElement(0, 0, 'one'), name: 'Headline' };
    select([text]); setToolbarMode('ai'); render(text); await flush();
    await click(node.querySelector('button[aria-label="All AI actions"]')!);
    const labels = aiItems().map(item => item.textContent);
    expect(labels.at(-2)).toMatch(/^✦ Ask about this text(Ctrl|⌘) J$/);
    expect(labels.at(-1)).toBe('Whole design? Ask Assistant→');
    await click(aiItems().at(-2)!);
    expect(useV3Asks.getState().asks.map(ask => ask.elementId)).toEqual([text.id]);
    expect(document.querySelector('[role="menu"][aria-label="All AI actions"]')).toBeNull();
  });
  it('TC-ASK-04 a linked fact does not get it (its wording comes from Listing)', async () => {
    const text = { ...createTextElement(0, 0, '₹1.45 Cr'), name: 'Price', slot: 'property.price' };
    select([text]); setToolbarMode('ai'); render(text); await flush();
    await click(node.querySelector('button[aria-label="All AI actions"]')!);
    expect(aiItems().some(item => item.textContent?.includes('Ask about this text'))).toBe(false);
  });
});
