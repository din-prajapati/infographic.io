import type { QuickEditMenu, QuickEditOption } from './index';

// The registry requires server action metadata; QuickEdit intercepts this option
// by identity and never sends that metadata to the assistant.
const fitOption: QuickEditOption = { label: 'Fit to box', action: { actionId: 'rewrite-text', args: {} } };
export const FIT_MENUS: QuickEditMenu[] = [{ label: 'Size', options: [fitOption] }];
export const isFitOption = (option: QuickEditOption): boolean => option === fitOption;
