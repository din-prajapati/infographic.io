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
  it('keeps only text content: other patch keys are dropped, empty variants skipped', () => {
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
