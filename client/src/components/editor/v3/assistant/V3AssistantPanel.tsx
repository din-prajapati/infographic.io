import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  AssistantRuntimeProvider, ComposerPrimitive, MessagePrimitive, ThreadPrimitive, useLocalRuntime,
  type AssistantRuntime, type DataMessagePartProps, type ExportedMessageRepository, type ToolCallMessagePartProps,
} from '@assistant-ui/react';
import { ArrowUp, ChevronDown, ChevronUp, History, House, PanelRightClose, Plus, Sparkles, Square } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'wouter';
import type { AssistantActionId } from '@shared/assistant';
import { costLabelFor, detectTypedCost, isPaidAction } from './assistantCost';
import { invalidateAssistantQuota, useAssistantQuota } from '../../../../hooks/useAssistantQuota';
import { createAssistantAdapter, toChatModelAdapter, type AssistantPart, type AssistantRunConfigCustom } from './assistantAdapter';
import { getAssistantContext } from './assistantContext';
import { AssistantText } from './AssistantText';
import { ResultCard } from './ResultCard';
import { resolveResult, unavailableResult, type ResolvedResult } from './resolvers';
import { closeAssistant, getConversationThread, newConversation, saveConversationThread, selectConversation, setAssistantDesign, setAssistantDraft, startConversation, useV3Assistant } from '../../../../hooks/useV3Assistant';
import {
  clearDesignPreviewOnUnmount, discardPreview, pickVariant, startPreview, syncPreviewDesignId, useV3DesignPreview,
} from '../../../../hooks/useV3DesignPreview';
import { useV3ListingStore } from '../../../../hooks/useV3ListingWorkflow';
import { keepCandidate } from '../../../../lib/v3AssistantApply';
import './v3-assistant.css';

export interface V3AssistantPanelProps {
  designId?: string | null;
  propertyId?: string | null;
  listingName?: string;
  photoCount: number;
  emptyCanvas: boolean;
  onPickTemplate: () => void;
}

const openHouseAnswer = (args: Record<string, unknown>) => ({ role: 'user' as const, runConfig: { custom: { actionId: 'make-version', args: { kind: 'open-house', ...args } } } });
// Which action produced a question: the event's own source, else the pill/chip whose run it answers (never its wording).
type StarterOrigin = { actionId: AssistantActionId; userCount: number } | null;
const StarterOriginContext = React.createContext<React.MutableRefObject<StarterOrigin>>({ current: null });
type ThreadMessage = { role: string; content: readonly { type: string; name?: string; data?: unknown; text?: string }[] };
function questionSource(messages: readonly ThreadMessage[], index: number, origin: StarterOrigin): string | undefined {
  const question = messages[index]?.content.find(part => part.type === 'data' && part.name === 'question');
  if (!question) return undefined;
  const own = (question.data as { actionId?: string } | undefined)?.actionId;
  if (own) return own;
  const before = messages.slice(0, index).filter(message => message.role === 'user').length;
  return origin && origin.userCount === before ? origin.actionId : undefined;
}
const VERSIONS = ['Open house', 'Sold', 'Price improved'] as const;
// Errors after which the user's request text goes back into the composer (AC6: request kept, draft kept on network loss).
const KEEP_REQUEST = new Set(['unavailable', 'network', 'ended_early', 'http', 'model_unavailable', 'internal']);

type Starter = { label: string; actionId: AssistantActionId; args?: Record<string, unknown> };

const userText = (message: { content: readonly { type: string; text?: string }[] } | undefined) =>
  (message?.content ?? []).filter(part => part.type === 'text').map(part => part.text ?? '').join('\n').trim();

function useThreadState(runtime: AssistantRuntime) {
  return useSyncExternalStore(callback => runtime.thread.subscribe(callback), () => runtime.thread.getState());
}

function StepsPart({ data }: DataMessagePartProps<Extract<AssistantPart, { type: 'steps' }>>) {
  return <ol className="v3-assistant-steps" aria-label="Steps">{(data.steps as string[]).map((step: string, index: number) => <li key={index}><AssistantText text={step} /></li>)}</ol>;
}
function TextNotice({ data }: DataMessagePartProps<{ text: string }>) {
  return <p className="v3-assistant-reply"><AssistantText text={data.text} /></p>;
}
function ErrorPart({ data }: DataMessagePartProps<Extract<AssistantPart, { type: 'error' }>>) {
  return <p className="v3-assistant-error" data-code={data.code}><AssistantText text={data.message} /></p>;
}

