import React, { useEffect } from 'react';
import { create } from 'zustand';
import { Check, X } from 'lucide-react';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { useV3DesignPreview } from '../../../../hooks/useV3DesignPreview';

interface PreviewPillState { owner: object | null; title: string; keep: (() => void) | null; discard: (() => void) | null }
/** The result card that owns the live preview registers its title and its own Keep / Discard here. */
export const useAssistantPreviewPill = create<PreviewPillState>(() => ({ owner: null, title: '', keep: null, discard: null }));
export function registerPreviewPill(owner: object, title: string, keep: () => void, discard: () => void) {
  useAssistantPreviewPill.setState({ owner, title, keep, discard });
}
export function releasePreviewPill(owner: object) {
  if (useAssistantPreviewPill.getState().owner === owner) useAssistantPreviewPill.setState({ owner: null, title: '', keep: null, discard: null });
}

/** Elements the preview adds to the design (not on the committed canvas). */
function addedIds(): string[] {
  const { document } = useV3DesignPreview.getState();
  if (!document) return [];
  const committed = new Set(useCanvasStore.getState().elements.map(el => el.id));
  return document.elements.filter(el => !committed.has(el.id)).map(el => el.id);
}

/**
 * On the canvas while an Assistant result is previewed: "Previewing: {title} · not applied", with Keep and Discard.
 * Elements the result adds get a dashed outline, so it is clear what Keep will put on the design.
 */
export function AssistantPreviewPill() {
  const { owner, title, keep, discard } = useAssistantPreviewPill();
  const live = useV3DesignPreview(state => !!state.document && !state.stale && state.variants.length > 0);
  const document = useV3DesignPreview(state => state.document);
  const shown = !!owner && live && !!keep;
  useEffect(() => {
    if (!shown) return;
    const ids = addedIds();
    const mark = () => ids.forEach(id => {
      const key = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(id) : id;
      window.document.querySelectorAll(`[data-element-id="${key}"]`).forEach(node => node.setAttribute('data-v3-added', 'true'));
    });
    const frame = requestAnimationFrame(mark);
    return () => {
      cancelAnimationFrame(frame);
      window.document.querySelectorAll('[data-v3-added]').forEach(node => node.removeAttribute('data-v3-added'));
    };
  }, [shown, document]);
  if (!shown) return null;
  return <div className="v3-preview-pill" role="status" aria-label={`Previewing ${title}, not applied`}>
    <span className="v3-preview-pill-dot" aria-hidden="true" />
    <span className="v3-preview-pill-text"><strong>Previewing: {title}</strong> · not applied</span>
    <button type="button" className="v3-preview-pill-keep" onClick={() => keep?.()}><Check aria-hidden="true" />Keep</button>
    <button type="button" onClick={() => discard?.()}><X aria-hidden="true" />Discard</button>
  </div>;
}
