// US-PAY-122 AC2 / AC8 — a Run N asks batch that reaches today's free-action limit: the ask that was refused and every
// ask still waiting are marked `limited` (the server would refuse each one, so the batch stops), earlier asks keep their
// results, and the footer uses the approved copy with the batch's own numbers.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { runAsk } = vi.hoisted(() => ({ runAsk: vi.fn() }));
vi.mock('../asks/askRunner', async () => ({ ...(await vi.importActual<object>('../asks/askRunner')), runAsk }));

import { useV3Asks, type AskBatchRow } from '../asks/askStore';
import { batchLimitLine, positions, runBatch } from '../asks/askBatch';

const rows = (statuses: AskBatchRow['status'][]): AskBatchRow[] => statuses.map((status, i) => ({ askId: `a${i + 1}`, status }));
const ask = (id: string) => ({ id, elementId: `el-${id}`, anchor: { x: 0, y: 0 }, title: 'Ask', status: 'open', messages: [{ id: `m-${id}`, role: 'user', content: [{ type: 'text', text: `make ${id} shorter` }], createdAt: 1 }], index: 0, continuedInId: null, running: false, draft: '', pending: null, createdAt: 1 });

describe('batch limit copy', () => {
  it('formats positions as "1", "1 and 2", "1–3" or "1, 3 and 4"', () => {
    expect(positions([1])).toBe('1');
    expect(positions([4, 5])).toBe('4 and 5');
    expect(positions([1, 2, 3])).toBe('1–3');
    expect(positions([1, 3, 4])).toBe('1, 3 and 4');
  });

  it('AC8 matches the approved line for 3 kept and 2 limited', () => {
    expect(batchLimitLine(rows(['done', 'done', 'done', 'limited', 'limited'])))
      .toBe('Asks 1–3 keep their results. 4 and 5 stay on the design as drafts; run them after midnight IST.');
  });

  it('handles one kept, one limited, none kept, and no limit', () => {
    expect(batchLimitLine(rows(['done', 'limited']))).toBe('Ask 1 keeps its result. 2 stays on the design as a draft; run it after midnight IST.');
    expect(batchLimitLine(rows(['limited', 'limited']))).toBe('Asks 1 and 2 stay on the design as drafts; run them after midnight IST.');
    expect(batchLimitLine(rows(['done', 'failed']))).toBeNull();
  });
});

describe('runBatch at the daily limit', () => {
  beforeEach(() => {
    runAsk.mockReset();
    useV3Asks.setState({ asks: ['a1', 'a2', 'a3', 'a4', 'a5'].map(ask) as any, batch: { rows: rows(['waiting', 'waiting', 'waiting', 'waiting', 'waiting']), confirm: null } });
  });

  it('TC-PAY-122-03 stops at the refused ask; asks 1–3 keep their results and 4–5 are limited', async () => {
    runAsk.mockResolvedValueOnce('done').mockResolvedValueOnce('done').mockResolvedValueOnce('done').mockResolvedValueOnce('daily_limit');
    await runBatch();
    expect(runAsk).toHaveBeenCalledTimes(4); // ask 5 is never sent: the server would refuse it too
    expect(useV3Asks.getState().batch!.rows.map(row => row.status)).toEqual(['done', 'done', 'done', 'limited', 'limited']);
  });
});
