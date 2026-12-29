// US-EDIT-046 ResultCard contract (written before implementation).
// Named export `ResultCard` from ../assistant/ResultCard. Props:
//   {title, variants:{name, thumbnail?}[], activeIndex:number, changed:string[], notTouched:string[],
//    assumed?, costLabel?, steps:string[], stale:boolean, onPick(i), onKeep(), onDiscard(), onRetry()}
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { ResultCard } from '../assistant/ResultCard';
import { V3Canvas } from '../V3Canvas';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { startPreview, pickVariant, discardPreview, useV3DesignPreview } from '../../../../hooks/useV3DesignPreview';
import { createShapeElement } from '../../../../lib/canvasUtils';

vi.mock('../../../../lib/theme-provider', () => ({ useTheme: () => ({ resolvedTheme: 'light', setTheme: vi.fn() }) }));
vi.mock('../../../../lib/canvasState', () => ({ fitCanvasZoomToViewport: vi.fn() }));
vi.mock('../../../../hooks/useV3ColorPanel', () => ({ useV3ColorPanel: () => ({ target: null, draft: null }), openColorPanel: vi.fn() }));
vi.mock('../../../canvas/ShapeElement', () => ({ ShapeElement: ({ element, isSelected }: { element: { id: string; fill: string }; isSelected: boolean }) =>
  <div data-element={element.id} data-fill={element.fill} data-selected={isSelected} /> }));
vi.mock('../V3LinkOverlay', () => ({ V3LinkOverlay: () => <div data-testid="link-overlay" /> }));
vi.mock('../V3ElementToolbar', () => ({ V3ElementToolbar: () => <div data-testid="element-toolbar" /> }));
vi.mock('../../../canvas/RotationHandle', () => ({ RotationHandle: () => <div data-testid="rotation-handle" /> }));

let node: HTMLDivElement, root: Root;
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeEach(() => { node = document.createElement('div'); document.body.append(node); root = createRoot(node); });
afterEach(() => { act(() => { root.unmount(); discardPreview(); }); node.remove(); });

function mount(over: Record<string, unknown> = {}) {
  const props = {
    title: 'Warmer palette', variants: [{ name: 'Warm' }, { name: 'Bold' }], activeIndex: 0,
    changed: ['Colours', 'Headline'], notTouched: ['Photos', 'Price'], steps: ['Read palette', 'Recolour', 'Check contrast'],
    stale: false, onPick: vi.fn(), onKeep: vi.fn(), onDiscard: vi.fn(), onRetry: vi.fn(), ...over,
  };
  const Harness = () => {
    const [i, setI] = React.useState(props.activeIndex as number);
    return <ResultCard {...(props as any)} activeIndex={i} onPick={(n: number) => { (props.onPick as any)(n); setI(n); }} />;
  };
  act(() => root.render(<Harness />));
  return props;
}
const btn = (label: string) => Array.from(node.querySelectorAll('button'))
  .find(b => b.textContent?.trim().startsWith(label) || b.getAttribute('aria-label') === label) as HTMLButtonElement | undefined;

