import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { REWRITE_TEXT_LANGUAGES } from '@shared/assistant';
import { creditsLabel, designsWorth } from '@shared/credits';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { clearElementPreview, previewElementPatch } from '../../../../../hooks/useV3ElementPreview';
import { commitElementPatch } from '../../../../../lib/v3ElementEditing';
import { useAssistantQuota } from '../../../../../hooks/useAssistantQuota';
import { useFairUseState } from '../useFairUse';
import { ASSISTANT_MESSAGES } from '../assistantAdapter';
import { PreviewBar } from '../quick-edit/PreviewBar';
import {
  changedOf, closeAsk, creditsOfMessage, errorOf, handoverOf, latestResult, optionsOf, previewPatchOf,
  removeAsk, setAskDraft, textOf, updateAsk, type Ask, type AskMessage, type AskRequest,
} from './askStore';
import { persistAsk } from './askSync';
import { isLinkedText, runAsk, stopAsk } from './askRunner';
import { continueAskInAssistant } from './askHandoff';

/**
 * US-EDIT-059 (board C2-5) — the small card beside an element while its Ask is open: the thread, chips, a reply box and
 * Keep / Discard. The latest result previews on the canvas; Esc closes the card and the Ask stays.
 */
export const ASK_REPLY_PLACEHOLDER = 'Reply to refine… "warmer", "try Hindi"';
const ago = (at: number, now = Date.now()) => {
  const minutes = Math.floor((now - at) / 60_000);
  return minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} h ago` : `${Math.floor(minutes / 1440)} d ago`;
};

export function AskCard({ ask }: { ask: Ask }) {
  // AC2/AC5/AC8 (US-PAY-122): fair-use limit state — Shorter and Translate disabled; Bolder stays; placeholder changes.
  const fairUse = useFairUseState();
  const element = useCanvasStore(state => state.elements.find(item => item.id === ask.elementId));
  const selected = useCanvasStore(state => state.selectedElementIds.length === 1 && state.selectedElementIds[0] === ask.elementId);
  const text = ask.draft;
  const setText = (value: string) => setAskDraft(ask.id, value);
  const [holding, setHolding] = useState(false);
  const [languages, setLanguages] = useState(false);
  const [handoffError, setHandoffError] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  // US-EDIT-060: move the Ask into the Assistant (no run, no charge). The card closes when the dock opens.
  const handOff = async (draft?: string) => {
    if (moving) return;
    setMoving(true); setHandoffError(null);
    const error = await continueAskInAssistant(ask.id, draft ? { draft } : {});
    setMoving(false); setHandoffError(error);
  };
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const name = element?.name?.trim() || 'text';
  const linked = isLinkedText(ask.elementId);
  const result = latestResult(ask);
  const patch = previewPatchOf(ask);
  const patchKey = patch ? JSON.stringify(patch) : '';
  const live = ask.status === 'open' || ask.status === 'draft';

  useEffect(() => { setHost(document.querySelector<HTMLElement>('.v3-editor') ?? document.body); }, []);
  useEffect(() => { if (live) input.current?.focus(); }, [ask.id, live]);
  // The latest result previews on the canvas while the card is open (held B shows the element before the change).
  useEffect(() => {
    if (!patch || !selected || holding) { clearElementPreview(ask.elementId); return; }
    previewElementPatch(ask.elementId, patch);
  }, [patchKey, selected, holding, ask.elementId]);
  useEffect(() => () => clearElementPreview(ask.elementId), [ask.elementId]);

  useLayoutEffect(() => {
    if (!host) return;
    const measure = () => {
      const node = Array.from(document.querySelectorAll<HTMLElement>('[data-element-id]')).find(item => item.dataset.elementId === ask.elementId);
      const rect = node?.getBoundingClientRect();
      const area = document.querySelector<HTMLElement>('[data-canvas-viewport]')?.getBoundingClientRect();
      const bounds = area && area.width > 0 ? area : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
      const width = card.current?.getBoundingClientRect().width || 340;
      const height = card.current?.getBoundingClientRect().height || 320;
      if (!rect) { setPlace(previous => previous ?? { left: bounds.left + 12, top: bounds.top + 12 }); return; }
      // Beside the element (right, else left); with no room on either side, below it (else above), never over it.
      const maxRight = Math.min(bounds.right, window.innerWidth) - 8;
      const maxBottom = Math.min(bounds.bottom, window.innerHeight) - 8;
      const clampTop = (value: number) => Math.max(bounds.top + 8, Math.min(value, maxBottom - height));
      let left: number, top: number;
      if (rect.right + 14 + width <= maxRight) { left = rect.right + 14; top = clampTop(rect.top); }
      else if (rect.left - 14 - width >= bounds.left + 8) { left = rect.left - 14 - width; top = clampTop(rect.top); }
      else {
        left = Math.max(bounds.left + 8, Math.min(rect.left, maxRight - width));
        top = rect.bottom + 12 + height <= maxBottom ? rect.bottom + 12 : clampTop(rect.top - 12 - height);
      }
      setPlace(previous => previous && previous.left === left && previous.top === top ? previous : { left, top });
    };
    measure();
    window.addEventListener('resize', measure); window.addEventListener('scroll', measure, true);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [host, ask.elementId, ask.messages.length, ask.pending, element?.x, element?.y, element?.width, element?.height]);

  const run = (request: AskRequest) => { setLanguages(false); void runAsk(ask.id, request); };
  const send = () => {
    const words = text.trim();
    if (!words || ask.running) return;
    setText('');
    run({ kind: 'message', text: words });
  };
  const keep = () => {
    if (!patch || !commitElementPatch(ask.elementId, patch, { allowUnselected: true })) return;
    updateAsk(ask.id, { status: 'kept' });
    void persistAsk(ask.id);
    setText('');
    closeAsk();
  };
  const discard = () => {
    stopAsk(ask.id);
    clearElementPreview(ask.elementId);
    setText('');
    if (ask.messages.length === 0) { removeAsk(ask.id); return; }
    updateAsk(ask.id, { status: 'discarded', running: false, pending: null });
    void persistAsk(ask.id);
    closeAsk();
  };
  const flip = (step: number) => {
    if (!result) return;
    const next = ask.index + step;
    if (next >= 0 && next < result.options.length) updateAsk(ask.id, { index: next });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const inField = event.target instanceof Element && !!event.target.closest('input, textarea');
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (languages) setLanguages(false); else closeAsk(); return; }
    if (inField || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); flip(event.key === 'ArrowLeft' ? -1 : 1); return; }
    if ((event.key === 'b' || event.key === 'B') && !event.repeat && patch) { event.preventDefault(); setHolding(true); }
  };
  const onKeyUp = (event: React.KeyboardEvent) => { if (event.key === 'b' || event.key === 'B') setHolding(false); };

  if (!host) return null;
  return createPortal(<div ref={card} className="v3-ask-card" role="dialog" aria-label={`Ask about ${name}`} data-v3-ask-card data-v3-quick-edit
    style={place ?? { visibility: 'hidden' }}
    onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onKeyDown={onKeyDown} onKeyUp={onKeyUp}>
    <header className="v3-ask-head">
      <span className="v3-ask-chip">@{name}</span>
      <span className="v3-ask-meta">text · {linked ? 'style only' : 'wording only'}</span>
      <span className="v3-ask-spacer" />
      {ask.messages.length > 0 && <button type="button" className="v3-ask-open" disabled={moving || ask.running} title="Continue this ask in the Assistant panel · nothing is run again" onClick={() => void handOff()}>Open in Assistant ↗</button>}
      {live && <button type="button" className="v3-ask-icon" aria-label="Keep" title="Keep (Enter)" disabled={!patch} onClick={keep}><Check aria-hidden="true" /></button>}
      <button type="button" className="v3-ask-icon" aria-label="Close ask" title="Close (Esc) · the ask stays" onClick={closeAsk}><X aria-hidden="true" /></button>
    </header>
    <ol className="v3-ask-thread" aria-label="Ask thread">
      {ask.messages.map(message => <AskThreadItem key={message.id} ask={ask} message={message} name={name} current={result?.message.id === message.id}
        holding={holding} onFlip={flip} onOnly={words => run({ kind: 'only', label: `Only the ${name}`, text: words })}
        onContinue={words => void handOff(words)} />)}
      {ask.running && <li className="v3-ask-row v3-ask-row--working" role="status">✦ Working…</li>}
    </ol>
    {handoffError && <p className="v3-ask-row v3-ask-row--error" role="alert">{handoffError}</p>}
    {ask.pending && <AskConfirm ask={ask} />}
    {live && !ask.pending && <>
      <div className="v3-ask-chips" role="group" aria-label="Refine">
        {/* AC5 (US-PAY-122): Shorter + Translate are free server calls — disabled at daily limit. Bolder is local, stays on. */}
        {!linked && <button type="button" disabled={ask.running || fairUse.dailyLimitReached} onClick={() => run({ kind: 'tone', label: 'Shorter', tone: 'shorter' })}>Shorter</button>}
        <button type="button" disabled={ask.running} onClick={() => run({ kind: 'style', label: 'Bolder', direction: 'bolder' })}>Bolder</button>
        {!linked && <span className="v3-ask-menu-anchor">
          <button type="button" aria-haspopup="menu" aria-expanded={languages} disabled={ask.running || fairUse.dailyLimitReached} onClick={() => setLanguages(value => !value)}>Translate<ChevronDown aria-hidden="true" /></button>
          {languages && <span role="menu" aria-label="Translate" className="v3-ask-menu">
            {REWRITE_TEXT_LANGUAGES.map((language, index) => <button key={language} type="button" role="menuitem" autoFocus={index === 0}
              onClick={() => run({ kind: 'tone', label: language, tone: `translate:${language}` })}>{language}</button>)}
          </span>}
        </span>}
      </div>
      <form className="v3-ask-reply" onSubmit={event => { event.preventDefault(); send(); }}>
        {/* AC8 (US-PAY-122): placeholder switches to limit message when daily cap reached. */}
        <input ref={input} type="text" aria-label="Reply to refine"
          placeholder={fairUse.dailyLimitReached ? 'Free AI replies are back at midnight IST' : ask.messages.length ? ASK_REPLY_PLACEHOLDER : 'Ask in your own words… "more premium, under 6 words"'}
          value={text} maxLength={1000} disabled={fairUse.dailyLimitReached}
          onChange={event => setText(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter' && !text.trim() && patch) { event.preventDefault(); keep(); } }} />
        <button type="submit" className="v3-ask-send" aria-label="Send" disabled={!text.trim() || ask.running || fairUse.dailyLimitReached}><ArrowUp aria-hidden="true" /></button>
      </form>
      <footer className="v3-ask-foot">
        <button type="button" className="v3-ask-keep" disabled={!patch} onClick={keep}>Keep <kbd aria-hidden="true">⏎</kbd></button>
        <button type="button" onClick={discard}>Discard</button>
        <span className="v3-ask-hintline">Esc closes · ask stays</span>
      </footer>
    </>}
    {ask.status === 'kept' && <p className="v3-ask-done" role="status">Kept · the change is on the design</p>}
  </div>, host);
}

function AskThreadItem({ ask, message, name, current, holding, onFlip, onOnly, onContinue }: {
  ask: Ask; message: AskMessage; name: string; current: boolean; holding: boolean; onFlip: (step: number) => void; onOnly: (words: string) => void;
  onContinue: (words: string) => void;
}) {
  if (message.role === 'user') return <li className="v3-ask-row v3-ask-row--you"><span className="v3-ask-who">You · {ago(message.createdAt)}</span><p>{textOf(message)}</p></li>;
  const handover = handoverOf(message);
  if (handover) {
    const index = ask.messages.indexOf(message);
    const words = handover.text || (index > 0 ? textOf(ask.messages[index - 1]) : '');
    return <li className="v3-ask-row v3-ask-row--beyond">
      <p>That changes more than the {name}. The Assistant can plan it across the design.</p>
      {ask.status === 'open' && words && <div className="v3-ask-actions">
        <button type="button" className="v3-ask-continue" disabled={ask.running} onClick={() => onContinue(words)}>Continue in Assistant ↗</button>
        <button type="button" disabled={ask.running} onClick={() => onOnly(words)}>Only the {name}</button>
      </div>}
    </li>;
  }
  const error = errorOf(message);
  if (error) return <li className="v3-ask-row v3-ask-row--error" role="alert">
    {error}
    {/* AC8 (US-PAY-122): sub-copy under the daily-limit message on the ask card thread. */}
    {error === ASSISTANT_MESSAGES.dailyLimit && <span className="v3-ask-sub-copy">Your ask is saved. Bolder still works, and you can edit the text yourself.</span>}
  </li>;
  const options = optionsOf(message, ask.elementId);
  if (options.length) {
    const index = current ? Math.min(ask.index, options.length - 1) : 0;
    const option = options[index];
    const credits = creditsOfMessage(message);
    const changed = changedOf(message);
    return <li className={`v3-ask-row v3-ask-row--result${current ? ' v3-ask-row--current' : ''}`}>
      <span className="v3-ask-who"><span aria-hidden="true">✦</span> Buildographic · changed {changed} only · {credits ? creditsLabel(credits) : 'free'}</span>
      <p className="v3-ask-option">{[typeof option.patch.content === 'string' ? `"${option.patch.content}"` : option.name, typeof option.patch.fontWeight === 'number' && changed === 'weight' ? `weight ${option.patch.fontWeight}` : ''].filter(Boolean).join(' · ')}</p>
      {current && ask.status === 'open' && <div className="v3-ask-options">
        {options.length > 1 && <>
          <button type="button" className="v3-ask-icon" aria-label="Previous option" title="Previous option (←)" disabled={index === 0} onClick={() => onFlip(-1)}><ChevronLeft aria-hidden="true" /></button>
          <span aria-live="polite">Option {index + 1} of {options.length}</span>
          <button type="button" className="v3-ask-icon" aria-label="Next option" title="Next option (→)" disabled={index === options.length - 1} onClick={() => onFlip(1)}><ChevronRight aria-hidden="true" /></button>
        </>}
        <span className="v3-ask-previewing">{holding ? 'Showing before' : 'Previewing on canvas'} · hold <kbd>B</kbd> for before</span>
      </div>}
    </li>;
  }
  return <li className="v3-ask-row"><span className="v3-ask-who"><span aria-hidden="true">✦</span> Buildographic</span><p>{textOf(message)}</p></li>;
}

/** US-EDIT-058's confirm for a paid request: cost only, Run or Cancel; See plans when the allowance is used up. */
function AskConfirm({ ask }: { ask: Ask }) {
  const quota = useAssistantQuota();
  const pending = ask.pending!;
  const blocked = !!quota && !quota.unlimited && !quota.stale && quota.remaining === 0;
  return <PreviewBar title={pending.label} style={{ position: 'static' }}
    state={{ kind: 'confirm', cost: creditsLabel(pending.credits), worth: designsWorth(pending.credits), runLabel: 'Run', blocked,
      onRun: () => void runAsk(ask.id, pending.request, { confirmed: true }) }}
    onPrevious={() => {}} onNext={() => {}} onKeep={() => {}} onDiscard={() => updateAsk(ask.id, { pending: null })} />;
}
