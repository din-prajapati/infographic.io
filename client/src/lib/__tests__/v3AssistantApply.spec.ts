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
import { createShapeElement } from '../canvasUtils';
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
