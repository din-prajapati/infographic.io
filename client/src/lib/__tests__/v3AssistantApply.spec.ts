// US-EDIT-046 contract tests (written before implementation).
// Required API:
//   hooks/useV3DesignPreview.ts: useV3DesignPreview (zustand: {candidate, variants, variantIndex, stale}),
//     startPreview(variants: AssistantCandidate[]) => {skipped: string[]}, pickVariant(i), discardPreview()
//   lib/v3AssistantApply.ts: keepCandidate() => {kept: boolean, skipped: string[]}
//   AssistantCandidate = {kind:'design', elements, backgroundColor?} | {kind:'patches', patches:{id,patch}[]}
import { beforeEach, describe, expect, it } from 'vitest';
import { useCanvasStore } from '../../hooks/useCanvasStore';
import { useV3DesignPreview, startPreview, pickVariant, discardPreview } from '../../hooks/useV3DesignPreview';
import { keepCandidate } from '../v3AssistantApply';
import { createShapeElement, createTextElement } from '../canvasUtils';
import type { CanvasElement } from '../canvasTypes';

let a: CanvasElement, b: CanvasElement;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
beforeEach(() => {
  discardPreview();
  a = { ...createShapeElement('rectangle'), id: 'a', opacity: 1 } as CanvasElement;
  b = { ...createShapeElement('rectangle'), id: 'b', opacity: 1 } as CanvasElement;
  useCanvasStore.setState({ elements: [a, b], selectedElementIds: [], backgroundColor: '#FFFFFF', backgroundPaint: undefined, history: { past: [], future: [] } });
});
const design = () => ({ kind: 'design' as const, elements: [{ ...a, id: 'n1' } as CanvasElement], backgroundColor: '#112233' });

