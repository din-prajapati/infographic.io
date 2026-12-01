import { create } from 'zustand';
import { useCanvasStore } from './useCanvasStore';
import { isValidElementPatch } from './useV3ElementPreview';
import type { CanvasElement, CanvasState } from '../lib/canvasTypes';
import { clearChangedLegacyPaints, isValidElementPaints } from '../lib/paint';
import { isValidLineElement } from '../lib/lineGeometry';

export type AssistantCandidate =
  | { kind: 'design'; elements: CanvasElement[]; backgroundColor?: string }
  | { kind: 'patches'; patches: { id: string; patch: Partial<CanvasElement> }[] };
export interface PreviewDocument {
  elements: CanvasElement[];
  backgroundColor: string;
  backgroundPaint: CanvasState['backgroundPaint'];
}
interface DesignPreviewState {
  candidate: AssistantCandidate | null;
  variants: AssistantCandidate[];
  variantIndex: number;
  baseRevision: number;
  stale: boolean;
  document: PreviewDocument | null;
  skipped: string[];
  error: string | null;
}
const empty = (): DesignPreviewState => ({ candidate: null, variants: [], variantIndex: 0,
  baseRevision: 0, stale: false, document: null, skipped: [], error: null });
export const useV3DesignPreview = create<DesignPreviewState>(() => empty());
let revision = 0;

function validPatch(patch: Partial<CanvasElement>): boolean {
  try { return isValidElementPatch(patch); } catch { return false; }
}

function validElement(value: unknown): value is CanvasElement {
  if (!value || typeof value !== 'object') return false;
  const el = value as CanvasElement;
  if (typeof el.id !== 'string' || !el.id || typeof el.name !== 'string'
    || typeof el.visible !== 'boolean' || typeof el.locked !== 'boolean'
    || !['x', 'y', 'width', 'height', 'rotation', 'opacity', 'zIndex'].every(key =>
      typeof el[key as keyof CanvasElement] === 'number' && Number.isFinite(el[key as keyof CanvasElement]))
    || el.width < 0 || el.height < 0 || !validPatch(el) || !isValidElementPaints(el)) return false;
  switch (el.type) {
    case 'text': return typeof el.content === 'string' && typeof el.fontFamily === 'string'
      && typeof el.color === 'string' && Number.isFinite(el.fontSize) && Number.isFinite(el.lineHeight)
      && Number.isFinite(el.fontWeight) && ['left', 'center', 'right'].includes(el.align)
      && ['none', 'uppercase', 'lowercase', 'capitalize'].includes(el.textTransform)
      && ['none', 'bullet', 'numbered'].includes(el.listStyle);
    case 'shape': return ['rectangle', 'circle', 'ellipse', 'triangle', 'star', 'speechBubble', 'arrowLeft', 'arrowRight'].includes(el.shapeType)
      && typeof el.fill === 'string' && typeof el.stroke === 'string' && Number.isFinite(el.strokeWidth);
    case 'image': return typeof el.src === 'string' && !!el.filters
      && ['brightness', 'contrast', 'saturation'].every(key => Number.isFinite(el.filters[key as keyof typeof el.filters]));
    case 'line': return isValidLineElement(el);
    default: return false;
  }
}

