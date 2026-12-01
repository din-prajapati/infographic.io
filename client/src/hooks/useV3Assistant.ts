import { create } from 'zustand';

export interface AssistantConversation { id: string; title: string }
interface AssistantPanelState {
  open: boolean;
  draft: string;
  /** This editor session's conversations, newest first. Session memory only (no server persistence). */
  conversations: AssistantConversation[];
  /** null = home state (starter pills). */
  activeId: string | null;
}

const initial = (): AssistantPanelState => ({ open: false, draft: '', conversations: [], activeId: null });
export const useV3Assistant = create<AssistantPanelState>(() => initial());
let sequence = 0;

export function openAssistant(opts: { draft?: string } = {}): void {
  useV3Assistant.setState(state => ({ open: true, draft: opts.draft ?? state.draft }));
}
/** Hides the panel only — never discards the draft, the conversations or a run in progress. */
export function closeAssistant(): void { useV3Assistant.setState({ open: false }); }
export function toggleAssistant(): void { useV3Assistant.setState(state => ({ open: !state.open })); }
export function setAssistantDraft(draft: string): void {
  if (useV3Assistant.getState().draft !== draft) useV3Assistant.setState({ draft });
}

export function startConversation(title: string): string {
  const id = `conversation-${++sequence}`;
  const clean = title.trim().slice(0, 80) || 'New conversation';
  useV3Assistant.setState(state => ({ conversations: [{ id, title: clean }, ...state.conversations], activeId: id }));
  return id;
}
export function selectConversation(id: string): void {
  if (useV3Assistant.getState().conversations.some(conversation => conversation.id === id)) useV3Assistant.setState({ activeId: id });
}
export function newConversation(): void { useV3Assistant.setState({ activeId: null }); }
export function resetAssistantSession(): void { useV3Assistant.setState(initial()); }
