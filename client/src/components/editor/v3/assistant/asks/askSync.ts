import { useEffect } from 'react';
import type { AssistantConversationDetail, AssistantConversationSummary } from '@shared/assistant';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { assistantConversationsApi } from '../../../../../lib/assistantApi';
import { createConversationSync, type ConversationTransport, type ExportedThread } from '../conversationSync';
import { getAsk, setAskDesign, useV3Asks, type Ask, type AskMessage, type AskPart, type AskStatus } from './askStore';

/**
 * US-EDIT-059 (ADR-005) — an Ask is stored as an `ask` conversation: created with its anchor on the first message, then
 * appended one message at a time (the same queue as panel conversations), then its status (kept, discarded). Storage is
 * best effort: an unsaved design keeps its Asks in the browser only, and a failed pass is resent on the next change.
 */
let transport: ConversationTransport = assistantConversationsApi;
let sync = createConversationSync(transport);
/** Tests swap the transport. */
export function setAskTransport(next: ConversationTransport): void { transport = next; sync = createConversationSync(next); }

const toThread = (ask: Ask): ExportedThread => ({
  headId: ask.messages.at(-1)?.id ?? null,
  messages: ask.messages.map((message, index) => ({
    parentId: index === 0 ? null : ask.messages[index - 1].id,
    message: {
      id: message.id, role: message.role, content: message.content, createdAt: new Date(message.createdAt).toISOString(),
      ...(message.runId ? { metadata: { custom: { runId: message.runId } } } : {}),
    },
  })),
});

/** Sends what the server does not have of this Ask yet. Drafts and Asks on an unsaved design stay local. */
export function persistAsk(id: string): Promise<void> {
  const ask = getAsk(id);
  const designId = useV3Asks.getState().designId;
  if (!ask || !designId || ask.messages.length === 0 || ask.status === 'draft') return Promise.resolve();
  return sync.sync(ask.id, {
    designId,
    title: ask.title,
    thread: toThread(ask),
    create: { surface: 'ask', anchor: { elementId: ask.elementId, x: ask.anchor.x, y: ask.anchor.y } },
    ...(ask.status === 'kept' || ask.status === 'discarded' ? { status: ask.status } : {}),
  });
}

const PART_TYPES = new Set(['text', 'tool-call', 'data']);
function fromRecord(detail: AssistantConversationDetail): AskMessage[] {
  // An Ask is one line (no branches): follow the path to the current leaf.
  const byId = new Map(detail.messages.map(record => [record.id, record]));
  const path: AssistantConversationDetail['messages'] = [];
  let current = (detail.currentLeafId && byId.get(detail.currentLeafId)) || detail.messages.at(-1);
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) { seen.add(current.id); path.unshift(current); current = current.parentId ? byId.get(current.parentId) : undefined; }
  return path.filter(record => record.role === 'user' || record.role === 'assistant').map(record => ({
    id: record.id,
    role: record.role as AskMessage['role'],
    content: record.parts.filter(part => PART_TYPES.has(String(part.type))) as unknown as AskPart[],
    createdAt: Date.parse(record.createdAt) || Date.now(),
    ...(record.runId ? { runId: record.runId } : {}),
  }));
}

/** An Ask read from the server, as the store holds it. */
export function askFromServer(summary: AssistantConversationSummary, detail: AssistantConversationDetail): Ask | null {
  if (!summary.anchor) return null;
  const messages = fromRecord(detail);
  // Markers are numbered in the order the Asks were started: the first message's time, not the last change.
  return {
    id: summary.id, elementId: summary.anchor.elementId, anchor: { x: summary.anchor.x, y: summary.anchor.y },
    title: summary.title, status: summary.status as AskStatus, messages, index: 0,
    continuedInId: summary.continuedInId, running: false, draft: '', pending: null, createdAt: messages[0]?.createdAt ?? (Date.parse(summary.updatedAt) || Date.now()),
  };
}

/**
 * Loads a saved design's Asks (discarded ones are skipped). Asks made meanwhile in this session stay. Errors leave the
 * session's Asks as they are.
 */
export async function loadAsks(designId: string, api: Pick<typeof assistantConversationsApi, 'list' | 'get'> = assistantConversationsApi): Promise<void> {
  let summaries: AssistantConversationSummary[];
  try { summaries = await api.list(designId, 'ask'); } catch { return; }
  const live = summaries.filter(summary => summary.surface === 'ask' && summary.status !== 'discarded' && summary.anchor);
  const loaded = (await Promise.all(live.map(async summary => {
    try { return askFromServer(summary, await api.get(summary.id)); } catch { return null; }
  }))).filter((ask): ask is Ask => !!ask);
  if (useV3Asks.getState().designId !== designId) return;
  loaded.sort((a, b) => a.createdAt - b.createdAt);
  for (const ask of loaded) sync.adopt(ask.id, ask.messages.map(message => message.id), ask.messages.at(-1)?.id ?? null, ask.title, ask.status);
  useV3Asks.setState(state => {
    const known = new Set(state.asks.map(ask => ask.id));
    return { asks: [...loaded.filter(ask => !known.has(ask.id)), ...state.asks] };
  });
}

/**
 * Follows the open design. Saving a new design keeps the Asks made on it while unsaved (their elements are still on the
 * canvas) and stores them; any other change of design starts empty and loads that design's Asks.
 */
export function switchAskDesign(designId: string | null): void {
  const state = useV3Asks.getState();
  if (state.designId === designId) return;
  const elements = new Set(useCanvasStore.getState().elements.map(element => element.id));
  const carried = state.designId === null && designId !== null && state.asks.length > 0
    && state.asks.every(ask => elements.has(ask.elementId));
  if (carried) {
    useV3Asks.setState({ designId });
    for (const ask of state.asks) void persistAsk(ask.id);
  } else {
    setAskDesign(designId);
  }
  if (designId) void loadAsks(designId);
}
export function useAsksForDesign(designId: string | null): void {
  useEffect(() => { switchAskDesign(designId); }, [designId]);
}

// Every change to an Ask's messages or status is stored (the sync sends only what the server lacks).
useV3Asks.subscribe((state, previous) => {
  if (state.asks === previous.asks) return;
  for (const ask of state.asks) {
    const before = previous.asks.find(item => item.id === ask.id);
    if (!before || before.messages !== ask.messages || before.status !== ask.status) void persistAsk(ask.id);
  }
});