export function resolveCandidate(candidate: AssistantCandidate, state = useCanvasStore.getState()): { document: PreviewDocument | null; skipped: string[] } {
  const skipped: string[] = [];
  if (!candidate || typeof candidate !== 'object') return { document: null, skipped };
  if (candidate.kind === 'design') {
    // Array.from visits sparse slots as undefined; Array.every alone skips them.
    if (!Array.isArray(candidate.elements) || !Array.from(candidate.elements).every(validElement)
      || new Set(candidate.elements.map(el => el.id)).size !== candidate.elements.length
      || candidate.backgroundColor !== undefined && (typeof candidate.backgroundColor !== 'string' || !candidate.backgroundColor.trim())) return { document: null, skipped };
    return { document: { elements: candidate.elements, backgroundColor: candidate.backgroundColor ?? state.backgroundColor,
      backgroundPaint: candidate.backgroundColor === undefined ? state.backgroundPaint : undefined }, skipped };
  }
  if (candidate.kind !== 'patches' || !Array.isArray(candidate.patches)) return { document: null, skipped };
  let elements = state.elements;
  let applied = 0;
  for (const entry of candidate.patches) {
    const id = entry?.id;
    const original = elements.find(el => el.id === id);
    const patch = entry?.patch;
    if (!original || !patch || typeof patch !== 'object' || Array.isArray(patch)
      || 'id' in patch && patch.id !== id || 'type' in patch && patch.type !== original.type
      || !validPatch(patch)) { skipped.push(id ?? 'Unknown element'); continue; }
    const updated = { ...original, ...clearChangedLegacyPaints(original, patch) } as CanvasElement;
    if (!validElement(updated)) { skipped.push(id); continue; }
    elements = elements.map(el => el.id === id ? updated : el);
    applied++;
  }
  return { document: applied ? { elements, backgroundColor: state.backgroundColor, backgroundPaint: state.backgroundPaint } : null, skipped };
}

export function startPreview(variants: AssistantCandidate[]): { started: boolean; skipped: string[] } {
  // Own the input so a later provider/caller mutation cannot change what Keep accepts.
  let owned: AssistantCandidate[];
  try { owned = structuredClone(variants); } catch { owned = []; }
  const result = resolveCandidate(owned?.[0]);
  const started = !!result.document;
  useV3DesignPreview.setState({ ...empty(), variants: Array.isArray(owned) ? owned : [],
    candidate: started ? owned[0] : null, document: result.document, skipped: result.skipped,
    baseRevision: revision, error: started ? null : "Couldn't apply this result" });
  return { started, skipped: result.skipped };
}

export function pickVariant(index: number): void {
  const state = useV3DesignPreview.getState();
  if (!Number.isInteger(index) || index < 0 || index >= state.variants.length || state.stale) return;
  const result = resolveCandidate(state.variants[index]);
  useV3DesignPreview.setState({ variantIndex: index, candidate: result.document ? state.variants[index] : null,
    document: result.document, skipped: result.skipped, error: result.document ? null : "Couldn't apply this result" });
}

export function discardPreview(): void { useV3DesignPreview.setState(empty()); }
export const discard = discardPreview;

/** US-EDIT-023 AC10 — the panel and canvas call this on unmount so no proposal outlives its editor. */
export function clearDesignPreviewOnUnmount(): void { discardPreview(); }

let previewDesignId: string | null | undefined;
/** First call records the id; a changed design id clears the preview so the next design never opens under an old proposal. */
export function syncPreviewDesignId(designId: string | null): void {
  if (previewDesignId !== undefined && previewDesignId !== designId) discardPreview();
  previewDesignId = designId;
}

/** US-EDIT-023 AC11 — what the canvas draws: a live proposal, otherwise (none or stale) the committed document. */
export function selectRenderedElements(): CanvasElement[] {
  const preview = useV3DesignPreview.getState();
  return preview.document && !preview.stale ? preview.document.elements : useCanvasStore.getState().elements;
}

// Loading a design replaces the document outright; marking the proposal stale is not enough (AC10), so the
// store action is wrapped once here, where the preview lives, rather than coupling the canvas store to it.
const loadCanvas = useCanvasStore.getState().loadCanvas;
useCanvasStore.setState({ loadCanvas: state => { discardPreview(); loadCanvas(state); } });

useCanvasStore.subscribe((state, previous) => {
  if (state.elements === previous.elements && state.backgroundColor === previous.backgroundColor
    && state.backgroundPaint === previous.backgroundPaint && state.canvasWidth === previous.canvasWidth
    && state.canvasHeight === previous.canvasHeight && state.canvasOrigin === previous.canvasOrigin) return;
  revision++;
  const preview = useV3DesignPreview.getState();
  if (preview.variants.length && !preview.stale) useV3DesignPreview.setState({ stale: true });
});
