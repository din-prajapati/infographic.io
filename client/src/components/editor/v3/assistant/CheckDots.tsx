import React from 'react';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { useDesignCheck } from './designCheck';
import './v3-design-check.css';

/** US-EDIT-081 AC2 — the check's problem numbers on the canvas, at each element's top-left corner. Never exported. */
export function CheckDots({ zoom }: { zoom: number }) {
  const dots = useDesignCheck(state => state.dots);
  const elements = useCanvasStore(state => state.elements);
  if (!dots.length) return null;
  return <div className="v3-check-dots" data-v3-check-dots aria-hidden="true">
    {dots.map(dot => {
      const element = elements.find(item => item.id === dot.elementId);
      if (!element || !element.visible) return null;
      return <span key={dot.n} className="v3-check-dot" data-dot={dot.n} data-element-id={element.id}
        style={{ left: element.x * zoom, top: element.y * zoom }}>{dot.n}</span>;
    })}
  </div>;
}