describe('US-EDIT-046 design preview + keep transaction', () => {
  it('TC-01 previewing a full design leaves committed elements, background and history untouched', () => {
    const before = clone(useCanvasStore.getState().elements);
    const ref = useCanvasStore.getState().elements;
    startPreview([design()]);
    const s = useCanvasStore.getState();
    expect(useV3DesignPreview.getState().candidate).not.toBeNull();
    expect(s.elements).toBe(ref);
    expect(clone(s.elements)).toEqual(before);
    expect(s.backgroundColor).toBe('#FFFFFF');
    expect(s.history.past).toHaveLength(0);
    pickVariant(0);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('pickVariant switches the active variant without history', () => {
    startPreview([design(), { kind: 'patches', patches: [{ id: 'a', patch: { opacity: 0.5 } }] }]);
    expect(useV3DesignPreview.getState().variantIndex).toBe(0);
    pickVariant(1);
    expect(useV3DesignPreview.getState().variantIndex).toBe(1);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });

  it('TC-02 Keep adds exactly one history entry and one Undo restores the exact prior document', () => {
    const before = clone(useCanvasStore.getState().elements);
    startPreview([design()]);
    const res = keepCandidate();
    expect(res.kept).toBe(true);
    const s = useCanvasStore.getState();
    expect(s.history.past).toHaveLength(1);
    expect(s.elements.map(e => e.id)).toEqual(['n1']);
    expect(s.backgroundColor).toBe('#112233');
    expect(useV3DesignPreview.getState().candidate).toBeNull();
    useCanvasStore.getState().undo();
    expect(clone(useCanvasStore.getState().elements)).toEqual(before);
    expect(useCanvasStore.getState().backgroundColor).toBe('#FFFFFF');
  });

  it('Keep of patches applies them as one undo step', () => {
    const before = clone(useCanvasStore.getState().elements);
    startPreview([{ kind: 'patches', patches: [{ id: 'a', patch: { opacity: 0.4 } }, { id: 'b', patch: { opacity: 0.6 } }] }]);
    keepCandidate();
    const s = useCanvasStore.getState();
    expect(s.history.past).toHaveLength(1);
    expect(s.elements.map(e => e.opacity)).toEqual([0.4, 0.6]);
    s.undo();
    expect(clone(useCanvasStore.getState().elements)).toEqual(before);
  });

  it('Keep applies the active (picked) variant, not the first', () => {
    startPreview([
      { kind: 'patches', patches: [{ id: 'a', patch: { opacity: 0.2 } }] },
      { kind: 'patches', patches: [{ id: 'a', patch: { opacity: 0.8 } }] },
    ]);
    pickVariant(1);
    keepCandidate();
    expect(useCanvasStore.getState().elements[0].opacity).toBe(0.8);
  });

  it('TC-03 Discard clears the preview and adds no history', () => {
    const before = clone(useCanvasStore.getState().elements);
    startPreview([design()]);
    discardPreview();
    expect(useV3DesignPreview.getState().candidate).toBeNull();
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
    expect(clone(useCanvasStore.getState().elements)).toEqual(before);
  });

  it('TC-04 a patch for a missing element is skipped and reported; others still apply', () => {
    const started = startPreview([{ kind: 'patches', patches: [{ id: 'ghost', patch: { opacity: 0.1 } }, { id: 'a', patch: { opacity: 0.3 } }] }]);
    expect(started.skipped).toContain('ghost');
    const res = keepCandidate();
    expect(res.kept).toBe(true);
    expect(res.skipped).toEqual(['ghost']);
    const s = useCanvasStore.getState();
    expect(s.elements.find(e => e.id === 'a')!.opacity).toBe(0.3);
    expect(s.elements.find(e => e.id === 'b')!.opacity).toBe(1);
    expect(s.history.past).toHaveLength(1);
  });

  it('an invalid patch (opacity 5) is skipped and reported while valid ones apply', () => {
    const started = startPreview([{ kind: 'patches', patches: [{ id: 'a', patch: { opacity: 5 } }, { id: 'b', patch: { opacity: 0.5 } }] }]);
    expect(started.skipped).toEqual(['a']);
    keepCandidate();
    const s = useCanvasStore.getState();
    expect(s.elements[0].opacity).toBe(1);
    expect(s.elements[1].opacity).toBe(0.5);
  });

  it('TC-05 editing the canvas after preview start marks it stale and Keep does nothing', () => {
    startPreview([design()]);
    expect(useV3DesignPreview.getState().stale).toBe(false);
    useCanvasStore.setState({ elements: [{ ...a, x: 999 } as CanvasElement, b] });
    expect(useV3DesignPreview.getState().stale).toBe(true);
    const res = keepCandidate();
    expect(res.kept).toBe(false);
    const s = useCanvasStore.getState();
    expect(s.history.past).toHaveLength(0);
    expect(s.elements[0].x).toBe(999);
    expect(s.elements.map(e => e.id)).toEqual(['a', 'b']);
  });

  it('keepCandidate with no active preview is a no-op', () => {
    const res = keepCandidate();
    expect(res.kept).toBe(false);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
  });
});

describe('US-EDIT-046 AC8 error-path (orchestrator-added 2026-12-01)', () => {
  it('TC-08 an unpreviewable candidate starts no preview and leaves the store untouched', () => {
    const ref = useCanvasStore.getState().elements;
    for (const variants of [[], [{ kind: 'patches' as const, patches: [{ id: 'missing', patch: { opacity: 0.4 } }] }],
      [{ kind: 'patches' as const, patches: [{ id: 'a', patch: { opacity: Number.NaN } }] }],
      [{ kind: 'design' as const, elements: undefined as unknown as CanvasElement[] }]]) {
      const res = startPreview(variants as any) as { started?: boolean; skipped: string[] };
      expect(res.started).toBe(false);
      expect(useV3DesignPreview.getState().candidate).toBeNull();
      expect(useCanvasStore.getState().elements).toBe(ref);
      expect(useCanvasStore.getState().history.past).toHaveLength(0);
    }
  });
});

describe('US-EDIT-046 document boundaries', () => {
  // Contract: Keep consumes one proposal and Undo/Redo restores the exact painted background.
  it('keeps once and preserves complete background history', () => {
    const paint = { type: 'linear' as const, angle: 90 as const, stops: [{ color: '#112233', opacity: 1 }, { color: '#445566', opacity: 0.5 }] };
    useCanvasStore.setState({ backgroundPaint: paint });
    startPreview([design()]);
    expect(useV3DesignPreview.getState().document?.backgroundPaint).toBeUndefined();
    expect(keepCandidate().kept).toBe(true);
    expect(keepCandidate().kept).toBe(false);
    expect(useCanvasStore.getState().history.past).toHaveLength(1);
    useCanvasStore.getState().undo();
    expect(useCanvasStore.getState().backgroundPaint).toEqual(paint);
    expect(useCanvasStore.getState().elements).toEqual([a, b]);
    useCanvasStore.getState().redo();
    expect(useCanvasStore.getState().backgroundPaint).toBeUndefined();
    expect(useCanvasStore.getState().backgroundColor).toBe('#112233');
  });

  // Contract: An omitted background retains the committed paint in both presentation and Keep.
  it('preserves the existing background when no replacement was proposed', () => {
    const paint = { type: 'solid' as const, color: '#445566', opacity: 0.5 };
    useCanvasStore.setState({ backgroundPaint: paint });
    startPreview([{ kind: 'design', elements: [a] }]);
    expect(useV3DesignPreview.getState().document?.backgroundPaint).toEqual(paint);
    keepCandidate();
    expect(useCanvasStore.getState().backgroundPaint).toEqual(paint);
  });

  // Contract: View changes retain a usable proposal; artwork dimension/background edits invalidate it.
  it('ignores zoom and selection but detects document changes without allowing a variant switch to reset stale', () => {
    startPreview([design(), { kind: 'design', elements: [b] }]);
    useCanvasStore.getState().setZoom(1.5);
    useCanvasStore.getState().selectElement('a');
    expect(useV3DesignPreview.getState().stale).toBe(false);
    useCanvasStore.setState({ canvasWidth: useCanvasStore.getState().canvasWidth + 1 });
    expect(useV3DesignPreview.getState().stale).toBe(true);
    pickVariant(1);
    expect(useV3DesignPreview.getState().variantIndex).toBe(0);
    expect(keepCandidate().kept).toBe(false);
    expect(useCanvasStore.getState().history.past).toHaveLength(0);
    startPreview([design()]);
    useCanvasStore.getState().setBackgroundColor('#abcdef');
    expect(useV3DesignPreview.getState().stale).toBe(true);
  });

  // Contract: Provider-owned input cannot alter the artwork the user reviewed after startPreview.
  it('owns the proposal snapshot', () => {
    const candidate = design();
    startPreview([candidate]);
    candidate.elements[0].x = 999;
    candidate.backgroundColor = '#abcdef';
    keepCandidate();
    expect(useCanvasStore.getState().elements[0].x).toBe(a.x);
    expect(useCanvasStore.getState().backgroundColor).toBe('#112233');
  });

  // Contract: Invalid identity/paint patches are reported, while valid colour edits clear old paint overrides.
  it('protects element identity and validates the rendered merged document', () => {
    useCanvasStore.setState({ elements: [{ ...a, paints: { fill: { type: 'solid', color: '#123456', opacity: 1 } } }, b] });
    const result = startPreview([{ kind: 'patches', patches: [
      { id: 'a', patch: { id: 'other' } },
      { id: 'b', patch: { paints: { color: { type: 'solid', color: '#123456', opacity: 1 } } } },
      { id: 'a', patch: { fill: '#abcdef' } },
    ] }]);
    expect(result.skipped).toEqual(['a', 'b']);
    expect(useV3DesignPreview.getState().document?.elements[0]).toMatchObject({ id: 'a', fill: '#abcdef', paints: undefined });
    expect(keepCandidate()).toEqual({ kept: true, skipped: ['a', 'b'] });
  });

  // Contract: Malformed runtime data starts no preview and performs no document/history write.
  it('rejects malformed text, image and duplicate-id design candidates', () => {
    const ref = useCanvasStore.getState().elements;
    const text = { ...createTextElement(), content: undefined } as unknown as CanvasElement;
    const image = { ...a, type: 'image', src: 'example', filters: undefined } as unknown as CanvasElement;
    for (const elements of [[text], [image], [a, a], new Array<CanvasElement>(1)]) {
      expect(startPreview([{ kind: 'design', elements }]).started).toBe(false);
      expect(useV3DesignPreview.getState().error).toBe("Couldn't apply this result");
      expect(useCanvasStore.getState().elements).toBe(ref);
      expect(useCanvasStore.getState().history.past).toHaveLength(0);
    }
  });
});

// ---- US-EDIT-023 AC10 / AC11 (written before implementation) ----
// Required API (hooks/useV3DesignPreview.ts):
//   - useCanvasStore.loadCanvas(...) clears an open preview (variants=[], candidate=null, document=null, stale=false)
//   - clearDesignPreviewOnUnmount(): void  -> same clear; called by panel/canvas unmount cleanup
//   - syncPreviewDesignId(designId: string | null): void -> first call records id; a CHANGED id clears the preview, same id does not
//   - selectRenderedElements(): CanvasElement[] -> what the canvas must draw:
//       no preview -> committed elements; live preview -> preview document elements; STALE preview -> committed elements
import { clearDesignPreviewOnUnmount, syncPreviewDesignId, selectRenderedElements } from '../../hooks/useV3DesignPreview';

describe('US-EDIT-023 AC10 preview cleared on design change/unmount', () => {
  const open = () => { startPreview([design()]); expect(useV3DesignPreview.getState().candidate).not.toBeNull(); };
  const cleared = () => {
    const p = useV3DesignPreview.getState();
    expect(p.variants).toEqual([]); expect(p.candidate).toBeNull(); expect(p.document).toBeNull(); expect(p.stale).toBe(false);
  };
  it('TC-11 loadCanvas clears the open preview (not merely marks it stale)', () => {
    open();
    useCanvasStore.getState().loadCanvas({ elements: [{ ...a, id: 'loaded' } as CanvasElement] });
    cleared();
  });
  it('TC-11 clearDesignPreviewOnUnmount clears the open preview', () => {
    open();
    clearDesignPreviewOnUnmount();
    cleared();
    expect(useCanvasStore.getState().elements).toEqual([a, b]);
  });
  it('TC-11 a changed design id clears the preview; the same id does not', () => {
    syncPreviewDesignId('d1');
    open();
    syncPreviewDesignId('d1');
    expect(useV3DesignPreview.getState().candidate).not.toBeNull();
    syncPreviewDesignId('d2');
    cleared();
  });
  it('keepCandidate after a design load cannot apply the old proposal', () => {
    open();
    useCanvasStore.getState().loadCanvas({ elements: [{ ...a, id: 'loaded' } as CanvasElement] });
    expect(keepCandidate().kept).toBe(false);
    expect(useCanvasStore.getState().elements.map(e => e.id)).toEqual(['loaded']);
  });
});

describe('US-EDIT-023 AC11 stale preview renders the committed document', () => {
  it('TC-12 no preview -> committed elements', () => {
    expect(selectRenderedElements()).toBe(useCanvasStore.getState().elements);
  });
  it('TC-12 live preview -> preview document elements', () => {
    startPreview([design()]);
    expect(selectRenderedElements().map(e => e.id)).toEqual(['n1']);
  });
  it('TC-12 stale preview -> committed (edited) elements, not the outdated proposal', () => {
    startPreview([design()]);
    useCanvasStore.setState({ elements: [a, b, { ...a, id: 'c' } as CanvasElement] });
    expect(useV3DesignPreview.getState().stale).toBe(true);
    expect(selectRenderedElements().map(e => e.id)).toEqual(['a', 'b', 'c']);
    expect(selectRenderedElements()).toBe(useCanvasStore.getState().elements);
  });
});
