import React, { forwardRef, useId } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'wouter';

/**
 * US-EDIT-057 (board C2-2) — the floating bar that sits next to an element while an AI result previews on the canvas.
 * Running: "Action · Working…" + Cancel. Result: "Action · Option i of n", ‹ ›, Keep ⏎, Discard Esc, "Hold B for
 * before". Error and notice: the message + Try again / Dismiss. It never shows a list: options flip on the canvas.
 * US-EDIT-058 (board C2-3): a paid action first shows its quote — "Uses N credits", an optional detail and designs'
 * worth, Run + Cancel — and runs only on Run.
 * US-PAY-129: with a known balance the quote reads "Uses 10 · 240 left"; when the balance can't cover it (or after a 402)
 * Run is replaced by "Out of credits · refills on <date> · See plans".
 */
export type PreviewBarState =
  | { kind: 'running' }
  | { kind: 'result'; index: number; count: number; note?: React.ReactNode }
  | { kind: 'error'; message: string; onRetry?: () => void }
  | { kind: 'notice'; message: string; onRetry?: () => void }
  /** AC1 (US-PAY-122): daily limit reached — warn-coloured message + sub-copy, Dismiss only. */
  | { kind: 'limit'; message: string; subCopy: string }
  | { kind: 'confirm'; cost: string; detail?: string; worth?: string | null; runLabel: string; onRun: () => void; blocked?: boolean;
      /** Credits left after this action, when the balance is known. */
      balanceAfter?: number; credits?: number; blockedLabel?: string };

export interface PreviewBarProps {
  title: string;
  state: PreviewBarState;
  /** What the result changes and leaves alone, for the tooltip and screen readers. */
  changes?: { changed: string; notTouched: string };
  style?: React.CSSProperties;
  onPrevious: () => void;
  onNext: () => void;
  onKeep: () => void;
  onDiscard: () => void;
}

export const PreviewBar = forwardRef<HTMLDivElement, PreviewBarProps>(function PreviewBar(
  { title, state, changes, style, onPrevious, onNext, onKeep, onDiscard }, ref,
) {
  const describedBy = useId();
  const description = changes ? `Changes ${changes.changed} · not ${changes.notTouched}` : undefined;
  const result = state.kind === 'result' ? state : null;
  return <div ref={ref} className={`v3-preview-bar v3-preview-bar--${state.kind}`} data-v3-quick-edit role="toolbar" aria-label={`Preview of ${title}`}
    aria-describedby={description ? describedBy : undefined} title={description} style={style}
    onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}
    // Esc in the bar discards (or cancels) here; it must not reach the toolbar, which would leave AI mode instead.
    onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onDiscard(); } }}>
    <span className="v3-preview-dot" aria-hidden="true" />
    <strong className="v3-preview-title">{title}</strong>
    {state.kind === 'running' && <span className="v3-preview-meta" role="status">Working…</span>}
    {state.kind === 'confirm' && <>
      <span className="v3-preview-cost">{state.balanceAfter !== undefined && state.credits !== undefined && !state.blocked
        ? `Uses ${state.credits} · ${state.balanceAfter} left` : `Uses ${state.cost}`}</span>
      {state.detail && <span className="v3-preview-meta">{state.detail}</span>}
      {state.worth && <span className="v3-preview-meta">{state.worth}</span>}
    </>}
    {result && result.count > 1 && <>
      <span className="v3-preview-meta" aria-live="polite">Option {result.index + 1} of {result.count}</span>
      <button type="button" className="v3-preview-nav" aria-label="Previous option" title="Previous option (←)" onClick={onPrevious}><ChevronLeft aria-hidden="true" /></button>
      <button type="button" className="v3-preview-nav" aria-label="Next option" title="Next option (→)" onClick={onNext}><ChevronRight aria-hidden="true" /></button>
    </>}
    {result?.note && <span className="v3-preview-note">{result.note}</span>}
    {(state.kind === 'error' || state.kind === 'notice') && <span className={`v3-preview-message${state.kind === 'error' ? ' v3-preview-message--error' : ''}`} role={state.kind === 'error' ? 'alert' : 'status'}>{state.message}</span>}
    {state.kind === 'limit' && <><span className="v3-preview-message v3-preview-message--limit" role="status">{state.message}</span><span className="v3-preview-sub-copy">{state.subCopy}</span></>}
    <span className="v3-preview-divider" aria-hidden="true" />
    {result && <button type="button" className="v3-preview-keep" aria-label="Keep" title="Keep (Enter)" onClick={onKeep}>Keep <kbd aria-hidden="true">⏎</kbd></button>}
    {state.kind === 'confirm' && (state.blocked
      ? <Link href="/pricing" className="v3-preview-plans">{state.blockedLabel ?? 'Out of credits'} · See plans</Link>
      // Focus lands on Run, so Enter runs it; Esc (above) cancels.
      : <button type="button" className="v3-preview-keep" autoFocus title={`${state.runLabel} (Enter) · nothing is charged if it fails`} onClick={state.onRun}>{state.runLabel} <kbd aria-hidden="true">⏎</kbd></button>)}
    {(state.kind === 'error' || state.kind === 'notice') && state.onRetry && <button type="button" className="v3-preview-secondary" onClick={state.onRetry}>Try again</button>}
    <button type="button" className="v3-preview-secondary" aria-label={result ? 'Discard' : state.kind === 'running' || state.kind === 'confirm' ? 'Cancel' : 'Dismiss'}
      title={result ? 'Discard (Esc)' : state.kind === 'running' || state.kind === 'confirm' ? 'Cancel (Esc)' : 'Dismiss'} onClick={onDiscard}>
      {result ? <>Discard <kbd aria-hidden="true">Esc</kbd></> : state.kind === 'running' || state.kind === 'confirm' ? <>Cancel <kbd aria-hidden="true">Esc</kbd></> : 'Dismiss'}
    </button>
    {result && <span className="v3-preview-hint" aria-hidden="true">Hold <kbd>B</kbd> for before</span>}
    {description && <span id={describedBy} hidden>{description}</span>}
  </div>;
});
