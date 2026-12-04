import { clearElementPreview } from '../../../../../hooks/useV3ElementPreview';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { newConversationId, requestAssistantHandoff } from '../../../../../hooks/useV3Assistant';
import { assistantConversationsApi } from '../../../../../lib/assistantApi';
import { elementLabel } from '../mentions';
import { closeAsk, getAsk, setAskHint, updateAsk, useV3Asks } from './askStore';
import { persistAsk } from './askSync';

/**
 * US-EDIT-060 (board C2-5, ADR-005 rule 3) — an Ask moves into the Assistant: the server copies its thread into a new
 * panel conversation (`POST /:id/continue`), the Ask is marked continued, and the dock opens on that conversation with
 * the element's @ chip and the option the Ask was showing. No run is created and nothing is charged or re-run.
 */
export const HANDOFF_FAILED = "Couldn't open this in the Assistant — try again";
export const HANDOFF_UNSAVED = 'Save the design to continue in the Assistant';
type ContinueApi = Pick<typeof assistantConversationsApi, 'continueInPanel'>;
let api: ContinueApi = assistantConversationsApi;
/** One target per Ask: a retry after a lost response reuses it, and the server answers it again (idempotent). */
const targets = new Map<string, string>();
/** Tests swap the endpoint. */
export function setHandoffApi(next: ContinueApi): void { api = next; }

const mentionFor = (elementId: string, role: 'target' | 'reference') => {
  const element = useCanvasStore.getState().elements.find(item => item.id === elementId);
  return element ? { id: element.id, label: elementLabel(element as { name?: string; type: string; content?: string }), role } : undefined;
};

/** Opens the conversation an Ask already continued in. No server call. */
export function openContinuedAsk(askId: string): boolean {
  const ask = getAsk(askId);
  if (!ask || ask.status !== 'continued' || !ask.continuedInId) return false;
  closeAsk();
  requestAssistantHandoff({ conversationId: ask.continuedInId, title: ask.title, mention: mentionFor(ask.elementId, 'target') });
  return true;
}

/**
 * Open in Assistant ↗ (any time) and Continue in Assistant ↗ (from the suggestion, with the words that reached beyond
 * the element as an unsent draft). Resolves to an error text for the card, or null when the dock opened.
 */
export async function continueAskInAssistant(askId: string, opts: { draft?: string } = {}): Promise<string | null> {
  const ask = getAsk(askId);
  if (!ask || ask.running) return HANDOFF_FAILED;
  if (openContinuedAsk(askId)) return null;
  if (!useV3Asks.getState().designId) { setAskHint(HANDOFF_UNSAVED); return HANDOFF_UNSAVED; }
  if (ask.messages.length === 0) return HANDOFF_FAILED;
  const variantIndex = ask.status === 'open' ? ask.index : 0;
  // Words typed in the reply box but not sent go to the composer too, unsent.
  const draft = opts.draft ?? (ask.draft.trim() || undefined);
  // The server copies what it has: send anything the Ask still holds back first (the sync sends only what is missing).
  await persistAsk(askId);
  const targetId = targets.get(askId) ?? newConversationId();
  targets.set(askId, targetId);
  let summary: Awaited<ReturnType<ContinueApi['continueInPanel']>>;
  try {
    summary = await api.continueInPanel(askId, { targetId, title: ask.title });
  } catch {
    // Kept for the retry: if the server did continue before the response was lost, the same target is answered again.
    return HANDOFF_FAILED;
  }
  updateAsk(askId, { status: 'continued', continuedInId: summary.id, pending: null, draft: '' });
  if (useV3Asks.getState().openId === askId) closeAsk();
  clearElementPreview(ask.elementId);
  requestAssistantHandoff({
    conversationId: summary.id,
    title: summary.title,
    mention: mentionFor(ask.elementId, opts.draft ? 'reference' : 'target'),
    variantIndex,
    ...(draft ? { draft } : {}),
  });
  return null;
}
