import { ASSISTANT_CREDITS, type AssistantActionId } from '@shared/assistant';

/** "Free", "1 credit" or "N credits", read from ASSISTANT_CREDITS at call time. Unknown ids get no price. */
export function costLabelFor(actionId: AssistantActionId): string {
  const credits = ASSISTANT_CREDITS[actionId];
  if (typeof credits !== 'number' || !Number.isFinite(credits) || credits <= 0) return 'Free';
  return credits === 1 ? '1 credit' : `${credits} credits`;
}

export const isPaidAction = (actionId: AssistantActionId | null | undefined): actionId is AssistantActionId =>
  !!actionId && (ASSISTANT_CREDITS[actionId] ?? 0) > 0;

// Wording the router sends to the paid generate-background action (assistant-llm.service.ts fallback, plus its usual phrasings).
const PAID_WORDING: ReadonlyArray<[RegExp, AssistantActionId]> = [
  [/\b(background|backdrop|diwali|festival|sunset|texture)s?\b/i, 'generate-background'],
];

// Asking for design ideas is the free design-ideas action, whatever theme it mentions ("design ideas for a sunset").
const FREE_WORDING = /\bdesign\s+ideas?\b/i;

/** Cost shown on Send/Run for typed text (AC6). Display only: the server still routes, charges and enforces quota. */
export function detectTypedCost(text: string): { actionId: AssistantActionId | null; label: string } {
  const match = FREE_WORDING.test(text) ? undefined : PAID_WORDING.find(([pattern]) => pattern.test(text));
  return match ? { actionId: match[1], label: costLabelFor(match[1]) } : { actionId: null, label: 'Free' };
}
