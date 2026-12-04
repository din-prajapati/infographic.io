import { isWritten, textOf, useV3Asks, type AskBatchRow } from './askStore';
import { requestCredits, runAsk } from './askRunner';

/**
 * US-EDIT-059 AC8–AC9 (ADR-005 rule 9) — "Run N asks": one run per written Ask, one after another, each succeeding or
 * failing on its own. When any of them is paid, one confirm shows the total before anything runs.
 */
const writtenAsks = () => useV3Asks.getState().asks.filter(isWritten);
const lastWords = (askId: string) => {
  const ask = useV3Asks.getState().asks.find(item => item.id === askId);
  const last = ask?.messages.at(-1);
  return last?.role === 'user' ? textOf(last).trim() : '';
};

/** Total credits for the written Asks, from the shared cost table. */
export const batchCredits = (askIds: string[]) => askIds.reduce((sum, id) => sum + requestCredits({ kind: 'message', text: lastWords(id) || ' ' }), 0);

/** Starts Run N asks: asks for the one confirm when paid, otherwise runs at once. */
export async function startBatch(): Promise<void> {
  const ids = writtenAsks().map(ask => ask.id);
  if (!ids.length || useV3Asks.getState().batch?.rows.some(row => row.status === 'running' || row.status === 'waiting')) return;
  const credits = batchCredits(ids);
  useV3Asks.setState({ batch: { rows: ids.map(askId => ({ askId, status: 'waiting' })), confirm: credits > 0 ? { credits } : null } });
  if (credits === 0) await runBatch();
}

/** Runs every waiting row in order. Called directly for free batches and by the confirm's Run. */
export async function runBatch(): Promise<void> {
  const batch = useV3Asks.getState().batch;
  if (!batch) return;
  useV3Asks.setState({ batch: { ...batch, confirm: null } });
  for (const { askId } of batch.rows) {
    const current = useV3Asks.getState().batch;
    if (!current) return;
    if (current.rows.find(row => row.askId === askId)?.status !== 'waiting') continue;
    setRow(askId, 'running');
    const words = lastWords(askId);
    const outcome = words ? await runAsk(askId, { kind: 'message', text: words }, { confirmed: true, written: true }) : 'skipped';
    setRow(askId, outcome === 'done' ? 'done' : 'failed');
  }
}
function setRow(askId: string, status: AskBatchRow['status']) {
  useV3Asks.setState(state => state.batch ? { batch: { ...state.batch, rows: state.batch.rows.map(row => row.askId === askId ? { ...row, status } : row) } } : state);
}
export function cancelBatch(): void { useV3Asks.setState({ batch: null }); }
/** Closes a finished batch's activity group. */
export const closeBatch = cancelBatch;
