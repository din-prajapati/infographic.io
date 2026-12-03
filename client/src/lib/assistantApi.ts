import type { AssistantConversationDetail, AssistantConversationSummary, AssistantFeedbackRequest } from '@shared/assistant';
import { getApiUrl } from './api';
import { apiRequest } from './queryClient';

/** M-EDIT-10 — Assistant endpoints beyond the streaming run (which lives in assistantAdapter). */
export const assistantApi = {
  feedback: (body: AssistantFeedbackRequest) =>
    apiRequest<Pick<AssistantFeedbackRequest, 'rating' | 'reason'>>(getApiUrl('/assistant/feedback'), { method: 'POST', body: JSON.stringify(body) }),
};

export interface SaveConversationBody { designId: string | null; title: string; thread: unknown }
export const assistantConversationsApi = {
  list: (designId: string) => apiRequest<AssistantConversationSummary[]>(getApiUrl(`/assistant/conversations?designId=${encodeURIComponent(designId)}`)),
  get: (id: string) => apiRequest<AssistantConversationDetail>(getApiUrl(`/assistant/conversations/${encodeURIComponent(id)}`)),
  save: (id: string, body: SaveConversationBody) =>
    apiRequest<AssistantConversationSummary>(getApiUrl(`/assistant/conversations/${encodeURIComponent(id)}`), { method: 'PUT', body: JSON.stringify(body) }),
  remove: (id: string) => apiRequest<{ deleted: true }>(getApiUrl(`/assistant/conversations/${encodeURIComponent(id)}`), { method: 'DELETE' }),
};
