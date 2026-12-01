import React, { useId, useRef, useState } from 'react';
import './v3-assistant-result.css';

export interface ResultCardProps {
  title: string;
  variants: { name: string; thumbnail?: string }[];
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
  onKeep: () => void | Promise<unknown>;
  onDiscard: () => void;
  onRetry: () => void;
}

export function ResultCard({ title, variants, activeIndex, changed, notTouched, assumed, costLabel,
  steps, stale, error, skipped = [], applying = false, onPick, onKeep, onDiscard, onRetry }: ResultCardProps) {
  const [accepted, setAccepted] = useState(false);
  const accepting = useRef(false);
  const statusId = useId();
  const failed = !!error || variants.length === 0 || !variants[activeIndex];
  const disabled = accepted || applying;
  const keep = () => {
    if (accepting.current || disabled || stale || failed) return;
    accepting.current = true;
    setAccepted(true);
    void onKeep();
  };
  return <section className="v3-result-card" aria-label={title} aria-describedby={statusId}
    onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onDiscard(); } }}>
    <h3>{title}</h3>
    <p id={statusId} aria-live="polite" aria-atomic="true" className={failed || stale ? 'v3-result-warning' : 'v3-result-status'}>
      {failed ? "Couldn't apply this result" : stale ? 'The design changed. Try again to use the latest design.' : 'Result ready. Preview · not kept yet'}
    </p>
    {!failed && <>
      <div className="v3-result-options" role="group" aria-label="Result options">
        {variants.map((variant, index) => <button key={index} type="button" aria-pressed={index === activeIndex}
          disabled={disabled || stale} onClick={() => onPick(index)}>
          {variant.thumbnail ? <img src={variant.thumbnail} alt="" /> : <span className="v3-result-thumbnail" aria-hidden="true" />}
          <span>{variant.name}</span>
        </button>)}
      </div>
      <div className="v3-result-changes"><span>Changed</span>{changed.map((item, index) => <span className="v3-result-chip" key={index}>{item}</span>)}</div>
      <p>Not touched: {notTouched.join(', ')}</p>
      {assumed && <p>I assumed {assumed}</p>}
      {costLabel && <p>{costLabel}</p>}
      <details><summary>How I did it · {steps.length} steps</summary><ol>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol></details>
    </>}
    {skipped.length > 0 && <p className="v3-result-warning">Not applied: {skipped.join(', ')}</p>}
    <div className="v3-result-actions"><button type="button" onClick={onDiscard}>Discard</button>
      {!failed && (stale ? <button type="button" onClick={onRetry}>Try again</button>
        : <button type="button" className="v3-result-keep" disabled={disabled} aria-busy={disabled} onClick={keep}>Keep</button>)}
    </div>
  </section>;
}
