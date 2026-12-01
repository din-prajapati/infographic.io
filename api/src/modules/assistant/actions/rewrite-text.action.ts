import type { AssistantActionHandler } from './registry';

/** Stub — replaced by US-AI-015. */
export const rewriteTextAction: AssistantActionHandler = async function* () {
  yield { type: 'error', code: 'unavailable', message: 'Rewrite text is not available yet.' };
  yield { type: 'done' };
};
