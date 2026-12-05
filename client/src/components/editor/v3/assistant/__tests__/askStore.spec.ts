// US-EDIT-059 T2 — the Ask store and its storage: drafts stay local, the first message creates an `ask` conversation
// with its anchor, messages append in order, status goes last; loading skips discarded Asks.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addAskMessage, askCounts, closeAsk, getAsk, isWritten, latestResult, openAsk, previewPatchOf, resetAsks, setAskDesign,
  setShowAsks, startAsk, updateAsk, useV3Asks, visibleAsks, type AskMessage,
} from '../asks/askStore';
import { loadAsks, persistAsk, setAskTransport } from '../asks/askSync';

const user = (id: string, text: string): AskMessage => ({ id, role: 'user', content: [{ type: 'text', text }], createdAt: 1 });
const result = (id: string, contents: string[], elementId = 'headline'): AskMessage => ({
  id, role: 'assistant', createdAt: 2, runId: `run-${id}`,
  content: [{ type: 'tool-call', toolCallId: 't', toolName: 'rewrite-text', args: {}, argsText: '{}',
    result: { kind: 'element-patches', variants: contents.map((content, i) => ({ name: `Option ${i + 1}`, patches: [{ id: elementId, patch: { content } }] })) } }],
});

let api: { create: ReturnType<typeof vi.fn>; append: ReturnType<typeof vi.fn>; patch: ReturnType<typeof vi.fn> };
beforeEach(() => {
  resetAsks();
  try { localStorage.clear(); } catch { /* ignore */ }
  api = { create: vi.fn().mockResolvedValue({}), append: vi.fn().mockResolvedValue({}), patch: vi.fn().mockResolvedValue({}) };
  setAskTransport(api);
  setAskDesign('d1');
});

describe('askStore', () => {
  it('startAsk drops a draft and opens it; closing an empty draft removes it', () => {
    const id = startAsk('headline', { x: 300, y: 70 });
    expect(useV3Asks.getState().openId).toBe(id);
    expect(getAsk(id)).toMatchObject({ elementId: 'headline', anchor: { x: 300, y: 70 }, status: 'draft' });
    closeAsk();
    expect(getAsk(id)).toBeUndefined();
  });

  it('the first message makes the Ask open and names it; a result previews its first option', () => {
    const id = startAsk('headline', { x: 0, y: 0 });
    addAskMessage(id, user('u1', 'Make it feel more premium, under 6 words'));
    expect(getAsk(id)).toMatchObject({ status: 'open', title: 'Make it feel more premium, under 6 words' });
    expect(isWritten(getAsk(id)!)).toBe(true);
    addAskMessage(id, result('a1', ['Refined 3 BHK by the park', 'Premium park homes', 'Park-side luxury 3 BHK']));
    expect(isWritten(getAsk(id)!)).toBe(false);
    expect(latestResult(getAsk(id)!)?.options).toHaveLength(3);
    expect(previewPatchOf(getAsk(id)!)).toEqual({ content: 'Refined 3 BHK by the park' });
    updateAsk(id, { index: 2 });
    expect(previewPatchOf(getAsk(id)!)).toEqual({ content: 'Park-side luxury 3 BHK' });
  });

  it('a kept Ask previews nothing; a variant for another element is ignored', () => {
    const id = startAsk('headline', { x: 0, y: 0 });
    addAskMessage(id, user('u1', 'x'));
    addAskMessage(id, result('a1', ['Other'], 'price'));
    expect(previewPatchOf(getAsk(id)!)).toBeNull();
    addAskMessage(id, result('a2', ['Mine']));
    updateAsk(id, { status: 'kept' });
    expect(previewPatchOf(getAsk(id)!)).toBeNull();
  });

  it('kept markers show only with Show asks; discarded never; the count leaves drafts and discarded out', () => {
    const open = startAsk('a', { x: 0, y: 0 }); addAskMessage(open, user('u1', 'one')); addAskMessage(open, result('r1', ['x'], 'a'));
    const kept = startAsk('b', { x: 0, y: 0 }); addAskMessage(kept, user('u2', 'two')); updateAsk(kept, { status: 'kept' });
    const gone = startAsk('c', { x: 0, y: 0 }); addAskMessage(gone, user('u3', 'three')); updateAsk(gone, { status: 'discarded' });
    const written = startAsk('d', { x: 0, y: 0 }); addAskMessage(written, user('u4', 'four'));
    startAsk('e', { x: 0, y: 0 });
    const state = useV3Asks.getState();
    expect(visibleAsks(state).map(ask => ask.elementId)).toEqual(['a', 'd', 'e']);
    setShowAsks(true);
    expect(visibleAsks(useV3Asks.getState()).map(ask => ask.elementId)).toEqual(['a', 'b', 'd', 'e']);
    expect(localStorage.getItem('v3.showAsks')).toBe('1');
    expect(askCounts(useV3Asks.getState().asks)).toEqual({ total: 3, open: 2, written: 1 });
  });

  it('opening another Ask removes an empty draft that was open', () => {
    const first = startAsk('a', { x: 0, y: 0 }); addAskMessage(first, user('u1', 'kept text'));
    const draft = startAsk('b', { x: 0, y: 0 });
    openAsk(first);
    expect(getAsk(draft)).toBeUndefined();
    expect(useV3Asks.getState().openId).toBe(first);
  });

  it('a new design starts with no Asks', () => {
    startAsk('a', { x: 0, y: 0 });
    setAskDesign('d2');
    expect(useV3Asks.getState().asks).toEqual([]);
  });
});

