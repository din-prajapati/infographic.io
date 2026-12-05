import type { AssistantRunHistoryItem } from '@shared/assistant';

/**
 * US-EDIT-055 (board C2-6) — Quick edits in History: runs grouped into sessions, with summaries built from fixed
 * templates (no AI call). Pure functions; the component supplies element names from the canvas.
 */

export const SESSION_GAP_MS = 10 * 60_000;

export type QuickEditState = 'kept' | 'discarded' | 'failed' | 'moved' | 'running' | 'previewed';

const VARIANT_LABELS: Record<string, string> = {
  shorter: 'Shorter',
  premium: 'More premium',
  warmer: 'Warmer',
  fit: 'Fit to box',
  brighten: 'Brighten',
  'warmer-tone': 'Warmer tone',
  bolder: 'Bolder',
  lighter: 'Lighter',
  'recentre-home': 'Re-centre on the home',
  'recentre-face': 'Re-centre on the face',
};
const ACTION_LABELS: Record<string, string> = { 'rewrite-text': 'Rewrite', 'photo-adjust': 'Photo adjustment' };
const FAILED = new Set(['internal', 'unavailable', 'model_unavailable', 'aborted', 'unsupported', 'refused']);

/** "Shorter", "Translate · हिन्दी", "Typed change" — never the typed words, which are not stored. */
export function actionLabel(run: Pick<AssistantRunHistoryItem, 'variant' | 'requestKind' | 'actionId'>): string {
  if (run.variant?.startsWith('translate:')) return `Translate · ${run.variant.slice('translate:'.length)}`;
  if (run.variant && VARIANT_LABELS[run.variant]) return VARIANT_LABELS[run.variant];
  if (run.requestKind === 'message') return 'Typed change';
  return (run.actionId && ACTION_LABELS[run.actionId]) || 'Quick edit';
}

/** A preset can be run again; a typed change cannot (its words were never stored). */
export const canRepeat = (run: Pick<AssistantRunHistoryItem, 'variant'>) => Boolean(run.variant);

export function runState(run: Pick<AssistantRunHistoryItem, 'outcome' | 'decision'>): QuickEditState {
  if (run.outcome === 'running') return 'running';
  if (run.outcome === 'handover') return 'moved';
  if (FAILED.has(run.outcome)) return 'failed';
  if (run.decision === 'kept') return 'kept';
  if (run.decision === 'discarded') return 'discarded';
  return 'previewed';
}

export interface QuickEditSession { id: string; runs: AssistantRunHistoryItem[]; startedAt: number; endedAt: number }

/** Newest session first; runs inside a session newest first. Runs less than 10 minutes apart share a session. */
export function groupSessions(runs: AssistantRunHistoryItem[], gapMs = SESSION_GAP_MS): QuickEditSession[] {
  const sorted = [...runs].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const sessions: QuickEditSession[] = [];
  for (const run of sorted) {
    const at = Date.parse(run.createdAt);
    const current = sessions[sessions.length - 1];
    if (current && current.startedAt - at < gapMs) { current.runs.push(run); current.startedAt = at; continue; }
    sessions.push({ id: run.id, runs: [run], startedAt: at, endedAt: at });
  }
  return sessions;
}

const joinNames = (names: string[]) => {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
};

/** One edit: "Shorter · Headline". More: "Edited Headline and Listing photo". */
export function sessionSummary(session: QuickEditSession, nameOf: (elementId: string | null) => string): string {
  if (session.runs.length === 1) return `${actionLabel(session.runs[0])} · ${nameOf(session.runs[0].elementId)}`;
  const names: string[] = [];
  for (const run of [...session.runs].reverse()) {
    const name = nameOf(run.elementId);
    if (!names.includes(name)) names.push(name);
  }
  return `Edited ${joinNames(names)}`;
}

/** "Made 5 quick edits" plus the problems that must show without opening it. */
export function sessionCounts(session: QuickEditSession): { summary: string; problems: { text: string; tone: 'muted' | 'warn' }[] } {
  const states = session.runs.map(runState);
  const discarded = states.filter(state => state === 'discarded').length;
  const failed = session.runs.filter(run => runState(run) === 'failed');
  const credits = session.runs.filter(run => runState(run) !== 'failed').reduce((sum, run) => sum + (run.credits || 0), 0);
  const count = session.runs.length;
  const problems: { text: string; tone: 'muted' | 'warn' }[] = [];
  if (discarded) problems.push({ text: `${discarded} discarded`, tone: 'muted' });
  if (failed.length) problems.push({ text: `${failed.length} didn’t finish${failed.every(run => !run.credits) ? ' · nothing charged' : ''}`, tone: 'warn' });
  if (credits) problems.push({ text: `${credits} ${credits === 1 ? 'credit' : 'credits'} used`, tone: 'muted' });
  return { summary: `Made ${count} quick ${count === 1 ? 'edit' : 'edits'}`, problems };
}

/** "Today 10:42", "Yesterday 18:05", "28 Nov 10:42". */
export function sessionTime(at: number, now = Date.now()): string {
  const date = new Date(at);
  const time = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const day = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diff = Math.round((day(new Date(now)) - day(date)) / 86_400_000);
  if (diff === 0) return `Today ${time}`;
  if (diff === 1) return `Yesterday ${time}`;
  return `${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} ${time}`;
}

/** The Quick edit menu label that runs a preset again ("↻ Again"), or null for anything that cannot be repeated. */
export function menuOptionLabel(variant: string | null): string | null {
  if (!variant) return null;
  if (variant.startsWith('translate:')) return variant.slice('translate:'.length);
  if (variant === 'recentre-home' || variant === 'recentre-face') return 'Re-centre on the home';
  return VARIANT_LABELS[variant] ?? null;
}

/** Fired after a quick edit's decision is saved, so an open History refreshes. */
export const QUICK_EDIT_RECORDED_EVENT = 'v3:quick-edit-recorded';
