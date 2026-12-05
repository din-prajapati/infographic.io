import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { closeAsk, disarmAsk, isWritten, useV3Asks, visibleAsks, type Ask } from './askStore';
import { AskCard } from './AskCard';
import { askOnElement, canAsk, isTyping, openAskMarker, toggleAskEntry, ASK_SHORTCUT_LABEL } from './askEntry';
import { openContinuedAsk } from './askHandoff';
import './v3-ask.css';

/**
 * US-EDIT-059 (board C2-5) — Asks on the canvas: numbered ✦ diamond markers (never round avatar pins, which belong to
 * people's comments later), the Ask-mode hint, the right-click entry and the Ctrl / ⌘ J shortcut, and the open Ask's
 * card.
 */
export function askMarkerState(ask: Ask): 'open' | 'written' | 'kept' | 'continued' | 'draft' {
  if (ask.status === 'kept' || ask.status === 'continued' || ask.status === 'draft') return ask.status;
  return isWritten(ask) ? 'written' : 'open';
}
const STATE_TEXT = { open: 'open', written: 'written, not run', kept: 'kept', continued: 'Continued in Assistant', draft: 'new' } as const;

/** Stable marker numbers: the order Asks were started, discarded ones left out. */
export function askNumbers(asks: Ask[]): Map<string, number> {
  return new Map(asks.filter(ask => ask.status !== 'discarded').sort((a, b) => a.createdAt - b.createdAt).map((ask, index) => [ask.id, index + 1]));
}

export function AskLayer({ zoom }: { zoom: number }) {
  const asks = useV3Asks(state => state.asks);
  const showAsks = useV3Asks(state => state.showAsks);
  const openId = useV3Asks(state => state.openId);
  const elements = useCanvasStore(state => state.elements);
  const selectedIds = useCanvasStore(state => state.selectedElementIds);
  const open = asks.find(ask => ask.id === openId);
  const openElement = open && elements.find(item => item.id === open.elementId);
  const openSelected = !!open && selectedIds.length === 1 && selectedIds[0] === open.elementId;
  // Selecting something else (or deleting the element) closes the card; the Ask stays.
  useEffect(() => { if (open && (!openElement || !openSelected)) closeAsk(); }, [open?.id, !!openElement, openSelected]);
  const numbers = useMemo(() => askNumbers(asks), [asks]);
  const shown = visibleAsks({ asks, showAsks });

  // Ctrl / ⌘ J: Ask on the selected text, or arm Ask mode. The browser's own Ctrl J (Downloads) is prevented in the
  // editor; nothing happens while typing in a field or editing text inline. Esc disarms.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && useV3Asks.getState().armed && !event.defaultPrevented) { event.preventDefault(); disarmAsk(); return; }
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'j') return;
      event.preventDefault();
      if (event.repeat || isTyping(event.target) || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      toggleAskEntry();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return <div className="v3-ask-layer" data-v3-ask-layer>
    {shown.map(ask => {
      const element = elements.find(item => item.id === ask.elementId);
      if (!element) return null;
      // The marker stays on its element: the dropped point, kept inside the element if it has moved since.
      const x = Math.min(Math.max(ask.anchor.x, element.x), element.x + element.width);
      const y = Math.min(Math.max(ask.anchor.y, element.y), element.y + element.height);
      const state = askMarkerState(ask);
      const number = numbers.get(ask.id) ?? 0;
      return <button key={ask.id} type="button" className={`v3-ask-marker v3-ask-marker--${state}${openId === ask.id ? ' v3-ask-marker--active' : ''}`}
        style={{ left: x * zoom, top: y * zoom }} data-ask-id={ask.id} data-ask-state={state}
        aria-label={`Ask ${number}: ${ask.title} · ${STATE_TEXT[state]}`} title={`${ask.title} · ${STATE_TEXT[state]}`}
        onPointerDown={event => event.stopPropagation()}
        // US-EDIT-060: a continued Ask's marker opens its conversation in the Assistant.
        onClick={event => { event.stopPropagation(); if (!openContinuedAsk(ask.id)) openAskMarker(ask.id); }}>
        <span className="v3-ask-diamond" aria-hidden="true" />
        <span className="v3-ask-number" aria-hidden="true">{state === 'kept' ? <Check /> : number}</span>
        {state === 'continued' && <span className="v3-ask-marker-label" aria-hidden="true">Continued in Assistant ↗</span>}
      </button>;
    })}
    {open && openElement && openSelected && <AskCard key={open.id} ask={open} />}
  </div>;
}

