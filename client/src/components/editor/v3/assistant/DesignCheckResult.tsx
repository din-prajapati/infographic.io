import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, Download } from 'lucide-react';
import {
  DESIGN_CHECK_FACT_LABELS, DESIGN_CHECK_FIX_LABELS,
  type DesignCheckProblem, type DesignCheckResultData,
} from '@shared/assistant';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { v3ListingActions } from '../../../../hooks/useV3ListingWorkflow';
import { QUICK_EDIT_RUN_EVENT, type QuickEditRunDetail } from './quickEditEvents';
import { openExportReview, useDesignCheck } from './designCheck';
import './v3-design-check.css';

/**
 * US-EDIT-081 — the answer to "Check before you send": what matched, the numbered problems (facts and placeholders
 * first, then layout) with the same numbers on the canvas, what was looked at, and one button per fix that reuses an
 * existing editor action. Handled fixes count up to "ready to export".
 */
export type CheckPanel = 'Agent' | 'Brand' | 'Uploads' | 'Listing';
export interface DesignCheckHandlers {
  openPanel: (panel: CheckPanel) => void;
  /** Shorter headline: the existing rewrite action on that element (a paid action fills the composer first). */
  shorterHeadline: (elementId: string) => void;
}

const joinWords = (words: string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export function matchedLine(data: DesignCheckResultData): string | null {
  if (!data.matched.length) return null;
  const words = data.matched.map(fact => DESIGN_CHECK_FACT_LABELS[fact]);
  return `${capital(joinWords(words))} ${words.length === 1 ? 'matches' : 'match'} your listing.`;
}

/** A small change to one element; the canvas history keeps it, so Undo is the editor's own undo. */
function changeElement(id: string, patch: Record<string, unknown>): boolean {
  const store = useCanvasStore.getState();
  if (!store.elements.some(element => element.id === id)) return false;
  store.updateElement(id, patch as never);
  return true;
}
function priceStandOut(problem: DesignCheckProblem): boolean {
  const store = useCanvasStore.getState();
  const price = store.elements.find(element => element.id === problem.elementId);
  if (!price || price.type !== 'text') return false;
  const headline = store.elements.reduce((max, element) => element.id !== price.id && element.type === 'text' && element.visible ? Math.max(max, element.fontSize) : max, 0);
  return changeElement(price.id, { fontSize: Math.max(price.fontSize, Math.ceil(headline * 0.6)), fontWeight: 700 });
}
function useListingValue(problem: DesignCheckProblem): boolean {
  const element = useCanvasStore.getState().elements.find(item => item.id === problem.elementId);
  if (!element || element.type !== 'text' || !problem.found || !problem.listingValue || !element.content.includes(problem.found)) return false;
  return changeElement(element.id, { content: element.content.replace(problem.found, problem.listingValue) });
}

type Outcome = { ok: true; undo?: boolean } | { ok: false; message: string };
export function runFix(problem: DesignCheckProblem, handlers: DesignCheckHandlers): Outcome {
  const select = () => { if (problem.elementId) useCanvasStore.getState().selectElement(problem.elementId); };
  switch (problem.fix) {
    case 'apply-listing': {
      const result = v3ListingActions.applyToDesign();
      return result.ok ? { ok: true } : { ok: false, message: result.error ?? 'Listing updates could not be applied.' };
    }
    case 'use-listing-value':
      return useListingValue(problem) ? { ok: true, undo: true } : { ok: false, message: 'That text has changed. Edit it on the canvas.' };
    case 'price-stand-out':
      return priceStandOut(problem) ? { ok: true, undo: true } : { ok: false, message: 'The price is no longer on the design.' };
    case 'fit-to-box':
      if (!problem.elementId) return { ok: false, message: 'That text is no longer on the design.' };
      select();
      window.dispatchEvent(new CustomEvent<QuickEditRunDetail>(QUICK_EDIT_RUN_EVENT, { detail: { elementId: problem.elementId, option: 'Fit to box' } }));
      return { ok: true };
    case 'shorter-headline':
      if (!problem.elementId) return { ok: false, message: 'The headline is no longer on the design.' };
      select();
      handlers.shorterHeadline(problem.elementId);
      return { ok: true };
    case 'open-agent': select(); handlers.openPanel('Agent'); return { ok: true };
    case 'open-brand': select(); handlers.openPanel('Brand'); return { ok: true };
    case 'open-uploads': select(); handlers.openPanel('Uploads'); return { ok: true };
    case 'open-listing': select(); handlers.openPanel('Listing'); return { ok: true };
    case 'show': select(); return { ok: true };
  }
}

export function DesignCheckResult({ data, messageId, latest, handlers }: {
  data: DesignCheckResultData; messageId: string | null; latest: boolean; handlers: DesignCheckHandlers;
}) {
  const shownId = useDesignCheck(state => state.messageId);
  const handled = useDesignCheck(state => state.handled);
  const [notice, setNotice] = useState<{ n: number; text: string; undo?: boolean } | null>(null);
  const key = messageId ?? 'check';
  // Only the latest check puts its numbers on the canvas.
  useEffect(() => {
    if (!latest) return;
    useDesignCheck.getState().show(key, data.problems.filter(problem => problem.elementId).map(problem => ({ n: problem.n, elementId: problem.elementId! })), !data.problems.length);
  }, [latest, key]);
  const live = shownId === key;
  const done = live ? handled : [];
  const total = data.problems.length;
  const matched = matchedLine(data);
  const fix = (problem: DesignCheckProblem) => {
    const outcome = runFix(problem, handlers);
    if (!outcome.ok) { setNotice({ n: problem.n, text: outcome.message }); return; }
    if (live) useDesignCheck.getState().handle(problem.n);
    setNotice(outcome.undo ? { n: problem.n, text: 'Changed on the design.', undo: true } : null);
  };
  const undo = () => { useCanvasStore.getState().undo(); setNotice(null); };
  const remaining = data.problems.filter(problem => !done.includes(problem.n));
  return <div className="v3-check" data-check-message={key}>
    {matched && <p className="v3-check-matched"><Check aria-hidden="true" />{matched}</p>}
    {total === 0
      ? <p className="v3-check-clean">Nothing to fix. Your design is ready to export.</p>
      : <ol className="v3-check-problems" aria-label="Problems">
        {data.problems.map(problem => <li key={problem.n} data-code={problem.code} data-group={problem.group} data-handled={done.includes(problem.n) || undefined}>
          <span className="v3-check-number" aria-hidden="true">{done.includes(problem.n) ? <Check /> : problem.n}</span>
          <span className="v3-check-text"><strong>{problem.title}</strong><span>{problem.text}</span></span>
        </li>)}
      </ol>}
    {data.found > total && <p className="v3-check-more">{`${data.found - total} more ${data.found - total === 1 ? 'thing' : 'things'} to look at after these.`}</p>}
    <details className="v3-check-looked">
      <summary>What I looked at<ChevronDown aria-hidden="true" /></summary>
      <ul>
        <li>{data.looked.listing}</li>
        <li>{data.looked.design}</li>
        <li>{data.looked.checks}</li>
        {data.looked.notUsed && <li>{data.looked.notUsed}</li>}
      </ul>
    </details>
    {total > 0 && <>
      {done.length > 0 && <p className="v3-check-progress" role="status">{`${done.length} of ${total} suggestions handled`}</p>}
      {remaining.length > 0 && <div className="v3-assistant-chips v3-check-fixes">
        {remaining.map(problem => <button type="button" key={problem.n} onClick={() => fix(problem)}>{`${problem.n} · ${DESIGN_CHECK_FIX_LABELS[problem.fix]}`}</button>)}
      </div>}
      {notice && <p className="v3-check-notice" role="status">{notice.text}{notice.undo && <button type="button" onClick={undo}>Undo</button>}</p>}
    </>}
    {(total === 0 || remaining.length === 0)
      ? <div className="v3-check-ready">
        {total > 0 && <p>All set. Your design is ready to export.</p>}
        <button type="button" className="v3-check-export" onClick={openExportReview}><Download aria-hidden="true" />Review &amp; export</button>
      </div>
      : <button type="button" className="v3-check-anyway" onClick={openExportReview}>Review &amp; export anyway</button>}
  </div>;
}
