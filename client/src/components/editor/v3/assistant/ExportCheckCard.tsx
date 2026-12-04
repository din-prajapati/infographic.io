import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { useV3ListingStore, v3ListingActions } from '../../../../hooks/useV3ListingWorkflow';
import { captureCanvasData } from '../../../../lib/canvasState';
import { overflowingV3TextIds, reviewV3Export, type ExportFinding } from '../../../../lib/v3ExportReview';
import { QUICK_EDIT_RUN_EVENT, type QuickEditRunDetail } from './quickEditEvents';

/** Listing facts the agent fills in on the Listing panel. */
const LISTING_CODES = new Set(['invalid', 'headline', 'address', 'price', 'agent', 'contact', 'lifecycle', 'skipped']);
/** Facts the design already knows but has not applied yet: one Apply fixes all of them. */
const UPDATE_CODES = new Set(['pending', 'stale']);

export type ExportFixKind = 'open-listing' | 'apply-updates' | 'fit' | 'select';
export interface ExportFix { key: string; kind: ExportFixKind; message: string; action: string; elementId?: string }

/** Turns export findings into one row per thing to do. Out-of-date facts collapse into a single Apply row. */
export function exportFixes(findings: ExportFinding[]): ExportFix[] {
  const fixes: ExportFix[] = [];
  const updates = findings.filter(finding => UPDATE_CODES.has(finding.code));
  if (updates.length) {
    const stale = updates.filter(finding => finding.code === 'stale').length;
    fixes.push({ key: 'updates', kind: 'apply-updates', action: 'Apply',
      message: stale > 1 ? `${stale} linked fields are out of date` : stale === 1 ? '1 linked field is out of date' : 'Listing updates are not applied yet' });
  }
  findings.forEach((finding, index) => {
    if (UPDATE_CODES.has(finding.code)) return;
    const key = `${finding.code}-${finding.elementId ?? index}`;
    if (LISTING_CODES.has(finding.code)) fixes.push({ key, kind: 'open-listing', action: 'Open Listing', message: finding.message });
    else if (finding.code === 'overflow' && finding.elementId) fixes.push({ key, kind: 'fit', action: 'Fit to box', message: finding.message, elementId: finding.elementId });
    else if (finding.elementId) fixes.push({ key, kind: 'select', action: 'Show', message: finding.message, elementId: finding.elementId });
    else fixes.push({ key, kind: 'open-listing', action: 'Open Listing', message: finding.message });
  });
  return fixes;
}

/** Reads the same findings as Export review. Overflow needs the rendered canvas, so it is measured after paint. */
function useExportFindings(enabled = true): ExportFinding[] {
  const elements = useCanvasStore(state => state.elements);
  const width = useCanvasStore(state => state.canvasWidth);
  const height = useCanvasStore(state => state.canvasHeight);
  const listing = useV3ListingStore(state => state.snapshot);
  const [findings, setFindings] = useState<ExportFinding[]>([]);
  useEffect(() => {
    if (!enabled) { setFindings([]); return; }
    const frame = requestAnimationFrame(() => setFindings(reviewV3Export(captureCanvasData(), overflowingV3TextIds())));
    return () => cancelAnimationFrame(frame);
  }, [elements, width, height, listing, enabled]);
  return findings;
}

/** How many fixes the design needs before export (the "Fix N things" chip). */
export function useExportFixCount(enabled = true): number {
  return exportFixes(useExportFindings(enabled)).length;
}

function selectOnCanvas(id: string): boolean {
  const store = useCanvasStore.getState();
  if (!store.elements.some(element => element.id === id)) return false;
  store.selectElement(id);
  return true;
}

export function ExportCheckCard({ onOpenListing, defaultExpanded = false }: { onOpenListing: () => void; defaultExpanded?: boolean }) {
  const fixes = exportFixes(useExportFindings());
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [notice, setNotice] = useState('');
  if (fixes.length === 0) return null;
  const applyUpdates = () => {
    const result = v3ListingActions.applyToDesign();
    setNotice(result.ok ? 'Listing updates applied. Undo restores the previous design.' : result.error);
  };
  const run = (fix: ExportFix) => {
    setNotice('');
    if (fix.kind === 'apply-updates') return applyUpdates();
    if (fix.kind === 'open-listing') return onOpenListing();
    if (!fix.elementId || !selectOnCanvas(fix.elementId)) return;
    if (fix.kind === 'fit') {
      // Quick edit mounts with the selection toolbar; it shows the fitted text as a preview with Keep / Discard.
      const elementId = fix.elementId;
      requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(
        new CustomEvent<QuickEditRunDetail>(QUICK_EDIT_RUN_EVENT, { detail: { elementId, option: 'Fit to box' } }))));
    }
  };
  const canFixAll = fixes.some(fix => fix.kind === 'apply-updates');
  const title = `Fix ${fixes.length} ${fixes.length === 1 ? 'thing' : 'things'} before export`;
  // Collapsed, the card names the first two things; expanded, it lists every fix (mockup A).
  const summary = fixes.slice(0, 2).map(fix => fix.message.replace(/\.$/, '')).join(' · ') + (fixes.length > 2 ? ` · +${fixes.length - 2} more` : '');
  return <section className="v3-assistant-export-check" aria-label={title} data-expanded={expanded || undefined}>
    <div className="v3-assistant-export-head">
      <span className="v3-assistant-export-count" aria-hidden="true">{fixes.length}</span>
      <span className="v3-assistant-export-title"><strong>{title}</strong>{!expanded && <span className="v3-assistant-export-summary">{summary}</span>}</span>
      {canFixAll && <button type="button" className="v3-assistant-export-all" onClick={applyUpdates}
        title="Applies listing updates. Missing facts and long text still need you.">Fix all</button>}
      <button type="button" className="v3-assistant-export-toggle" aria-expanded={expanded} aria-label={expanded ? 'Hide fixes' : `Show all ${fixes.length}`}
        title={expanded ? 'Hide fixes' : 'Show fixes'} onClick={() => setExpanded(value => !value)}><ChevronDown aria-hidden="true" /></button>
    </div>
    {expanded && <ul>{fixes.map(fix => <li key={fix.key}>
      <span>{fix.message}</span>
      <button type="button" onClick={() => run(fix)}>{fix.action}</button>
    </li>)}</ul>}
    <p className="sr-only" aria-live="polite">{notice}</p>
    {notice && <p className="v3-assistant-export-notice" aria-hidden="true">{notice}</p>}
  </section>;
}
