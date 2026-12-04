import type { CanvasElement } from '../../../../../lib/canvasTypes';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { armAsk, disarmAsk, openAsk, setAskHint, startAsk, useV3Asks, getAsk } from './askStore';

/**
 * US-EDIT-059 AC1 — the ways into an Ask: Ctrl / ⌘ J, the toolbar's ✦ Ask button and right-click › Ask Buildographic.
 * Asks work on text (free or linked); photos keep AI mode's describe box with its guard.
 */
export const ASK_SHORTCUT_LABEL = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ J' : 'Ctrl J';
export const ASK_TEXT_ONLY = 'Ask works on text for now · use ✦ AI for photos';

export const canAsk = (element: CanvasElement | undefined): element is CanvasElement =>
  !!element && element.type === 'text' && element.visible && !element.locked;

/** The marker's default place: the element's top-right corner, in design pixels. */
export const cornerOf = (element: CanvasElement) => ({ x: Math.round(element.x + element.width), y: Math.round(element.y) });

/** Opens an Ask on one element (selecting it). An open Ask already on it, still running or previewing, is reused. */
export function askOnElement(elementId: string, anchor?: { x: number; y: number }): string | null {
  const state = useCanvasStore.getState();
  const element = state.elements.find(item => item.id === elementId);
  if (!canAsk(element)) { setAskHint(ASK_TEXT_ONLY); return null; }
  if (state.selectedElementIds.length !== 1 || state.selectedElementIds[0] !== elementId) state.selectElement(elementId, false);
  const reuse = useV3Asks.getState().asks.find(ask => ask.elementId === elementId && (ask.status === 'draft' || (ask.status === 'open' && !ask.messages.length)));
  if (reuse) { openAsk(reuse.id); return reuse.id; }
  return startAsk(elementId, anchor ?? cornerOf(element));
}

/** Opens a saved Ask from its marker (selecting its element so the result can preview). */
export function openAskMarker(id: string): void {
  const ask = getAsk(id);
  if (!ask) return;
  const state = useCanvasStore.getState();
  if (state.elements.some(item => item.id === ask.elementId) && (state.selectedElementIds.length !== 1 || state.selectedElementIds[0] !== ask.elementId)) {
    state.selectElement(ask.elementId, false);
  }
  openAsk(id);
}

/** Ctrl J and the toolbar button: one selected text opens at once; otherwise Ask mode arms (pressing again disarms). */
export function toggleAskEntry(): void {
  if (useV3Asks.getState().armed) { disarmAsk(); return; }
  const state = useCanvasStore.getState();
  const selected = state.selectedElementIds.length === 1 ? state.elements.find(item => item.id === state.selectedElementIds[0]) : undefined;
  if (canAsk(selected)) askOnElement(selected.id);
  else armAsk();
}

/** Typing in a field or editing text inline: Ask's keys stay out of the way. */
export const isTyping = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"]');
