import { create } from 'zustand';

/** What the Assistant is doing right now, for chrome outside the panel (dock tab dot, Fields banner). */
export const useAssistantActivity = create<{ running: boolean; title: string }>(() => ({ running: false, title: '' }));
export function setAssistantActivity(running: boolean, title: string): void {
  const state = useAssistantActivity.getState();
  if (state.running !== running || state.title !== title) useAssistantActivity.setState({ running, title });
}
