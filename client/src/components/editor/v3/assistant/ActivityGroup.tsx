import React, { useId, useState } from 'react';
import { Check, ChevronDown, ChevronRight, CircleAlert, Loader2, Minus, X } from 'lucide-react';
import './v3-activity-group.css';

/**
 * US-EDIT-055 (board C2-7) — one folded activity group, shared by History's quick-edit sessions and, later, panel
 * runs, batch Asks, the export check and kits. A status line in plain words, a folded line that counts the steps and
 * always shows any problem, and rows that can be acted on. Groups with a problem open by default.
 */
export type ActivityStatus = 'done' | 'discarded' | 'failed' | 'skipped' | 'running' | 'waiting' | 'neutral';

export interface ActivityItem {
  id: string;
  status: ActivityStatus;
  label: React.ReactNode;
  /** Plain text for screen readers when `label` is markup. */
  labelText?: string;
  detail?: React.ReactNode;
  actions?: React.ReactNode;
}
export interface ActivityProblem { text: string; tone: 'muted' | 'warn' }

const STATUS_TEXT: Record<ActivityStatus, string> = {
  done: 'Done', discarded: 'Discarded', failed: 'Didn’t finish', skipped: 'Skipped', running: 'Running', waiting: 'Waiting', neutral: '',
};

function StatusIcon({ status }: { status: ActivityStatus }) {
  const Icon = status === 'done' ? Check : status === 'discarded' ? X : status === 'failed' ? CircleAlert
    : status === 'skipped' ? Minus : status === 'running' ? Loader2 : null;
  return <span className={`v3-activity-icon v3-activity-icon--${status}`} aria-hidden="true">{Icon ? <Icon /> : <span className="v3-activity-dot" />}</span>;
}

export function ActivityGroup({ title, time, summary, problems = [], items, defaultOpen, label, className }: {
  title: React.ReactNode;
  time?: string;
  /** The folded line: "Made 5 quick edits". */
  summary: string;
  problems?: ActivityProblem[];
  items: ActivityItem[];
  defaultOpen?: boolean;
  /** Accessible name of the group; defaults to the summary. */
  label?: string;
  className?: string;
}) {
  const hasProblem = problems.some(problem => problem.tone === 'warn') || items.some(item => item.status === 'failed' || item.status === 'skipped');
  const [open, setOpen] = useState(defaultOpen ?? hasProblem);
  const listId = useId();
  return <section className={`v3-activity${className ? ` ${className}` : ''}`} aria-label={label ?? summary}>
    <div className="v3-activity-head">
      <strong className="v3-activity-title">{title}</strong>
      {time && <span className="v3-activity-time">{time}</span>}
    </div>
    <button type="button" className="v3-activity-fold" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(value => !value)}>
      <span>{summary}</span>
      {problems.length > 0 && <span className="v3-activity-problems">({problems.map((problem, index) => <span key={problem.text}
        className={`v3-activity-problem v3-activity-problem--${problem.tone}`}>{index > 0 ? ' · ' : ''}{problem.text}</span>)})</span>}
      {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
    </button>
    {open && <ul className="v3-activity-list" id={listId}>
      {items.map(item => <li key={item.id} className={`v3-activity-row v3-activity-row--${item.status}`}>
        <StatusIcon status={item.status} />
        <span className="v3-activity-label">
          {STATUS_TEXT[item.status] && <span className="sr-only">{STATUS_TEXT[item.status]}: </span>}
          {item.label}
          {item.detail && <span className="v3-activity-detail">{item.detail}</span>}
        </span>
        {item.actions && <span className="v3-activity-actions">{item.actions}</span>}
      </li>)}
    </ul>}
  </section>;
}
