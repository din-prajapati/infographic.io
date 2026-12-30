// US-EDIT-087 AC3/AC4/AC5 — a zoom the user set survives a panel opening or closing; an untouched zoom fits again.
import { beforeEach, describe, expect, it } from 'vitest';
import { useCanvasStore } from '../../hooks/useCanvasStore';
import { canvasZoomIsUserSet, fitCanvasZoomToViewport, refitCanvasOnResize } from '../canvasState';

const zoom = () => useCanvasStore.getState().zoom;
// With no viewport in the document, a fit sets the zoom to 100%.
beforeEach(() => { document.body.innerHTML = ''; fitCanvasZoomToViewport(); });

describe('US-EDIT-087 zoom kept on panel resize', () => {
  it('TC-EDIT-087-03 the user sets 36%, the viewport narrows: the zoom stays 36%', () => {
    useCanvasStore.getState().setZoom(0.36);
    expect(canvasZoomIsUserSet()).toBe(true);
    refitCanvasOnResize({ width: 600, height: 800 });
    expect(zoom()).toBeCloseTo(0.36);
  });
  it('TC-EDIT-087-04 an untouched zoom fits again; Fit to Screen clears the user zoom so later resizes fit', () => {
    useCanvasStore.setState({ zoom: 1 });
    expect(canvasZoomIsUserSet()).toBe(false);
    useCanvasStore.getState().setZoom(0.36);
    fitCanvasZoomToViewport();
    expect(zoom()).toBe(1);
    expect(canvasZoomIsUserSet()).toBe(false);
    useCanvasStore.setState({ zoom: 1 });
    refitCanvasOnResize({ width: 600, height: 800 });
    expect(zoom()).toBe(1);
  });
  it('TC-EDIT-087-05 a viewport of zero size leaves the zoom as it is, and nothing throws', () => {
    useCanvasStore.setState({ zoom: 0.5 });
    // Pretend the fit produced 0.5, so only the zero size can stop the refit.
    fitCanvasZoomToViewport(); useCanvasStore.setState({ zoom: 0.5 });
    expect(() => refitCanvasOnResize({ width: 0, height: 0 })).not.toThrow();
    expect(() => refitCanvasOnResize(null)).not.toThrow();
    expect(zoom()).toBe(0.5);
  });
});

// Browser walk 2026-12-30: opening, closing or resizing a panel also asked for a full fit (V3Editor, DockResizer).
import { vi } from 'vitest';
import { scheduleLayoutRefit } from '../canvasState';
describe('US-EDIT-087 AC3 panel changes', () => {
  it('TC-EDIT-087-03 a panel change keeps a zoom the user set; an untouched zoom still fits', () => {
    vi.useFakeTimers();
    try {
      useCanvasStore.getState().setZoom(0.36);
      scheduleLayoutRefit(); vi.advanceTimersByTime(1000);
      expect(zoom()).toBeCloseTo(0.36);
      fitCanvasZoomToViewport();
      useCanvasStore.setState({ zoom: 1 });
      scheduleLayoutRefit(); vi.advanceTimersByTime(1000);
      expect(zoom()).toBe(1);
    } finally { vi.useRealTimers(); }
  });
});
