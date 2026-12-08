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
    if (outcome === 'daily_limit') {
      // US-PAY-122 AC2/AC8: this ask and every ask still waiting are past today's limit — the server would refuse each
      // one, so stop here; they stay on the design as drafts to run after midnight IST.
      useV3Asks.setState(state => state.batch ? { batch: { ...state.batch, rows: state.batch.rows.map(row => row.askId === askId || row.status === 'waiting' ? { ...row, status: 'limited' } : row) } } : state);
      return;
    }
    setRow(askId, outcome === 'done' ? 'done' : 'failed');
  }
}

/** "1", "1 and 2", "1–3" or "1, 3 and 4" — the batch positions in the approved Run N limit copy. */
export function positions(numbers: number[]): string {
  if (numbers.length === 0) return '';
  if (numbers.length === 1) return String(numbers[0]);
  const contiguous = numbers.every((n, i) => i === 0 || n === numbers[i - 1] + 1);
  if (contiguous && numbers.length > 2) return `${numbers[0]}–${numbers[numbers.length - 1]}`;
  return `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`;
}

/**
 * US-PAY-122 AC8 — approved copy for a Run N batch that hit the daily limit, e.g. "Asks 1–3 keep their results. 4 and
 * 5 stay on the design as drafts; run them after midnight IST." Numbers follow the batch; null when nothing hit it.
 */
export function batchLimitLine(rows: AskBatchRow[]): string | null {
  const limited = rows.flatMap((row, i) => row.status === 'limited' ? [i + 1] : []);
  if (limited.length === 0) return null;
  const kept = rows.flatMap((row, i) => row.status === 'done' ? [i + 1] : []);
  const drafts = limited.length === 1 ? 'stays on the design as a draft; run it after midnight IST.' : 'stay on the design as drafts; run them after midnight IST.';
  const head = kept.length ? `${kept.length === 1 ? 'Ask' : 'Asks'} ${positions(kept)} ${kept.length === 1 ? 'keeps its result' : 'keep their results'}. ` : '';
  return kept.length ? `${head}${positions(limited)} ${drafts}` : `${limited.length === 1 ? 'Ask' : 'Asks'} ${positions(limited)} ${drafts}`;
}
function setRow(askId: string, status: AskBatchRow['status']) {
  useV3Asks.setState(state => state.batch ? { batch: { ...state.batch, rows: state.batch.rows.map(row => row.askId === askId ? { ...row, status } : row) } } : state);
}
export function cancelBatch(): void { useV3Asks.setState({ batch: null }); }
/** Closes a finished batch's activity group. */
export const closeBatch = cancelBatch;
