/**
 * US-EDIT-056 (board C2-1) — which AI actions the toolbar's AI mode shows first for an element. Pure.
 * Labels are Quick edit menu option labels; `translate` is the Translate ▾ chip and `listing` the
 * "Change in Listing →" link that linked facts get instead of wording actions.
 */
export type TopAction = { type: 'option'; label: string } | { type: 'translate' } | { type: 'listing' };

export interface AiElementInfo { type: string; icon?: unknown; linked: boolean; overflows: boolean }

/** AI mode exists for exactly one free or linked text, or one photo (not an icon). */
export const aiAvailable = (element: Pick<AiElementInfo, 'type' | 'icon'>, selectedCount: number) =>
  selectedCount === 1 && (element.type === 'text' || (element.type === 'image' && !element.icon));

export function topActions(element: AiElementInfo): TopAction[] {
  const option = (label: string): TopAction => ({ type: 'option', label });
  if (element.type === 'image') return [option('Brighten'), option('Re-centre on the home'), option('Warmer tone')];
  if (element.linked) return [option('Fit to box'), { type: 'listing' }];
  if (element.overflows) return [option('Fit to box'), option('Shorter'), option('More premium')];
  return [option('Shorter'), option('More premium'), { type: 'translate' }];
}

/** How many top actions fit beside the describe box and ⋯ at a toolbar width (the bar never wraps). */
export const topActionBudget = (width: number) => (width >= 660 ? 3 : width >= 560 ? 2 : width >= 470 ? 1 : 0);

/** Applies the budget; the "Change in Listing →" link always stays, it is the only way to change a linked value. */
export function fitTopActions(actions: TopAction[], width: number): TopAction[] {
  let left = topActionBudget(width);
  return actions.filter(action => action.type === 'listing' || left-- > 0);
}
