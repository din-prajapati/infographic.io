import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, MoreHorizontal, Sparkles } from 'lucide-react';
import type { CanvasElement, TextElement, ImageElement } from '../../../../../lib/canvasTypes';
import { brightenPatch, warmerPatch, focalPointToCrop } from '../../../../../lib/v3PhotoAdjust';
import { measureTextElementHeight } from '../../../../../lib/canvasExport';
import { fitTextToBox } from '../../../../../lib/v3FitText';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { clearElementPreview, previewElementPatch } from '../../../../../hooks/useV3ElementPreview';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { openAssistant } from '../../../../../hooks/useV3Assistant';
import { commitElementPatch } from '../../../../../lib/v3ElementEditing';
import { runIdOf, streamAssistantRun, ASSISTANT_MESSAGES, type AssistantPart } from '../assistantAdapter';
import { useFairUseState, notifyDailyLimit, notifyBurstLimit } from '../useFairUse';
import { assistantRunsApi } from '../../../../../lib/assistantApi';
import { QUICK_EDIT_RECORDED_EVENT } from '../quickEditHistory';
import type { AssistantRunDecision, QuickEditLocalVariant } from '@shared/assistant';
import { getAssistantContext } from '../assistantContext';
import { costLabelFor, creditsOf, isPaidAction } from '../assistantCost';
import { creditsLabel, designsWorth } from '@shared/credits';
import { notifyOutOfCredits, usePaidGate } from '../../../../../hooks/useAssistantQuota';
import { QUICK_EDIT_RUN_EVENT, type QuickEditRunDetail } from '../quickEditEvents';
import { QUICK_EDIT_MENUS, type QuickEditMenu, type QuickEditOption } from './menus';
import { isFitOption } from './menus/fit';
import { BOLDEST_NOTICE, LIGHTEST_NOTICE, nextFontWeight, styleDirectionOf } from './menus/style';
import { isPhotoOption, PHOTO_GUARD, PHOTO_ERROR, PHOTO_UPLOAD } from './menus/photo';
import { fitTopActions, topActions } from './aiActions';
import { PreviewBar, type PreviewBarProps, type PreviewBarState } from './PreviewBar';
import { askOnElement, canAsk, ASK_SHORTCUT_LABEL } from '../asks/askEntry';
import './v3-quick-edit.css';

export const QUICK_EDIT_ERROR = "Couldn't rewrite this — try again";
export const QUICK_EDIT_HANDOVER = 'That changes the whole design, so it is in the Assistant now. Press Enter to run it.';
export const OPEN_LISTING_EVENT = 'v3:open-listing';
const TALL_ELEMENT_PX = 200;
const TOAST_MS = 8000;
const REQUEST_TIMEOUT_MS = 35_000;
const MAX_SOURCE_CHARS = 5000;

interface Variant { name: string; content: string }
type QuickRequest = { kind: 'message'; text: string } | { kind: 'action'; actionId: QuickEditOption['action']['actionId']; args: Record<string, unknown> };

