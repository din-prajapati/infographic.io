import type { AssistantFeedbackRequest } from '@shared/assistant';
import { getApiUrl } from './api';
import { apiRequest } from './queryClient';

/** M-EDIT-10 — Assistant endpoints beyond the streaming run (which lives in assistantAdapter). */
export const assistantApi = {
  feedback: (body: AssistantFeedbackRequest) =>
    apiRequest<Pick<AssistantFeedbackRequest, 'rating' | 'reason'>>(getApiUrl('/assistant/feedback'), { method: 'POST', body: JSON.stringify(body) }),
};
