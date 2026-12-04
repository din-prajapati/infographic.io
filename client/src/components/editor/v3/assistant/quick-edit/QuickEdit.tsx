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
import { runIdOf, streamAssistantRun, type AssistantPart } from '../assistantAdapter';
import { assistantRunsApi } from '../../../../../lib/assistantApi';
import { QUICK_EDIT_RECORDED_EVENT } from '../quickEditHistory';
import type { AssistantRunDecision, QuickEditLocalVariant } from '@shared/assistant';
import { getAssistantContext } from '../assistantContext';
import { ResultCard } from '../ResultCard';
import { costLabelFor, isPaidAction } from '../assistantCost';
import { QUICK_EDIT_RUN_EVENT, type QuickEditRunDetail } from '../quickEditEvents';
import { QUICK_EDIT_MENUS, type QuickEditMenu, type QuickEditOption } from './menus';
import { isFitOption } from './menus/fit';
import { isPhotoOption, PHOTO_GUARD, PHOTO_ERROR, PHOTO_UPLOAD } from './menus/photo';
import { fitTopActions, topActions } from './aiActions';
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
const isLocalOption = (option: QuickEditOption) => isFitOption(option) || (isPhotoOption(option) && option.action.args.subject === undefined);
const optionCost = (option: QuickEditOption) => isLocalOption(option) || !isPaidAction(option.action.actionId) ? '' : costLabelFor(option.action.actionId);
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
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [result, setResult] = useState<{ variants: Variant[]; index: number } | null>(null);
  const [fitResult, setFitResult] = useState<Partial<TextElement> | null>(null);
  const [photoResult, setPhotoResult] = useState<{ patch: Partial<ImageElement>; title: string } | null>(null);
  const [photoRetry, setPhotoRetry] = useState<string | null>(null);
  const photoCards = useMemo(() => [{ name: photoResult?.title ?? 'Photo adjustment' }], [photoResult]);
  const [toast, setToast] = useState<string | null>(null);
  const [lastUsed, setLastUsed] = useState<string | null>(() => lastUsedByKind.get(kindOf(element, false)) ?? null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const trigger = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const run = useRef<AbortController | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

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
    setOpen(false); setBusy(false); setError(false); setNotice(null); setMenuOpen(null); setResult(null); setFitResult(null); setPhotoResult(null); setPhotoRetry(null);
  }, [element.id]);

  const resetRef = useRef(reset);
  resetRef.current = reset;
  useLayoutEffect(() => setHost(trigger.current?.closest<HTMLElement>('.v3-editor') ?? document.body), []);
  useEffect(() => { if (!active) reset(); }, [active, reset]);
  useEffect(() => { setLastUsed(lastUsedByKind.get(kindOf(element, !!linkedSlot)) ?? null); }, [element, linkedSlot]);
  useEffect(() => () => { run.current?.abort(); clearElementPreview(element.id); }, [element.id]);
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

  // Under the element (or the artboard when the element is tall); above it when there is no room; always inside the viewport.
  useLayoutEffect(() => {
    if (!open || !host) return;
    const measure = () => {
      const node = Array.from(document.querySelectorAll<HTMLElement>('[data-element-id]')).find(item => item.dataset.elementId === element.id);
      const artboard = document.querySelector<HTMLElement>('[data-canvas-container]');
      const rect = node?.getBoundingClientRect();
      const anchor = rect && rect.height <= TALL_ELEMENT_PX ? rect : artboard?.getBoundingClientRect() ?? rect ?? trigger.current?.getBoundingClientRect();
      if (!anchor) return;
      const height = boxRef.current?.getBoundingClientRect().height ?? 0;
      const width = boxRef.current?.getBoundingClientRect().width || 360;
      // Beside the element (right, then left) inside the canvas area, so the element, its live preview and the toolbar stay
      // visible; under or over it only when neither side has room.
      const area = document.querySelector<HTMLElement>('[data-canvas-viewport]')?.getBoundingClientRect();
      const minX = Math.max(12, area?.left ?? 12);
      const maxX = Math.min(window.innerWidth - 12, area?.right ?? window.innerWidth - 12);
      const sideTop = Math.max(8, Math.min(anchor.top, window.innerHeight - height - 8));
      let left: number; let top: number;
      if (anchor.right + 12 + width <= maxX) { left = anchor.right + 12; top = sideTop; }
      else if (anchor.left - 12 - width >= minX) { left = anchor.left - 12 - width; top = sideTop; }
      else {
        const below = anchor.bottom + 10;
        const wanted = below + height <= window.innerHeight - 8 ? below : anchor.top - 10 - height;
        top = Math.max(0, Math.min(wanted, window.innerHeight - height));
        left = Math.max(12, Math.min(anchor.left, window.innerWidth - width - 12));
      }
      setPlace(previous => previous && previous.top === top && previous.left === left ? previous : { left, top });
    };
    measure();
    window.addEventListener('resize', measure); window.addEventListener('scroll', measure, true);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [open, host, element.id, result, fitResult, photoResult, error, notice, linkedSlot]);

  const variants = result?.variants;
  // Each option shows its actual wording, so the choice can be read without trying every one on the canvas.
  const cards = useMemo(() => variants?.map(({ content }) => ({
    name: overflowsBox(element, content) ? `${content} · Longer than the box` : content,
  })) ?? [], [variants, element]);
  const fitCards = useMemo(() => [{ name: 'Fitted text' }], []);

  const settle = (parts: AssistantPart[], typed: string) => {
    const tool = parts.find((part): part is Extract<AssistantPart, { type: 'tool-call' }> => part.type === 'tool-call' && part.toolName === 'rewrite-text');
    const handover = parts.find((part): part is Extract<AssistantPart, { type: 'handover' }> => part.type === 'handover');
    const failure = parts.find(part => part.type === 'error');
    const message = parts.find((part): part is Extract<AssistantPart, { type: 'text' | 'question' }> => part.type === 'text' || part.type === 'question');
    // An error after variants wins: nothing is previewed and Keep is never offered.
    if (failure) { setError(true); return; }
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
      setError(false); setResult(null); setFitResult(null); setMenuOpen(null);
      setNotice('Too long to rewrite here. Shorten the text to 5,000 characters or fewer first.');
      return;
    }
    record('discarded');
    run.current?.abort();
    const controller = new AbortController();
    run.current = controller;
    clearElementPreview(element.id);
    setBusy(true); setError(false); setNotice(null); setResult(null); setFitResult(null); setMenuOpen(null);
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
    const content = result?.variants[result.index].content;
    const source = content === undefined ? element : { ...element, content };
    run.current?.abort(); run.current = null;
    clearElementPreview(element.id);
    setBusy(false); setError(false); setNotice(null); setResult(null); setFitResult(null); setMenuOpen(null);
    // Fitting a previewed rewrite keeps that rewrite's run pending: keeping the fitted text keeps the rewrite too.
    const carried = content === undefined ? null : decision.current;
    if (!carried) record('discarded');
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
    record('discarded');
    run.current?.abort();
    const controller = new AbortController();
    run.current = controller;
    clearElementPreview(element.id);
    setBusy(false); setError(false); setNotice(null); setResult(null); setFitResult(null); setPhotoResult(null); setMenuOpen(null); setPhotoRetry(null);
    const show = (patch: Partial<ImageElement>, pending: { runId?: string; local?: QuickEditLocalVariant } | null) => {
      if (!controller.signal.aborted && useCanvasStore.getState().elements.find(item => item.id === element.id) === element
        && previewElementPatch(element.id, patch)) { decision.current = pending; setPhotoResult({ patch, title }); }
    };
    if (title === 'Brighten' || title === 'Warmer tone') {
      show(title === 'Brighten' ? brightenPatch(element) : warmerPatch(element), { local: title === 'Brighten' ? 'brighten' : 'warmer-tone' });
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

  const submit = () => {
    const text = prompt.trim();
    if (!text || busy) return;
    // The describe box lives in the toolbar; its result, notice or error shows in the result box.
    setOpen(true);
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
    void send({ kind: 'message', text });
  };
  const pickVariant = (index: number) => {
    if (!result) return;
    previewElementPatch(element.id, { content: result.variants[index].content });
    setResult({ ...result, index });
  };
  const keep = () => {
    const patch = photoResult?.patch ?? fitResult ?? (result ? { content: result.variants[result.index].content } : null);
    if (!patch) return { kept: false };
    const kept = commitElementPatch(element.id, patch);
    if (kept) { record('kept'); reset(); }
    return { kept };
  };
  const openListing = () => {
    reset();
    if (onOpenListing) onOpenListing();
    else window.dispatchEvent(new CustomEvent(OPEN_LISTING_EVENT));
  };

  const menus = element.type === 'image' ? menusFor(element) : linkedSlot ? (element.type === 'text' ? QUICK_EDIT_MENUS.fit : []) : menusFor(element);
  const credits = costLabelFor(element.type === 'image' ? 'photo-adjust' : 'rewrite-text');
  const runPaid = isPaidAction(element.type === 'image' ? 'photo-adjust' : 'rewrite-text');
  const allOptions = menus.flatMap(menu => menu.options);
  const optionLabel = (option: QuickEditOption) => isPhotoOption(option) && option.action.args.subject !== undefined && linkedSlot === 'agent.photo' ? 'Re-centre on the face' : option.label;
  /** Runs one option (from the menus, the "Again" button or a panel suggestion). */
  const runOption = (option: QuickEditOption) => {
    // Every run shows its result in the Quick edit box, where Keep and Discard live.
    setOpen(true);
    const kind = kindOf(element, !!linkedSlot);
    lastUsedByKind.set(kind, option.label);
    setLastUsed(option.label);
    if (isPhotoOption(option)) void adjustPhoto(option.label);
    else if (isFitOption(option)) fit();
    else void send({ kind: 'action', actionId: option.action.actionId, args: option.action.args });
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
    setBarMenu(rect ? { kind, left: Math.max(8, Math.min(rect.left, window.innerWidth - 268)), top: rect.bottom + 6 } : { kind, left: 12, top: 60 });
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
      if (chip.type === 'listing') return <button key="listing" type="button" className="v3-ai-link" onClick={openListing}>Change in Listing →</button>;
      if (chip.type === 'translate') return languages.length > 0 && <button key="translate" ref={translateRef} type="button" className="v3-ai-chip"
        aria-haspopup="menu" aria-expanded={barMenu?.kind === 'translate'} onClick={() => toggleMenu('translate')}>Translate<ChevronDown aria-hidden="true" /></button>;
      const option = optionByLabel(chip.label);
      return option && <button key={chip.label} type="button" className="v3-ai-chip" onClick={() => runOption(option)}>
        {optionLabel(option)}{optionCost(option) && <span className="v3-cost" aria-hidden="true">{optionCost(option)}</span>}</button>;
    })}
    {lastOption && <button type="button" className="v3-ai-again" title="Repeat your last action on this element" onClick={() => runOption(lastOption)}>↻ Again: {optionLabel(lastOption)}</button>}
    <form className="v3-ai-describe" onSubmit={event => { event.preventDefault(); submit(); }}>
      <input ref={input} type="text" data-v3-ai-describe aria-label="Describe a change" placeholder={linkedSlot ? 'Describe how it should look…' : 'Describe a change…'}
        value={prompt} maxLength={500} disabled={busy} onChange={event => setPrompt(event.target.value)} />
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
      ? languages.map((option, index) => <button key={option.label} type="button" role="menuitem" autoFocus={index === 0} onClick={() => pick(option)}>{option.label}</button>)
      : <>
        {linkedSlot && element.type === 'image' && !element.icon && <p className="v3-ai-menu-note">{PHOTO_GUARD}</p>}
        {menus.map((group, groupIndex) => <div key={group.label} role="group" aria-label={group.label} className="v3-ai-menu-group">
          <span className="v3-ai-menu-heading" aria-hidden="true">{group.label}</span>
          {group.options.map((option, index) => <button key={option.label} type="button" role="menuitem" autoFocus={groupIndex === 0 && index === 0} disabled={busy}
            onClick={() => pick(option)}><span>{optionLabel(option)}</span>{optionCost(option) && <span className="v3-cost" aria-hidden="true">{optionCost(option)}</span>}</button>)}
        </div>)}
        {linkedSlot && element.type === 'text' && <div role="group" aria-label="Wording" className="v3-ai-menu-group">
          <span className="v3-ai-menu-heading" aria-hidden="true">Wording</span>
          <button type="button" role="menuitem" disabled aria-disabled="true" title="This text comes from your listing"><span>Rewrite · linked to Listing</span></button>
        </div>}
        <div role="separator" />
        <button type="button" role="menuitem" autoFocus={menus.length === 0} onClick={askInAssistant}><span>Whole design? Ask Assistant</span><span aria-hidden="true">→</span></button>
      </>}
  </div>, host);

  return <>
    <span ref={trigger} className="v3-quick-edit-anchor" hidden />
    {bar}
    {menu}
    {open && host && createPortal(
      <div ref={boxRef} className="v3-quick-edit" data-v3-quick-edit role="dialog" aria-label="Quick edit" style={place ?? undefined}
        onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}
        onKeyDown={event => {
          if (event.key !== 'Escape') return;
          event.preventDefault(); event.stopPropagation();
          reset(); input.current?.focus();
        }}>
        <div className="v3-quick-edit-head"><Sparkles aria-hidden="true" /><span>Quick edit · {element.name?.trim() || (element.type === 'text' ? 'Text' : 'Photo')}</span></div>
        {busy && <p className="v3-quick-edit-notice" role="status">Working…</p>}
        {error && <p className="v3-quick-edit-error" role="alert">{QUICK_EDIT_ERROR}</p>}
        {notice && <p className="v3-quick-edit-notice" role="status">{notice}</p>}
        {photoRetry && notice === PHOTO_ERROR && !busy && <button type="button" onClick={() => void adjustPhoto(photoRetry)}>Try again</button>}
        {photoResult && <ResultCard title={photoResult.title} variants={photoCards} activeIndex={0} changed={[photoResult.patch.crop ? 'Framing' : 'Light']} notTouched={['Photo content', 'Box size']}
          costLabel="Free" steps={[]} stale={false} onPick={() => {}} onKeep={keep} onDiscard={reset} onRetry={() => void adjustPhoto(photoResult.title)} />}
        {result && current && <>
          {overflowsBox(element, current.content) && <p className="v3-quick-edit-note">Longer than the box. Next: <button type="button" onClick={fit}>Fit to box</button></p>}
          <ResultCard title="Rewrite options" variants={cards} activeIndex={result.index} changed={['Text']} notTouched={['Everything else']}
            costLabel={credits} steps={[]} stale={false} onPick={pickVariant} onKeep={keep} onDiscard={reset} onRetry={reset} />
        </>}
        {fitResult && <ResultCard title="Fit to box" variants={fitCards} activeIndex={0} changed={['Text size']} notTouched={['Box size', 'Everything else']}
          costLabel="Free" steps={[]} stale={false} onPick={() => {}} onKeep={keep} onDiscard={reset} onRetry={fit} />}
      </div>, host)}
    {toast && host && createPortal(<p className="v3-quick-edit-toast" role="status">{toast}</p>, host)}
  </>;
}