function QuestionPart({ data }: DataMessagePartProps<{ text: string; options?: string[] }>) {
  const runtime = useRuntime();
  const thread = useThreadState(runtime);
  const last = thread.messages[thread.messages.length - 1];
  const messageId = React.useContext(MessageIdContext);
  const origin = React.useContext(StarterOriginContext);
  const askingTime = questionSource(thread.messages, thread.messages.findIndex(message => message.id === messageId), origin.current) === 'make-version';
  // The open-house answer is an action request, not a chat message to be re-routed.
  const reply = (text: string, args?: Record<string, unknown>) => runtime.thread.append(askingTime && args
    ? { ...openHouseAnswer(args), content: [{ type: 'text', text }] }
    : { role: 'user', content: [{ type: 'text', text }] });
  // Only the latest message's question is answerable; earlier (even identical) questions show no chips.
  const open = last?.role === 'assistant' && last.id === messageId;
  return <div className="v3-assistant-question">
    <p><AssistantText text={data.text} /></p>
    {open && !thread.isRunning && <div className="v3-assistant-chips">
      {(data.options ?? []).map((option: string, index: number) => <button type="button" key={index} onClick={() => reply(option, { time: option })}><AssistantText text={option} /></button>)}
      <button type="button" onClick={() => reply('Skip this question', { skip: true })}>Skip</button>
    </div>}
  </div>;
}

// A paid result starts a charged generation: one resolution per run, reused when its card remounts (History, panel remount).
type ResultRun = { value: ResolvedResult | Promise<ResolvedResult>; step: string; listeners: Set<(step: string) => void> };
const paidRuns = new Map<string, ResultRun>();
function startRun(toolName: string, data: unknown): ResultRun {
  const run: ResultRun = { value: unavailableResult(), step: '', listeners: new Set() };
  run.value = resolveResult(toolName, data, step => { run.step = step; run.listeners.forEach(listener => listener(step)); });
  return run;
}

function ResultPart({ toolName, toolCallId, result }: ToolCallMessagePartProps) {
  // Stream snapshots can recreate an equal JSON result. Resolve that payload only once per part.
  const resultKey = JSON.stringify(result) ?? 'null';
  const [resolution, setResolution] = useState<{ toolName: string; resultKey: string; value: ResolvedResult | null } | null>(null);
  const current = resolution?.toolName === toolName && resolution.resultKey === resultKey ? resolution : null;
  const resolved = current?.value;
  const preview = useV3DesignPreview();
  const runtime = useRuntime();
  const actions = React.useContext(ResultActionsContext);
  const queryClient = useQueryClient();
  const refuseQuota = React.useContext(QuotaRefusedContext);
  const [keepNotice, setKeepNotice] = useState<string | null>(null);
  const [step, setStep] = useState('');
  useEffect(() => { setKeepNotice(null); }, [toolName, resultKey]);
  useEffect(() => {
    let cancelled = false;
    const accept = (value: ResolvedResult) => {
      if (cancelled) return;
      setResolution({ toolName, resultKey, value });
      if (value.status === 'ready') startPreview(value.candidates);
      // A paid result may finish after the stream ended; refresh the allowance once it has settled.
      if (value.status === 'notice' && value.actions.some(action => action.action === 'see-plans')) refuseQuota(true);
      if (isPaidAction(toolName as AssistantActionId)) void invalidateAssistantQuota(queryClient).catch(() => {});
    };
    const runKey = `${toolName}:${toolCallId}:${resultKey}`;
    const paid = isPaidAction(toolName as AssistantActionId);
    let run = paid ? paidRuns.get(runKey) : undefined;
    if (!run) { run = startRun(toolName, JSON.parse(resultKey)); if (paid) paidRuns.set(runKey, run); }
    setStep(run.step);
    run.listeners.add(setStep);
    const owned = run;
    const value = run.value;
    if (value instanceof Promise) {
      setResolution({ toolName, resultKey, value: null });
      void value.then(accept);
    } else accept(value);
    return () => { cancelled = true; owned.listeners.delete(setStep); };
  }, [toolName, toolCallId, resultKey]);
  const retry = () => {
    discardPreview();
    const thread = runtime.thread.getState();
    const lastUser = [...thread.messages].reverse().find(message => message.role === 'user');
    if (lastUser) runtime.thread.append({ role: 'user', content: [{ type: 'text', text: userText(lastUser) }] });
  };
  // AC1 (US-EDIT-051): the server streams its own steps; while a generation is followed client-side, say what is happening.
  const pendingLabel = toolName === 'generate-background' ? 'Making 3 backdrops… this takes about 20 seconds' : 'Loading result…';
  // The latest generation step replaces the static sentence once one arrives.
  if (!resolved) return current ? <p className="v3-assistant-reply" role="status">{step ? <AssistantText text={step} /> : pendingLabel}</p> : null;
  if (resolved.status === 'unavailable') return <p className="v3-assistant-error"><AssistantText text={resolved.message} /></p>;
  if (resolved.status === 'notice') return <div className="v3-assistant-question">
    <p><AssistantText text={resolved.message} /></p>
    <div className="v3-assistant-chips">{resolved.actions.map(action => <button type="button" key={action.action}
      onClick={() => actions[action.action]()}>{action.label}</button>)}</div>
  </div>;
  return <>
    <ResultCard title={resolved.title} variants={resolved.variants} activeIndex={preview.variantIndex}
    changed={resolved.changed} notTouched={resolved.notTouched} assumed={resolved.assumed} costLabel={resolved.costLabel}
    steps={[]} stale={preview.stale} error={preview.error} skipped={preview.skipped}
    onPick={pickVariant} onKeep={() => {
      const outcome = (resolved.commit ?? resolved.onKeep ?? keepCandidate)();
      setKeepNotice((outcome as { message?: string }).message ?? null);
      return outcome;
    }} onDiscard={discardPreview}
    onRetry={retry} />
    {keepNotice && <div className="v3-assistant-error" role="alert"><p>{keepNotice}</p>{resolved.status === 'ready' && <button type="button" onClick={retry}>Try again</button>}</div>}
    {resolved.note && <p className="v3-assistant-reply">{resolved.note}</p>}
  </>;
}

