import React, { useEffect, useMemo, useState } from 'react';
import type { AssistantRunHistoryItem } from '@shared/assistant';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { assistantRunsApi } from '../../../../lib/assistantApi';
import { ActivityGroup, type ActivityStatus } from './ActivityGroup';
import { elementLabel } from './mentions';
import { QUICK_EDIT_RUN_EVENT, type QuickEditRunDetail } from './quickEditEvents';
import {
  actionLabel, canRepeat, groupSessions, menuOptionLabel, QUICK_EDIT_RECORDED_EVENT, runState, sessionCounts, sessionSummary, sessionTime,
  type QuickEditState,
} from './quickEditHistory';

const STATUS: Record<QuickEditState, ActivityStatus> = {
  kept: 'done', discarded: 'discarded', failed: 'failed', moved: 'neutral', running: 'running', previewed: 'neutral',
};
const DETAIL: Partial<Record<QuickEditState, string>> = { moved: 'Moved to the Assistant', previewed: 'Previewed', running: 'Running' };

/**
 * US-EDIT-055 (board C2-6) — History's Quick edits: this design's quick-edit runs grouped by session. Each row can
 * select its element (Locate), run the same preset again (Again) or start a chat about it (Chat ↗).
 */
export function QuickEditsHistory({ designId, onChat }: { designId: string | null; onChat: (elementId: string | null, text: string) => void }) {
  const [runs, setRuns] = useState<AssistantRunHistoryItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const elements = useCanvasStore(state => state.elements);

  useEffect(() => {
    if (!designId) return;
    let current = true;
    const load = () => assistantRunsApi.list(designId).then(
      list => { if (current) { setRuns(list); setFailed(false); } },
      () => { if (current) setFailed(true); },
    );
    void load();
    window.addEventListener(QUICK_EDIT_RECORDED_EVENT, load);
    return () => { current = false; window.removeEventListener(QUICK_EDIT_RECORDED_EVENT, load); };
  }, [designId]);

  const byId = useMemo(() => new Map(elements.map(element => [element.id, element])), [elements]);
  const nameOf = (id: string | null) => {
    const element = id ? byId.get(id) : undefined;
    return element ? elementLabel(element as { name?: string; type: string; content?: string }) : 'Removed element';
  };
  const sessions = useMemo(() => groupSessions(runs ?? []), [runs]);

  if (!designId) return <p className="v3-quick-history-empty">Save this design to keep a history of quick edits.</p>;
  if (failed && !runs) return <p className="v3-quick-history-empty">Couldn’t load quick edits. Try again later.</p>;
  if (!runs) return <p className="v3-quick-history-empty">Loading quick edits…</p>;
  if (sessions.length === 0) return <p className="v3-quick-history-empty">No quick edits yet.</p>;

  const locate = (id: string) => useCanvasStore.getState().selectElement(id);
  const again = (run: AssistantRunHistoryItem) => {
    const option = menuOptionLabel(run.variant);
    if (!run.elementId || !option) return;
    const elementId = run.elementId;
    locate(elementId);
    // Quick edit mounts with the selection toolbar, then runs the preset and previews it with Keep / Discard.
    requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(
      new CustomEvent<QuickEditRunDetail>(QUICK_EDIT_RUN_EVENT, { detail: { elementId, option } }))));
  };

  return <div className="v3-quick-history">
    {sessions.map((session, index) => {
      const { summary, problems } = sessionCounts(session);
      return <ActivityGroup key={session.id} title={sessionSummary(session, nameOf)} time={sessionTime(session.endedAt)}
        summary={summary} problems={problems} defaultOpen={index === 0 || undefined}
        items={session.runs.map(run => {
          const state = runState(run);
          const name = nameOf(run.elementId);
          const exists = Boolean(run.elementId && byId.has(run.elementId));
          const action = actionLabel(run);
          return {
            id: run.id,
            status: STATUS[state],
            label: <><strong>{name}</strong> · {action}</>,
            detail: state === 'failed' ? (run.credits ? 'Didn’t finish' : 'Didn’t finish · nothing charged') : DETAIL[state],
            actions: <>
              <button type="button" disabled={!exists} aria-label={`Locate ${name}`} onClick={() => run.elementId && locate(run.elementId)}>Locate</button>
              {canRepeat(run) && <button type="button" disabled={!exists} aria-label={`Again: ${action} on ${name}`} onClick={() => again(run)}>↻ Again</button>}
              <button type="button" className="v3-activity-link" aria-label={`Chat about ${action} on ${name}`} onClick={() => onChat(exists ? run.elementId : null, canRepeat(run) ? action : '')}>Chat ↗</button>
            </>,
          };
        })} />;
    })}
  </div>;
}
