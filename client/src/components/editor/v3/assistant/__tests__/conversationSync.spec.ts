// US-EDIT-055 AC1–AC3 — the panel saves message by message: create once, append what is new, parents first,
// patch the current leaf on a branch switch, retry after a failure without sending anything twice.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createConversationSync, fromServerMessages, parentsFirst, toMessageCreate, TOO_LARGE_TEXT, type ExportedThread } from '../conversationSync';

const at = new Date('2026-12-04T10:00:00Z');
const m = (id: string, role: string, parentId: string | null, extra: Record<string, unknown> = {}) =>
  ({ parentId, message: { id, role, content: [{ type: 'text', text: id }], createdAt: at, ...extra } });
const thread = (headId: string, ...messages: ReturnType<typeof m>[]): ExportedThread => ({ headId, messages });

let api: { create: ReturnType<typeof vi.fn>; append: ReturnType<typeof vi.fn>; patch: ReturnType<typeof vi.fn> };
beforeEach(() => { api = { create: vi.fn().mockResolvedValue({}), append: vi.fn().mockResolvedValue({}), patch: vi.fn().mockResolvedValue({}) }; });
const appended = () => api.append.mock.calls.map(call => call[1].id);

describe('createConversationSync', () => {
  it('TC-01 creates the conversation once, then appends each message once, in order', async () => {
    const sync = createConversationSync(api);
    await sync.sync('c_1', { designId: 'd1', title: 'Warmer', thread: thread('a1', m('u1', 'user', null), m('a1', 'assistant', 'u1')) });
    await sync.sync('c_1', { designId: 'd1', title: 'Warmer', thread: thread('a2', m('u1', 'user', null), m('a1', 'assistant', 'u1'), m('u2', 'user', 'a1'), m('a2', 'assistant', 'u2')) });
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(api.create).toHaveBeenCalledWith({ id: 'c_1', designId: 'd1', title: 'Warmer' });
    expect(appended()).toEqual(['u1', 'a1', 'u2', 'a2']);
    expect(api.append.mock.calls[1][1]).toMatchObject({ id: 'a1', parentId: 'u1', role: 'assistant', parts: [{ type: 'text', text: 'a1' }] });
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('TC-02 sends parents before children even when the export lists a child first', async () => {
    const sync = createConversationSync(api);
    await sync.sync('c_1', { designId: 'd1', title: 'T', thread: thread('a1', m('a1', 'assistant', 'u1'), m('u1', 'user', null)) });
    expect(appended()).toEqual(['u1', 'a1']);
  });

  it('TC-03 an edited message is a new sibling; switching back to the first branch patches the leaf', async () => {
    const sync = createConversationSync(api);
    const base = [m('u1', 'user', null), m('a1', 'assistant', 'u1')];
    await sync.sync('c_1', { designId: 'd1', title: 'T', thread: thread('a1', ...base) });
    await sync.sync('c_1', { designId: 'd1', title: 'T', thread: thread('a1b', ...base, m('u1b', 'user', null), m('a1b', 'assistant', 'u1b')) });
    expect(appended()).toEqual(['u1', 'a1', 'u1b', 'a1b']);
    await sync.sync('c_1', { designId: 'd1', title: 'T', thread: thread('a1', ...base, m('u1b', 'user', null), m('a1b', 'assistant', 'u1b')) });
    expect(api.patch).toHaveBeenCalledWith('c_1', { currentLeafId: 'a1' });
    expect(api.append).toHaveBeenCalledTimes(4);
  });

  it('TC-04 a failed append stops the pass; the next pass resends only what is missing', async () => {
    const sync = createConversationSync(api);
    api.append.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('offline'));
    const full = thread('a1', m('u1', 'user', null), m('a1', 'assistant', 'u1'));
    await sync.sync('c_1', { designId: 'd1', title: 'T', thread: full });
    expect(appended()).toEqual(['u1', 'a1']);
    await sync.sync('c_1', { designId: 'd1', title: 'T', thread: full });
    expect(appended()).toEqual(['u1', 'a1', 'a1']);
    expect(api.create).toHaveBeenCalledTimes(1);
  });

  it('TC-05 a failed create is retried before any message is sent', async () => {
    const sync = createConversationSync(api);
    api.create.mockRejectedValueOnce(new Error('offline'));
    const full = thread('u1', m('u1', 'user', null));
    await sync.sync('c_1', { designId: 'd1', title: 'T', thread: full });
    expect(api.append).not.toHaveBeenCalled();
    await sync.sync('c_1', { designId: 'd1', title: 'T', thread: full });
    expect(api.create).toHaveBeenCalledTimes(2);
    expect(appended()).toEqual(['u1']);
  });

  it('TC-06 an adopted conversation is not created again and its stored messages are not resent', async () => {
    const sync = createConversationSync(api);
    sync.adopt('c_1', ['u1', 'a1'], 'a1', 'T');
    await sync.sync('c_1', { designId: 'd1', title: 'T', thread: thread('u2', m('u1', 'user', null), m('a1', 'assistant', 'u1'), m('u2', 'user', 'a1')) });
    expect(api.create).not.toHaveBeenCalled();
    expect(appended()).toEqual(['u2']);
  });

  it('TC-07 a result over the size limit is saved as a short note so later messages still save', async () => {
    const sync = createConversationSync(api);
    api.append.mockImplementation(async (_id: string, body: any) => {
      if (body.id === 'a1' && body.parts[0]?.text !== TOO_LARGE_TEXT) throw Object.assign(new Error('too large'), { status: 413 });
      return {};
    });
    await sync.sync('c_1', { designId: 'd1', title: 'T', thread: thread('u2', m('u1', 'user', null), m('a1', 'assistant', 'u1'), m('u2', 'user', 'a1')) });
    expect(appended()).toEqual(['u1', 'a1', 'a1', 'u2']);
    expect(api.append.mock.calls[2][1].parts).toEqual([{ type: 'text', text: TOO_LARGE_TEXT }]);
  });

  it('TC-08 a renamed conversation patches its title', async () => {
    const sync = createConversationSync(api);
    const one = thread('u1', m('u1', 'user', null));
    await sync.sync('c_1', { designId: 'd1', title: 'Old', thread: one });
    await sync.sync('c_1', { designId: 'd1', title: 'New', thread: one });
    expect(api.patch).toHaveBeenCalledWith('c_1', { title: 'New' });
  });
});

describe('message shapes', () => {
  it('TC-09 toMessageCreate keeps content as parts, the run id, and the rest in meta.message', () => {
    const body = toMessageCreate({ id: 'a1', role: 'assistant', content: [{ type: 'text', text: 'Hi' }, { nope: true }], createdAt: at, status: { type: 'complete' }, metadata: { custom: { runId: 'run-1' } } }, 'u1');
    expect(body).toEqual({
      id: 'a1', parentId: 'u1', role: 'assistant', parts: [{ type: 'text', text: 'Hi' }], runId: 'run-1',
      meta: { message: { createdAt: at.toISOString(), status: { type: 'complete' }, metadata: { custom: { runId: 'run-1' } } } },
    });
  });

  it('TC-10 fromServerMessages rebuilds the thread on the current branch, from new and legacy rows', () => {
    const rebuilt = fromServerMessages({ currentLeafId: 'a1', messages: [
      { id: 'u1', parentId: null, role: 'user', parts: [{ type: 'text', text: 'Hi' }], request: null, runId: null, meta: { legacy: { createdAt: '2026-12-03T10:00:00Z' } }, createdAt: at.toISOString() },
      { id: 'a1', parentId: 'u1', role: 'assistant', parts: [], request: null, runId: 'run-1', meta: { message: { status: { type: 'complete' } } }, createdAt: at.toISOString() },
    ] });
    expect(rebuilt.headId).toBe('a1');
    expect(rebuilt.messages[0].message).toMatchObject({ id: 'u1', role: 'user', content: [{ type: 'text', text: 'Hi' }] });
    expect((rebuilt.messages[0].message.createdAt as Date).toISOString()).toBe('2026-12-03T10:00:00.000Z');
    expect(rebuilt.messages[1].message).toMatchObject({ status: { type: 'complete' } });
  });

  it('TC-11 parentsFirst keeps orphans instead of dropping them', () => {
    expect(parentsFirst([m('a1', 'assistant', 'gone')]).map(item => item.message.id)).toEqual(['a1']);
  });
});
