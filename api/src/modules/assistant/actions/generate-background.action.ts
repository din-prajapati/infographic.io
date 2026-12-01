import type { AssistantActionHandler } from './registry';

/** Stub — replaced by US-EDIT-051. */
export const generateBackgroundAction: AssistantActionHandler = async function* () {
  yield { type: 'error', code: 'unavailable', message: 'Generate background is not available yet.' };
  yield { type: 'done' };
};
