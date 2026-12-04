import type { AssistantConversationCreate, AssistantConversationDetail, AssistantConversationPatch, AssistantMessageCreate } from '@shared/assistant';

/**
 * US-EDIT-055 (ADR-005 rule 4) — saves a panel conversation message by message.
 *
 * The panel hands over its exported thread after each settled turn; the sync sends only what the server does not
 * have yet: the conversation itself (once), then each new message, parents before children, then the current leaf
 * when the person switched branch. One queue per conversation keeps the order. A failure stops that pass; the next
 * pass resends what is missing, and the server ignores a message id it already has, so nothing is stored twice.
 */

/** assistant-ui's exported repository, as much of it as the sync reads. */
export interface ExportedThread {
  headId?: string | null;
  messages: { message: { id: string; role: string; content?: unknown } & Record<string, unknown>; parentId: string | null }[];
}

export interface ConversationTransport {
  create(body: AssistantConversationCreate): Promise<unknown>;
  append(id: string, message: AssistantMessageCreate): Promise<unknown>;
  patch(id: string, body: AssistantConversationPatch): Promise<unknown>;
}

interface Entry { created: boolean; sent: Set<string>; leaf: string | null; title: string; status: string | null; queue: Promise<void> }

export const TOO_LARGE_TEXT = 'This result was too large to save.';
const ROLES = new Set(['user', 'assistant', 'system']);
const statusOf = (err: unknown) => (err as { status?: unknown } | null)?.status;

/** One exported message as the server stores it: content as parts, everything else kept in meta.message. */
export function toMessageCreate(message: ExportedThread['messages'][number]['message'], parentId: string | null): AssistantMessageCreate {
  const { id, role, content, ...rest } = message;
  const plain = JSON.parse(JSON.stringify(rest)) as Record<string, unknown>;
  const runId = (rest.metadata as { custom?: { runId?: unknown } } | undefined)?.custom?.runId;
  const parts = (Array.isArray(content) ? JSON.parse(JSON.stringify(content)) : []) as AssistantMessageCreate['parts'];
  return {
    id,
    parentId,
    role: (ROLES.has(role) ? role : 'assistant') as AssistantMessageCreate['role'],
    parts: parts.filter(part => part && typeof part === 'object' && typeof (part as { type?: unknown }).type === 'string'),
    ...(typeof runId === 'string' && runId ? { runId } : {}),
    ...(Object.keys(plain).length ? { meta: { message: plain } } : {}),
  };
}

/** Messages ordered so that every parent comes before its children (export order is not guaranteed). */
export function parentsFirst(messages: ExportedThread['messages'], known: ReadonlySet<string> = new Set()): ExportedThread['messages'] {
  const ids = new Set(messages.map(item => item.message.id));
  const placed = new Set(known);
  const out: ExportedThread['messages'] = [];
  let rest = messages;
  while (rest.length) {
    const next = rest.filter(item => item.parentId === null || placed.has(item.parentId) || !ids.has(item.parentId));
    if (next.length === 0) { out.push(...rest); break; }
    for (const item of next) { out.push(item); placed.add(item.message.id); }
    rest = rest.filter(item => !next.includes(item));
  }
  return out;
}

/** A server conversation rebuilt as assistant-ui's exported repository, on the branch that was current. */
export function fromServerMessages(detail: Pick<AssistantConversationDetail, 'messages' | 'currentLeafId'>): ExportedThread {
  return {
    headId: detail.currentLeafId ?? detail.messages[detail.messages.length - 1]?.id ?? null,
    messages: detail.messages.map(record => {
      const kept = (record.meta?.message ?? record.meta?.legacy ?? {}) as Record<string, unknown>;
      const createdAt = typeof kept.createdAt === 'string' || typeof kept.createdAt === 'number' ? kept.createdAt : record.createdAt;
      // assistant-ui's import expects these fields; rows copied by a handoff or converted from old data may lack them.
      const keptMeta = (kept.metadata ?? {}) as Record<string, unknown>;
      const defaults = record.role === 'assistant'
        ? { status: { type: 'complete', reason: 'unknown' }, metadata: { unstable_state: null, unstable_annotations: [], unstable_data: [], steps: [], ...keptMeta, custom: (keptMeta.custom ?? {}) } }
        : { attachments: [], metadata: { ...keptMeta, custom: (keptMeta.custom ?? {}) } };
      return {
        parentId: record.parentId,
        message: { ...defaults, ...kept, metadata: defaults.metadata, id: record.id, role: record.role, content: record.parts, createdAt: new Date(createdAt) },
      };
    }),
  };
}

export function createConversationSync(api: ConversationTransport) {
  const entries = new Map<string, Entry>();
  const entry = (id: string, title = '') => {
    let found = entries.get(id);
    if (!found) { found = { created: false, sent: new Set(), leaf: null, title, status: null, queue: Promise.resolve() }; entries.set(id, found); }
    return found;
  };

  return {
    /** A conversation read from the server: it exists, and these messages are stored. */
    adopt(id: string, messageIds: string[], leaf: string | null, title: string, status: string | null = null) {
      const found = entry(id, title);
      found.created = true;
      messageIds.forEach(messageId => found.sent.add(messageId));
      found.leaf = leaf;
      found.title = title;
      found.status = status;
    },
    forget(id: string) { entries.delete(id); },
    /**
     * Sends whatever of `thread` the server does not have yet. Resolves when this pass is done (or has failed).
     * US-EDIT-059: an Ask passes its create body (surface and anchor) and its status (kept, discarded), which goes in
     * the same queue after its messages.
     */
    sync(id: string, { designId, title, thread, create, status }: {
      designId: string; title: string; thread: ExportedThread;
      create?: Pick<AssistantConversationCreate, 'surface' | 'anchor'>;
      status?: NonNullable<AssistantConversationPatch['status']>;
    }): Promise<void> {
      const found = entry(id, title);
      const pass = async () => {
        if (!found.created) {
          await api.create({ id, designId, title, ...create });
          found.created = true;
          found.title = title;
          if (create?.surface === 'ask') found.status = 'open';
        }
        for (const { message, parentId } of parentsFirst(thread.messages, found.sent)) {
          if (found.sent.has(message.id)) continue;
          const body = toMessageCreate(message, parentId);
          try {
            await api.append(id, body);
          } catch (err) {
            // A result over the size limit is stored as a short note, so its replies can still be saved after it.
            if (statusOf(err) !== 413) throw err;
            await api.append(id, { ...body, parts: [{ type: 'text', text: TOO_LARGE_TEXT }], meta: undefined });
          }
          found.sent.add(message.id);
          found.leaf = message.id;
        }
        const head = thread.headId ?? null;
        const patch: AssistantConversationPatch = {
          ...(head && head !== found.leaf && found.sent.has(head) ? { currentLeafId: head } : {}),
          ...(title && title !== found.title ? { title } : {}),
          ...(status && status !== found.status ? { status } : {}),
        };
        if (Object.keys(patch).length) {
          await api.patch(id, patch);
          if (patch.currentLeafId) found.leaf = patch.currentLeafId;
          if (patch.title) found.title = patch.title;
          if (patch.status) found.status = patch.status;
        }
      };
      found.queue = found.queue.then(pass).catch(() => { /* Retried on the next pass (AC3). */ });
      return found.queue;
    },
  };
}
export type ConversationSync = ReturnType<typeof createConversationSync>;