/** The Ask-mode hint ("Click a text to ask about it · Esc cancels") and any Ask notice, at the top of the canvas. */
export function AskHint() {
  const hint = useV3Asks(state => state.hint);
  const armed = useV3Asks(state => state.armed);
  useEffect(() => {
    if (!hint || armed) return;
    const timer = setTimeout(() => useV3Asks.setState(state => state.hint === hint ? { hint: null } : state), 5000);
    return () => clearTimeout(timer);
  }, [hint, armed]);
  if (!hint) return null;
  return <p className="v3-ask-hint" role="status"><span aria-hidden="true">✦</span> {hint}</p>;
}

/**
 * Canvas handlers for Ask mode and right-click › Ask Buildographic. In Ask mode the next click on an element opens an
 * Ask there instead of selecting or editing it.
 */
export function useAskCanvasEntry(artboard: React.RefObject<HTMLElement>, zoom: number) {
  const armed = useV3Asks(state => state.armed);
  const [menu, setMenu] = useState<{ elementId: string; left: number; top: number; point: { x: number; y: number } } | null>(null);
  const pointOf = (event: React.MouseEvent) => {
    const bounds = artboard.current?.getBoundingClientRect();
    return { x: Math.round((event.clientX - (bounds?.left ?? 0)) / zoom), y: Math.round((event.clientY - (bounds?.top ?? 0)) / zoom) };
  };
  const elementIdOf = (event: React.MouseEvent) => (event.target instanceof Element ? event.target.closest<HTMLElement>('[data-element-id]')?.dataset.elementId : undefined);
  const onClickCapture = (event: React.MouseEvent) => {
    if (!useV3Asks.getState().armed) return;
    const id = elementIdOf(event);
    event.preventDefault(); event.stopPropagation();
    if (!id) { disarmAsk(); return; }
    askOnElement(id, pointOf(event));
  };
  const onContextMenu = (event: React.MouseEvent) => {
    const id = elementIdOf(event);
    const element = id ? useCanvasStore.getState().elements.find(item => item.id === id) : undefined;
    if (!id || !canAsk(element)) return;
    event.preventDefault();
    const state = useCanvasStore.getState();
    if (state.selectedElementIds.length !== 1 || state.selectedElementIds[0] !== id) state.selectElement(id, false);
    setMenu({ elementId: id, left: event.clientX, top: event.clientY, point: pointOf(event) });
  };
  const contextMenu = menu && <AskContextMenu {...menu} onClose={() => setMenu(null)} />;
  return { armed, onClickCapture, onContextMenu, contextMenu };
}

function AskContextMenu({ elementId, left, top, point, onClose }: { elementId: string; left: number; top: number; point: { x: number; y: number }; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => { setHost(document.querySelector<HTMLElement>('.v3-editor') ?? document.body); }, []);
  useEffect(() => {
    const away = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) onClose(); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onClose(); } };
    window.addEventListener('pointerdown', away, true); window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key, true); };
  }, [onClose]);
  if (!host) return null;
  return createPortal(<div ref={ref} className="v3-ask-context" role="menu" aria-label="Ask"
    style={{ left: Math.min(left, window.innerWidth - 230), top: Math.min(top, window.innerHeight - 60) }}>
    <button type="button" role="menuitem" autoFocus onClick={() => { onClose(); askOnElement(elementId, point); }}>
      <span><span className="v3-ask-glyph" aria-hidden="true">✦</span> Ask Buildographic</span><kbd aria-hidden="true">{ASK_SHORTCUT_LABEL}</kbd>
    </button>
  </div>, host);
}
