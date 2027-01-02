import type { RequestDetails } from './requestDetails';
import type { AssistantConversationDetail, AssistantConversationSummary, AssistantMessageCreate } from '@shared/assistant';

/** US-EDIT-089/091 — a Studio chat: one request and its answer per turn. Saved as Assistant messages (surface `studio`). */
export interface StudioRequest {
  listingId: string; listingName: string; listingCover?: string;
  templateId?: string; templateName?: string; templateSource?: 'curated' | 'mine' | 'design';
  photo?: string;
  /** What the words asked for, carried into follow-ups so a new template keeps the open house time. */
  details?: RequestDetails;
}
export type StudioBlock =
  | { type: 'say'; text: string }
  | { type: 'step'; text: string; state: 'busy' | 'done' | 'failed'; ms?: number; details: string[]; /** This session only. */ picture?: string }
  | { type: 'design'; designId: string; name: string; /** This session only. */ picture?: string };
export interface StudioTurn { id: string; text: string; request: StudioRequest; blocks: StudioBlock[]; status: 'running' | 'done' | 'stopped' | 'failed' }

const REQUEST = 'studio-request';
const REPLY = 'studio-reply';

export function turnMessages(turn: StudioTurn, parentId: string | null): AssistantMessageCreate[] {
  const blocks = turn.blocks.map(({ ...block }) => { if ('picture' in block) delete block.picture; return block; });
  return [
    { id: `${turn.id}-u`, parentId, role: 'user', parts: [{ type: 'text', text: turn.text }, { type: REQUEST, request: turn.request }] },
    { id: `${turn.id}-a`, parentId: `${turn.id}-u`, role: 'assistant', parts: [{ type: REPLY, status: turn.status, blocks }] },
  ];
}

const text = (value: unknown): value is string => typeof value === 'string';
function readBlock(value: unknown): StudioBlock | null {
  const block = (value ?? {}) as Record<string, unknown>;
  if (block.type === 'say' && text(block.text)) return { type: 'say', text: block.text };
  if (block.type === 'step' && text(block.text)) return { type: 'step', text: block.text, state: block.state === 'failed' ? 'failed' : 'done', ...(typeof block.ms === 'number' ? { ms: block.ms } : {}), details: Array.isArray(block.details) ? block.details.filter(text) : [] };
  if (block.type === 'design' && text(block.designId)) return { type: 'design', designId: block.designId, name: text(block.name) ? block.name : 'Your design' };
  return null;
}
/** Rebuilds the turns of a saved chat. Anything unreadable is skipped, never shown broken. */
export function turnsFrom(detail: Pick<AssistantConversationDetail, 'messages'>): StudioTurn[] {
  const answers = new Map(detail.messages.filter(message => message.role === 'assistant').map(message => [message.parentId, message]));
  return detail.messages.filter(message => message.role === 'user').flatMap(message => {
    const words = message.parts.find(part => part.type === 'text')?.text;
    const request = message.parts.find(part => part.type === REQUEST)?.request as StudioRequest | undefined;
    if (!text(words) || !request || !text(request.listingId) || !text(request.listingName)) return [];
    const reply = answers.get(message.id)?.parts.find(part => part.type === REPLY);
    const blocks = Array.isArray(reply?.blocks) ? reply.blocks.map(readBlock).filter((block): block is StudioBlock => !!block) : [];
    return [{ id: message.id.replace(/-u$/, ''), text: words, request, blocks, status: reply?.status === 'stopped' ? 'stopped' as const : 'done' as const }];
  });
}

export interface ChatItem { id: string; title: string; updatedAt: number }
export const chatItem = (summary: AssistantConversationSummary): ChatItem => ({ id: summary.id, title: summary.title, updatedAt: new Date(summary.updatedAt).getTime() });
export function groupChats(chats: ChatItem[], query: string, now = new Date()): { title: string; items: ChatItem[] }[] {
  const words = query.trim().toLowerCase();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const month = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const found = chats.filter(chat => chat.title.toLowerCase().includes(words)).sort((a, b) => b.updatedAt - a.updatedAt);
  return [
    { title: 'Today', items: found.filter(chat => chat.updatedAt >= today) },
    { title: 'This month', items: found.filter(chat => chat.updatedAt < today && chat.updatedAt >= month) },
    { title: 'Older', items: found.filter(chat => chat.updatedAt < today && chat.updatedAt < month) },
  ].filter(group => group.items.length);
}