const newKey = () => `quick-${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;

/** Defensive read of the server's element-patches result: only `content` patches for this element. */
function readVariants(data: unknown, elementId: string): Variant[] {
  const list = (data as { variants?: unknown } | null)?.variants;
  if ((data as { kind?: unknown } | null)?.kind !== 'element-patches' || !Array.isArray(list)) return [];
  return list.flatMap((variant, index): Variant[] => {
    const patch = (variant as { patches?: { id?: unknown; patch?: { content?: unknown } }[] } | null)?.patches?.find(item => item?.id === elementId);
    const content = patch?.patch?.content;
    if (typeof content !== 'string' || !content.trim()) return [];
    const name = (variant as { name?: unknown }).name;
    return [{ name: typeof name === 'string' && name ? name : `Option ${index + 1}`, content }];
  });
}

function overflowsBox(element: CanvasElement, content: string): boolean {
  if (element.type !== 'text') return false;
  try { return measureTextElementHeight({ ...element, content }) > element.height; }
  catch { return false; }
}

function menusFor(element: CanvasElement): QuickEditMenu[] {
  if (element.type === 'text') return [...QUICK_EDIT_MENUS.text, ...QUICK_EDIT_MENUS.fit];
  if (element.type === 'image' && !element.icon) return QUICK_EDIT_MENUS.photo;
  return [];
}

// Fit to box and the Light adjustments run locally and never reach the Assistant, so they are always free.
// Costs appear only on paid options; a free option shows none.
const isLocalOption = (option: QuickEditOption) => isFitOption(option) || !!styleDirectionOf(option) || (isPhotoOption(option) && option.action.args.subject === undefined);
const optionCost = (option: QuickEditOption) => isLocalOption(option) || !isPaidAction(option.action.actionId) ? '' : costLabelFor(option.action.actionId);
/** US-EDIT-058: credits an option costs; a paid option asks once before it runs. */
const optionCredits = (option: QuickEditOption) => isLocalOption(option) ? 0 : creditsOf(option.action.actionId);

/**
 * US-PAY-129: the quote reads the credit balance only while it shows — "Uses 10 · 240 left", or "Out of credits ·
 * refills on <date>" with See plans. Free options never mount this, so they never wait on or are blocked by credits.
 */
const QuoteBar = React.forwardRef<HTMLDivElement, PreviewBarProps & { state: Extract<PreviewBarState, { kind: 'confirm' }> }>(function QuoteBar(props, ref) {
  const gate = usePaidGate(props.state.credits ?? 0);
  return <PreviewBar ref={ref} {...props} state={{ ...props.state, ...gate }} />;
});
/** The last option used per element kind, offered next to the Quick edit button (session memory only). */
const lastUsedByKind = new Map<string, string>();
const kindOf = (element: CanvasElement, linked: boolean) => element.type === 'text' ? (linked ? 'linked-text' : 'text') : 'photo';

/**
 * US-EDIT-056 (C2-1): `view="bar"` is the toolbar's ✦ AI mode (top actions, Again, describe box, ⋯ All AI actions);
 * `view="headless"` keeps Quick edit listening in Design mode, so panel chips, the export check and History's Again can
 * still run an action on the selected element. Either way the result shows with Keep / Discard.
 */
export function QuickEdit({ element, onOpenListing, view = 'headless', barWidth = 1000 }: {
  element: CanvasElement; onOpenListing?: () => void; view?: 'bar' | 'headless'; barWidth?: number;
}) {
  // AC1/AC4/AC5 (US-PAY-122): fair-use limit state — updated by notifyDailyLimit and useFairUse in the panel.
  const fairUse = useFairUseState();
  // US-PAY-122: a free AI option (not a browser preset, priced at 0 credits) is blocked while today's limit is reached.
  const limitBlocks = (option: QuickEditOption) => fairUse.dailyLimitReached && !isLocalOption(option) && optionCredits(option) === 0;
  const selectedIds = useCanvasStore(state => state.selectedElementIds);
  const detached = useV3ListingStore(state => !!state.snapshot.detached?.includes(element.id));
  // A detached element is free text again, whatever stale slot or binding it still carries.
  const linkedSlot = useV3ListingStore(state => detached ? '' : element.slot || state.snapshot.bindings?.[element.id]?.slot || '');
  const active = selectedIds.length === 1 && selectedIds[0] === element.id;
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** Set when the last run returned 429 daily_limit; cleared on reset. */
  const [dailyLimitHit, setDailyLimitHit] = useState(false);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [result, setResult] = useState<{ variants: Variant[]; index: number } | null>(null);
  const [fitResult, setFitResult] = useState<Partial<TextElement> | null>(null);
  const [styleResult, setStyleResult] = useState<Partial<TextElement> | null>(null);
  const [photoResult, setPhotoResult] = useState<{ patch: Partial<ImageElement>; title: string } | null>(null);
  const [photoRetry, setPhotoRetry] = useState<string | null>(null);
  const [quote, setQuote] = useState<QuickEditOption | null>(null);
  /** The paid option that last ran, so a 402 can put its quote back, now showing "Out of credits". */
  const lastPaid = useRef<QuickEditOption | null>(null);
  // US-EDIT-057: the action the floating bar names, how to run it again, and the typed text behind the open preview.
  const [runTitle, setRunTitle] = useState('Quick edit');
  const retry = useRef<(() => void) | null>(null);
  const submitted = useRef<string | null>(null);
  const [holding, setHolding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [lastUsed, setLastUsed] = useState<string | null>(() => lastUsedByKind.get(kindOf(element, false)) ?? null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const trigger = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const run = useRef<AbortController | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const holdingRef = useRef(false);

  // US-EDIT-055 AC7: what happens to the previewed result is recorded once — kept, or discarded when the preview is
  // reset or replaced. A server run is marked by id; a preset that ran in the browser is recorded as a local run.
  const decision = useRef<{ runId?: string; local?: QuickEditLocalVariant } | null>(null);
  const record = useCallback((outcome: AssistantRunDecision) => {
    const pending = decision.current;
    decision.current = null;
    if (!pending) return;
    const designId = getAssistantContext({ designId: new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '').get('designId') }).designId;
    const saved = pending.runId
      ? assistantRunsApi.decide(pending.runId, outcome)
      : pending.local && designId
        ? assistantRunsApi.recordLocal({ designId, elementId: element.id, variant: pending.local, decision: outcome, idempotencyKey: newKey() })
        : null;
    void saved?.then(() => window.dispatchEvent(new CustomEvent(QUICK_EDIT_RECORDED_EVENT)), () => { /* History is best effort. */ });
  }, [element.id]);

  const reset = useCallback(() => {
    record('discarded');
    run.current?.abort(); run.current = null;
    clearElementPreview(element.id);
    setOpen(false); setBusy(false); setError(false); setNotice(null); setDailyLimitHit(false); setMenuOpen(null); setResult(null); setFitResult(null); setStyleResult(null); setPhotoResult(null); setPhotoRetry(null); setQuote(null);
    submitted.current = null; holdingRef.current = false; setHolding(false);
  }, [element.id]);

  const resetRef = useRef(reset);
  resetRef.current = reset;
  useLayoutEffect(() => setHost(trigger.current?.closest<HTMLElement>('.v3-editor') ?? document.body), []);
  // US-EDIT-057 AC4 (board C2-2): clicking away keeps the open preview, as starting the next action does.
  useEffect(() => { if (!active) { commitRef.current(); resetRef.current(); } }, [active]);
  useEffect(() => { setLastUsed(lastUsedByKind.get(kindOf(element, !!linkedSlot)) ?? null); }, [element, linkedSlot]);
  // Selecting another element unmounts this Quick edit: an open preview is kept then (US-EDIT-057 AC4), a run is stopped.
  useEffect(() => () => { run.current?.abort(); commitRef.current(); clearElementPreview(element.id); }, [element.id]);
  // US-EDIT-056: options run from the toolbar or the ⋯ list, so focus is rarely inside the result box; Escape anywhere
  // (outside a text field or another dialog) still discards an unkept preview.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]:not([data-v3-quick-edit]), [role="menu"]')) return;
      event.preventDefault();
      resetRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(null), TOAST_MS); return () => clearTimeout(timer); }, [toast]);

  // US-EDIT-057: the bar sits just below the element; with no room below, above the element toolbar. Inside the canvas.
  useLayoutEffect(() => {
    if (!open || !host) return;
    const measure = () => {
      const node = Array.from(document.querySelectorAll<HTMLElement>('[data-element-id]')).find(item => item.dataset.elementId === element.id);
      const area = document.querySelector<HTMLElement>('[data-canvas-viewport]')?.getBoundingClientRect();
      const bounds = area && area.width > 0 ? area : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
      const rect = node?.getBoundingClientRect() ?? trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const height = boxRef.current?.getBoundingClientRect().height ?? 0;
      const width = boxRef.current?.getBoundingClientRect().width || 420;
      const toolbar = document.querySelector<HTMLElement>('.v3-element-toolbar[role="toolbar"]')?.getBoundingClientRect();
      const below = rect.bottom + 10;
      const above = Math.min(rect.top, toolbar && toolbar.height > 0 ? toolbar.top : rect.top) - 10 - height;
      const wanted = below + height <= bounds.bottom - 8 ? below : above;
      const top = Math.max(bounds.top + 8, Math.min(wanted, Math.min(bounds.bottom, window.innerHeight) - height - 8));
      const left = Math.max(bounds.left + 8, Math.min(rect.left + rect.width / 2 - width / 2, Math.min(bounds.right, window.innerWidth) - width - 8));
      setPlace(previous => previous && previous.top === top && previous.left === left ? previous : { left, top });
    };
    measure();
    window.addEventListener('resize', measure); window.addEventListener('scroll', measure, true);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [open, host, element.id, result, fitResult, styleResult, photoResult, error, notice, busy, linkedSlot, quote]);

  /** The change the open preview would make, or null when nothing is previewed. */
  const currentPatch = (): Partial<CanvasElement> | null =>
    photoResult?.patch ?? fitResult ?? styleResult ?? (result ? { content: result.variants[result.index].content } : null);
  /** US-EDIT-057 AC4: a preview is kept before the next action replaces it (and when the element is deselected). */
  const commitPending = () => {
    const patch = currentPatch();
    if (!patch) return;
    clearElementPreview(element.id);
    if (commitElementPatch(element.id, patch, { allowUnselected: true })) record('kept');
    setResult(null); setFitResult(null); setStyleResult(null); setPhotoResult(null);
  };
  const commitRef = useRef(commitPending);
  commitRef.current = commitPending;

  const settle = (parts: AssistantPart[], typed: string) => {
    const tool = parts.find((part): part is Extract<AssistantPart, { type: 'tool-call' }> => part.type === 'tool-call' && part.toolName === 'rewrite-text');
    const handover = parts.find((part): part is Extract<AssistantPart, { type: 'handover' }> => part.type === 'handover');
    const failure = parts.find(part => part.type === 'error');
    const message = parts.find((part): part is Extract<AssistantPart, { type: 'text' | 'question' }> => part.type === 'text' || part.type === 'question');
    // An error after variants wins: nothing is previewed and Keep is never offered.
    if (failure) {
      if (failure.type === 'error' && failure.code === 'daily_limit' && failure.resetsAt) {
        notifyDailyLimit(failure.resetsAt);
        setDailyLimitHit(true);
      } else if (failure.type === 'error' && failure.code === 'out_of_credits' && failure.resetsAt) {
        // US-PAY-129 AC3: the quote comes back blocked — "Out of credits · refills on <date> · See plans".
        notifyOutOfCredits(failure.resetsAt);
        if (lastPaid.current) setQuote(lastPaid.current); else setError(true);
      } else if (failure.type === 'error' && failure.code === 'burst_limit' && failure.retryAfterSeconds !== undefined) {
        notifyBurstLimit(failure.retryAfterSeconds);
        setNotice(ASSISTANT_MESSAGES.burstLimit);
      } else {
        setError(true);
      }
      return;
    }
    if (tool) {
      const found = readVariants(tool.result, element.id);
      if (found.length && previewElementPatch(element.id, { content: found[0].content })) {
        const runId = runIdOf(parts);
        decision.current = runId ? { runId } : null;
        setResult({ variants: found, index: 0 });
        return;
      }
      setError(true);
      return;
    }
    if (handover) {
      reset();
      openAssistant({ draft: handover.text || typed });
      setToast(QUICK_EDIT_HANDOVER);
      return;
    }
    if (message) setNotice(message.text);
  };

  const send = async (request: QuickRequest) => {
    if (element.type === 'text' && element.content.length > MAX_SOURCE_CHARS) {
      clearElementPreview(element.id);
      setError(false); setResult(null); setFitResult(null); setStyleResult(null); setMenuOpen(null);
      setNotice('Too long to rewrite here. Shorten the text to 5,000 characters or fewer first.');
      return;
    }
    commitPending();
    run.current?.abort();
    const controller = new AbortController();
    run.current = controller;
    clearElementPreview(element.id);
    setBusy(true); setError(false); setNotice(null); setResult(null); setFitResult(null); setStyleResult(null); setMenuOpen(null);
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, REQUEST_TIMEOUT_MS);
    const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
    const context = getAssistantContext({ designId: params.get('designId') });
    let last: AssistantPart[] = [];
    for await (const parts of streamAssistantRun({
      ...(context.designId ? { designId: context.designId } : {}),
      ...(context.propertyId ? { propertyId: context.propertyId } : {}),
      surface: 'quick-edit',
      request: request.kind === 'message' ? { ...request, ...(element.type === 'text' && !linkedSlot ? { sourceText: element.content.slice(0, 5000) } : {}) } : { kind: 'action', actionId: request.actionId, args: { targetId: element.id, ...(element.type === 'text' ? { sourceText: element.content.slice(0, 5000) } : {}), ...request.args } },
      selection: detached
        ? (context.selection ?? []).map(({ slot: _slot, ...item }) => item.id === element.id && element.type === 'text' ? { ...item, text: element.content.slice(0, 500) } : item)
        : context.selection ?? [],
      idempotencyKey: newKey(),
    }, { signal: controller.signal })) last = parts;
    clearTimeout(timer);
    if (controller.signal.aborted) {
      if (timedOut && run.current === controller) { run.current = null; setBusy(false); setError(true); }
      return;
    }
    run.current = null;
    setBusy(false);
    settle(last, request.kind === 'message' ? request.text : '');
  };

  const fit = () => {
    if (element.type !== 'text') return;
    setRunTitle('Fit to box');
    retry.current = () => fitRef.current();
    const content = result?.variants[result.index].content;
    // Fitting a previewed rewrite keeps that rewrite's run pending: keeping the fitted text keeps the rewrite too.
    // Any other open preview is kept first (US-EDIT-057 AC4), then the stored element is read fresh.
    const carried = content === undefined ? null : decision.current;
    if (!carried) commitPending();
    run.current?.abort(); run.current = null;
    clearElementPreview(element.id);
    setBusy(false); setError(false); setNotice(null); setResult(null); setFitResult(null); setStyleResult(null); setMenuOpen(null);
    const stored = (useCanvasStore.getState().elements.find(item => item.id === element.id) as TextElement | undefined) ?? element;
    const source = content === undefined ? stored : { ...stored, content };
    const fitted = fitTextToBox(source);
    if (fitted.status === 'error') { setNotice("Couldn't measure this text yet"); return; }
    if (fitted.status === 'already-fits') { setNotice('It already fits'); return; }
    const patch = { fontSize: fitted.fontSize, ...(content === undefined ? {} : { content }) };
    if (!previewElementPatch(element.id, patch)) { setNotice("Couldn't measure this text yet"); return; }
    decision.current = carried ?? { local: 'fit' };
    setFitResult(patch);
    if (fitted.status === 'too-long') setNotice('Still longer than the box at the smallest size');
  };

  const adjustPhoto = async (title: string) => {
    if (element.type !== 'image' || element.icon) return;
    setRunTitle(title);
    retry.current = () => void adjustPhotoRef.current(title);
    commitPending();
    run.current?.abort();
    const controller = new AbortController();
    run.current = controller;
    clearElementPreview(element.id);
    setBusy(false); setError(false); setNotice(null); setResult(null); setFitResult(null); setStyleResult(null); setPhotoResult(null); setMenuOpen(null); setPhotoRetry(null);
    // A preview kept just above changed the stored photo: build on that, not on this render's copy.
    const base = (useCanvasStore.getState().elements.find(item => item.id === element.id) as ImageElement | undefined) ?? element;
    const show = (patch: Partial<ImageElement>, pending: { runId?: string; local?: QuickEditLocalVariant } | null) => {
      if (!controller.signal.aborted && useCanvasStore.getState().elements.find(item => item.id === element.id) === base
        && previewElementPatch(element.id, patch)) { decision.current = pending; setPhotoResult({ patch, title }); }
    };
    if (title === 'Brighten' || title === 'Warmer tone') {
      show(title === 'Brighten' ? brightenPatch(base) : warmerPatch(base), { local: title === 'Brighten' ? 'brighten' : 'warmer-tone' });
      run.current = null;
      return;
    }
    let imageUrl: string | undefined;
    for (const source of [element.aiSourceUrl, element.src]) {
      try { const url = new URL(source ?? ''); if (url.protocol === 'https:' && !url.username && !url.password) { imageUrl = source; break; } }
      catch { /* Local sources stay in the browser. */ }
    }
    if (!imageUrl) { setNotice(PHOTO_UPLOAD); run.current = null; return; }
    setBusy(true);
    const timer = setTimeout(() => {
      controller.abort();
      if (run.current === controller) { run.current = null; setBusy(false); setNotice(PHOTO_ERROR); setPhotoRetry(title); }
    }, REQUEST_TIMEOUT_MS);
    try {
      // Measure the same original image that vision receives, in original-image pixels.
      const natural = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const image = new Image();
        const cleanup = () => { image.onload = null; image.onerror = null; controller.signal.removeEventListener('abort', abort); };
        const abort = () => { cleanup(); reject(new Error('Aborted')); };
        image.onload = () => { cleanup(); resolve({ width: image.naturalWidth, height: image.naturalHeight }); };
        image.onerror = () => { cleanup(); reject(new Error('Image unavailable')); };
        controller.signal.addEventListener('abort', abort, { once: true });
        image.src = imageUrl!;
      });
      if (controller.signal.aborted) return;
      const params = new URLSearchParams(window.location.search);
      const context = getAssistantContext({ designId: params.get('designId') });
      const subject = linkedSlot === 'agent.photo' ? 'face' : 'home';
      let last: AssistantPart[] = [];
      for await (const parts of streamAssistantRun({
        ...(context.designId ? { designId: context.designId } : {}),
        ...(context.propertyId ? { propertyId: context.propertyId } : {}),
        surface: 'quick-edit', request: { kind: 'action', actionId: 'photo-adjust', args: { elementId: element.id, subject, imageUrl } },
        selection: context.selection ?? [], idempotencyKey: newKey(),
      }, { signal: controller.signal })) last = parts;
      if (controller.signal.aborted) return;
      const tool = last.find(part => part.type === 'tool-call' && part.toolName === 'photo-adjust');
      const data = tool?.type === 'tool-call' ? tool.result as { kind?: unknown; focalPoint?: { x: number; y: number } } | null : null;
      const crop = data?.kind === 'photo-adjust' && data.focalPoint ? focalPointToCrop(data.focalPoint, natural, element) : null;
      if (last.some(part => part.type === 'error') || !crop) { setNotice(PHOTO_ERROR); setPhotoRetry(title); return; }
      const runId = runIdOf(last);
      show({ crop }, runId ? { runId } : null);
    } catch {
      if (!controller.signal.aborted) { setNotice(PHOTO_ERROR); setPhotoRetry(title); }
    } finally {
      clearTimeout(timer);
      if (run.current === controller) { run.current = null; setBusy(false); }
    }
  };

  /** US-EDIT-058 AC6: Bolder / Lighter preview the next weight step; the value is never touched. Free, in the browser. */
  const restyle = (direction: 'bolder' | 'lighter') => {
    if (element.type !== 'text') return;
    setRunTitle(direction === 'bolder' ? 'Bolder' : 'Lighter');
    retry.current = null;
    commitPending();
    run.current?.abort(); run.current = null;
    clearElementPreview(element.id);
    setBusy(false); setError(false); setNotice(null); setResult(null); setFitResult(null); setStyleResult(null); setMenuOpen(null);
    const stored = (useCanvasStore.getState().elements.find(item => item.id === element.id) as TextElement | undefined) ?? element;
    const weight = nextFontWeight(stored.fontWeight, direction);
    if (weight === null) { setNotice(direction === 'bolder' ? BOLDEST_NOTICE : LIGHTEST_NOTICE); return; }
    if (!previewElementPatch(element.id, { fontWeight: weight })) { setNotice("Couldn't change this text yet"); return; }
    decision.current = { local: direction };
    setStyleResult({ fontWeight: weight });
  };

  const fitRef = useRef(fit);
  fitRef.current = fit;
  const adjustPhotoRef = useRef(adjustPhoto);
  adjustPhotoRef.current = adjustPhoto;

  const submit = () => {
    const text = prompt.trim();
    if (!text || busy) return;
    // US-EDIT-057 AC3: "/ shorter ⏎ ⏎" — Enter again on the text that produced the preview keeps it.
    if (submitted.current === text && currentPatch()) { keep(); return; }
    submitted.current = text;
    // The describe box lives in the toolbar; its result, notice or error shows in the floating bar.
    setOpen(true);
    setRunTitle(text.length > 28 ? `${text.slice(0, 27)}…` : text);
    if (element.type === 'image') {
      if (element.icon) return;
      // Photo typing never reaches the general image/model router.
      if (/\b(add|remove|erase|delete|replace|stage|furnish|re-?angle)\b|\b(angle|perspective|viewpoint|furniture)\b/i.test(text)) {
        run.current?.abort(); run.current = null; clearElementPreview(element.id); setPhotoResult(null); setNotice(PHOTO_GUARD); return;
      }
      if (/\bbrighten\b/i.test(text)) void adjustPhoto('Brighten');
      else if (/\bwarm(?:er)?\b/i.test(text)) void adjustPhoto('Warmer tone');
      else if (/\b(re-?cent(?:re|er)|cent(?:re|er)|fram(?:e|ing))\b/i.test(text)) void adjustPhoto('Re-centre');
      else setNotice(PHOTO_GUARD);
      return;
    }
    retry.current = () => void send({ kind: 'message', text });
    void send({ kind: 'message', text });
  };
  const pickVariant = (index: number) => {
    if (!result) return;
    if (index < 0 || index >= result.variants.length) return;
    previewElementPatch(element.id, { content: result.variants[index].content });
    setResult({ ...result, index });
  };
  const keep = () => {
    const patch = currentPatch();
    if (!patch) return { kept: false };
    const kept = commitElementPatch(element.id, patch);
    if (kept) { record('kept'); reset(); }
    return { kept };
  };
  // US-EDIT-057 AC2, AC3, AC5: ← → flip options, Enter keeps, holding B shows the element before the change.
  // Never while typing in a field; Enter never steals a focused button's own activation.
  const hasPreview = !!(result || fitResult || styleResult || photoResult);
  const keysRef = useRef({ keep, pickVariant, patch: currentPatch, index: result?.index ?? 0 });
  keysRef.current = { keep, pickVariant, patch: currentPatch, index: result?.index ?? 0 };
  useEffect(() => {
    if (!hasPreview) return;
    // Fields, menus and controls that use the arrow keys themselves (the Design | AI switch, tabs, sliders) keep them.
    const typing = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      return !!target?.closest('input, textarea, select, [contenteditable="true"], [role="menu"], [role="dialog"]:not([data-v3-quick-edit]), [role="radiogroup"], [role="radio"], [role="tab"], [role="slider"], [role="spinbutton"], [role="combobox"], [role="listbox"]');
    };
    const onDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || typing(event)) return;
      const keys = keysRef.current;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); keys.pickVariant(keys.index + (event.key === 'ArrowLeft' ? -1 : 1)); return; }
      // Enter keeps, even with focus still on the chip that ran the action (it must not run it again); only the bar's
      // own buttons keep their Enter.
      if (event.key === 'Enter' && !(event.target instanceof Element && event.target.closest('[data-v3-quick-edit] button'))) { event.preventDefault(); keys.keep(); return; }
      if ((event.key === 'b' || event.key === 'B') && !event.repeat && !holdingRef.current) {
        event.preventDefault();
        holdingRef.current = true; setHolding(true);
        clearElementPreview(element.id);
      }
    };
    const onUp = (event: KeyboardEvent) => {
      if ((event.key !== 'b' && event.key !== 'B') || !holdingRef.current) return;
      holdingRef.current = false; setHolding(false);
      const patch = keysRef.current.patch();
      if (patch) previewElementPatch(element.id, patch);
    };
    // Capture phase: the editor's own window shortcuts (useV3EditorShortcuts) are registered first, so on a bubble
    // listener ← → nudged the element (and wiped the preview) whenever focus was on the page, e.g. after a menu pick.
    // Claiming the keys here first makes those shortcuts skip them (they ignore default-prevented events).
    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp);
    return () => { window.removeEventListener('keydown', onDown, true); window.removeEventListener('keyup', onUp); };
  }, [hasPreview, element.id]);

  const openListing = () => {
    reset();
    if (onOpenListing) onOpenListing();
    else window.dispatchEvent(new CustomEvent(OPEN_LISTING_EVENT));
  };

  const menus = element.type === 'image' ? menusFor(element) : linkedSlot ? (element.type === 'text' ? [...QUICK_EDIT_MENUS.fit, ...QUICK_EDIT_MENUS.style] : []) : menusFor(element);
  const credits = costLabelFor(element.type === 'image' ? 'photo-adjust' : 'rewrite-text');
  const runPaid = isPaidAction(element.type === 'image' ? 'photo-adjust' : 'rewrite-text');
  const allOptions = menus.flatMap(menu => menu.options);
  const optionLabel = (option: QuickEditOption) => isPhotoOption(option) && option.action.args.subject !== undefined && linkedSlot === 'agent.photo' ? 'Re-centre on the face' : option.label;
  /** Runs one option (from the menus, the "Again" button or a panel suggestion). */
  const runOption = (option: QuickEditOption, confirmed = false) => {
    // Every run previews on the canvas, with Keep and Discard in the floating bar.
    setOpen(true);
    setRunTitle(optionLabel(option));
    submitted.current = null;
    // US-EDIT-058 AC2: a paid option shows its quote first and runs only on Run. Opening the quote is the next action,
    // so an open preview is kept (US-EDIT-057 AC4).
    if (!confirmed && optionCredits(option) > 0) {
      commitPending();
      run.current?.abort(); run.current = null;
      setBusy(false); setError(false); setNotice(null); setMenuOpen(null);
      setQuote(option);
      return;
    }
    setQuote(null);
    lastPaid.current = optionCredits(option) > 0 ? option : null;
    const kind = kindOf(element, !!linkedSlot);
    lastUsedByKind.set(kind, option.label);
    setLastUsed(option.label);
    const direction = styleDirectionOf(option);
    if (direction) restyle(direction);
    else if (isPhotoOption(option)) void adjustPhoto(option.label);
    else if (isFitOption(option)) fit();
    else {
      retry.current = () => void send({ kind: 'action', actionId: option.action.actionId, args: option.action.args });
      void send({ kind: 'action', actionId: option.action.actionId, args: option.action.args });
    }
  };
  const optionByLabel = (label: string) => allOptions.find(option => option.label === label);
  // The Assistant panel's suggestion chips ask Quick edit to run an option on this element.
  const runRef = useRef<(label: string) => void>(() => {});
  runRef.current = (label: string) => { const option = optionByLabel(label); if (!option) return; setOpen(true); runOption(option); };
  useEffect(() => {
    const onRun = (event: Event) => {
      const detail = (event as CustomEvent<QuickEditRunDetail>).detail;
      if (active && detail?.elementId === element.id) runRef.current(detail.option);
    };
    window.addEventListener(QUICK_EDIT_RUN_EVENT, onRun);
    return () => window.removeEventListener(QUICK_EDIT_RUN_EVENT, onRun);
  }, [active, element.id]);
  const lastOption = lastUsed ? optionByLabel(lastUsed) : undefined;

  // US-EDIT-056 (C2-1): the AI bar's menus (Translate ▾ and ⋯ All AI actions) open below their button, inside the viewport.
  const [barMenu, setBarMenu] = useState<{ kind: 'all' | 'translate'; left: number; top: number } | null>(null);
  const allRef = useRef<HTMLButtonElement>(null);
  const translateRef = useRef<HTMLButtonElement>(null);
  const toggleMenu = (kind: 'all' | 'translate') => {
    if (barMenu?.kind === kind) { setBarMenu(null); return; }
    const rect = (kind === 'all' ? allRef : translateRef).current?.getBoundingClientRect();
    // ⋯ sits at the bar's end, so its menu ends at the button's right edge (as Design's More does); Translate ▾ starts at its left edge.
    const start = rect ? (kind === 'all' ? rect.right - 260 : rect.left) : 12;
    setBarMenu(rect ? { kind, left: Math.max(8, Math.min(start, window.innerWidth - 268)), top: rect.bottom + 6 } : { kind, left: 12, top: 60 });
  };
  const closeMenu = (focus = true) => {
    const kind = barMenu?.kind;
    setBarMenu(null);
    if (focus) (kind === 'translate' ? translateRef : allRef).current?.focus();
  };
  const languages = !linkedSlot && element.type === 'text' ? QUICK_EDIT_MENUS.text.find(menu => menu.label === 'Language')?.options ?? [] : [];
  const askInAssistant = () => {
    setBarMenu(null);
    reset();
    openAssistant({ draft: `Change the selected ${element.name?.trim() || (element.type === 'image' ? 'photo' : 'text')}: ` });
  };
  const pick = (option: QuickEditOption) => { setBarMenu(null); runOption(option); };
  const current = result?.variants[result.index];
  const overflows = element.type === 'text' && !linkedSlot && overflowsBox(element, element.content);
  const chips = fitTopActions(topActions({ type: element.type, icon: element.type === 'image' ? element.icon : undefined, linked: !!linkedSlot, overflows }), barWidth);

  const bar = view === 'bar' && <div className="v3-ai-bar" data-v3-ai-bar
    onKeyDown={event => {
      if (event.key !== 'Escape') return;
      // Esc closes an open menu, then an unkept preview; only then does the toolbar go back to Design.
      if (barMenu) { event.preventDefault(); event.stopPropagation(); closeMenu(); return; }
      if (open) { event.preventDefault(); event.stopPropagation(); reset(); }
    }}>
    {chips.map(chip => {
      // AC1 / AC5 (US-PAY-122): every free AI option is disabled at the daily limit — chips, Translate and both menus.
      if (chip.type === 'listing') return <button key="listing" type="button" className="v3-ai-link" onClick={openListing}>Change in Listing →</button>;
      if (chip.type === 'translate') return languages.length > 0 && <button key="translate" ref={translateRef} type="button" className="v3-ai-chip"
        aria-haspopup="menu" aria-expanded={barMenu?.kind === 'translate'} disabled={fairUse.dailyLimitReached} onClick={() => toggleMenu('translate')}>Translate<ChevronDown aria-hidden="true" /></button>;
      const option = optionByLabel(chip.label);
      // AC5 (US-PAY-122): local presets + paid options stay enabled in limit state; free server calls are disabled.
      const chipBlocked = !!(option && limitBlocks(option));
      return option && <button key={chip.label} type="button" className="v3-ai-chip" disabled={chipBlocked} onClick={() => runOption(option)}>
        {optionLabel(option)}{optionCost(option) && <span className="v3-cost" aria-hidden="true">{optionCost(option)}</span>}</button>;
    })}
    {lastOption && <button type="button" className="v3-ai-again" title="Repeat your last action on this element" disabled={limitBlocks(lastOption)} onClick={() => runOption(lastOption)}>↻ Again: {optionLabel(lastOption)}</button>}
    <form className="v3-ai-describe" onSubmit={event => { event.preventDefault(); submit(); }}>
      <input ref={input} type="text" data-v3-ai-describe aria-label="Describe a change"
        placeholder={fairUse.dailyLimitReached ? 'Free AI requests are back at midnight IST' : linkedSlot ? 'Describe how it should look…' : 'Describe a change…'}
        value={prompt} maxLength={500} disabled={busy || fairUse.dailyLimitReached} onChange={event => setPrompt(event.target.value)} />
      <kbd aria-hidden="true">/</kbd>
    </form>
    <button ref={allRef} type="button" className="v3-ai-all" aria-label="All AI actions" title="All AI actions" aria-haspopup="menu" aria-expanded={barMenu?.kind === 'all'}
      onClick={() => toggleMenu('all')}><MoreHorizontal aria-hidden="true" /></button>
  </div>;

  const menu = barMenu && host && createPortal(<div className="v3-ai-menu" role="menu" aria-label={barMenu.kind === 'all' ? 'All AI actions' : 'Translate'} style={{ left: barMenu.left, top: barMenu.top }}
    onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}
    onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeMenu(); return; }
      if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'));
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      event.preventDefault();
      items[(index + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length]?.focus();
    }}
    onBlur={event => {
      const next = event.relatedTarget as Node | null;
      if (!event.currentTarget.contains(next) && next !== allRef.current && next !== translateRef.current) closeMenu(false);
    }}>
    {barMenu.kind === 'translate'
      ? languages.map((option, index) => <button key={option.label} type="button" role="menuitem" autoFocus={index === 0} disabled={limitBlocks(option)} onClick={() => pick(option)}>{option.label}</button>)
      : <>
        {linkedSlot && element.type === 'image' && !element.icon && <p className="v3-ai-menu-note">{PHOTO_GUARD}</p>}
        {menus.map((group, groupIndex) => <div key={group.label} role="group" aria-label={group.label} className="v3-ai-menu-group">
          <span className="v3-ai-menu-heading" aria-hidden="true">{group.label}</span>
          {group.options.map((option, index) => <button key={option.label} type="button" role="menuitem" autoFocus={groupIndex === 0 && index === 0} disabled={busy || limitBlocks(option)}
            onClick={() => pick(option)}><span>{optionLabel(option)}</span>{optionCost(option) && <span className="v3-cost" aria-hidden="true">{optionCost(option)}</span>}</button>)}
        </div>)}
        {linkedSlot && element.type === 'text' && <div role="group" aria-label="Wording" className="v3-ai-menu-group">
          <span className="v3-ai-menu-heading" aria-hidden="true">Wording</span>
          <button type="button" role="menuitem" disabled aria-disabled="true" title="This text comes from your listing"><span>Rewrite · linked to Listing</span></button>
        </div>}
        <div role="separator" />
        {/* US-EDIT-061: free-form words for this one text, as a ✦ Ask beside it. */}
        {!linkedSlot && canAsk(element) && <button type="button" role="menuitem" onClick={() => { setBarMenu(null); reset(); askOnElement(element.id); }}>
          <span><span className="v3-ask-glyph" aria-hidden="true">✦</span> Ask about this text</span><kbd aria-hidden="true">{ASK_SHORTCUT_LABEL}</kbd></button>}
        <button type="button" role="menuitem" autoFocus={menus.length === 0} onClick={askInAssistant}><span>Whole design? Ask Assistant</span><span aria-hidden="true">→</span></button>
      </>}
  </div>, host);

  const quoteCredits = quote ? optionCredits(quote) : 0;
  const barState: PreviewBarState = quote ? { kind: 'confirm', cost: creditsLabel(quoteCredits), credits: quoteCredits, worth: designsWorth(quoteCredits),
      runLabel: optionLabel(quote), onRun: () => runOption(quote, true) }
    : busy ? { kind: 'running' }
    : error ? { kind: 'error', message: QUICK_EDIT_ERROR, onRetry: retry.current ?? undefined }
    : dailyLimitHit ? { kind: 'limit', message: ASSISTANT_MESSAGES.dailyLimit, subCopy: 'Bolder, Lighter, Fit to box and paid actions still work.' }
    : result && current ? { kind: 'result', index: result.index, count: result.variants.length,
      note: overflowsBox(element, current.content) ? <>Longer than the box · <button type="button" className="v3-preview-inline" onClick={fit}>Fit to box</button></> : undefined }
    : fitResult || styleResult || photoResult ? { kind: 'result', index: 0, count: 1, note: notice ?? undefined }
    : notice ? { kind: 'notice', message: notice, onRetry: photoRetry && notice === PHOTO_ERROR ? () => void adjustPhoto(photoRetry) : undefined }
    : { kind: 'running' };
  const barChanges = photoResult ? (photoResult.patch.crop ? { changed: 'framing', notTouched: 'photo content or box size' } : { changed: 'light', notTouched: 'photo content or framing' })
    : fitResult ? { changed: 'text size', notTouched: 'box size or wording' }
    : styleResult ? { changed: 'text weight', notTouched: 'the linked value, size or colour' }
    : result ? { changed: 'text', notTouched: 'font, colour or position' } : undefined;
  void holding;

  return <>
    <span ref={trigger} className="v3-quick-edit-anchor" hidden />
    {bar}
    {menu}
    {open && host && createPortal(barState.kind === 'confirm'
      ? <QuoteBar ref={boxRef} title={runTitle} state={barState} style={place ?? undefined}
        onPrevious={() => {}} onNext={() => {}} onKeep={() => {}} onDiscard={() => { reset(); input.current?.focus(); }} />
      : <PreviewBar ref={boxRef} title={runTitle} state={barState} changes={barChanges} style={place ?? undefined}
        onPrevious={() => result && pickVariant(result.index - 1)} onNext={() => result && pickVariant(result.index + 1)}
        onKeep={() => keep()} onDiscard={() => { reset(); input.current?.focus(); }} />, host)}
    {toast && host && createPortal(<p className="v3-quick-edit-toast" role="status">{toast}</p>, host)}
  </>;
}
