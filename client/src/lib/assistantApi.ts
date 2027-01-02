import type {
  AssistantConversationContinue,
  AssistantConversationCreate,
  AssistantConversationDetail,
  AssistantConversationPatch,
  AssistantConversationSummary,
  AssistantFeedbackRequest,
  AssistantLocalRun,
  AssistantMessageCreate,
  AssistantMessageRecord,
  AssistantRunDecision,
  AssistantRunHistoryItem,
} from '@shared/assistant';
import { getApiUrl } from './api';
import { apiRequest } from './queryClient';

/** M-EDIT-10 — Assistant endpoints beyond the streaming run (which lives in assistantAdapter). */
export const assistantApi = {
  feedback: (body: AssistantFeedbackRequest) =>
    apiRequest<Pick<AssistantFeedbackRequest, 'rating' | 'reason'>>(getApiUrl('/assistant/feedback'), { method: 'POST', body: JSON.stringify(body) }),
};

const conversationUrl = (id: string, suffix = '') => getApiUrl(`/assistant/conversations/${encodeURIComponent(id)}${suffix}`);

/** M-EDIT-10 / M-EDIT-12 (ADR-005) — saved conversations; messages are appended one by one. */
export const assistantConversationsApi = {
  list: (designId: string, surface: 'panel' | 'ask' = 'panel') =>
    apiRequest<AssistantConversationSummary[]>(getApiUrl(`/assistant/conversations?designId=${encodeURIComponent(designId)}&surface=${surface}`)),
  /** US-EDIT-089 — Buildographic Studio chats: the person's own, newest first, for no single design. */
  listStudio: () => apiRequest<AssistantConversationSummary[]>(getApiUrl('/assistant/conversations?surface=studio')),
  get: (id: string) => apiRequest<AssistantConversationDetail>(conversationUrl(id)),
  create: (body: AssistantConversationCreate) =>
    apiRequest<AssistantConversationSummary>(getApiUrl('/assistant/conversations'), { method: 'POST', body: JSON.stringify(body) }),
  append: (id: string, message: AssistantMessageCreate) =>
    apiRequest<AssistantMessageRecord>(conversationUrl(id, '/messages'), { method: 'POST', body: JSON.stringify(message) }),
  patch: (id: string, body: AssistantConversationPatch) =>
    apiRequest<AssistantConversationSummary>(conversationUrl(id), { method: 'PATCH', body: JSON.stringify(body) }),
  continueInPanel: (id: string, body: AssistantConversationContinue) =>
    apiRequest<AssistantConversationSummary>(conversationUrl(id, '/continue'), { method: 'POST', body: JSON.stringify(body) }),
  remove: (id: string) => apiRequest<{ deleted: true }>(conversationUrl(id), { method: 'DELETE' }),
};

/** US-EDIT-055 — quick-edit runs for History, and what happened to each previewed result. */
export const assistantRunsApi = {
  list: (designId: string, surface = 'quick-edit') =>
    apiRequest<AssistantRunHistoryItem[]>(getApiUrl(`/assistant/runs?designId=${encodeURIComponent(designId)}&surface=${encodeURIComponent(surface)}`)),
  decide: (runId: string, decision: AssistantRunDecision) =>
    apiRequest<{ decision: AssistantRunDecision }>(getApiUrl(`/assistant/runs/${encodeURIComponent(runId)}`), { method: 'PATCH', body: JSON.stringify({ decision }) }),
  recordLocal: (body: AssistantLocalRun) =>
    apiRequest<AssistantRunHistoryItem>(getApiUrl('/assistant/runs/local'), { method: 'POST', body: JSON.stringify(body) }),
};
