import { ASSISTANT_CREDITS, type AssistantActionId } from '@shared/assistant';
import { creditsLabel } from '@shared/credits';
import { GENERATE_BACKGROUND_ENABLED } from './assistantFeatures';

/** "Free", "1 credit" or "N credits", read from ASSISTANT_CREDITS at call time. Unknown ids get no price. */
export function costLabelFor(actionId: AssistantActionId): string {
  return creditsLabel(ASSISTANT_CREDITS[actionId]);
}

export const isPaidAction = (actionId: AssistantActionId | null | undefined): actionId is AssistantActionId =>
  !!actionId && (ASSISTANT_CREDITS[actionId] ?? 0) > 0;

// Only an explicit background/backdrop request is paid; theme words alone (sunset, Diwali) are free.
const PAID_WORDING: ReadonlyArray<[RegExp, AssistantActionId]> = [
  [/\b(background|backdrop)s?\b/i, 'generate-background'],
];

// Asking for design ideas is the free design-ideas action, whatever theme it mentions ("design ideas for a sunset").
const FREE_WORDING = /\bdesign\s+ideas?\b/i;

/** Cost shown on Send/Run for typed text (AC6). Display only: the server still routes, charges and enforces quota. */
export function detectTypedCost(text: string): { actionId: AssistantActionId | null; label: string } {
  // While Generate a background is off (D8), the server routes this wording to its stub, which never charges.
  const match = !GENERATE_BACKGROUND_ENABLED || FREE_WORDING.test(text) ? undefined : PAID_WORDING.find(([pattern]) => pattern.test(text));
  return match ? { actionId: match[1], label: costLabelFor(match[1]) } : { actionId: null, label: 'Free' };
}

/** The credits an action costs, 0 when free or unknown. */
export const creditsOf = (actionId: AssistantActionId): number => {
  const credits = ASSISTANT_CREDITS[actionId];
  return typeof credits === 'number' && Number.isFinite(credits) && credits > 0 ? credits : 0;
};
