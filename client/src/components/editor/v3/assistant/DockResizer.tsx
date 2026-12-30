import React, { useEffect, useRef, useState } from 'react';
import { scheduleLayoutRefit } from '../../../../lib/canvasState';

export const DOCK_MIN = 320;
export const DOCK_MAX = 560;
const DOCK_DEFAULT = 400;
const STORAGE_KEY = 'v3.dockWidth';
const STEP = 16;

const clamp = (value: number) => Math.min(DOCK_MAX, Math.max(DOCK_MIN, Math.round(value)));
function readWidth(): number {
  try { const saved = Number(localStorage.getItem(STORAGE_KEY)); return saved ? clamp(saved) : DOCK_DEFAULT; } catch { return DOCK_DEFAULT; }
}

/**
 * The dock's left edge: drag it, or focus it and use the arrow keys, to make the dock 320–560px wide.
 * The width is kept per browser and set as `--v3-dock-width` on the dock.
 */
export function DockResizer() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(readWidth);
  useEffect(() => {
    const dock = ref.current?.parentElement;
    if (!dock) return;
    dock.style.setProperty('--v3-dock-width', `${width}px`);
    try { localStorage.setItem(STORAGE_KEY, String(width)); } catch { /* storage unavailable: the width lasts this visit */ }
    // US-EDIT-087 AC3: resizing the dock keeps a zoom the user set.
    scheduleLayoutRefit();
  }, [width]);
  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture?.(event.pointerId);
    const move = (next: PointerEvent) => setWidth(clamp(startWidth + startX - next.clientX));
    const up = () => { target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', up); target.removeEventListener('pointercancel', up); };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    const next = event.key === 'ArrowLeft' ? width + STEP : event.key === 'ArrowRight' ? width - STEP
      : event.key === 'Home' ? DOCK_MIN : event.key === 'End' ? DOCK_MAX : null;
    if (next === null) return;
    event.preventDefault();
    setWidth(clamp(next));
  };
  return <div ref={ref} className="v3-dock-resizer" role="separator" aria-orientation="vertical" aria-label="Resize panel"
    aria-valuemin={DOCK_MIN} aria-valuemax={DOCK_MAX} aria-valuenow={width} tabIndex={0}
    onPointerDown={onPointerDown} onKeyDown={onKeyDown} onDoubleClick={() => setWidth(DOCK_DEFAULT)} />;
}
