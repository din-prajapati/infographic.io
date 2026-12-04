import { ASSISTANT_MENTION_MAX, type AssistantMention, type AssistantMentionFact, type AssistantMentionKind, type AssistantMentionRole } from '@shared/assistant';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { useV3ListingStore } from '../../../../hooks/useV3ListingWorkflow';
import { resolveSlot } from '../../../../lib/v3ListingWorkflow';

/** One row in the @ picker. `detail` and `thumb` are shown locally only; the request carries ids. */
export interface MentionOption { kind: AssistantMentionKind; id: string; label: string; detail?: string; thumb?: string }
/** Picker sections (mockup J): what is on the design, then listing, agent and brand facts. */
export const MENTION_SECTIONS = ['On this design', 'Listing, agent & brand'] as const;
export const mentionSection = (kind: AssistantMentionKind): (typeof MENTION_SECTIONS)[number] => (kind === 'element' ? 'On this design' : 'Listing, agent & brand');
export const MENTION_SEARCH_HINT = 'Search elements, listing, agent, photos…';

const FACT_LABELS: Record<AssistantMentionFact, string> = {
  'property.name': 'Property name', 'property.address': 'Address', 'property.price': 'Price', 'property.beds': 'Beds',
  'property.baths': 'Baths', 'property.area': 'Area', 'property.features': 'Features',
  'agent.name': 'Agent', 'agent.phone': 'Agent phone', 'agent.email': 'Agent email',
};
const OPTIONS_SHOWN = 8;
const snippet = (value: string, max = 28) => { const flat = value.replace(/\s+/g, ' ').trim(); return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat; };

/** Elements can be changed or used as a reference; listing facts and photos are references only. */
export const defaultRole = (kind: AssistantMentionKind): AssistantMentionRole => (kind === 'element' ? 'target' : 'reference');
export const ROLE_LABELS: Record<AssistantMentionRole, string> = { target: 'Target', reference: 'Reference' };
/** Listing facts and photos are always references; their chip says Facts. */
export const FACTS_LABEL = 'Facts';

export function elementLabel(element: { name?: string; type: string; content?: string }): string {
  return snippet(element.name?.trim() || (element.type === 'text' && element.content ? element.content : '') || element.type, 40);
}

/** Canvas elements, then applied listing facts that have a value, then listing photos; filtered by the typed query. */
export function mentionOptions(query: string, taken: AssistantMention[] = []): MentionOption[] {
  const q = query.trim().toLowerCase();
  const used = new Set(taken.map(mention => `${mention.kind}:${mention.id}`));
  const { elements } = useCanvasStore.getState();
  const applied = useV3ListingStore.getState().snapshot.applied;
  const all: MentionOption[] = [
    ...[...elements].filter(element => element.visible !== false).sort((a, b) => b.zIndex - a.zIndex)
      .map(element => ({ kind: 'element' as const, id: element.id, label: elementLabel(element as { name?: string; type: string; content?: string }),
        detail: element.type === 'text' ? 'Text' : element.type === 'image' ? 'Image' : element.type === 'shape' ? 'Shape' : 'Line' })),
    ...(applied ? (Object.keys(FACT_LABELS) as AssistantMentionFact[]).flatMap(id => {
      const value = id === 'property.features' ? applied.property.features.join(', ') : resolveSlot(applied, id);
      return value ? [{ kind: 'fact' as const, id, label: FACT_LABELS[id], detail: snippet(value) }] : [];
    }) : []),
    ...(applied?.photos ?? []).map((photo, index) => ({ kind: 'photo' as const, id: photo.id, label: photo.name?.trim() || `Photo ${index + 1}`, detail: 'Listing photo', thumb: photo.src })),
  ];
  return all.filter(option => !used.has(`${option.kind}:${option.id}`)
    && (!q || option.label.toLowerCase().includes(q) || option.detail?.toLowerCase().includes(q))).slice(0, OPTIONS_SHOWN);
}

/** The @ token being typed just before the caret, if any. */
export function mentionQueryAt(text: string, caret: number): { start: number; query: string } | null {
  const match = /(^|\s)@([^\s@]{0,30})$/.exec(text.slice(0, caret));
  return match ? { start: caret - match[2].length - 1, query: match[2] } : null;
}

/** Replaces the typed `@query` with `@Label ` and returns the new text and caret. */
export function insertMention(text: string, at: { start: number; query: string }, label: string): { text: string; caret: number } {
  const token = `@${label} `;
  const end = at.start + 1 + at.query.length;
  return { text: text.slice(0, at.start) + token + text.slice(end), caret: at.start + token.length };
}

export const canAddMention = (mentions: AssistantMention[]) => mentions.length < ASSISTANT_MENTION_MAX;
