import { REWRITE_TEXT_LANGUAGES } from '@shared/assistant';
import type { QuickEditMenu } from './index';

const rewrite = (tone: string) => ({ actionId: 'rewrite-text' as const, args: { tone } });

/** Free text only: a linked fact never gets these menus. */
export const TEXT_MENUS: QuickEditMenu[] = [
  {
    label: 'Wording',
    options: [
      { label: 'Shorter', action: rewrite('shorter') },
      { label: 'More premium', action: rewrite('premium') },
      { label: 'Warmer', action: rewrite('warmer') },
    ],
  },
  {
    label: 'Language',
    options: REWRITE_TEXT_LANGUAGES.map(language => ({ label: language, action: rewrite(`translate:${language}`) })),
  },
];
