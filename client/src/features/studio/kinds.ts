import type { ListingRecord } from '@shared/listingWorkflow';
import { layoutScore, type LayoutTemplate } from '@/components/editor/v3/assistant/resolvers/listingLayouts';
import type { CanvasElement } from '@/lib/canvasTypes';

/** US-EDIT-090 — the kinds of design Studio offers, and which templates suit each. Fixed rules, no AI. */
export type StudioKindId = 'just-listed' | 'open-house' | 'listing-post' | 'story' | 'whatsapp' | 'project' | 'rent' | 'sold';
export interface StudioKind { id: StudioKindId; label: string; starter: string; color: string }

export const STUDIO_KINDS: StudioKind[] = [
  { id: 'just-listed', label: 'Just listed', starter: 'A just listed post for ', color: '#0f766e' },
  { id: 'open-house', label: 'Open house', starter: 'An open house flyer for ', color: '#14532d' },
  { id: 'listing-post', label: 'Listing posts', starter: 'A listing post for ', color: '#d9482b' },
  { id: 'story', label: 'Stories', starter: 'A story for ', color: '#7a3fb5' },
  { id: 'whatsapp', label: 'WhatsApp', starter: 'A WhatsApp post for ', color: '#15803d' },
  { id: 'project', label: 'New projects', starter: 'A project launch story for ', color: '#1e3a6e' },
  { id: 'rent', label: 'For rent', starter: 'A rental post for ', color: '#b45309' },
  { id: 'sold', label: 'Sold', starter: 'A sold announcement for ', color: '#be123c' },
];

/** A template Studio can adapt: curated, the person's own, or one of their past designs. */
export interface StudioTemplate extends LayoutTemplate {
  source: 'curated' | 'mine' | 'design';
  badge?: string;
  updatedAt?: string;
  tags?: string[];
}

interface Canvas { elements?: CanvasElement[]; canvasWidth?: number; canvasHeight?: number }
export const canvasOf = (template: Pick<StudioTemplate, 'canvasData'>): Canvas => (template.canvasData ?? {}) as Canvas;
/** Height ÷ width; 1 when the size is unknown. */
export const ratioOf = (template: Pick<StudioTemplate, 'canvasData'>): number => {
  const { canvasWidth, canvasHeight } = canvasOf(template);
  return canvasWidth && canvasHeight ? canvasHeight / canvasWidth : 1;
};
const hasOpenHouse = (template: StudioTemplate) => !!canvasOf(template).elements?.some(element => element.slot?.startsWith('openHouse.'));

/** A template whose own title says "Just Listed", so it suits nothing else unless asked for. */
const isJustListed = (template: StudioTemplate) => /just listed/i.test(template.name);

/** Only templates with property fields can take a listing; a market report, say, has none. */
export const isAdaptable = (template: StudioTemplate) => !!canvasOf(template).elements?.some(element => element.slot?.startsWith('property.'));

export function matchesKind(template: StudioTemplate, kind: StudioKindId): boolean {
  const name = template.name.toLowerCase();
  const openHouse = hasOpenHouse(template) || /open house/.test(name);
  const rental = /\brent(al)?\b/.test(name) || (template.transactions?.length === 1 && template.transactions[0] === 'rent');
  const whatsapp = /whats\s?app/.test(name);
  const ratio = ratioOf(template);
  const post = !openHouse && ratio >= 0.9 && ratio <= 1.45;
  const justListed = isJustListed(template);
  switch (kind) {
    case 'just-listed': return justListed;
    case 'open-house': return openHouse;
    case 'whatsapp': return whatsapp;
    case 'rent': return rental;
    case 'project': return /\b(tower|project|launch)\b/.test(name);
    case 'story': return ratio > 1.6 && !whatsapp;
    case 'sold': return post && !rental && !justListed;
    default: return post && !whatsapp && !rental && !justListed;
  }
}

/** Matching templates first; the gallery's order is kept inside each group. */
export function sortForKind<T extends StudioTemplate>(templates: T[], kind: StudioKindId | null): T[] {
  if (!kind) return templates;
  return [...templates.filter(template => matchesKind(template, kind)), ...templates.filter(template => !matchesKind(template, kind))];
}

/** The kind the words ask for. Remove the listing's name first: "Sold Street Villa" is not a sold announcement. */
export function detectKind(text: string): StudioKindId | null {
  if (/open[\s-]*house|flyer/i.test(text)) return 'open-house';
  if (/\bsold\b/i.test(text)) return 'sold';
  if (/\b(just|newly)[\s-]+listed\b/i.test(text)) return 'just-listed';
  if (/\b(rent|rental|rented|to let|lease)\b/i.test(text)) return 'rent';
  if (/\b(project|launch)\b/i.test(text)) return 'project';
  if (/whats\s?app/i.test(text)) return 'whatsapp';
  if (/\b(story|stories|reel)\b/i.test(text)) return 'story';
  if (/\b(post|instagram|facebook|listing)\b/i.test(text)) return 'listing-post';
  return null;
}

/** A follow-up that names another kind of design means another template. "Mark it sold" or "my other listing" does not. */
export function followUpKind(text: string): StudioKindId | null {
  const kind = detectKind(text);
  return kind === 'sold' || kind === 'rent' || kind === 'just-listed' || (kind === 'listing-post' && !/\bpost\b/i.test(text)) ? null : kind;
}

/** With no template chosen: the best match for the kind, then the one the listing fills best. */
export function pickTemplate(templates: StudioTemplate[], kind: StudioKindId | null, record: ListingRecord): StudioTemplate | null {
  const curated = templates.filter(template => template.source === 'curated');
  const wanted = kind ?? 'listing-post';
  const matching = curated.filter(template => matchesKind(template, wanted));
  // "Just Listed" is a claim about the home: such a template is only picked when the words ask for it.
  const neutral = matching.filter(template => wanted === 'just-listed' || !isJustListed(template));
  const pool = neutral.length ? neutral : matching.length ? matching : curated.length ? curated : templates;
  return pool.map((template, index) => ({ template, index, score: layoutScore(template, record) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)[0]?.template ?? null;
}

/** "open house flyer", "WhatsApp status", "story" … used in the chat and the new design's name. */
export function designNoun(template: StudioTemplate): string {
  const name = template.name.toLowerCase();
  const ratio = ratioOf(template);
  if (hasOpenHouse(template)) return 'open house flyer';
  if (/whats\s?app/.test(name)) return ratio > 1.6 ? 'WhatsApp status' : 'WhatsApp post';
  if (/sheet/.test(name)) return 'listing sheet';
  if (ratio < 0.5) return 'banner';
  if (ratio > 1.6) return 'story';
  if (/flyer/.test(name) || (canvasOf(template).canvasWidth ?? 0) >= 2000) return 'flyer';
  return 'post';
}
export const withArticle = (noun: string) => `${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`;
