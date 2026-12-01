import type { AssistantActionHandler } from './registry';

/** Stub — replaced by US-EDIT-050. */
export const photoAdjustAction: AssistantActionHandler = async function* () {
  yield { type: 'error', code: 'unavailable', message: 'Photo adjust is not available yet.' };
  yield { type: 'done' };
};
