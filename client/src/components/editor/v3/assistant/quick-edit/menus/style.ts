import type { QuickEditMenu, QuickEditOption } from './index';

/**
 * US-EDIT-058 (board C2-4) — style changes a linked fact allows: heavier or lighter type. They run in the browser,
 * cost nothing and never touch the value. QuickEdit intercepts these options by identity; the action is never sent.
 */
const bolder: QuickEditOption = { label: 'Bolder', action: { actionId: 'rewrite-text', args: {} } };
const lighter: QuickEditOption = { label: 'Lighter', action: { actionId: 'rewrite-text', args: {} } };
export const STYLE_MENUS: QuickEditMenu[] = [{ label: 'Style', options: [bolder, lighter] }];
export const styleDirectionOf = (option: QuickEditOption): 'bolder' | 'lighter' | null =>
  option === bolder ? 'bolder' : option === lighter ? 'lighter' : null;

/** Weight steps a text moves through, light to heavy. */
export const FONT_WEIGHT_STEPS = [300, 400, 500, 600, 700, 800] as const;
export const BOLDEST_NOTICE = 'Already the boldest weight';
export const LIGHTEST_NOTICE = 'Already the lightest weight';

/** The next weight in that direction, or null when there is none. */
export function nextFontWeight(current: number, direction: 'bolder' | 'lighter'): number | null {
  const weight = Number.isFinite(current) ? current : 400;
  const next = direction === 'bolder'
    ? FONT_WEIGHT_STEPS.find(step => step > weight)
    : [...FONT_WEIGHT_STEPS].reverse().find(step => step < weight);
  return next ?? null;
}
