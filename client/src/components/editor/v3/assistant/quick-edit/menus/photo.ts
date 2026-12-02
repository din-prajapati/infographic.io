import type { QuickEditMenu, QuickEditOption } from './index';

// Light actions are intercepted locally; only framing invokes photo-adjust.
export const PHOTO_MENUS: QuickEditMenu[] = [
  { label: 'Light', options: ['Brighten', 'Warmer tone'].map(label => ({ label, action: { actionId: 'photo-adjust', args: {} } })) },
  { label: 'Framing', options: [{ label: 'Re-centre on the home', action: { actionId: 'photo-adjust', args: { subject: 'home' } } }] },
];
export const isPhotoOption = (option: QuickEditOption) => option.action.actionId === 'photo-adjust';
export const PHOTO_GUARD = "Listing photo. I can re-frame it and adjust the light. I won't add, remove or re-angle anything.";
export const PHOTO_ERROR = "Couldn't find the subject";
export const PHOTO_UPLOAD = 'Re-centre needs the photo uploaded';
