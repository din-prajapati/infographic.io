// US-EDIT-060 — the panel renders wording results (element-patches), so an Ask continued in the Assistant keeps its
// preview. Contract change: rewrite-text results used to read "This isn't available yet" in the panel (stub resolver).
import { describe, expect, it } from 'vitest';
import { resolveResult } from '../resolvers';

describe('element-patches resolver', () => {
  it('turns wording variants into previewable candidates, free, changing wording only', () => {
    const value = resolveResult('rewrite-text', { kind: 'element-patches', variants: [
      { name: 'Option 1', patches: [{ id: 'h', patch: { content: 'One' } }] },
      { patches: [{ id: 'h', patch: { content: 'Two' } }] },
    ] });
    expect(value).toMatchObject({
      status: 'ready', title: 'New wording', costLabel: 'Free', changed: ['wording'],
      variants: [{ name: 'Option 1' }, { name: 'Option 2' }],
      candidates: [{ kind: 'patches', patches: [{ id: 'h', patch: { content: 'One' } }] }, { kind: 'patches', patches: [{ id: 'h', patch: { content: 'Two' } }] }],
    });
  });
  // US-EDIT-061 contract change: a weight step (an Ask's Bolder / Lighter) is accepted beside wording.
  it('accepts a weight step, alone or with the previewed wording, bounded to 100–900', () => {
    const weightOnly = resolveResult('rewrite-text', { kind: 'element-patches', variants: [{ name: 'Bolder', patches: [{ id: 'h', patch: { fontWeight: 500 } }] }] });
    expect(weightOnly).toMatchObject({ status: 'ready', title: 'Text weight', changed: ['weight'], candidates: [{ kind: 'patches', patches: [{ id: 'h', patch: { fontWeight: 500 } }] }] });
    const both = resolveResult('rewrite-text', { kind: 'element-patches', variants: [{ name: 'Bolder', patches: [{ id: 'h', patch: { content: 'Refined', fontWeight: 700 } }] }] });
    expect(both).toMatchObject({ title: 'New wording and weight', changed: ['wording', 'weight'], candidates: [{ patches: [{ patch: { content: 'Refined', fontWeight: 700 } }] }] });
    expect(resolveResult('rewrite-text', { kind: 'element-patches', variants: [{ patches: [{ id: 'h', patch: { fontWeight: 5000 } }] }] })).toMatchObject({ status: 'unavailable' });
    expect(resolveResult('rewrite-text', { kind: 'element-patches', variants: [{ patches: [{ id: 'h', patch: { fontWeight: '700' } }] }] })).toMatchObject({ status: 'unavailable' });
  });
  it('keeps only text content and weight: other patch keys are dropped, empty variants skipped', () => {
    const value = resolveResult('rewrite-text', { kind: 'element-patches', variants: [
      { patches: [{ id: 'h', patch: { content: 'Ok', x: 900, fontSize: 400 } }] }, { patches: [{ id: 'h', patch: { content: '  ' } }] },
    ] }) as { candidates: unknown[] };
    expect(value.candidates).toEqual([{ kind: 'patches', patches: [{ id: 'h', patch: { content: 'Ok' } }] }]);
  });
  it('anything else is still unavailable', () => {
    expect(resolveResult('photo-adjust', { kind: 'photo-adjust', focalPoint: { x: 1, y: 1 } })).toMatchObject({ status: 'unavailable' });
    expect(resolveResult('rewrite-text', { kind: 'element-patches', variants: [] })).toMatchObject({ status: 'unavailable' });
    expect(resolveResult('rewrite-text', null)).toMatchObject({ status: 'unavailable' });
  });
});
