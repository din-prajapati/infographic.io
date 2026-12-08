// US-PAY-122 — fair-use module unit tests.
// TC-PAY-122-02: notifyDailyLimit sets the shared state read by useFairUseState.
// TC-PAY-122-03: settleParts maps daily_limit error to the approved copy.
// TC-PAY-122-04: notifyBurstLimit auto-clears after retryAfterSeconds.
// TC-PAY-122-05: notifyDailyLimit auto-clears when resetsAt passes.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notifyDailyLimit, notifyBurstLimit, useFairUseState } from '../useFairUse';
import { ASSISTANT_MESSAGES } from '../assistantAdapter';
import { settleParts } from '../asks/askRunner';
import type { AssistantPart } from '../assistantAdapter';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

// Minimal spy component: renders data-daily / data-burst attributes so tests can read state.
function FairUseSpy() {
  const s = useFairUseState();
  return React.createElement('div', { 'data-daily': String(s.dailyLimitReached), 'data-burst': String(s.burstLimitActive), 'data-resets': s.resetsAt ?? '' });
}

function readState(node: HTMLElement) {
  const el = node.querySelector<HTMLElement>('[data-daily]')!;
  return {
    dailyLimitReached: el.dataset.daily === 'true',
    burstLimitActive: el.dataset.burst === 'true',
    resetsAt: el.dataset.resets || undefined,
  };
}

let node: HTMLDivElement, root: Root;

/** Reset module-level state to default between tests: a past resetsAt triggers immediate clearDailyLimit. */
function resetModuleState() {
  notifyDailyLimit(new Date(0).toISOString()); // past date -> scheduleReset -> ms<=0 -> clearDailyLimit instantly
}

beforeEach(() => {
  vi.useRealTimers();
  resetModuleState();
  node = document.createElement('div');
  document.body.append(node);
  root = createRoot(node);
  act(() => { root.render(React.createElement(FairUseSpy)); });
});

afterEach(() => {
  vi.useRealTimers();
  act(() => root.unmount());
  node.remove();
  resetModuleState();
});

describe('US-PAY-122 fair-use module', () => {
  // TC-PAY-122-02: remaining=0 from server notifies the module; surfaces start in limit state.
  it('TC-PAY-122-02 notifyDailyLimit → useFairUseState.dailyLimitReached + resetsAt', async () => {
    const future = new Date(Date.now() + 3_600_000).toISOString();
    await act(async () => { notifyDailyLimit(future); });
    const s = readState(node);
    expect(s.dailyLimitReached).toBe(true);
    expect(s.resetsAt).toBe(future);
    expect(s.burstLimitActive).toBe(false);
  });

  // TC-PAY-122-03: batch ask — daily_limit error code maps to approved copy, not generic failure.
  it('TC-PAY-122-03 settleParts: daily_limit → approved copy; burst_limit → burst copy', () => {
    const future = new Date(Date.now() + 3_600_000).toISOString();
    const dailyParts: AssistantPart[] = [{ type: 'error', code: 'daily_limit', message: 'server msg', resetsAt: future }];
    const [daily] = settleParts(dailyParts, 'el', 0);
    expect(daily).toEqual({ type: 'data', name: 'error', data: { message: ASSISTANT_MESSAGES.dailyLimit, code: 'daily_limit' } });

    const burstParts: AssistantPart[] = [{ type: 'error', code: 'burst_limit', message: 'server msg', retryAfterSeconds: 30 }];
    const [burst] = settleParts(burstParts, 'el', 0);
    expect(burst).toEqual({ type: 'data', name: 'error', data: { message: ASSISTANT_MESSAGES.burstLimit, code: 'burst_limit' } });
  });

  // TC-PAY-122-04: burst_limit shows burstLimitActive; clears after retryAfterSeconds.
  it('TC-PAY-122-04 notifyBurstLimit → burstLimitActive; clears after retryAfterSeconds', async () => {
    vi.useFakeTimers();
    await act(async () => { notifyBurstLimit(5); });
    expect(readState(node).burstLimitActive).toBe(true);
    await act(async () => { vi.advanceTimersByTime(5001); });
    expect(readState(node).burstLimitActive).toBe(false);
  });

  // TC-PAY-122-05: when resetsAt passes while the editor is open, limit state clears without reload.
  it('TC-PAY-122-05 when resetsAt passes, dailyLimitReached auto-clears', async () => {
    vi.useFakeTimers();
    const resetsAt = new Date(Date.now() + 1000).toISOString();
    await act(async () => { notifyDailyLimit(resetsAt); });
    expect(readState(node).dailyLimitReached).toBe(true);
    await act(async () => { vi.advanceTimersByTime(1001); });
    expect(readState(node).dailyLimitReached).toBe(false);
  });
});