describe('US-EDIT-046 ResultCard', () => {
  it('AC1 renders title, chips, not-touched, optional lines, steps count and Keep/Discard', () => {
    mount({ assumed: 'brand blue', costLabel: '2 credits' });
    const text = node.textContent!;
    expect(node.querySelector('[aria-label="Warmer palette"]')).not.toBeNull();
    expect(text).toContain('Colours');
    expect(text).toContain('Headline');
    expect(text).toContain('Not touched: Photos, Price');
    // Contract change (owner decision 2026-12-29, US-EDIT-086): the reason shows as its own sentence, no "I assumed".
    expect(text).toContain('brand blue');
    expect(text).not.toContain('I assumed');
    expect(text).toContain('2 credits');
    expect(text).toContain('How I did it · 3 steps');
    expect(btn('Keep')).toBeDefined();
    expect(btn('Discard')).toBeDefined();
  });

  it('omits assumed and cost lines when not provided', () => {
    mount();
    expect(node.textContent).not.toContain('I assumed');
    expect(node.textContent).not.toContain('credits');
  });

  it('TC-06 option buttons switch active variant and aria-pressed follows', () => {
    const p = mount();
    expect(btn('Warm')!.getAttribute('aria-pressed')).toBe('true');
    expect(btn('Bold')!.getAttribute('aria-pressed')).toBe('false');
    act(() => btn('Bold')!.click());
    expect(p.onPick).toHaveBeenCalledWith(1);
    expect(btn('Bold')!.getAttribute('aria-pressed')).toBe('true');
    expect(btn('Warm')!.getAttribute('aria-pressed')).toBe('false');
  });

  it('TC-06 double-clicking Keep calls onKeep once and disables Keep', () => {
    const p = mount();
    act(() => { btn('Keep')!.click(); });
    act(() => { btn('Keep')!.click(); });
    expect(p.onKeep).toHaveBeenCalledTimes(1);
    expect(btn('Keep')!.disabled).toBe(true);
  });

  it('TC-EDIT-051-18 the kept option stays highlighted when the closed preview goes back to the first', () => {
    const card = (activeIndex: number) => act(() => root.render(<ResultCard title="New backdrops" variants={variants} activeIndex={activeIndex}
      changed={[]} notTouched={[]} steps={[]} stale={false} onPick={vi.fn()} onKeep={vi.fn()} onDiscard={vi.fn()} onRetry={vi.fn()} />));
    const variants = [{ name: 'Diya glow' }, { name: 'Rangoli warmth' }];
    card(1);
    act(() => { btn('Keep')!.click(); });
    card(0);
    expect(btn('Rangoli warmth')!.getAttribute('aria-pressed')).toBe('true');
    expect(btn('Diya glow')!.getAttribute('aria-pressed')).toBe('false');
  });

  it('Discard button and Escape on the card call onDiscard', () => {
    const p = mount();
    act(() => btn('Discard')!.click());
    expect(p.onDiscard).toHaveBeenCalledTimes(1);
    act(() => {
      node.querySelector('[aria-label="Warmer palette"]')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(p.onDiscard).toHaveBeenCalledTimes(2);
  });

  it('AC6 stale replaces Keep with Try again and says the design changed', () => {
    const p = mount({ stale: true });
    expect(btn('Keep')).toBeUndefined();
    expect(node.textContent!.toLowerCase()).toContain('design changed');
    act(() => btn('Try again')!.click());
    expect(p.onRetry).toHaveBeenCalledTimes(1);
    expect(p.onKeep).not.toHaveBeenCalled();
  });

  it('AC7 announces arrival in a polite live region and does not steal focus', () => {
    const input = document.createElement('input');
    document.body.append(input);
    input.focus();
    mount();
    const live = node.querySelector('[aria-live="polite"]');
    expect(live).not.toBeNull();
    expect(live!.textContent!.length).toBeGreaterThan(0);
    expect(document.activeElement).toBe(input);
    input.remove();
  });

  it(`AC8 error state shows "Couldn't apply this result" with Discard only (orchestrator-added 2026-12-01)`, () => {
    const props = mount({ error: "Couldn't apply this result" });
    expect(node.textContent).toContain("Couldn't apply this result");
    expect(btn('Keep')).toBeUndefined();
    expect(btn('Try again')).toBeUndefined();
    act(() => btn('Discard')!.click());
    expect(props.onDiscard).toHaveBeenCalledTimes(1);
  });

  it('TC-07 result CSS uses only --v3-* tokens (no hex/rgb/hsl colour literals)', () => {
    const css = readFileSync(resolve(__dirname, '../assistant/v3-assistant-result.css'), 'utf8');
    expect(css.length).toBeGreaterThan(0);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|rgba|hsl|hsla)\s*\(/i);
    expect(css).toContain('var(--v3-');
  });

  // Contract: Empty results expose only Discard; no implicit successful preview or Keep.
  it('empty variants show the error without requiring an error prop', () => {
    mount({ variants: [] });
    expect(node.textContent).toContain("Couldn't apply this result");
    expect(Array.from(node.querySelectorAll('button')).map(button => button.textContent)).toEqual(['Discard']);
  });

  // Contract: Skipped patches are disclosed at the card, and provenance starts collapsed.
  it('reports skipped elements and renders a collapsed step list', () => {
    mount({ skipped: ['deleted-photo', 'price'] });
    expect(node.textContent).toContain('Not applied: deleted-photo, price');
    expect(node.querySelector('details')!.open).toBe(false);
    expect(Array.from(node.querySelectorAll('details li')).map(li => li.textContent)).toEqual(['Read palette', 'Recolour', 'Check contrast']);
  });

  // Contract: During applying, all accept/variant controls are disabled and cannot apply again.
  it('blocks Keep and variant picking while applying', () => {
    const p = mount({ applying: true });
    expect(btn('Keep')!.disabled).toBe(true);
    expect(btn('Bold')!.disabled).toBe(true);
    act(() => { btn('Keep')!.click(); btn('Bold')!.click(); });
    expect(p.onKeep).toHaveBeenCalledTimes(0);
    expect(p.onPick).toHaveBeenCalledTimes(0);
  });
});

describe('US-EDIT-046 canvas presentation', () => {
  // Contract: The canvas renders only the ephemeral candidate; committed artwork/history remain unchanged.
  it('renders the active proposal read-only, switches variants, and restores committed artwork on Discard', () => {
    const ResizeObserverMock = class { observe() {} disconnect() {} unobserve() {} };
    vi.stubGlobal('ResizeObserver', ResizeObserverMock);
    const committed = { ...createShapeElement('rectangle'), id: 'original' };
    const first = { ...committed, id: 'warm', fill: '#ff8800' };
    const second = { ...committed, id: 'bold', fill: '#990000' };
    useCanvasStore.setState({ elements: [committed], selectedElementIds: ['original'], backgroundColor: '#ffffff', backgroundPaint: undefined,
      canvasWidth: 1200, canvasHeight: 800, activeTool: 'select', history: { past: [], future: [] } });
    act(() => { startPreview([{ kind: 'design', elements: [first], backgroundColor: '#112233' }, { kind: 'design', elements: [second] }]); root.render(<V3Canvas showLinks />); });
    expect(node.querySelector('[data-element="warm"]')?.getAttribute('data-fill')).toBe('#ff8800');
    expect(node.querySelector('[data-testid="design-canvas"]')?.getAttribute('data-preview')).toBe('true');
    expect((node.querySelector('[data-testid="design-canvas"]') as HTMLElement).style.pointerEvents).toBe('none');
    expect(node.querySelector('[data-element="warm"]')?.parentElement?.inert).toBe(true);
    expect(node.textContent).toContain('Preview · not kept yet');
    expect(node.querySelector('[data-testid="element-toolbar"]')).toBeNull();
    expect(node.querySelector('[data-testid="link-overlay"]')).toBeNull();
    expect(node.querySelector('[aria-label="Canvas settings"]')).toBeNull();
    expect(useCanvasStore.getState().elements).toEqual([committed]);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
    act(() => pickVariant(1));
    expect(node.querySelector('[data-element="bold"]')?.getAttribute('data-fill')).toBe('#990000');
    expect((node.querySelector('[data-testid="design-canvas"]') as HTMLElement).style.background).toBe('rgb(255, 255, 255)');
    act(() => discardPreview());
    expect(node.querySelector('[data-element="original"]')?.getAttribute('data-selected')).toBe('true');
    expect(node.querySelector('[data-testid="design-canvas"]')?.getAttribute('data-preview')).toBe('false');
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
    vi.unstubAllGlobals();
  });
});

// ---- US-EDIT-023 AC12 / AC13 (written before implementation) ----
describe('US-EDIT-023 ResultCard live region + Keep reset', () => {
  const baseProps = () => ({
    title: 'Warmer palette', variants: [{ name: 'Warm' }], activeIndex: 0, changed: ['Colours'], notTouched: ['Photos'],
    steps: ['Read'], stale: false, onPick: vi.fn(), onDiscard: vi.fn(), onRetry: vi.fn(),
  });
  const keepBtn = () => btn('Keep') as HTMLButtonElement;

  // AC12 Contract: Expected the [aria-live] node is connected to the document EMPTY; text arrives afterwards.
  it('TC-13 live region is mounted before its text is set', async () => {
    const connectedText: string[] = [];
    const rec = (n: Node) => {
      if (!(n instanceof Element)) return;
      const live = n.matches('[aria-live]') ? n : n.querySelector('[aria-live]');
      if (live && live.isConnected) connectedText.push(live.textContent ?? '');
    };
    const ia = Node.prototype.appendChild, ib = Node.prototype.insertBefore;
    Node.prototype.appendChild = function <T extends Node>(this: Node, c: T): T { const r = ia.call(this, c) as T; rec(c); return r; };
    Node.prototype.insertBefore = function <T extends Node>(this: Node, c: T, ref: Node | null): T { const r = ib.call(this, c, ref) as T; rec(c); return r; };
    try {
      act(() => root.render(<ResultCard {...(baseProps() as any)} onKeep={vi.fn()} />));
      await act(async () => { await Promise.resolve(); });
    } finally { Node.prototype.appendChild = ia; Node.prototype.insertBefore = ib; }
    expect(connectedText.length).toBeGreaterThan(0);
    expect(connectedText[0]).toBe('');
    expect(node.querySelector('[aria-live]')?.textContent).toMatch(/Result ready/);
  });

  it('TC-13 only one live region announces the result (card does not duplicate the canvas caption)', () => {
    act(() => root.render(<ResultCard {...(baseProps() as any)} onKeep={vi.fn()} />));
    expect(node.querySelectorAll('[aria-live]').length).toBe(1);
  });

  // AC13 Contract: Keep returns {kept:false} / rejects -> Keep enabled again
  it('TC-14 Keep is re-enabled when onKeep resolves {kept:false}', async () => {
    const onKeep = vi.fn().mockResolvedValue({ kept: false, skipped: [] });
    act(() => root.render(<ResultCard {...(baseProps() as any)} onKeep={onKeep} />));
    act(() => keepBtn().click());
    expect(onKeep).toHaveBeenCalledTimes(1);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(keepBtn().disabled).toBe(false);
    act(() => keepBtn().click());
    expect(onKeep).toHaveBeenCalledTimes(2);
  });

  it('TC-14 Keep is re-enabled when onKeep returns {kept:false} synchronously', async () => {
    const onKeep = vi.fn().mockReturnValue({ kept: false, skipped: [] });
    act(() => root.render(<ResultCard {...(baseProps() as any)} onKeep={onKeep} />));
    await act(async () => { keepBtn().click(); });
    expect(keepBtn().disabled).toBe(false);
  });

  it('TC-14 Keep is re-enabled when onKeep rejects', async () => {
    const onKeep = vi.fn().mockRejectedValue(new Error('boom'));
    act(() => root.render(<ResultCard {...(baseProps() as any)} onKeep={onKeep} />));
    await act(async () => { keepBtn().click(); });
    await act(async () => { await Promise.resolve(); });
    expect(keepBtn().disabled).toBe(false);
  });

  it('TC-14 Keep stays disabled after a successful keep ({kept:true}) - no double accept', async () => {
    const onKeep = vi.fn().mockResolvedValue({ kept: true, skipped: [] });
    act(() => root.render(<ResultCard {...(baseProps() as any)} onKeep={onKeep} />));
    await act(async () => { keepBtn().click(); });
    await act(async () => { await Promise.resolve(); });
    expect(keepBtn().disabled).toBe(true);
    act(() => keepBtn().click());
    expect(onKeep).toHaveBeenCalledTimes(1);
  });

  it('TC-14 a new result prop re-enables Keep', async () => {
    const onKeep = vi.fn().mockReturnValue(new Promise(() => {}));
    act(() => root.render(<ResultCard {...(baseProps() as any)} onKeep={onKeep} />));
    act(() => keepBtn().click());
    expect(keepBtn().disabled).toBe(true);
    act(() => root.render(<ResultCard {...(baseProps() as any)} title="Bolder palette" variants={[{ name: 'Bold' }]} onKeep={onKeep} />));
    expect(keepBtn().disabled).toBe(false);
  });
});

// ---- PR 100 review: AC12 re-announce, AC10/AC11 at component level ----
describe('US-EDIT-023 replacement result announcement', () => {
  // Contract: a ready card receiving a replacement result changes its live-region text (cleared then set, or per-result token).
  it('re-announces when a new result replaces a ready one', async () => {
    const props = { variants: [{ name: 'Warm' }], activeIndex: 0, changed: ['Colours'], notTouched: [], steps: [], stale: false,
      onPick: vi.fn(), onKeep: vi.fn(), onDiscard: vi.fn(), onRetry: vi.fn() };
    const texts: string[] = [];
    const live = () => node.querySelector('[aria-live]') as HTMLElement;
    act(() => root.render(<ResultCard {...(props as any)} title="First" />));
    await act(async () => { await Promise.resolve(); });
    const before = live().textContent;
    expect(before).not.toBe('');
    const obs = new MutationObserver(() => texts.push(live()?.textContent ?? ''));
    obs.observe(live(), { childList: true, characterData: true, subtree: true });
    act(() => root.render(<ResultCard {...(props as any)} title="Second" variants={[{ name: 'Bold' }]} />));
    await act(async () => { await Promise.resolve(); await new Promise(r => setTimeout(r, 0)); });
    await new Promise(r => setTimeout(r, 0));
    obs.disconnect();
    // Either the final text differs (per-result token) or it was emptied and refilled.
    expect(live().textContent !== before || texts.includes('')).toBe(true);
  });
});

describe('US-EDIT-023 AC10/AC11 V3Canvas component behaviour', () => {
  const setup = () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
    const committed = { ...createShapeElement('rectangle'), id: 'original', fill: '#abcdef' };
    const proposal = { ...committed, id: 'proposed', fill: '#ff8800' };
    useCanvasStore.setState({ elements: [committed], selectedElementIds: [], backgroundColor: '#ffffff', backgroundPaint: undefined,
      canvasWidth: 1200, canvasHeight: 800, activeTool: 'select', history: { past: [], future: [] } });
    return { committed, proposal };
  };
  afterEach(() => vi.unstubAllGlobals());

  // AC10 Contract: unmounting V3Canvas with a live preview leaves the preview store empty.
  it('unmounting the canvas clears an open preview', () => {
    const { proposal } = setup();
    act(() => { startPreview([{ kind: 'design', elements: [proposal] }]); root.render(<V3Canvas showLinks />); });
    expect(node.querySelector('[data-element="proposed"]')).not.toBeNull();
    expect(useV3DesignPreview.getState().variants.length).toBe(1);
    act(() => root.unmount());
    expect(useV3DesignPreview.getState().variants).toHaveLength(0);
    expect(useV3DesignPreview.getState().document).toBeNull();
    root = createRoot(node);
  });

  // AC11 Contract: once stale, the canvas renders the COMMITTED elements, not the proposal.
  it('a stale preview renders the committed elements on the canvas', () => {
    const { committed, proposal } = setup();
    act(() => { startPreview([{ kind: 'design', elements: [proposal] }]); root.render(<V3Canvas showLinks />); });
    expect(node.querySelector('[data-element="proposed"]')).not.toBeNull();
    act(() => useCanvasStore.setState({ elements: [{ ...committed, fill: '#000001' }] }));
    expect(useV3DesignPreview.getState().stale).toBe(true);
    expect(node.querySelector('[data-element="proposed"]')).toBeNull();
    expect(node.querySelector('[data-element="original"]')?.getAttribute('data-fill')).toBe('#000001');
  });
});

// US-EDIT-086 AC1/AC2 — the active option's own Changed list, and a reason without "I assumed".
describe('US-EDIT-086 ResultCard', () => {
  it('TC-EDIT-086-02 shows the reason as it is and the active option\'s changes', () => {
    mount({ assumed: 'Picked for a 3 BHK apartment for sale in India, at your 1080 × 1920 size.', variants: [{ name: 'A', changed: ['Template: A'] }, { name: 'B', changed: ['Template: B'] }], changed: [] });
    expect(node.querySelector('.v3-result-reason')?.textContent).toBe('Picked for a 3 BHK apartment for sale in India, at your 1080 × 1920 size.');
    expect(node.textContent).toContain('Changed: Template: A');
    expect(node.textContent).not.toContain('Template: B');
  });
});
