import React from 'react';
import { X } from 'lucide-react';
import { creditsLabel, designsWorth } from '@shared/credits';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { usePaidGate } from '../../../../../hooks/useAssistantQuota';
import { ActivityGroup, type ActivityItem, type ActivityStatus } from '../ActivityGroup';
import { PreviewBar } from '../quick-edit/PreviewBar';
import { askCounts, setShowAsks, textOf, useV3Asks } from './askStore';
import { batchLimitLine, cancelBatch, closeBatch, runBatch, startBatch } from './askBatch';
import { openAskMarker } from './askEntry';

/**
 * US-EDIT-059 AC7–AC9 — the canvas footer's Ask summary: "N asks · M open", Show asks (kept markers), and Run N asks
 * with its one confirm and its activity group (board C2-7).
 */
export function AskStatus() {
  const asks = useV3Asks(state => state.asks);
  const showAsks = useV3Asks(state => state.showAsks);
  const batch = useV3Asks(state => state.batch);
  const { total, open, written } = askCounts(asks);
  if (total === 0 && !batch) return null;
  const running = !!batch?.rows.some(row => row.status === 'running' || row.status === 'waiting') && !batch.confirm;
  return <div className="v3-ask-status" role="group" aria-label="Asks">
    <span>{total} {total === 1 ? 'ask' : 'asks'} · {open} open</span>
    <button type="button" aria-pressed={showAsks} title="Show kept asks on the canvas" onClick={() => setShowAsks(!showAsks)}>Show asks</button>
    {written > 0 && !running && !batch?.confirm && <button type="button" className="v3-ask-run" onClick={() => void startBatch()}>Run {written} {written === 1 ? 'ask' : 'asks'}</button>}
    {batch?.confirm && <BatchConfirm count={batch.rows.length} credits={batch.confirm.credits} />}
    {batch && !batch.confirm && <BatchActivity />}
  </div>;
}

function BatchConfirm({ count, credits }: { count: number; credits: number }) {
  // US-PAY-129: the batch is blocked when the balance can't cover the whole batch (or after a 402).
  const gate = usePaidGate(credits);
  return <div className="v3-popover v3-ask-batch">
    <PreviewBar title={`Run ${count} ${count === 1 ? 'ask' : 'asks'}`} style={{ position: 'static' }}
      state={{ kind: 'confirm', cost: `${creditsLabel(credits)} in total`, detail: 'Each ask runs and is charged on its own', worth: designsWorth(credits), runLabel: 'Run', ...gate, balanceAfter: undefined, onRun: () => void runBatch() }}
      onPrevious={() => {}} onNext={() => {}} onKeep={() => {}} onDiscard={cancelBatch} />
  </div>;
}

const ROW_STATUS: Record<string, ActivityStatus> = { waiting: 'waiting', running: 'running', done: 'done', failed: 'failed', limited: 'skipped' };
function BatchActivity() {
  const batch = useV3Asks(state => state.batch)!;
  const asks = useV3Asks(state => state.asks);
  const elements = useCanvasStore(state => state.elements);
  const finished = batch.rows.every(row => row.status === 'done' || row.status === 'failed' || row.status === 'limited');
  const limitLine = batchLimitLine(batch.rows);
  const failed = batch.rows.filter(row => row.status === 'failed').length;
  const count = batch.rows.length;
  const items: ActivityItem[] = batch.rows.map(row => {
    const ask = asks.find(item => item.id === row.askId);
    const name = elements.find(item => item.id === ask?.elementId)?.name?.trim() || 'text';
    const words = ask ? textOf([...ask.messages].reverse().find(message => message.role === 'user') ?? ask.messages[0] ?? { id: '', role: 'user', content: [], createdAt: 0 }) : '';
    return {
      id: row.askId, status: ROW_STATUS[row.status],
      label: <>@{name} — {words}</>, labelText: `@${name} — ${words}`,
      actions: row.status === 'done' || row.status === 'failed' || row.status === 'limited' ? <button type="button" onClick={() => openAskMarker(row.askId)}>Open</button> : undefined,
    };
  });
  return <div className="v3-popover v3-ask-batch">
    {finished && <button type="button" className="v3-ask-batch-close" aria-label="Close" onClick={closeBatch}><X aria-hidden="true" /></button>}
    <ActivityGroup title={`Run ${count} ${count === 1 ? 'ask' : 'asks'}`} defaultOpen
      summary={finished ? `Ran ${count} ${count === 1 ? 'ask' : 'asks'}` : `Running ${count} ${count === 1 ? 'ask' : 'asks'}…`}
      problems={failed ? [{ text: `${failed} didn’t finish`, tone: 'warn' }] : []}
      items={items} label={`Run ${count} asks`} />
    {limitLine && <p className="v3-ask-batch-limit" role="status"><strong>Daily limit reached · resets at midnight IST</strong> {limitLine}</p>}
  </div>;
}
