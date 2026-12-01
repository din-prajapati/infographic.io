import type { AssistantActionHandler } from './registry';

/** Stub — replaced by US-EDIT-048. */
export const makeVersionAction: AssistantActionHandler = async function* () {
  yield { type: 'error', code: 'unavailable', message: 'Make a version is not available yet.' };
  yield { type: 'done' };
};
