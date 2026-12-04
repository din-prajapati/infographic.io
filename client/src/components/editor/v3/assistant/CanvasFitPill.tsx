import React, { useEffect, useRef, useState } from 'react';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';

const SHOW_MS = 2500;
const SETTLE_MS = 450;

/** After the dock opens, closes or changes width, says the canvas now fits the space left, with its zoom. */
export function CanvasFitPill({ layoutKey }: { layoutKey: string }) {
  const [text, setText] = useState('');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const settle = setTimeout(() => setText(`Canvas fits the space left · ${Math.round(useCanvasStore.getState().zoom * 100)}%`), SETTLE_MS);
    const hide = setTimeout(() => setText(''), SETTLE_MS + SHOW_MS);
    return () => { clearTimeout(settle); clearTimeout(hide); };
  }, [layoutKey]);
  return text ? <p className="v3-canvas-fit-pill" role="status">{text}</p> : null;
}
