import React, { useEffect, useId, useRef, useState } from 'react';
import './v3-assistant-result.css';

export interface ResultCardProps {
  title: string;
  variants: { name: string; thumbnail?: string; changed?: string[] }[];
  activeIndex: number;
  changed: string[];
  notTouched: string[];
  assumed?: string;
  costLabel?: string;
  steps: string[];
  stale: boolean;
  error?: string | null;
  skipped?: string[];
  applying?: boolean;
  onPick: (index: number) => void;
  /** Resolve or return `{kept:false}` (or reject) to make Keep available again. */
  onKeep: () => unknown;
  onDiscard: () => void;
  onRetry: () => void;
  /** Brings the previewed design into view on the canvas. */
  onLocate?: () => void;
  /** Receives this card's own Keep, so the canvas pill keeps through the same guard. */
  keepRef?: React.MutableRefObject<(() => void) | null>;
  /** One line under the changes, e.g. "Skill: Open house · v1 · Free". */
  meta?: string;
}

export function ResultCard({ title, variants, activeIndex, changed, notTouched, assumed, costLabel,
  steps, stale, error, skipped = [], applying = false, onPick, onKeep, onDiscard, onRetry, onLocate, keepRef, meta }: ResultCardProps) {
  const [accepted, setAccepted] = useState(false);
  // The preview closes after Keep and its index goes back to 0, so the card remembers which option was kept.
  const [keptIndex, setKeptIndex] = useState(0);
  const accepting = useRef(false);
  const attempt = useRef(0);
  const [result, setResult] = useState({ title, variants });
  const [announcement, setAnnouncement] = useState('');
  const [resultToken, setResultToken] = useState(0);
  if (result.title !== title || result.variants !== variants) {
    // A new result is a new decision: Keep is available again (AC13).
    attempt.current++;
    accepting.current = false;
    setResult({ title, variants });
    setAccepted(false);
    // Empty the live region, then refill it after commit, so a replacement result is announced again (AC12).
    setAnnouncement('');
    setResultToken(token => token + 1);
  }
  const statusId = useId();
  const failed = !!error || variants.length === 0 || !variants[activeIndex];
  const disabled = accepted || applying;
  const message = failed ? "Couldn't apply this result" : stale ? 'Design changed: you edited the design while I was working, so this result is out of date.' : `Result ready: ${title}. Preview · not kept yet`;
  // The live region mounts empty and receives its text afterwards, so screen readers announce it (AC12).
  useEffect(() => { setAnnouncement(message); }, [message, resultToken]);
  const keep = () => {
    if (accepting.current || disabled || stale || failed) return;
    accepting.current = true;
    setAccepted(true);
    setKeptIndex(activeIndex);
    const current = ++attempt.current;
    const release = () => { if (attempt.current !== current) return; accepting.current = false; setAccepted(false); };
    const settle = (value: unknown) => { if (value && typeof value === 'object' && (value as { kept?: unknown }).kept === false) release(); };
    let outcome: unknown;
    try { outcome = onKeep(); } catch { release(); return; }
    if (outcome && typeof (outcome as PromiseLike<unknown>).then === 'function') (outcome as PromiseLike<unknown>).then(settle, release);
    else settle(outcome);
  };
  if (keepRef) keepRef.current = keep;
  return <section className="v3-result-card" aria-label={title} aria-describedby={statusId}
    onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onDiscard(); } }}>
    <div className="v3-result-head"><h3>{title}</h3>{stale && !failed && <span className="v3-result-badge v3-result-stale">Design changed</span>}{!failed && !stale && (accepted && !applying
      ? <span className="v3-result-badge v3-result-kept">Kept</span>
      : !accepted && <span className="v3-result-badge v3-result-previewing">Previewing</span>)}</div>
    <p id={statusId} aria-live="polite" aria-atomic="true" className={failed || stale ? 'v3-result-warning' : 'v3-result-status sr-only'}>{announcement}</p>
    {!failed && <>
      <div className="v3-result-options" role="group" aria-label="Result options">
        {variants.map((variant, index) => <button key={index} type="button" aria-pressed={index === (accepted ? keptIndex : activeIndex)}
          disabled={disabled || stale} onClick={() => onPick(index)}>
          {variant.thumbnail && <img src={variant.thumbnail} alt="" />}
          <span>{variant.name}</span>
        </button>)}
      </div>
      {/* US-EDIT-086 AC1: each option can say what it changes; the card's list is the fallback. */}
      {(variants[activeIndex]?.changed ?? changed).length > 0 && <p className="v3-result-line"><strong>Changed:</strong> {(variants[activeIndex]?.changed ?? changed).join(', ')}</p>}
      {notTouched.length > 0 && <p className="v3-result-line">Not touched: {notTouched.join(', ')}</p>}
      {/* US-EDIT-086 AC2: the reason is its own plain sentence. */}
      {assumed && <p className="v3-result-reason">{assumed}</p>}
      {meta ? <p className="v3-result-meta">{meta}</p> : costLabel && costLabel !== 'Free' && <p className="v3-result-cost">{costLabel}</p>}
      {steps.length > 0 && <details><summary>How I did it · {steps.length} steps</summary><ol>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol></details>}
    </>}
    {skipped.length > 0 && <p className="v3-result-warning">Not applied: {skipped.join(', ')}</p>}
    <div className="v3-result-actions">
      {!failed && (stale ? <button type="button" className="v3-result-keep" onClick={onRetry}>Try again on the latest design</button>
        : <button type="button" className="v3-result-keep" disabled={disabled} aria-busy={disabled} onClick={keep}>Keep</button>)}
      <button type="button" onClick={onDiscard}>Discard</button>
      {onLocate && !failed && <button type="button" className="v3-result-locate" onClick={onLocate}>Locate on canvas</button>}
    </div>
  </section>;
}