const RuntimeContext = React.createContext<AssistantRuntime | null>(null);
const ResultActionsContext = React.createContext({ 'open-listing': () => {}, 'pick-template': () => {}, 'design-ideas': () => {}, 'see-plans': () => {} });
const MessageIdContext = React.createContext<string | null>(null);
// The server refused a paid start for quota: the cached allowance count is contradicted until the next run.
const QuotaRefusedContext = React.createContext<(refused: boolean) => void>(() => {});
function useRuntime() {
  const runtime = React.useContext(RuntimeContext);
  if (!runtime) throw new Error('V3AssistantPanel runtime missing');
  return runtime;
}

const textComponent = ({ text }: { text: string }) => <AssistantText text={text} />;
function UserMessage() {
  return <MessagePrimitive.Root className="v3-assistant-user"><MessagePrimitive.Parts components={{ Text: textComponent }} /></MessagePrimitive.Root>;
}
function AssistantMessage({ emptyDesignIdeas = false }: { emptyDesignIdeas?: boolean }) {
  return <MessagePrimitive.Root className="v3-assistant-message">
    <MessagePrimitive.Parts components={{
      Text: ({ text }) => emptyDesignIdeas && text === 'No proven templates are available. Pick a template to get started.'
        ? null : <p className="v3-assistant-reply"><AssistantText text={text} /></p>,
      data: { by_name: { steps: StepsPart, question: QuestionPart, handover: TextNotice, error: ErrorPart } },
      tools: { Fallback: ResultPart },
    }} />
  </MessagePrimitive.Root>;
}

