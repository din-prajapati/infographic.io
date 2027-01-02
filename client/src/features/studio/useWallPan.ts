import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { pushFrom, wrap, type WallPlan } from './wallLayout';

const calm = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Moves the wall with the wheel, a trackpad, a finger or by dragging. Cards are placed directly, outside React, so panning stays smooth. */
export function useWallPan(wall: RefObject<HTMLElement>, plan: WallPlan) {
  const nodes = useRef(new Map<string, HTMLElement>());
  const at = useRef({ x: 0, y: 0 });
  const goal = useRef({ x: 0, y: 0 });
  const frame = useRef(0);
  const current = useRef(plan);
  current.current = plan;
  const dragged = useRef(false);

  /** The card pointed at (or reached with the keyboard) stands out: the cards around it make room. */
  const standOut = (key: string | null) => {
    const { cells, loop, lead } = current.current;
    const spot = (cell: WallPlan['cells'][number]) => ({ x: wrap(cell.x + at.current.x, lead, loop), y: wrap(cell.y + at.current.y, cell.lead, cell.loop), height: cell.height });
    const chosen = key && !dragged.current && !calm() ? cells.find(cell => cell.key === key) : undefined;
    const from = chosen && spot(chosen);
    for (const cell of cells) {
      const node = nodes.current.get(cell.key);
      if (!node) continue;
      const push = from && cell !== chosen ? pushFrom(from, spot(cell), cell.width) : { x: 0, y: 0 };
      node.style.translate = push.x || push.y ? `${push.x.toFixed(1)}px ${push.y.toFixed(1)}px` : '';
    }
  };
  const place = () => {
    const { cells, loop, lead } = current.current;
    for (const cell of cells) {
      const node = nodes.current.get(cell.key);
      if (node) node.style.transform = `translate3d(${wrap(cell.x + at.current.x, lead, loop).toFixed(1)}px,${wrap(cell.y + at.current.y, cell.lead, cell.loop).toFixed(1)}px,0)`;
    }
  };
  const step = () => {
    const dx = goal.current.x - at.current.x, dy = goal.current.y - at.current.y;
    const done = Math.abs(dx) < 0.4 && Math.abs(dy) < 0.4;
    at.current = done || calm() ? { ...goal.current } : { x: at.current.x + dx * 0.2, y: at.current.y + dy * 0.2 };
    place();
    frame.current = done ? 0 : requestAnimationFrame(step);
  };
  const moveBy = (x: number, y: number) => {
    goal.current = { x: goal.current.x + x, y: goal.current.y + y };
    if (!frame.current) frame.current = requestAnimationFrame(step);
  };

  useLayoutEffect(place, [plan]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    const node = wall.current;
    if (!node) return;
    const wheel = (event: WheelEvent) => {
      // Ctrl + wheel is the browser's own zoom.
      if (event.ctrlKey) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? node.clientHeight : 1;
      const sideways = event.shiftKey && !event.deltaX;
      moveBy(-(sideways ? event.deltaY : event.deltaX) * unit, sideways ? 0 : -event.deltaY * unit);
    };
    let from: { id: number; x: number; y: number } | null = null;
    let last = { x: 0, y: 0, time: 0 }, speed = { x: 0, y: 0 };
    const down = (event: PointerEvent) => {
      dragged.current = false;
      if (event.button !== 0 || from) return;
      from = { id: event.pointerId, x: event.clientX, y: event.clientY };
      last = { x: event.clientX, y: event.clientY, time: event.timeStamp };
      speed = { x: 0, y: 0 };
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== from?.id) return;
      if (!dragged.current) {
        if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < 6) return;
        standOut(null);
        dragged.current = true;
        node.setPointerCapture(event.pointerId);
        node.dataset.dragging = '';
      }
      const x = event.clientX - last.x, y = event.clientY - last.y, time = Math.max(1, event.timeStamp - last.time);
      speed = { x: speed.x * 0.5 + (x / time) * 0.5, y: speed.y * 0.5 + (y / time) * 0.5 };
      last = { x: event.clientX, y: event.clientY, time: event.timeStamp };
      moveBy(x, y);
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== from?.id) return;
      from = null;
      delete node.dataset.dragging;
      // A flick glides on for a moment; a drag that stopped first does not.
      if (dragged.current && event.type === 'pointerup' && !calm() && event.timeStamp - last.time < 80) moveBy(speed.x * 180, speed.y * 180);
    };
    node.addEventListener('wheel', wheel, { passive: false });
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
    return () => {
      node.removeEventListener('wheel', wheel);
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
    };
    // The handlers read everything else from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Brings a card reached with the keyboard into the part of the wall above the request box. */
  const reveal = (key: string) => {
    const cell = current.current.cells.find(item => item.key === key), node = wall.current;
    if (!cell || !node) return;
    const { loop, lead } = current.current;
    const x = wrap(cell.x + goal.current.x, lead, loop), y = wrap(cell.y + goal.current.y, cell.lead, cell.loop);
    const room = { x: node.clientWidth - cell.width - 24, y: Math.max(24, node.clientHeight - 230 - cell.height) };
    moveBy(Math.min(Math.max(x, 24), room.x) - x, Math.min(Math.max(y, 24), room.y) - y);
  };
  const hold = (key: string) => (node: HTMLElement | null) => { if (node) nodes.current.set(key, node); else nodes.current.delete(key); };
  return { hold, reveal, standOut, wasDragged: () => dragged.current };
}
