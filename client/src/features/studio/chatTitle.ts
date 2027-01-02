import { withoutName } from './requestDetails';

/**
 * US-EDIT-089 — a chat is named after what was asked, so several chats about one home can be told apart. Fixed rules,
 * no AI. A request that only names a kind of design ("A story for …") is told apart by its template. The listing comes
 * last: it is still found by Search chats, and a long name is cut there first.
 */
const MAX = 80, MAX_ASK = 48;
const OPENING = /^(?:hi|hello|hey|please|kindly|can you|could you|would you|i (?:want|need|would like)(?: to)?|i['’]d like(?: to)?|let['’]s|create|make|use|design|generate|build|prepare|write|give|get|me|us|an?|the|my|our)(?=[\s,.:!]|$)[\s,.:!]*/i;
const KIND_WORDS = /\b(?:open[\s-]*house|(?:just|newly)[\s-]+listed|listing|for (?:sale|rent)|rental|rented|rent|sold|project|launch|whats\s?app|instagram|facebook|social media|story|stories|reel|status|post|poster|flyer|banner|announcement|template|design|photo|new|this|use|for|it)\b/gi;

const clip = (text: string, max: number) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, '')}…`;
};

export function chatTitle(text: string, listingName?: string, templateName?: string): string {
  const listing = listingName?.trim() ?? '';
  // The listing's name leaves together with the word that led to it: "a story for Palm Grove, Sunday" → "a story, Sunday".
  const marked = listing ? withoutName(text, listing).replace(/\b(?:for|of|at|about)\s{2,}/gi, ' ') : text;
  let ask = marked.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
  for (let next = ask.replace(OPENING, ''); next !== ask; next = ask.replace(OPENING, '')) ask = next;
  ask = ask.replace(/^[\s,.;:!?–-]+|[\s,.;:!?–-]+$/g, '').replace(/\s+(?:for|of|at|about)$/i, '');
  ask = ask.charAt(0).toUpperCase() + ask.slice(1);
  // A stray letter or two says nothing, so the template names the chat.
  const stray = /^[a-z]{1,2}$/i.test(ask);
  const template = stray || !ask.replace(KIND_WORDS, '').replace(/[\s\p{P}]/gu, '') ? templateName?.trim() ?? '' : '';
  const said = template && (stray || template.toLowerCase().startsWith(ask.toLowerCase()));
  const parts = [said ? '' : clip(ask, MAX_ASK), template, listing].filter(Boolean);
  return clip(parts.join(' · '), MAX) || 'New chat';
}
