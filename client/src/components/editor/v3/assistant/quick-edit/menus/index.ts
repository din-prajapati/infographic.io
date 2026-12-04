import type { AssistantActionId } from '@shared/assistant';
import { TEXT_MENUS } from './text';
import { FIT_MENUS } from './fit';
import { PHOTO_MENUS } from './photo';
import { STYLE_MENUS } from './style';

export interface QuickEditOption {
  label: string;
  /** Runs at once, free of typing. */
  action: { actionId: AssistantActionId; args: Record<string, unknown> };
}
export interface QuickEditMenu { label: string; options: QuickEditOption[] }

/** Menus by element kind. Fit and photo are owned by US-EDIT-049 / US-EDIT-050; they only replace their own file. */
export const QUICK_EDIT_MENUS: Readonly<{ text: QuickEditMenu[]; fit: QuickEditMenu[]; photo: QuickEditMenu[]; style: QuickEditMenu[] }> = {
  text: TEXT_MENUS,
  fit: FIT_MENUS,
  photo: PHOTO_MENUS,
  style: STYLE_MENUS,
};
