import { useSyncExternalStore } from 'react';

/**
 * US-EDIT-056 (board C2-1) — the element toolbar's mode: Design (formatting) or ✦ AI (one-click AI actions).
 * It opens in the last-used mode, across selections and reloads. Browser storage is a convenience only: when it is
 * unavailable the toolbar simply opens in Design.
 */
export type ToolbarMode = 'design' | 'ai';
const KEY = 'v3.toolbarMode';
const listeners = new Set<() => void>();

function read(): ToolbarMode {
  try { return globalThis.localStorage?.getItem(KEY) === 'ai' ? 'ai' : 'design'; } catch { return 'design'; }
}
let mode: ToolbarMode = read();

export const getToolbarMode = () => mode;
export function setToolbarMode(next: ToolbarMode): void {
  if (next === mode) return;
  mode = next;
  try { globalThis.localStorage?.setItem(KEY, next); } catch { /* Remembering the mode is best effort. */ }
  listeners.forEach(listener => listener());
}
/** Tests and sign-out: back to Design, forgetting the stored mode. */
export function resetToolbarMode(): void {
  try { globalThis.localStorage?.removeItem(KEY); } catch { /* ignore */ }
  mode = 'design';
  listeners.forEach(listener => listener());
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useToolbarMode = () => useSyncExternalStore(subscribe, getToolbarMode, getToolbarMode);
