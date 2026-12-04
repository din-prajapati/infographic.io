// US-EDIT-055 AC4, AC5, AC8 — quick-edit sessions and the shared ActivityGroup (boards C2-6, C2-7).
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AssistantRunHistoryItem } from '@shared/assistant';
import { actionLabel, canRepeat, groupSessions, runState, sessionCounts, sessionSummary, sessionTime } from '../quickEditHistory';
import { ActivityGroup } from '../ActivityGroup';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const run = (id: string, minute: number, extra: Partial<AssistantRunHistoryItem> = {}): AssistantRunHistoryItem => ({
  id, surface: 'quick-edit', requestKind: 'action', actionId: 'rewrite-text', skillId: null, elementId: 'el-headline',
  variant: 'shorter', decision: 'kept', outcome: 'ok', credits: 0,
  createdAt: new Date(Date.UTC(2026, 11, 4, 10, minute)).toISOString(), ...extra,
});
const names: Record<string, string> = { 'el-headline': 'Headline', 'el-photo': 'Listing photo' };
const nameOf = (id: string | null) => (id && names[id]) || 'Removed element';

describe('quick-edit labels and states', () => {
  it('TC-01 presets read as their menu label; typed changes never show their words', () => {
    expect(actionLabel(run('a', 0))).toBe('Shorter');
    expect(actionLabel(run('a', 0, { variant: 'translate:हिन्दी' }))).toBe('Translate · हिन्दी');
    expect(actionLabel(run('a', 0, { variant: 'warmer-tone', actionId: 'photo-adjust' }))).toBe('Warmer tone');
    expect(actionLabel(run('a', 0, { variant: null, requestKind: 'message' }))).toBe('Typed change');
    expect(canRepeat(run('a', 0, { variant: null, requestKind: 'message' }))).toBe(false);
    expect(canRepeat(run('a', 0))).toBe(true);
  });

  it('TC-02 a run is kept, discarded, didn’t finish, moved to the Assistant, or previewed', () => {
    expect(runState(run('a', 0))).toBe('kept');
    expect(runState(run('a', 0, { decision: 'discarded' }))).toBe('discarded');
    expect(runState(run('a', 0, { outcome: 'internal', decision: null }))).toBe('failed');
    expect(runState(run('a', 0, { outcome: 'handover', decision: null }))).toBe('moved');
    expect(runState(run('a', 0, { decision: null }))).toBe('previewed');
  });
});

describe('sessions', () => {
  it('TC-03 runs less than 10 minutes apart share a session; newest session and run first', () => {
    const sessions = groupSessions([run('r1', 0), run('r2', 5), run('r3', 14), run('r4', 40)]);
    expect(sessions.map(session => session.runs.map(item => item.id))).toEqual([['r4'], ['r3', 'r2', 'r1']]);
  });

  it('TC-04 summaries come from templates: one edit names the action, more name the elements in order', () => {
    const [one] = groupSessions([run('r1', 0)]);
    expect(sessionSummary(one, nameOf)).toBe('Shorter · Headline');
    const [two] = groupSessions([run('r1', 0), run('r2', 1, { elementId: 'el-photo', variant: 'brighten' }), run('r3', 2)]);
    expect(sessionSummary(two, nameOf)).toBe('Edited Headline and Listing photo');
    const [three] = groupSessions([run('r1', 0), run('r2', 1, { elementId: 'el-photo' }), run('r3', 2, { elementId: 'gone' }), run('r4', 3, { elementId: 'el-x' })]);
    expect(sessionSummary(three, id => id === 'el-x' ? 'Price' : nameOf(id))).toBe('Edited Headline, Listing photo and 2 more');
  });

  it('TC-05 the folded line counts edits and always names problems and credits', () => {
    const [session] = groupSessions([run('r1', 0), run('r2', 1, { decision: 'discarded' }), run('r3', 2, { outcome: 'internal', decision: null }), run('r4', 3, { credits: 1 })]);
    expect(sessionCounts(session)).toEqual({ summary: 'Made 4 quick edits', problems: [
      { text: '1 discarded', tone: 'muted' },
      { text: '1 didn’t finish · nothing charged', tone: 'warn' },
      { text: '1 credit used', tone: 'muted' },
    ] });
    expect(sessionCounts(groupSessions([run('r1', 0)])[0])).toEqual({ summary: 'Made 1 quick edit', problems: [] });
  });

  it('TC-06 session times read Today, Yesterday or a date', () => {
    const now = new Date(2026, 11, 4, 12, 0).getTime();
    expect(sessionTime(new Date(2026, 11, 4, 10, 42).getTime(), now)).toMatch(/^Today /);
    expect(sessionTime(new Date(2026, 11, 3, 18, 5).getTime(), now)).toMatch(/^Yesterday /);
    expect(sessionTime(new Date(2026, 10, 28, 10, 42).getTime(), now)).not.toMatch(/^(Today|Yesterday)/);
  });
});

describe('ActivityGroup', () => {
  let node: HTMLDivElement, root: Root;
  beforeEach(() => { node = document.createElement('div'); document.body.appendChild(node); root = createRoot(node); });
  afterEach(() => { act(() => root.unmount()); node.remove(); });
  const fold = () => node.querySelector<HTMLButtonElement>('.v3-activity-fold')!;

  it('TC-07 shows the title, time and folded line with problems; rows open on demand', async () => {
    await act(async () => root.render(<ActivityGroup title="Edited Headline" time="Today 10:42" summary="Made 2 quick edits"
      problems={[{ text: '1 discarded', tone: 'muted' }]}
      items={[{ id: 'a', status: 'done', label: 'Headline · Shorter', actions: <button type="button">Locate</button> }, { id: 'b', status: 'discarded', label: 'Headline · More premium' }]} />));
    expect(node.querySelector('section')?.getAttribute('aria-label')).toBe('Made 2 quick edits');
    expect(node.textContent).toContain('Edited Headline');
    expect(fold().textContent).toContain('Made 2 quick edits(1 discarded)');
    expect(fold().getAttribute('aria-expanded')).toBe('false');
    expect(node.querySelector('.v3-activity-list')).toBeNull();
    await act(async () => fold().click());
    expect(fold().getAttribute('aria-expanded')).toBe('true');
    const rows = Array.from(node.querySelectorAll('.v3-activity-row'));
    expect(rows.map(row => row.textContent)).toEqual(['Done: Headline · ShorterLocate', 'Discarded: Headline · More premium']);
    expect(fold().getAttribute('aria-controls')).toBe(node.querySelector('.v3-activity-list')!.id);
  });

  it('TC-08 a group with a failure opens by default and marks the row', async () => {
    await act(async () => root.render(<ActivityGroup title="Edited Stats line" summary="Made 2 quick edits"
      problems={[{ text: '1 didn’t finish · nothing charged', tone: 'warn' }]}
      items={[{ id: 'a', status: 'failed', label: 'Stats line · Translate · हिन्दी', detail: 'Nothing was charged' }]} />));
    expect(fold().getAttribute('aria-expanded')).toBe('true');
    expect(node.querySelector('.v3-activity-row--failed')?.textContent).toContain('Didn’t finish: Stats line · Translate · हिन्दीNothing was charged');
    expect(node.querySelector('.v3-activity-problem--warn')?.textContent).toContain('nothing charged');
  });
});
