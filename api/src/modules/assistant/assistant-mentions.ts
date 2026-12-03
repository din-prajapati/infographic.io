import { ASSISTANT_MENTION_FACTS, type AssistantMention, type AssistantMentionFact, type AssistantSelectionItem } from '@shared/assistant';
import type { AssistantPropertyFacts, ResolvedMention } from './actions/registry';

const FACTS: ReadonlySet<string> = new Set(ASSISTANT_MENTION_FACTS);
export interface ListingPhoto { id: string; name: string; src: string }

function factValue(facts: AssistantPropertyFacts, id: AssistantMentionFact): string {
  switch (id) {
    case 'property.name': return facts.name;
    case 'property.address': return facts.address;
    case 'property.price': return facts.amount === null ? '' : [facts.currency, facts.amount].filter(Boolean).join(' ');
    case 'property.beds': return facts.beds;
    case 'property.baths': return facts.baths;
    case 'property.area': return facts.area;
    case 'property.features': return facts.features.join(', ');
    case 'agent.name': return facts.agent?.name ?? '';
    case 'agent.phone': return facts.agent?.phone ?? '';
    case 'agent.email': return facts.agent?.email ?? '';
  }
}

/** Photos saved on the listing record; anything malformed is skipped. */
export function listingPhotos(record: unknown): ListingPhoto[] {
  const photos = (record as { photos?: unknown } | null)?.photos;
  if (!Array.isArray(photos)) return [];
  return photos.flatMap(photo => {
    const p = photo as Partial<ListingPhoto> | null;
    return p && typeof p.id === 'string' && typeof p.src === 'string' ? [{ id: p.id, name: typeof p.name === 'string' ? p.name : '', src: p.src }] : [];
  });
}

/**
 * M-EDIT-10 — turns @ mentions into server-trusted context. Values come only from the owned
 * Property (already org-checked) and the request's own selection; a mention that resolves to
 * nothing is dropped, never trusted. Facts and photos are always references.
 */
export function resolveMentions(
  mentions: AssistantMention[],
  { selection, property, photos }: { selection: AssistantSelectionItem[]; property?: AssistantPropertyFacts; photos: ListingPhoto[] },
): ResolvedMention[] {
  const seen = new Set<string>();
  return mentions.flatMap((mention): ResolvedMention[] => {
    const key = `${mention.kind}:${mention.id}`;
    if (seen.has(key)) return [];
    seen.add(key);
    if (mention.kind === 'element') {
      const element = selection.find(item => item.id === mention.id);
      return element ? [{ kind: 'element', id: element.id, role: mention.role, label: mention.label, elementType: element.type }] : [];
    }
    if (mention.kind === 'fact') {
      if (!property || !FACTS.has(mention.id)) return [];
      const value = factValue(property, mention.id as AssistantMentionFact);
      return value ? [{ kind: 'fact', id: mention.id, role: 'reference', label: mention.label, value }] : [];
    }
    const photo = photos.find(item => item.id === mention.id);
    return photo ? [{ kind: 'photo', id: photo.id, role: 'reference', label: photo.name || mention.label, value: photo.src }] : [];
  });
}