export function V3AssistantPanel(props: V3AssistantPanelProps) {
  const latest = useRef(props);
  latest.current = props;
  const runtimeRef = useRef<AssistantRuntime | null>(null);
  const starterOrigin = useRef<StarterOrigin>(null);
  const recoverRef = useRef<((text: string, custom?: AssistantRunConfigCustom) => void) | null>(null);
  const queryClient = useQueryClient();
  const queryClientRef = useRef(queryClient);
  queryClientRef.current = queryClient;
  const [, navigate] = useLocation();
  const [quotaRefused, setQuotaRefused] = useState(false);
  const [adapter] = useState(() => toChatModelAdapter(
    createAssistantAdapter({ getContext: () => getAssistantContext({ designId: latest.current.designId, propertyId: latest.current.propertyId }) }),
    (parts, options, aborted) => {
      const error = parts.find((part): part is Extract<AssistantPart, { type: 'error' }> => part.type === 'error');
      // AC3: a completed paid run refreshes the allowance from the server; free runs leave it alone.
      const ranPaid = parts.some(part => part.type === 'tool-call' && isPaidAction(part.toolName));
      if (!aborted && !error && ranPaid) void invalidateAssistantQuota(queryClientRef.current).catch(() => {});
      const composer = runtimeRef.current?.thread.composer;
      if (!aborted && (!error || !KEEP_REQUEST.has(error.code)) || !composer || composer.getState().text) return;
      const lastUser = [...options.messages].reverse().find(message => message.role === 'user');
      const text = userText(lastUser);
      // Restore the whole request, not just its words: a paid action stays that action with its cost on Send (AC4/AC6).
      if (text) recoverRef.current?.(text, options.runConfig?.custom as AssistantRunConfigCustom | undefined);
    },
  ));
  const runtime = useLocalRuntime(adapter);
  runtimeRef.current = runtime;
  useEffect(() => { syncPreviewDesignId(props.designId ?? null); }, [props.designId]);
  useEffect(() => () => clearDesignPreviewOnUnmount(), []);
  return <AssistantRuntimeProvider runtime={runtime}>
    <ResultActionsContext.Provider value={{
      'pick-template': props.onPickTemplate,
      'see-plans': () => navigate('/pricing'),
      'design-ideas': () => {
        runtimeRef.current?.thread.append({ role: 'user', content: [{ type: 'text', text: 'Design ideas from my listing' }],
          runConfig: { custom: { actionId: 'design-ideas', args: {} } } });
      },
      'open-listing': () => {
        // Reuse the editor rail's existing navigation without extending this story's file scope.
        const listing = Array.from(document.querySelectorAll<HTMLButtonElement>('nav[aria-label="Editor sections"] button'))
          .find(button => button.textContent?.trim() === 'Listing');
        if (!listing) return;
        closeAssistant();
        if (listing.getAttribute('aria-pressed') !== 'true') listing.click();
        listing.focus();
      },
    }}><StarterOriginContext.Provider value={starterOrigin}><RuntimeContext.Provider value={runtime}><QuotaRefusedContext.Provider value={setQuotaRefused}><PanelBody {...props} runtime={runtime} recoverRef={recoverRef} quotaRefused={quotaRefused} /></QuotaRefusedContext.Provider></RuntimeContext.Provider></StarterOriginContext.Provider></ResultActionsContext.Provider>
  </AssistantRuntimeProvider>;
}