describe('askSync', () => {
  it('a draft and an Ask on an unsaved design are never sent', async () => {
    const id = startAsk('headline', { x: 1, y: 2 });
    await persistAsk(id);
    setAskDesign(null);
    const local = startAsk('headline', { x: 1, y: 2 });
    addAskMessage(local, user('u1', 'hello'));
    await persistAsk(local);
    expect(api.create).not.toHaveBeenCalled();
  });

  it('creates an ask conversation with its anchor, appends messages in order, then sends the status', async () => {
    const id = startAsk('headline', { x: 300.5, y: 70 });
    addAskMessage(id, user('u1', 'Make it premium'));
    await persistAsk(id);
    expect(api.create).toHaveBeenCalledWith({ id, designId: 'd1', title: 'Make it premium', surface: 'ask', anchor: { elementId: 'headline', x: 300.5, y: 70 } });
    addAskMessage(id, result('a1', ['Refined']));
    updateAsk(id, { status: 'kept' });
    await persistAsk(id);
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(api.append.mock.calls.map(call => [call[1].id, call[1].parentId, call[1].role])).toEqual([['u1', null, 'user'], ['a1', 'u1', 'assistant']]);
    expect(api.append.mock.calls[1][1]).toMatchObject({ runId: 'run-a1', parts: [{ type: 'tool-call', toolName: 'rewrite-text' }] });
    expect(api.patch).toHaveBeenCalledWith(id, { status: 'kept' });
  });

  it('loads a design\'s Asks (discarded skipped), on the stored branch, numbered by when they started', async () => {
    const summary = (id: string, status: string, x = 10) => ({ id, title: id, designId: 'd1', updatedAt: '2026-12-04T10:00:00Z', messageCount: 2, surface: 'ask', status, currentLeafId: null, anchor: { elementId: 'headline', x, y: 20 }, continuedInId: null });
    const message = (id: string, role: string, parentId: string | null, at: string) => ({ id, parentId, role, parts: [{ type: 'text', text: id }], request: null, runId: null, meta: null, createdAt: at });
    const list = vi.fn().mockResolvedValue([summary('ask_b', 'open'), summary('ask_a', 'kept'), summary('ask_x', 'discarded')]);
    const get = vi.fn(async (id: string) => id === 'ask_a'
      ? { ...summary('ask_a', 'kept'), messages: [message('u1', 'user', null, '2026-12-04T09:00:00Z')] }
      : { ...summary('ask_b', 'open'), messages: [message('u2', 'user', null, '2026-12-04T09:30:00Z'), message('a2', 'assistant', 'u2', '2026-12-04T09:31:00Z')] });
    await loadAsks('d1', { list, get } as never);
    expect(list).toHaveBeenCalledWith('d1', 'ask');
    expect(get).not.toHaveBeenCalledWith('ask_x');
    expect(useV3Asks.getState().asks.map(ask => [ask.id, ask.status, ask.messages.map(m => m.id)])).toEqual([
      ['ask_a', 'kept', ['u1']], ['ask_b', 'open', ['u2', 'a2']],
    ]);
    // Adopted: nothing is re-sent for stored messages.
    await persistAsk('ask_b');
    expect(api.create).not.toHaveBeenCalled();
    expect(api.append).not.toHaveBeenCalled();
  });

  it('a failed list leaves the session\'s Asks alone', async () => {
    const id = startAsk('headline', { x: 0, y: 0 }); addAskMessage(id, user('u1', 'hi'));
    await loadAsks('d1', { list: vi.fn().mockRejectedValue(new Error('offline')), get: vi.fn() } as never);
    expect(useV3Asks.getState().asks).toHaveLength(1);
  });
});

// US-EDIT-061: a Bolder step is stored as an element-patches result (so the panel previews it); the US-EDIT-059
// `ask-style` part still reads in Asks saved before.
describe('weight steps', () => {
  it('an element-patches weight step reads as an option with its weight; changed says weight', async () => {
    const { optionsOf, changedOf } = await import('../asks/askStore');
    const step: AskMessage = { id: 's', role: 'assistant', createdAt: 3, content: [
      { type: 'tool-call', toolCallId: 'local-bolder-1', toolName: 'rewrite-text', args: {}, argsText: '{}', result: { kind: 'element-patches', variants: [{ name: 'Bolder', patches: [{ id: 'headline', patch: { content: 'Refined', fontWeight: 500, x: 9 } }] }] } },
      { type: 'data', name: 'ask-step', data: { direction: 'bolder' } },
    ] };
    expect(optionsOf(step, 'headline')).toEqual([{ name: 'Bolder', patch: { content: 'Refined', fontWeight: 500 } }]);
    expect(changedOf(step)).toBe('weight');
  });
  it('the earlier ask-style part still reads', async () => {
    const { optionsOf, changedOf } = await import('../asks/askStore');
    const legacy: AskMessage = { id: 'l', role: 'assistant', createdAt: 3, content: [{ type: 'data', name: 'ask-style', data: { name: 'Bolder', patch: { fontWeight: 700 } } }] };
    expect(optionsOf(legacy, 'headline')).toEqual([{ name: 'Bolder', patch: { fontWeight: 700 } }]);
    expect(changedOf(legacy)).toBe('weight');
  });
});
