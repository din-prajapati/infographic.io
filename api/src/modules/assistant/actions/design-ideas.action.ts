import type { AssistantActionHandler } from './registry';

/** Stub — replaced by US-EDIT-047. */
export const designIdeasAction: AssistantActionHandler = async function* () {
  yield { type: 'error', code: 'unavailable', message: 'Design ideas is not available yet.' };
  yield { type: 'done' };
};