function PanelBody({ runtime, recoverRef, quotaRefused, designId, listingName, photoCount, emptyCanvas, onPickTemplate }: V3AssistantPanelProps & {
  runtime: AssistantRuntime; quotaRefused: boolean; recoverRef: React.MutableRefObject<((text: string, custom?: AssistantRunConfigCustom) => void) | null>;
}) {
  const open = useV3Assistant(state => state.open);
  const draft = useV3Assistant(state => state.draft);
  const conversations = useV3Assistant(state => state.conversations);
  const activeId = useV3Assistant(state => state.activeId);
  const thread = useThreadState(runtime);
  const quota = useAssistantQuota();
  const refuseQuota = React.useContext(QuotaRefusedContext);
  useEffect(() => { if (thread.isRunning) refuseQuota(false); }, [thread.isRunning, refuseQuota]);
  const outOfCredits = quota?.remaining === 0;
  const [view, setView] = useState<'chat' | 'history'>('chat');
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [pending, setPending] = useState<Starter | null>(null);
  const threadIds = useRef(new Map<string, string>());
  const panelRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const versionsToggle = useRef<HTMLButtonElement>(null);
  const home = view === 'chat' && thread.messages.length === 0;

  // The first message of a thread starts a History entry for it.
  useEffect(() => {
    if (activeId !== null || thread.messages.length === 0) return;
    const id = startConversation(userText(thread.messages.find(message => message.role === 'user')) || 'New conversation');
    threadIds.current.set(id, runtime.threads.getState().mainThreadId);
  }, [activeId, thread.messages, runtime]);

  // Composer text <-> store draft (openAssistant({draft}) hand-over; closing never discards it).
  useEffect(() => {
    const composer = runtime.thread.composer;
    if (draft && composer.getState().text !== draft) composer.setText(draft);
    return composer.subscribe(() => setAssistantDraft(composer.getState().text));
  }, [draft, runtime]);

  // A pill-started request stays that action while the composer has text; the edited text travels as
  // args.instruction (AC4). setRunConfig notifies subscribers synchronously, so only write on a real change.
  useEffect(() => {
    if (!pending) return;
    const composer = runtime.thread.composer;
    let instruction: string | null = pending.label;
    let done = false;
    const unsubscribe = composer.subscribe(() => {
      if (done) return;
      const text = composer.getState().text.trim();
      if (!text) { done = true; unsubscribe(); composer.setRunConfig({}); setPending(null); return; }
      const next = text.slice(0, 500);
      if (next === instruction) return;
      instruction = next;
      composer.setRunConfig({ custom: { actionId: pending.actionId, args: { ...pending.args, instruction: next } } });
    });
    return () => { if (!done) unsubscribe(); };
  }, [pending, runtime]);

  recoverRef.current = (text, custom) => {
    const composer = runtime.thread.composer;
    if (composer.getState().text) return;
    composer.setText(text);
    if (!custom?.actionId) return;
    const { instruction: _instruction, ...args } = custom.args ?? {};
    composer.setRunConfig({ custom: { actionId: custom.actionId, args: { ...args, instruction: text } } });
    setPending({ label: text, actionId: custom.actionId, args });
  };

  // Persist the settled thread of the active conversation in the store, so a remounted panel can rebuild it (AC7).
  // Saved only while the main thread is the one that conversation owns: mid-switch, they briefly disagree.
  useEffect(() => {
    if (!activeId || thread.isRunning || thread.messages.length === 0) return;
    if (threadIds.current.get(activeId) !== runtime.threads.getState().mainThreadId) return;
    saveConversationThread(activeId, runtime.thread.export());
  }, [activeId, thread.isRunning, thread.messages, runtime]);

  const restoreConversation = async (id: string) => {
    const known = threadIds.current.get(id);
    if (known) { await runtime.threads.switchToThread(known); selectConversation(id); return; }
    const saved = getConversationThread(id) as ExportedMessageRepository | undefined;
    if (!saved) return;
    await runtime.threads.switchToNewThread();
    threadIds.current.set(id, runtime.threads.getState().mainThreadId);
    selectConversation(id);
    runtime.thread.import(saved);
  };
  const restoreActive = async () => {
    const active = useV3Assistant.getState().activeId;
    if (active && !threadIds.current.has(active)) await restoreConversation(active);
  };

  // Per-design History (AC7): park this design's thread, then show the next design's last thread (or a new one).
  const designThreads = useRef(new Map<string, string>());
  const lastDesign = useRef<string | null | undefined>(undefined);
  const designSwitch = useRef(Promise.resolve());
  useEffect(() => {
    const next = designId ?? null;
    const previous = lastDesign.current;
    if (previous === next) return;
    lastDesign.current = next;
    if (previous === undefined) {
      setAssistantDesign(next);
      designSwitch.current = designSwitch.current.then(restoreActive).catch(() => {});
      return;
    }
    designSwitch.current = designSwitch.current.then(async () => {
      designThreads.current.set(previous ?? '', runtime.threads.getState().mainThreadId);
      setPending(null);
      setView('chat');
      const target = designThreads.current.get(next ?? '');
      // Switch the thread before the store, or the old messages would be recorded as the new design's conversation.
      if (target) await runtime.threads.switchToThread(target); else await runtime.threads.switchToNewThread();
      setAssistantDesign(next);
      await restoreActive();
    }).catch(() => setAssistantDesign(next));
  }, [designId, runtime]);

  useEffect(() => { if (open) inputRef.current?.focus({ preventScroll: true }); }, [open]);

  // While the open-house question is the latest message, typed text is the answer (time), sent as an action.
  const starterOrigin = React.useContext(StarterOriginContext);
  const awaitingTime = !thread.isRunning && thread.messages.at(-1)?.role === 'assistant'
    && questionSource(thread.messages, thread.messages.length - 1, starterOrigin.current) === 'make-version';
  useEffect(() => {
    if (!awaitingTime) return;
    const composer = runtime.thread.composer;
    let last: string | null = null;
    // setRunConfig notifies subscribers synchronously, so only write on a real change.
    const sync = () => {
      const text = composer.getState().text.trim();
      if (text === last) return;
      last = text;
      composer.setRunConfig(text ? { custom: { actionId: 'make-version', args: { kind: 'open-house', time: text.slice(0, 100) } } } : {});
    };
    sync();
    const unsubscribe = composer.subscribe(sync);
    return () => { unsubscribe(); composer.setRunConfig({}); };
  }, [awaitingTime, runtime]);

  const lastAssistant = [...thread.messages].reverse().find(message => message.role === 'assistant');
  const latestParts = lastAssistant?.content ?? [];
  const latestSteps = latestParts.find(part => part.type === 'data' && part.name === 'steps') as { data?: { steps?: string[] } } | undefined;
  const latestError = latestParts.find(part => part.type === 'data' && part.name === 'error') as { data?: { message?: string } } | undefined;
  const announcementText = latestError?.data?.message ?? latestSteps?.data?.steps?.at(-1) ?? '';
  // Mounted empty; text arrives after mount so the polite region announces it.
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => { setAnnouncement(announcementText); }, [announcementText]);

  const collapse = () => {
    closeAssistant();
    setVersionsOpen(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.v3-assistant')?.focus());
  };
  const runStarter = (starter: Starter) => {
    setVersionsOpen(false);
    if (isPaidAction(starter.actionId)) {
      if (outOfCredits) return;
      // Paid starters fill the composer and wait for an explicit Send that shows the cost.
      const composer = runtime.thread.composer;
      composer.setText(starter.label);
      composer.setRunConfig({ custom: { actionId: starter.actionId, args: { ...starter.args, instruction: starter.label } } });
      setPending(starter);
      inputRef.current?.focus();
      return;
    }
    starterOrigin.current = { actionId: starter.actionId, userCount: thread.messages.filter(message => message.role === 'user').length + 1 };
    runtime.thread.append({ role: 'user', content: [{ type: 'text', text: starter.label }], runConfig: { custom: { actionId: starter.actionId, args: starter.args ?? {} } } });
  };
  const startNew = async () => {
    setView('chat');
    setPending(null);
    // Switch first: until the new thread is main, the old messages would be read as a fresh conversation.
    await runtime.threads.switchToNewThread();
    newConversation();
  };
  const choose = (id: string) => {
    setView('chat');
    void restoreConversation(id).catch(() => {});
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.stopPropagation();
    if (versionsOpen) { setVersionsOpen(false); versionsToggle.current?.focus(); return; }
    if (view === 'history') { setView('chat'); return; }
    collapse();
  };
  // Free actions are never blocked; paid ones only when the server says 0 are left (AC4). Unknown quota blocks nothing (AC5).
  const pill = (starter: Starter, icon: React.ReactNode) => <button type="button" className="v3-assistant-pill" onClick={() => runStarter(starter)}
    disabled={outOfCredits && isPaidAction(starter.actionId)}>
    {icon}<span>{starter.label}</span><span className="v3-assistant-cost" data-free={!isPaidAction(starter.actionId)}>{costLabelFor(starter.actionId)}</span>
  </button>;
  // A pill-started request carries its action's cost; typed text shows the cost of the paid wording it contains (AC6).
  const sendActionId = pending ? pending.actionId : detectTypedCost(draft).actionId;
  const sendCost = sendActionId ? costLabelFor(sendActionId) : 'Free';
  const sendBlocked = outOfCredits && isPaidAction(sendActionId);

  return <aside ref={panelRef} className="v3-assistant-panel" aria-label="AI Assistant" hidden={!open} onKeyDown={onKeyDown}>
    <header className="v3-assistant-header">
      <h2><Sparkles aria-hidden="true" />AI Assistant</h2>
      {quota && !quotaRefused && <span className="v3-assistant-quota" style={{ fontSize: 12, color: 'var(--v3-muted)', whiteSpace: 'nowrap' }}>{quota.remaining} of {quota.limit} left this month</span>}
      <button type="button" className="v3-assistant-icon" aria-label="History" title="History" aria-pressed={view === 'history'} onClick={() => setView(view === 'history' ? 'chat' : 'history')}><History aria-hidden="true" /></button>
      <button type="button" className="v3-assistant-icon" aria-label="Close Assistant" title="Collapse" onClick={collapse}><PanelRightClose aria-hidden="true" /></button>
    </header>
    {outOfCredits && <Link href="/pricing" className="v3-assistant-plans"
      style={{ display: 'block', margin: '8px 14px 0', padding: '6px 10px', borderRadius: 8, fontSize: 12, background: 'var(--v3-warn-bg)', color: 'var(--v3-warn-ink)' }}>
      0 left this month · See plans</Link>}
    <div className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div>
    {view === 'history' ? <nav className="v3-assistant-history" aria-label="Conversations">
      <button type="button" className="v3-assistant-new" onClick={() => void startNew()}><Plus aria-hidden="true" />New conversation</button>
      {conversations.length === 0 ? <p>No conversations yet.</p> : <ul>{conversations.map(conversation => <li key={conversation.id}>
        <button type="button" aria-current={conversation.id === activeId ? 'true' : undefined} onClick={() => choose(conversation.id)}><AssistantText text={conversation.title} /></button>
      </li>)}</ul>}
    </nav> : home ? <section className="v3-assistant-home" aria-label="Start">
      <h3>What do you want to make?</h3>
      <p className="v3-assistant-listing"><House aria-hidden="true" /><span>{listingName || 'No listing applied'} · {photoCount} {photoCount === 1 ? 'photo' : 'photos'}</span></p>
      <div className="v3-assistant-pills">
        {emptyCanvas ? <>
          {pill({ label: 'Design from my listing', actionId: 'design-ideas' }, null)}
          {pill({ label: 'Generate a background', actionId: 'generate-background' }, null)}
          <button type="button" className="v3-assistant-pill" onClick={onPickTemplate}><span>Pick a template</span></button>
        </> : <>
          {pill({ label: 'Design ideas from my listing', actionId: 'design-ideas' }, null)}
          {pill({ label: 'Generate a background', actionId: 'generate-background' }, null)}
          <button ref={versionsToggle} type="button" className="v3-assistant-pill" aria-expanded={versionsOpen} onClick={() => setVersionsOpen(!versionsOpen)}>
            <span>Make a version…</span><span className="v3-assistant-cost" data-free={!isPaidAction('make-version')}>{costLabelFor('make-version')}</span>{versionsOpen ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          </button>
          {versionsOpen && <div className="v3-assistant-versions" role="group" aria-label="Make a version">
            {VERSIONS.map(version => <button type="button" key={version} onClick={() => {
              const { pending, applied } = useV3ListingStore.getState().snapshot;
              const amount = pending.property.amount !== applied.property.amount ? pending.property.amount : null;
              runStarter({ label: version, actionId: 'make-version', args: { instruction: version, ...(version === 'Price improved' && amount ? { pendingPrice: amount } : {}) } });
            }}>{version}</button>)}
          </div>}
        </>}
      </div>
    </section> : <ThreadPrimitive.Root className="v3-assistant-thread">
      <ThreadPrimitive.Viewport className="v3-assistant-viewport">
        <ThreadPrimitive.Messages>{({ message }) => message.role === 'user' ? <UserMessage />
          : <MessageIdContext.Provider value={message.id}><AssistantMessage emptyDesignIdeas={message.content.some(part => {
            if (part.type !== 'tool-call' || part.toolName !== 'design-ideas') return false;
            const data = part.result as { kind?: string; templates?: unknown[] } | undefined;
            return data?.kind === 'design-ideas' && Array.isArray(data.templates) && data.templates.length === 0;
          })} /></MessageIdContext.Provider>}</ThreadPrimitive.Messages>
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>}
    <ComposerPrimitive.Root className="v3-assistant-composer">
      <ComposerPrimitive.Input ref={inputRef} aria-label="Ask the Assistant" placeholder="Ask for an Open house version, new ideas…" rows={1} maxRows={6}
        onKeyDown={event => { if (sendBlocked && event.key === 'Enter' && !event.shiftKey) event.preventDefault(); }}
        cancelOnEscape={false} unstable_focusOnRunStart={false} unstable_focusOnScrollToBottom={false} unstable_focusOnThreadSwitched={false} submitMode="enter" />
      {thread.isRunning
        ? <ComposerPrimitive.Cancel className="v3-assistant-stop" aria-label="Stop"><Square aria-hidden="true" /><span>Stop</span></ComposerPrimitive.Cancel>
        : <ComposerPrimitive.Send className="v3-assistant-send" disabled={sendBlocked} aria-label={`Send · ${sendCost}`}>
          {sendCost && <span className="v3-assistant-send-cost">{sendCost}</span>}<ArrowUp aria-hidden="true" />
        </ComposerPrimitive.Send>}
    </ComposerPrimitive.Root>
  </aside>;
}
