import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  ActionBarPrimitive, AssistantRuntimeProvider, BranchPickerPrimitive, ComposerPrimitive, MessagePrimitive, ThreadPrimitive, useAuiState, useLocalRuntime,
  type AssistantRuntime, type DataMessagePartProps, type ExportedMessageRepository, type ToolCallMessagePartProps,
} from '@assistant-ui/react';
import { ArrowUp, Check, ChevronDown, CircleAlert, RotateCcw, Search, Type, ChevronLeft, ChevronRight, Copy, History, House, LayoutGrid, LayoutTemplate, Layers, PanelRightClose, Pencil, Plus, ShieldCheck, Sparkles, Square, Trash2, Upload, X } from 'lucide-react';
import { formatListingPrice } from '@shared/listingWorkflow';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { scheduleFitCanvasZoomToViewport } from '../../../../lib/canvasState';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'wouter';
import { ASSISTANT_ACTION_IDS, BACKDROP_UNLISTED_ANSWERS, type BackdropUnlistedAnswer, ASSISTANT_CREDITS, type AssistantActionId, type AssistantMention, LISTING_CHANGE_ANSWERS, type ListingChangeAnswer } from '@shared/assistant';
import { costLabelFor, detectTypedCost, isPaidAction } from './assistantCost';
import { creditsLeftLabel, invalidateCredits, notifyOutOfCredits, useCredits, usePaidGate } from '../../../../hooks/useAssistantQuota';
import { createAssistantAdapter, toChatModelAdapter, type AssistantPart, type AssistantRequestInfo, type AssistantRunConfigCustom } from './assistantAdapter';
import { elementSummary, getAssistantContext } from './assistantContext';
import { SKILLS } from '@shared/skills';
import { ASSISTANT_MENTION_MAX } from '@shared/assistant';
import { canAddMention, defaultRole, FACTS_LABEL, insertMention, MENTION_SEARCH_HINT, MENTION_SECTIONS, mentionOptions, mentionQueryAt, mentionSection, ROLE_LABELS, type MentionOption } from './mentions';
import { AssistantText } from './AssistantText';
import { SkillsMenu, type SkillEntry, type SkillsTab } from './SkillsMenu';
import { favouriteSkills, noteSkillUsed, recentSkills, toggleFavouriteSkill } from './skillPrefs';
import { ResultCard } from './ResultCard';
import { AssistantIcon } from './AssistantIcon';
import { ExportCheckCard, useExportFixCount } from './ExportCheckCard';
import { registerPreviewPill, releasePreviewPill } from './AssistantPreviewPill';
import { setAssistantActivity } from './assistantActivity';
import { FeedbackBar } from './FeedbackBar';
import { resolveResult, type ResolvedResult } from './resolvers';
import { setConversationStatus } from '../../../../hooks/useV3Assistant';
import { closeAssistant, openAssistant, getConversationThread, mergeConversations, newConversation, removeConversation, saveConversationThread, selectConversation, setAssistantDesign, setAssistantDraft, startConversation, takeAssistantHandoff, useV3Assistant } from '../../../../hooks/useV3Assistant';
import { assistantConversationsApi } from '../../../../lib/assistantApi';
import { createConversationSync, fromServerMessages, type ExportedThread } from './conversationSync';
import { QuickEditsHistory } from './QuickEditsHistory';
import {
  clearDesignPreviewOnUnmount, discardPreview, pickVariant, startPreview, syncPreviewDesignId, useV3DesignPreview,
} from '../../../../hooks/useV3DesignPreview';
import { useV3ListingStore } from '../../../../hooks/useV3ListingWorkflow';
import { DesignFromListingCard } from './DesignFromListingCard';
import { useAiImagePolicySync } from '../AiImageLabel';
import { AI_DESIGN_COST_LABEL } from './resolvers/designFromListing';
import { keepCandidate } from '../../../../lib/v3AssistantApply';
import { QUICK_EDIT_RUN_EVENT, type QuickEditRunDetail } from './quickEditEvents';
import { useFairUse, notifyDailyLimit, notifyBurstLimit } from './useFairUse';
import { buildCheckArgs, CHECK_BEFORE_EXPORT_EVENT, CHECK_REQUEST_TEXT, currentRevision, isDesignCheckResult, openExportReview, useDesignCheck } from './designCheck';
import { DesignCheckResult, type CheckPanel, type DesignCheckHandlers } from './DesignCheckResult';
import './v3-assistant.css';

/** US-PAY-129: the cheapest paid Assistant action — a balance below it can pay for nothing in the panel. */
const CHEAPEST_PAID_ACTION = Math.min(...Object.values(ASSISTANT_CREDITS).filter(credits => credits > 0));

export interface V3AssistantPanelProps {
  designId?: string | null;
  propertyId?: string | null;
  listingName?: string;
  photoCount: number;
  emptyCanvas: boolean;
  /** US-EDIT-093: the blank page's format, and where "Pick a template in Studio" goes. */
  formatName?: string;
  studioHref?: string;
  onPickTemplate: () => void;
  /** Opens an editor side panel (the composer's + menu and the listing card use it). */
  onOpenPanel?: (panel: 'Uploads' | 'Listing' | 'Agent' | 'Brand') => void;
}


const openHouseAnswer = (args: Record<string, unknown>) => ({ role: 'user' as const, runConfig: { custom: { actionId: 'make-version', args: { kind: 'open-house', ...args } } } });
/** An answer to "that isn't in your listing, do you still want it?": the same background request plus the choice. */
const backgroundAnswer = (args: Record<string, unknown> | undefined, unlisted: BackdropUnlistedAnswer) =>
  ({ custom: { actionId: 'generate-background' as const, args: { ...args, unlisted } } });
/** An answer to "this text is your listing's {field} — change it there too?": the same rewrite plus the choice. */
const listingChangeAnswer = (args: Record<string, unknown> | undefined, listingChange: ListingChangeAnswer) =>
  ({ custom: { actionId: 'rewrite-text' as const, args: { ...args, listingChange } } });
/** A typed yes or no to that question; anything longer is a new request. */
function typedUnlistedAnswer(text: string): BackdropUnlistedAnswer | null {
  const said = text.trim().toLowerCase().replace(/[.!]+$/, '');
  if (/^(?:yes|yeah|yep|sure|ok|okay)(?:,? please)?(?:,? include (?:it|them))?$/.test(said)) return 'include';
  return /^(?:no|nope)(?:,? thanks?(?: you)?)?(?:,? leave (?:it|them) out)?$/.test(said) ? 'leave-out' : null;
}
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
const assistantActionIds: ReadonlySet<string> = new Set(ASSISTANT_ACTION_IDS);
const VERSIONS = ['Open house', 'Sold', 'Price improved'] as const;
// Errors after which the user's request text goes back into the composer (AC6: request kept, draft kept on network loss).
const KEEP_REQUEST = new Set(['unavailable', 'network', 'ended_early', 'http', 'model_unavailable', 'internal']);

type Starter = { label: string; actionId: AssistantActionId; args?: Record<string, unknown> };
/** A lifecycle version request; Price improved carries the local pending price when the listing has one. */
function versionStarter(version: (typeof VERSIONS)[number], label: string = version): Starter {
  const { pending, applied } = useV3ListingStore.getState().snapshot;
  const amount = pending.property.amount !== applied.property.amount ? pending.property.amount : null;
  return { label, actionId: 'make-version', args: { instruction: version, ...(version === 'Price improved' && amount ? { pendingPrice: amount } : {}) } };
}
/** US-EDIT-081: "Check before you send" — the design's text and measured layout go to the free check-design action. */
function runDesignCheck(runtime: AssistantRuntime | null | undefined, exportWhenDone = false) {
  if (!runtime) return;
  // A new check replaces the last one's dots and remembers the design revision it looked at.
  useDesignCheck.getState().clear();
  useDesignCheck.setState({ revision: currentRevision(), exportWhenDone });
  runtime.thread.append({ role: 'user', content: [{ type: 'text', text: CHECK_REQUEST_TEXT }],
    runConfig: { custom: { actionId: 'check-design', args: buildCheckArgs() } } });
}
const article = (word: string) => /^[aeiou]/i.test(word) ? 'an' : 'a';
/** Follow-up suggestions under a result: the next steps that usually come after it. */
function nextSteps(toolName: string, title: string): Starter[] {
  if (toolName !== 'make-version' && toolName !== 'design-ideas') return [];
  const current = title.toLowerCase();
  return VERSIONS.filter(version => !current.startsWith(version.toLowerCase())).map(version => versionStarter(version, `Make ${article(version)} ${version} version`));
}
/** Runs a Quick edit option on an element: select it, then ask Quick edit once its toolbar has mounted. */
function quickEditElement(elementId: string, option: string) {
  useCanvasStore.getState().selectElement(elementId);
  requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(
    new CustomEvent<QuickEditRunDetail>(QUICK_EDIT_RUN_EVENT, { detail: { elementId, option } }))));
}
const TRANSLATIONS = [['Hindi', 'हिन्दी'], ['Gujarati', 'ગુજરાતી'], ['Marathi', 'मराठी']] as const;
/** The canvas selection as a short name: the element's name, else its type, else "N elements". */
function selectionLabel(): string {
  const { elements, selectedElementIds } = useCanvasStore.getState();
  if (selectedElementIds.length > 1) return `${selectedElementIds.length} elements`;
  const element = elements.find(el => el.id === selectedElementIds[0]);
  return element ? (element.name?.trim() || element.type) : '';
}
/** Suggestion wording for a selected element: its listing slot when it has one. */
function slotNoun(slot: string, type: string): string {
  const key = slot.replace(/^(property|agent)\./, '');
  if (/headline|title/.test(key)) return 'headline';
  if (/price|amount/.test(key)) return 'price';
  if (type === 'image') return 'photo';
  return key && key !== 'status' ? key : 'text';
}

/** The design's headline: the element linked to the headline fact, else the largest text. */
function headlineElementId(): string | null {
  const { elements } = useCanvasStore.getState();
  const bindings = useV3ListingStore.getState().snapshot.bindings ?? {};
  const texts = elements.filter(el => el.type === 'text' && el.visible !== false);
  const linked = texts.find(el => (el.slot || bindings[el.id]?.slot) === 'headline');
  if (linked) return linked.id;
  const largest = [...texts].sort((a, b) => ((b as { fontSize?: number }).fontSize ?? 0) - ((a as { fontSize?: number }).fontSize ?? 0))[0];
  return largest?.id ?? null;
}

/** "just now", "2 min ago", "3 h ago", or a date. */
function ago(at: number | undefined, now = Date.now()): string {
  if (!at) return '';
  const minutes = Math.round((now - at) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24 && new Date(at).toDateString() === new Date(now).toDateString()) return `${hours} h ago`;
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
const isToday = (at: number | undefined) => !!at && new Date(at).toDateString() === new Date().toDateString();

/** The draft with each `@Label` of a current mention wrapped in a mark, for the highlight layer behind the input. */
function highlightMentions(text: string, labels: string[]): React.ReactNode[] {
  if (!labels.length) return [text];
  const escaped = [...labels].sort((a, b) => b.length - a.length).map(label => label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(@(?:${escaped.join('|')}))`, 'g');
  return text.split(pattern).map((part, index) => index % 2 === 1 ? <mark key={index}>{part}</mark> : part);
}

const userText = (message: { content: readonly { type: string; text?: string }[] } | undefined) =>
  (message?.content ?? []).filter(part => part.type === 'text').map(part => part.text ?? '').join('\n').trim();

function useThreadState(runtime: AssistantRuntime) {
  return useSyncExternalStore(callback => runtime.thread.subscribe(callback), () => runtime.thread.getState());
}

/** US-EDIT-082: whole seconds since `from`, counting up once a second while `live`. */
function useSeconds(from: number | undefined, live: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);
  return from ? Math.max(0, Math.floor((now - from) / 1000)) : 0;
}
const aiRequests = (count: number) => count === 0 ? 'no AI request' : `${count} AI ${count === 1 ? 'request' : 'requests'}`;
/** "Working · Ns" while a run works; shown before the first step arrives too, so the reply is never an empty bubble. */
function WorkingHeader({ from }: { from: number | undefined }) {
  const seconds = useSeconds(from, true);
  return <p className="v3-assistant-working" role="status"><span className="v3-assistant-spinner" aria-hidden="true" />{`Working · ${seconds}s`}</p>;
}
function StepsPart({ data }: DataMessagePartProps<Extract<AssistantPart, { type: 'steps' }>>) {
  const running = useAuiState(state => state.message.status?.type === 'running');
  const createdAt = useAuiState(state => state.message.createdAt?.getTime?.());
  const steps = data.steps as string[];
  const list = (working: boolean) => <ol className="v3-assistant-steps" aria-label="Steps">{steps.map((step: string, index: number) => {
    const current = working && index === steps.length - 1;
    return <li key={index} data-working={current || undefined}>{current ? <span className="v3-assistant-spinner" aria-hidden="true" /> : <Check aria-hidden="true" />}<AssistantText text={step} /></li>;
  })}</ol>;
  if (running) return <>
    <WorkingHeader from={data.startedAt ?? createdAt} />
    {list(true)}
    <p className="v3-assistant-running-note">You can close the panel. The result waits here.</p>
  </>;
  // Settled steps fold into one line; the list stays one click away (mockup B). A run that failed keeps its plain list.
  const finished = data.outcome === 'done' || (data.startedAt === undefined && steps.length > 1);
  if (!finished) return list(false);
  const seconds = data.startedAt !== undefined && data.endedAt !== undefined ? Math.max(0, Math.round((data.endedAt - data.startedAt) / 1000)) : undefined;
  const summary = ['Done', `${steps.length} ${steps.length === 1 ? 'step' : 'steps'}`, ...(seconds !== undefined ? [`${seconds}s`] : []),
    ...(typeof data.modelCalls === 'number' ? [aiRequests(data.modelCalls)] : [])].join(' · ');
  return <details className="v3-assistant-steps-done">
    <summary><Check aria-hidden="true" />{summary}<ChevronDown aria-hidden="true" /></summary>
    {list(false)}
  </details>;
}
function TextNotice({ data }: DataMessagePartProps<{ text: string }>) {
  return <p className="v3-assistant-reply"><AssistantText text={data.text} /></p>;
}
// Errors that end a run before it finished: the card says so, says nothing was charged, and offers Try again.
const FAILED_RUN = new Set(['ended_early', 'http', 'model_unavailable', 'internal', 'unreadable', 'rate_limited']);
/** US-EDIT-082 AC4: a request words describe as posting or sharing is offered Export as well. */
const SHARING_WORDS = /\b(?:instagram|insta|whatsapp|facebook|fb|linkedin|post|share|publish|upload)\b/i;
/** No dead end: what the Assistant can't do is followed by what it can. */
function CantDoPart({ message }: { message: string }) {
  const messageId = React.useContext(MessageIdContext);
  const runtime = useRuntime();
  const actions = React.useContext(ResultActionsContext);
  const runStarter = React.useContext(StarterContext);
  const [versions, setVersions] = useState(false);
  const thread = useThreadState(runtime);
  const at = thread.messages.findIndex(item => item.id === messageId);
  const asked = at > 0 ? userText([...thread.messages.slice(0, at)].reverse().find(item => item.role === 'user')) : '';
  return <div className="v3-assistant-question v3-assistant-cant" data-code="unsupported">
    <p><AssistantText text={message} /> Here's what I can do:</p>
    <div className="v3-assistant-chips">
      <button type="button" onClick={() => actions['check-design']()}>Check before I send</button>
      <button type="button" onClick={() => actions['design-ideas']()}>Design ideas</button>
      <button type="button" aria-expanded={versions} onClick={() => setVersions(value => !value)}>Make a version</button>
      {SHARING_WORDS.test(asked) && <button type="button" onClick={() => actions.export()}>Export</button>}
    </div>
    {versions && <div className="v3-assistant-chips" role="group" aria-label="Make a version">
      {VERSIONS.map(version => <button type="button" key={version} onClick={() => runStarter(versionStarter(version))}>{version}</button>)}
    </div>}
  </div>;
}
function ErrorPart({ data }: DataMessagePartProps<Extract<AssistantPart, { type: 'error' }>>) {
  if (data.code === 'unsupported') return <CantDoPart message={data.message} />;
  return <RunErrorPart data={data} />;
}
function RunErrorPart({ data }: { data: Extract<AssistantPart, { type: 'error' }> }) {
  const messageId = React.useContext(MessageIdContext);
  const retry = useReplay(messageId);
  const isLast = useAuiState(state => state.message.isLast);
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  if (!FAILED_RUN.has(data.code)) return <p className="v3-assistant-error" data-code={data.code}><AssistantText text={data.message} /></p>;
  return <div className="v3-assistant-error v3-assistant-failed" data-code={data.code} role="alert">
    <p className="v3-assistant-failed-title"><CircleAlert aria-hidden="true" />Didn't finish</p>
    <p><AssistantText text={data.message} /></p>
    <p className="v3-assistant-failed-note">Nothing was charged.</p>
    {isLast && <div className="v3-assistant-failed-actions">
      <button type="button" onClick={retry}>Try again</button>
      <button type="button" onClick={() => setDismissed(true)}>Dismiss</button>
    </div>}
  </div>;
}

function QuestionPart({ data }: DataMessagePartProps<{ text: string; options?: string[]; args?: Record<string, unknown> }>) {
  const runtime = useRuntime();
  const thread = useThreadState(runtime);
  const last = thread.messages[thread.messages.length - 1];
  const messageId = React.useContext(MessageIdContext);
  const origin = React.useContext(StarterOriginContext);
  const source = questionSource(thread.messages, thread.messages.findIndex(message => message.id === messageId), origin.current);
  const askingTime = source === 'make-version';
  const askingUnlisted = source === 'generate-background';
  const listingAnswerOf = (option: string) =>
    (Object.keys(LISTING_CHANGE_ANSWERS) as ListingChangeAnswer[]).find(key => LISTING_CHANGE_ANSWERS[key] === option);
  const askingListing = source === 'rewrite-text' && (data.options ?? []).some((option: string) => !!listingAnswerOf(option));
  // The open-house answer is an action request, not a chat message to be re-routed.
  const reply = (text: string, args?: Record<string, unknown>) => runtime.thread.append(askingTime && args
    ? { ...openHouseAnswer(args), content: [{ type: 'text', text }] }
    : { role: 'user', content: [{ type: 'text', text }] });
  const choose = (option: string) => {
    const unlisted = (Object.keys(BACKDROP_UNLISTED_ANSWERS) as BackdropUnlistedAnswer[]).find(key => BACKDROP_UNLISTED_ANSWERS[key] === option);
    const listingChange = askingListing ? listingAnswerOf(option) : undefined;
    if (askingUnlisted && unlisted) runtime.thread.append({ role: 'user', content: [{ type: 'text', text: option }], runConfig: backgroundAnswer(data.args, unlisted) });
    // Both answers go back as the rewrite action, never as chat text, so "No" never reaches a model.
    else if (listingChange) runtime.thread.append({ role: 'user', content: [{ type: 'text', text: option }], runConfig: listingChangeAnswer(data.args, listingChange) });
    else reply(option, { time: option });
  };
  // Only the latest message's question is answerable; earlier (even identical) questions show no chips.
  const open = last?.role === 'assistant' && last.id === messageId;
  // An answer costs what the asking action costs; answering a routed chat question is free.
  // A paid answer shows its cost; free answers show none (costs appear only on paid actions).
  const paidAnswer = assistantActionIds.has(source ?? '') && isPaidAction(source as AssistantActionId);
  const cost = (label: string) => <span className="v3-cost" aria-hidden="true">{label}</span>;
  // An answered question reads as a record: Q and the answer the user gave.
  const at = thread.messages.findIndex(message => message.id === messageId);
  const answer = at >= 0 && thread.messages[at + 1]?.role === 'user' ? userText(thread.messages[at + 1]) : '';
  if (!open && answer) return <dl className="v3-assistant-qa">
    <div><dt>Q</dt><dd><AssistantText text={data.text} /></dd></div>
    <div><dt>A</dt><dd><AssistantText text={answer} /></dd></div>
  </dl>;
  return <div className="v3-assistant-question">
    <p><AssistantText text={data.text} /></p>
    {open && !thread.isRunning && <div className="v3-assistant-chips">
      {(data.options ?? []).map((option: string, index: number) => <button type="button" key={index} onClick={() => choose(option)}><AssistantText text={option} />{paidAnswer && cost(costLabelFor(source as AssistantActionId))}</button>)}
      {askingTime && <button type="button" onClick={() => document.querySelector<HTMLTextAreaElement>('.v3-assistant-composer textarea')?.focus()}>Type a time</button>}
      {!askingUnlisted && !askingListing && <button type="button" onClick={() => reply('Skip this question', { skip: true })}>Skip this question</button>}
    </div>}
  </div>;
}

// Which result card owns the live preview; only that card may Keep it.
let previewOwner: object | null = null;

/** Replays the request that produced an assistant message (its own action, skill or wording), not just the latest text. */
function useReplay(messageId: string | null) {
  const runtime = useRuntime();
  const requests = React.useContext(RequestsContext);
  return () => {
    discardPreview();
    const thread = runtime.thread.getState();
    const lastUser = [...thread.messages].reverse().find(message => message.role === 'user');
    const at = thread.messages.findIndex(message => message.id === messageId);
    const source = (at >= 0 ? [...thread.messages.slice(0, at)].reverse().find(message => message.role === 'user') : undefined) ?? lastUser;
    if (!source) return;
    const custom = requests.current.get(source.id);
    runtime.thread.append({ role: 'user', content: [{ type: 'text', text: userText(source) }], ...(custom?.actionId || custom?.skillId ? { runConfig: { custom: custom as Record<string, unknown> } } : {}) });
  };
}

/** US-EDIT-081: the check renders its own answer, never a preview card. */
const CheckHandlersContext = React.createContext<DesignCheckHandlers>({ openPanel: () => {}, shorterHeadline: () => {} });
function ResultPart(props: ToolCallMessagePartProps) {
  if (props.toolName === 'check-design' && isDesignCheckResult(props.result)) return <CheckResultPart data={props.result} />;
  return <PreviewResultPart {...props} />;
}
function CheckResultPart({ data }: { data: import('@shared/assistant').DesignCheckResultData }) {
  const messageId = React.useContext(MessageIdContext);
  const handlers = React.useContext(CheckHandlersContext);
  const runtime = useRuntime();
  const thread = useThreadState(runtime);
  const last = [...thread.messages].reverse().find(message => message.role === 'assistant');
  return <DesignCheckResult data={data} messageId={messageId} latest={!!last && last.id === messageId} handlers={handlers} />;
}
function PreviewResultPart({ toolName, result }: ToolCallMessagePartProps) {
  const owner = useRef({}).current;
  const messageId = React.useContext(MessageIdContext);
  const requests = React.useContext(RequestsContext);
  // Stream snapshots can recreate an equal JSON result. Resolve that payload only once per part.
  const resultKey = JSON.stringify(result) ?? 'null';
  const [resolution, setResolution] = useState<{ toolName: string; resultKey: string; value: ResolvedResult | null } | null>(null);
  const current = resolution?.toolName === toolName && resolution.resultKey === resultKey ? resolution : null;
  const resolved = current?.value;
  const preview = useV3DesignPreview();
  const runtime = useRuntime();
  const actions = React.useContext(ResultActionsContext);
  const runStarter = React.useContext(StarterContext);
  const [keepNotice, setKeepNotice] = useState<string | null>(null);
  // US-EDIT-051 AC1: a resolver that follows a server run (Generate a background) reports each step as it arrives.
  const [step, setStep] = useState('');
  const queryClient = useQueryClient();
  useEffect(() => { setKeepNotice(null); setStep(''); }, [toolName, resultKey]);
  useEffect(() => {
    let cancelled = false;
    const accept = (value: ResolvedResult) => {
      if (cancelled) return;
      setResolution({ toolName, resultKey, value });
      if (value.status === 'ready') { startPreview(value.candidates); previewOwner = owner; }
      // A paid result is charged by the server when it finishes, after the stream ended: refresh the balance then.
      if (isPaidAction(toolName as AssistantActionId)) void invalidateCredits(queryClient).catch(() => {});
    };
    const value = resolveResult(toolName, JSON.parse(resultKey), label => { if (!cancelled) setStep(label); });
    if (value instanceof Promise) {
      setResolution({ toolName, resultKey, value: null });
      void value.then(accept);
    } else accept(value);
    return () => { cancelled = true; };
  }, [toolName, resultKey, owner]);
  const retry = useReplay(messageId);
  const keepRef = useRef<(() => void) | null>(null);
  const ownsLive = useV3DesignPreview(state => !!state.document && !state.stale && state.variants.length > 0) && previewOwner === owner;
  const title = resolved?.status === 'ready' ? resolved.title : '';
  useEffect(() => {
    if (!ownsLive || !title) { releasePreviewPill(owner); return; }
    registerPreviewPill(owner, title, () => keepRef.current?.(), () => { if (previewOwner === owner) discardPreview(); });
  }, [ownsLive, title, owner]);
  useEffect(() => () => releasePreviewPill(owner), [owner]);
  const request = (() => {
    const thread = runtime.thread.getState();
    const at = thread.messages.findIndex(message => message.id === messageId);
    const source = at > 0 ? [...thread.messages.slice(0, at)].reverse().find(message => message.role === 'user') : undefined;
    return source ? requests.current.get(source.id) : undefined;
  })();
  const skill = request?.skillId ? SKILLS.find(item => item.id === request.skillId) : undefined;
  const headlineId = headlineElementId();
  if (!resolved) {
    const pending = toolName === 'generate-background' ? (step || 'Making 3 backdrops… this takes about 20 seconds') : 'Loading result…';
    return current ? <p className="v3-assistant-reply" role="status"><AssistantText text={pending} /></p> : null;
  }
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
      if (previewOwner !== owner || !useV3DesignPreview.getState().variants.length) return { kept: false, skipped: [] };
      const outcome = (resolved.commit ?? resolved.onKeep ?? keepCandidate)();
      setKeepNotice((outcome as { message?: string }).message ?? null);
      const active = useV3Assistant.getState().activeId;
      if (active && (outcome as { kept?: boolean }).kept !== false) setConversationStatus(active, 'Kept');
      return outcome;
    }} onDiscard={() => { if (previewOwner === owner) discardPreview(); }}
    onRetry={retry} onLocate={() => scheduleFitCanvasZoomToViewport()} keepRef={keepRef}
    meta={skill ? `Skill: ${skill.name} · v${skill.version} · ${resolved.costLabel ?? 'Free'}` : undefined} />
    {skill && <SkillNext skillId={skill.id} skillName={skill.name} />}
    {keepNotice && <div className="v3-assistant-error" role="alert"><p>{keepNotice}</p>{resolved.status === 'ready' && <button type="button" onClick={retry}>Try again</button>}</div>}
    {resolved.note && <p className="v3-assistant-reply">{resolved.note}</p>}
    {nextSteps(toolName, resolved.title).length > 0 && <div className="v3-assistant-next" role="group" aria-label="Next">
      <span>Next</span>
      <div>{nextSteps(toolName, resolved.title).map(step => <button type="button" key={step.label} onClick={() => runStarter(step)}>{step.label}</button>)}
        {headlineId && <button type="button" onClick={() => quickEditElement(headlineId, 'Shorter')}>Shorter headline</button>}
        {headlineId && <button type="button" onClick={() => quickEditElement(headlineId, 'हिन्दी')}>Translate to Hindi</button>}</div>
    </div>}
  </>;
}

/** After a skill's result: follow-ups, and a star to keep the skill in Favourites (mockup L). */
function SkillNext({ skillId, skillName }: { skillId: string; skillName: string }) {
  const runtime = useRuntime();
  const [favourite, setFavourite] = useState(() => favouriteSkills().includes(skillId));
  return <div className="v3-assistant-next" role="group" aria-label="Skill next steps">
    <span>Next</span>
    <div>
      <button type="button" onClick={() => runtime.thread.append({ role: 'user', content: [{ type: 'text', text: 'Add a map pin line with the address' }] })}>Add a map pin line</button>
      <button type="button" aria-pressed={favourite} onClick={() => setFavourite(toggleFavouriteSkill(skillId).includes(skillId))}>{favourite ? '★ Favourite' : `☆ Favourite this skill`}<span className="sr-only"> {skillName}</span></button>
    </div>
  </div>;
}

const RuntimeContext = React.createContext<AssistantRuntime | null>(null);
const ResultActionsContext = React.createContext({ 'open-listing': () => {}, 'pick-template': () => {}, 'design-ideas': () => {}, 'see-plans': () => {},
  /** US-EDIT-081: run "Check before you send"; US-EDIT-082: open Export from a dead end. */
  'check-design': () => {}, export: () => {} });
const RequestsContext = React.createContext<React.MutableRefObject<Map<string, AssistantRunConfigCustom | undefined>>>({ current: new Map() });
const MessageIdContext = React.createContext<string | null>(null);
const StarterContext = React.createContext<(starter: Starter) => void>(() => {});
function useRuntime() {
  const runtime = React.useContext(RuntimeContext);
  if (!runtime) throw new Error('V3AssistantPanel runtime missing');
  return runtime;
}

const textComponent = ({ text }: { text: string }) => <AssistantText text={text} />;
/** What the request carried, read from the reply that answered it (so it survives History). */
function useRequestInfo(messageId: string): AssistantRequestInfo | undefined {
  const runtime = useRuntime();
  const thread = useThreadState(runtime);
  const at = thread.messages.findIndex(message => message.id === messageId);
  const reply = at >= 0 ? thread.messages[at + 1] : undefined;
  return reply?.role === 'assistant' ? (reply.metadata?.custom as { request?: AssistantRequestInfo } | undefined)?.request : undefined;
}
function UserMessage() {
  const id = useAuiState(state => state.message.id);
  const edited = useAuiState(state => state.message.branchCount > 1);
  const request = useRequestInfo(id);
  // US-EDIT-086 AC4: a pressed pill, card, chip or fix is an action, not something the user said.
  const action = !!React.useContext(RequestsContext).current.get(id)?.actionId;
  const chips = [
    ...(request?.skill ? [{ key: 'skill', className: 'v3-assistant-chip-skill', label: `/ ${SKILLS.find(skill => skill.id === request.skill)?.name ?? request.skill}` }] : []),
    ...(request?.selection ? [{ key: 'selection', className: 'v3-assistant-chip-target', label: request.selection }] : []),
    ...(request?.mentions ?? []).map(label => ({ key: `@${label}`, className: 'v3-assistant-chip-sent', label: `@${label}` })),
    ...(request?.listing ? [{ key: 'listing', className: 'v3-assistant-chip-facts', label: request.listing }] : []),
  ];
  return <MessagePrimitive.Root className="v3-assistant-user-row">
    {chips.length > 0 && <div className="v3-assistant-user-context" aria-label="Sent with">{chips.map(chip => <span key={chip.key} className={`v3-assistant-chip ${chip.className}`}>
      {chip.key === 'listing' && <House aria-hidden="true" />}{chip.label}</span>)}</div>}
    <div className={`v3-assistant-user${action ? ' v3-assistant-user--action' : ''}`} data-action={action || undefined}>
      {action && <span className="v3-assistant-action-mark" aria-hidden="true">▸</span>}<MessagePrimitive.Parts components={{ Text: textComponent }} />
    </div>
    <div className="v3-assistant-user-meta">
      {edited && <span className="v3-assistant-edited">Edited</span>}
      <BranchPickerPrimitive.Root hideWhenSingleBranch className="v3-assistant-branches" aria-label="Versions of this message">
        <BranchPickerPrimitive.Previous aria-label="Previous version" onClick={discardPreview}><ChevronLeft aria-hidden="true" /></BranchPickerPrimitive.Previous>
        <span><BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count /></span>
        <BranchPickerPrimitive.Next aria-label="Next version" onClick={discardPreview}><ChevronRight aria-hidden="true" /></BranchPickerPrimitive.Next>
      </BranchPickerPrimitive.Root>
      <ActionBarPrimitive.Root hideWhenRunning className="v3-assistant-msg-actions" aria-label="Message actions">
        <ActionBarPrimitive.Edit aria-label="Edit message" title="Edit"><Pencil aria-hidden="true" /></ActionBarPrimitive.Edit>
        <ActionBarPrimitive.Copy aria-label="Copy message" title="Copy"><Copy aria-hidden="true" /></ActionBarPrimitive.Copy>
      </ActionBarPrimitive.Root>
    </div>
  </MessagePrimitive.Root>;
}
/** Editing a sent message re-runs it as a new branch; the old reply stays reachable with ‹ ›. */
function UserEditComposer() {
  return <ComposerPrimitive.Root className="v3-assistant-edit">
    <span className="v3-assistant-edit-label">Editing your message</span>
    <ComposerPrimitive.Input aria-label="Edit your message" rows={2} maxRows={6} submitMode="enter" />
    <p className="v3-assistant-edit-note">Replaces the preview not kept yet. Kept changes stay (use Undo).</p>
    <div className="v3-assistant-edit-actions">
      <ComposerPrimitive.Cancel>Cancel</ComposerPrimitive.Cancel>
      <ComposerPrimitive.Send onClick={discardPreview}>Save &amp; resend</ComposerPrimitive.Send>
    </div>
  </ComposerPrimitive.Root>;
}
function AssistantMessage() {
  const id = useAuiState(state => state.message.id);
  const emptyDesignIdeas = useAuiState(state => state.message.content.some(part => {
    if (part.type !== 'tool-call' || part.toolName !== 'design-ideas') return false;
    const data = part.result as { kind?: string; templates?: unknown[] } | undefined;
    return data?.kind === 'design-ideas' && Array.isArray(data.templates) && data.templates.length === 0;
  }));
  const hasText = useAuiState(state => state.message.content.some(part => part.type === 'text' && !!part.text.trim()));
  const runId = useAuiState(state => (state.message.metadata?.custom as { runId?: unknown } | undefined)?.runId);
  const settled = useAuiState(state => state.message.status?.type !== 'running');
  const answered = useAuiState(state => state.message.content.some(part => part.type === 'text' || part.type === 'tool-call'));
  const hasSteps = useAuiState(state => state.message.content.some(part => part.type === 'data' && part.name === 'steps'));
  const createdAt = useAuiState(state => state.message.createdAt?.getTime?.());
  const isLast = useAuiState(state => state.message.isLast);
  const regenerate = useReplay(id);
  const hasResult = useAuiState(state => state.message.content.some(part => part.type === 'tool-call'));
  // US-EDIT-086 AC4: the result of a pressed action is a card on its own, without the Assistant's avatar bubble.
  const requests = React.useContext(RequestsContext);
  const thread = useThreadState(useRuntime());
  const at = thread.messages.findIndex(message => message.id === id);
  const asker = at > 0 ? [...thread.messages.slice(0, at)].reverse().find(message => message.role === 'user') : undefined;
  const actionResult = hasResult && !!asker && !!requests.current.get(asker.id)?.actionId;
  return <MessageIdContext.Provider value={id}><MessagePrimitive.Root className={`v3-assistant-message${actionResult ? ' v3-assistant-message--action' : ''}`} data-action-result={actionResult || undefined}>
    {!actionResult && <span className="v3-assistant-mark" aria-hidden="true"><AssistantIcon /></span>}
    <div className="v3-assistant-body">
      {!settled && !hasSteps && <WorkingHeader from={createdAt} />}
      <MessagePrimitive.Parts components={{
        Text: ({ text }) => emptyDesignIdeas && text === 'No proven templates are available. Pick a template to get started.'
          ? null : <p className="v3-assistant-reply"><AssistantText text={text} /></p>,
        data: { by_name: { steps: StepsPart, question: QuestionPart, handover: TextNotice, error: ErrorPart } },
        tools: { Fallback: ResultPart },
      }} />
      <div className="v3-assistant-reply-tools">
        {hasText && <ActionBarPrimitive.Root hideWhenRunning className="v3-assistant-msg-actions v3-assistant-reply-actions" aria-label="Reply actions">
          <ActionBarPrimitive.Copy aria-label="Copy reply" title="Copy"><Copy aria-hidden="true" /></ActionBarPrimitive.Copy>
        </ActionBarPrimitive.Root>}
        {settled && answered && isLast && <button type="button" className="v3-assistant-regenerate" aria-label="Regenerate" title="Regenerate" onClick={regenerate}><RotateCcw aria-hidden="true" /></button>}
        {typeof runId === 'string' && settled && answered && <FeedbackBar runId={runId} />}
      </div>
    </div>
  </MessagePrimitive.Root></MessageIdContext.Provider>;
}

export function V3AssistantPanel(props: V3AssistantPanelProps) {
  const latest = useRef(props);
  latest.current = props;
  const runtimeRef = useRef<AssistantRuntime | null>(null);
  const starterOrigin = useRef<StarterOrigin>(null);
  const requests = useRef(new Map<string, AssistantRunConfigCustom | undefined>());
  const recoverRef = useRef<((text: string, custom?: AssistantRunConfigCustom) => void) | null>(null);
  // The composer's Selected chip can be removed: the next request then carries no selection.
  const excludeSelection = useRef(false);
  // The listing chip can be removed too: requests then carry no listing until a new chat.
  const excludeListing = useRef(false);
  // @ mentions for the next request; read once when the run starts, then cleared (M-EDIT-10).
  const mentionsRef = useRef<AssistantMention[]>([]);
  const mentionsSent = useRef<() => void>(() => {});
  const queryClient = useQueryClient();
  const queryClientRef = useRef(queryClient);
  queryClientRef.current = queryClient;
  const [adapter] = useState(() => toChatModelAdapter(
    createAssistantAdapter({ getContext: () => {
      const context = getAssistantContext({ designId: latest.current.designId, propertyId: latest.current.propertyId });
      const { propertyId: _propertyId, pendingPrice: _pendingPrice, ...withoutListing } = context;
      const scoped = excludeListing.current ? withoutListing : context;
      const base = excludeSelection.current ? { ...scoped, selection: [] } : scoped;
      const mentions = mentionsRef.current;
      if (!mentions.length) return base;
      mentionsSent.current();
      // A mentioned element travels like a selected one, so the server sees its type, slot and text.
      const named = elementSummary(mentions.filter(mention => mention.kind === 'element').map(mention => mention.id));
      const selection = [...(base.selection ?? []), ...named.filter(item => !base.selection?.some(selected => selected.id === item.id))];
      return { ...base, selection, mentions };
    } }),
    (parts, options, aborted) => {
      const sent = [...options.messages].reverse().find(message => message.role === 'user');
      if (sent) requests.current.set(sent.id, options.runConfig?.custom as AssistantRunConfigCustom | undefined);
      const error = parts.find((part): part is Extract<AssistantPart, { type: 'error' }> => part.type === 'error');
      // AC3 (US-PAY-122): notify fair-use state so all surfaces update atomically.
      if (error?.code === 'daily_limit' && error.resetsAt) notifyDailyLimit(error.resetsAt);
      if (error?.code === 'burst_limit' && error.retryAfterSeconds !== undefined) notifyBurstLimit(error.retryAfterSeconds);
      // US-PAY-129 AC3: a 402 puts every paid surface into "Out of credits · refills on <date>".
      if (error?.code === 'out_of_credits' && error.resetsAt) notifyOutOfCredits(error.resetsAt);
      // AC3: a completed paid run refreshes the allowance from the server; free runs leave it alone.
      const ranPaid = parts.some(part => part.type === 'tool-call' && isPaidAction(part.toolName));
      if (!aborted && !error && ranPaid) void invalidateCredits(queryClientRef.current).catch(() => {});
      const composer = runtimeRef.current?.thread.composer;
      if (!aborted && (!error || !KEEP_REQUEST.has(error.code)) || !composer || composer.getState().text) return;
      const lastUser = [...options.messages].reverse().find(message => message.role === 'user');
      const text = userText(lastUser);
      // Restore the whole request, not just its words: a paid action stays that action with its cost on Send (AC4/AC6).
      if (text) recoverRef.current?.(text, options.runConfig?.custom as AssistantRunConfigCustom | undefined);
    },
    options => {
      const custom = options.runConfig?.custom as AssistantRunConfigCustom | undefined;
      const selection = excludeSelection.current ? '' : selectionLabel();
      const mentions = mentionsRef.current.map(mention => mention.label);
      const listing = !excludeListing.current ? latest.current.listingName : undefined;
      return { ...(listing ? { listing } : {}), ...(selection ? { selection } : {}), ...(mentions.length ? { mentions } : {}), ...(custom?.skillId ? { skill: custom.skillId } : {}) };
    },
  ));
  const runtime = useLocalRuntime(adapter);
  const [, navigate] = useLocation();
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
      'check-design': () => runDesignCheck(runtimeRef.current),
      export: openExportReview,
      'open-listing': () => {
        // Reuse the editor rail's existing navigation without extending this story's file scope.
        const listing = Array.from(document.querySelectorAll<HTMLButtonElement>('nav[aria-label="Editor sections"] button'))
          .find(button => button.textContent?.trim() === 'Listing');
        if (!listing) return;
        closeAssistant();
        if (listing.getAttribute('aria-pressed') !== 'true') listing.click();
        listing.focus();
      },
    }}><StarterOriginContext.Provider value={starterOrigin}><RequestsContext.Provider value={requests}><RuntimeContext.Provider value={runtime}><PanelBody {...props} runtime={runtime} recoverRef={recoverRef} excludeSelection={excludeSelection} excludeListing={excludeListing} mentionsRef={mentionsRef} mentionsSent={mentionsSent} /></RuntimeContext.Provider></RequestsContext.Provider></StarterOriginContext.Provider></ResultActionsContext.Provider>
  </AssistantRuntimeProvider>;
}

const SERVER_SAVE_DELAY_MS = 800;
/** A thread read back from JSON: dates arrive as strings and assistant-ui expects Date objects. */
function fromServerThread(thread: { headId?: string | null; messages: { message: Record<string, unknown>; parentId: string | null }[] }): ExportedMessageRepository {
  return {
    headId: thread.headId ?? null,
    messages: thread.messages.map(({ message, parentId }) => ({
      parentId,
      message: { ...message, createdAt: new Date(typeof message.createdAt === 'string' || typeof message.createdAt === 'number' ? message.createdAt : Date.now()) },
    })),
  } as unknown as ExportedMessageRepository;
}

function PanelBody({ runtime, recoverRef, excludeSelection, excludeListing, mentionsRef, mentionsSent, designId, listingName, photoCount, emptyCanvas, formatName, studioHref, onPickTemplate, onOpenPanel }: V3AssistantPanelProps & {
  runtime: AssistantRuntime; recoverRef: React.MutableRefObject<((text: string, custom?: AssistantRunConfigCustom) => void) | null>;
  excludeSelection: React.MutableRefObject<boolean>; excludeListing: React.MutableRefObject<boolean>;
  mentionsRef: React.MutableRefObject<AssistantMention[]>; mentionsSent: React.MutableRefObject<() => void>;
}) {
  const open = useV3Assistant(state => state.open);
  const draft = useV3Assistant(state => state.draft);
  const conversations = useV3Assistant(state => state.conversations);
  const activeId = useV3Assistant(state => state.activeId);
  const thread = useThreadState(runtime);
  const credits = useCredits();
  // AC4 (US-PAY-122): reads /api/v1/assistant/fair-use on mount; remaining=0 starts in limit state.
  const fairUse = useFairUse();
  // US-PAY-129: paid actions are blocked after a 402, or when a settled balance can't cover the cheapest one; a refetch
  // in flight or an unknown balance blocks nothing (the server still refuses).
  const paidGate = usePaidGate(CHEAPEST_PAID_ACTION);
  const outOfCredits = paidGate.blocked;
  const [view, setView] = useState<'chat' | 'history'>('chat');
  const [pending, setPending] = useState<Starter | null>(null);
  const [plusOpen, setPlusOpen] = useState(false);
  const actions = React.useContext(ResultActionsContext);
  const selectedIds = useCanvasStore(state => state.selectedElementIds);
  const selected = useCanvasStore(state => state.selectedElementIds.length === 1 ? state.elements.find(el => el.id === state.selectedElementIds[0]) : undefined);
  const linkedSlot = useV3ListingStore(state => selected ? (selected.slot || state.snapshot.bindings?.[selected.id]?.slot || '') : '');
  const listingMeta = useV3ListingStore(state => {
    const property = state.snapshot.applied?.property;
    return property ? [formatListingPrice(property), property.transaction === 'rent' ? 'For rent' : 'For sale', property.status?.trim()].filter(Boolean).join(' · ') : '';
  });
  const [selectionRemoved, setSelectionRemoved] = useState(false);
  const [listingRemoved, setListingRemoved] = useState(false);
  // A new selection is a new context: the chip comes back and the next request includes it again.
  useEffect(() => { setSelectionRemoved(false); excludeSelection.current = false; }, [selectedIds, excludeSelection]);
  const threadIds = useRef(new Map<string, string>());
  const panelRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const home = view === 'chat' && thread.messages.length === 0;
  // US-EDIT-068 — "Design from my listing" (AI design, 10 credits) runs in its own card over the home.
  const [designFromListing, setDesignFromListing] = useState(false);
  // US-EDIT-069 — the organization's market policy (labels locked, features off) for the AI image features here.
  useAiImagePolicySync();
  const appliedPropertyId = useV3ListingStore(state => state.snapshot.appliedListingId);
  const activeTitle = conversations.find(conversation => conversation.id === activeId)?.title ?? '';
  useEffect(() => { setAssistantActivity(thread.isRunning, activeTitle); }, [thread.isRunning, activeTitle]);
  useEffect(() => () => setAssistantActivity(false, ''), []);
  const [translateOpen, setTranslateOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState('');
  // US-EDIT-055 (C2-6): History shows chats and quick edits; quick edits are runs, never conversations (ADR-005).
  const [historyTab, setHistoryTab] = useState<'all' | 'chats' | 'quick'>('all');
  const historyMatches = conversations.filter(conversation => conversation.title.toLowerCase().includes(historyQuery.trim().toLowerCase()));
  const historyGroups = [
    { label: 'Today', items: historyMatches.filter(conversation => !conversation.updatedAt || isToday(conversation.updatedAt)) },
    { label: 'Earlier', items: historyMatches.filter(conversation => conversation.updatedAt && !isToday(conversation.updatedAt)) },
  ].filter(group => group.items.length > 0);
  const [creditsDismissed, setCreditsDismissed] = useState<string | null>(null);
  const [fixesOpen, setFixesOpen] = useState(false);
  const fixCount = useExportFixCount(!emptyCanvas);
  const [mentions, setMentions] = useState<AssistantMention[]>([]);
  mentionsRef.current = mentions;
  mentionsSent.current = () => setMentions([]);
  const [picker, setPicker] = useState<{ start: number; query: string } | null>(null);
  const [activeOption, setActiveOption] = useState(0);
  const options: MentionOption[] = picker && canAddMention(mentions) ? mentionOptions(picker.query, mentions) : [];
  const updatePicker = () => {
    const input = inputRef.current;
    if (!input) return;
    const caret = input.selectionStart ?? input.value.length;
    const at = input.selectionStart === input.selectionEnd ? mentionQueryAt(input.value, caret) : null;
    setPicker(previous => (previous?.start === at?.start && previous?.query === at?.query ? previous : at));
    setActiveOption(0);
  };
  const pickMention = (option: MentionOption) => {
    const input = inputRef.current;
    if (!picker || !input || !canAddMention(mentions)) return;
    const next = insertMention(input.value, picker, option.label);
    runtime.thread.composer.setText(next.text);
    setMentions(previous => [...previous, { kind: option.kind, id: option.id, role: defaultRole(option.kind), label: option.label }]);
    setPicker(null);
    requestAnimationFrame(() => { input.focus(); input.setSelectionRange(next.caret, next.caret); });
  };
  // Skills Phase A: "/" at the start of an empty request lists the built-in skills.
  const slash = /^\/([a-z0-9-]{0,40})$/i.exec(draft.trim());
  const [skillsDismissed, setSkillsDismissed] = useState<string | null>(null);
  const skillsOpen = !!slash && skillsDismissed !== draft;
  const [skillsTab, setSkillsTab] = useState<SkillsTab>('all');
  const [favourites, setFavourites] = useState<string[]>(favouriteSkills);
  // Built-in skills: the server recipes, plus editor-side ones (headline translations, export check) and what is coming.
  const skillHeadline = useCanvasStore(state => { void state.elements; return headlineElementId(); });
  const serverEntries: SkillEntry[] = SKILLS.map(skill => ({ id: skill.id, name: skill.name, description: skill.description, group: skill.group,
    steps: skill.steps, version: skill.version, available: true, effect: skill.effect,
    needs: skill.inputs.length ? skill.inputs.map(input => input.label.replace(/\?$/, '')).join(', ') : 'Your listing facts',
    cost: isPaidAction(skill.action.actionId) ? costLabelFor(skill.action.actionId) : 'Free' }));
  const localEntries: SkillEntry[] = [
    ...(skillHeadline ? TRANSLATIONS.map(([name]) => ({ id: `headline-${name.toLowerCase()}`, name: `Headline in ${name}`, description: `Rewrites the headline in ${name}`,
      group: 'copy' as const, steps: ['Read the headline', `Write it in ${name}`, 'Preview options'], version: 1, available: true, needs: 'A headline on the design', cost: costLabelFor('rewrite-text'), effect: 'changes-design' as const })) : []),
    ...(!emptyCanvas ? [{ id: 'fix-before-export', name: 'Fix before export', description: 'Lists what to fix before you export, each with its fix', group: 'quality' as const,
      steps: ['Check the design', 'List the fixes'], version: 1, available: true, needs: 'This design', cost: 'Free', effect: 'none' as const }] : []),
  ];
  const unavailableSkills: SkillEntry[] = [
    { id: 'whatsapp-caption', name: 'WhatsApp caption', description: 'A caption to share this design', group: 'copy', steps: [], version: 1, available: false, note: 'Coming soon', needs: '', cost: 'Free', effect: 'none' },
    { id: 'festival-greeting', name: 'Festival greeting', description: 'A seasonal greeting from your brand', group: 'seasonal', steps: [], version: 1, available: false, note: 'Coming soon', needs: '', cost: 'Free', effect: 'creates-copy' },
    { id: 'listing-kit', name: 'Listing kit', description: 'Flyer, story and post in one go', group: 'lifecycle', steps: [], version: 1, available: false, note: 'In AI Studio', needs: '', cost: 'Free', effect: 'creates-copy' },
  ];
  const skillQuery = slash?.[1].toLowerCase() ?? '';
  const matchesQuery = (entry: SkillEntry) => !skillQuery || entry.id.includes(skillQuery) || entry.name.toLowerCase().includes(skillQuery);
  const allSkills = [...serverEntries, ...localEntries];
  const recent = skillsOpen ? recentSkills() : [];
  const skillOptions: SkillEntry[] = !skillsOpen ? [] : (skillsTab === 'recent'
    ? recent.map(id => allSkills.find(entry => entry.id === id)).filter((entry): entry is SkillEntry => !!entry)
    : skillsTab === 'favourites' ? allSkills.filter(entry => favourites.includes(entry.id))
    : allSkills).filter(matchesQuery);
  const runSkill = (entry: SkillEntry) => {
    const skill = SKILLS.find(item => item.id === entry.id);
    if (skill && isPaidAction(skill.action.actionId) && outOfCredits) return;
    runtime.thread.composer.setText('');
    setPicker(null);
    noteSkillUsed(entry.id);
    if (!skill) {
      if (entry.id === 'fix-before-export') { setFixesOpen(true); if (home) document.querySelector<HTMLButtonElement>('.v3-assistant-export-toggle[aria-expanded=false]')?.click(); return; }
      const language = TRANSLATIONS.find(([name]) => entry.id === `headline-${name.toLowerCase()}`);
      if (language && skillHeadline) quickEditElement(skillHeadline, language[1]);
      return;
    }
    // Inputs the editor already knows (the unsaved listing price) are filled in; the action asks for anything else.
    const pendingPrice = getAssistantContext({ designId, propertyId: undefined }).pendingPrice;
    const inputs = pendingPrice && skill.inputs.some(input => input.arg === 'pendingPrice') ? { pendingPrice } : undefined;
    runtime.thread.append({ role: 'user', content: [{ type: 'text', text: `Use the ${skill.name} skill` }], runConfig: { custom: { skillId: skill.id, ...(inputs ? { inputs } : {}) } } });
  };
  const markElement = (id: string, on: boolean) => {
    const key = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(id) : id;
    document.querySelectorAll(`[data-element-id="${key}"]`).forEach(node => on ? node.setAttribute('data-v3-mention', 'true') : node.removeAttribute('data-v3-mention'));
  };
  const removeMention = (mention: AssistantMention) => {
    if (mention.kind === 'element') markElement(mention.id, false);
    setMentions(previous => previous.filter(item => item !== mention));
  };
  const setRole = (mention: AssistantMention, role: AssistantMention['role']) => setMentions(previous => previous.map(item => item === mention ? { ...item, role } : item));
  // Mentioned elements keep a purple ring with their role on the canvas while they are in the request.
  useEffect(() => {
    const marked = mentions.filter(mention => mention.kind === 'element');
    const apply = () => marked.forEach(mention => {
      const key = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(mention.id) : mention.id;
      document.querySelectorAll(`[data-element-id="${key}"]`).forEach(node => {
        node.setAttribute('data-v3-mention', 'true');
        node.setAttribute('data-v3-mention-label', `@${mention.label} · ${ROLE_LABELS[mention.role]}`);
      });
    });
    const frame = requestAnimationFrame(apply);
    return () => {
      cancelAnimationFrame(frame);
      document.querySelectorAll('[data-v3-mention-label]').forEach(node => { node.removeAttribute('data-v3-mention-label'); node.removeAttribute('data-v3-mention'); });
    };
  }, [mentions]);

  // The first message of a thread starts a History entry for it.
  useEffect(() => {
    if (activeId !== null || thread.messages.length === 0) return;
    const first = userText(thread.messages.find(message => message.role === 'user'));
    // A skill run is titled by the skill ("Use the Open house flyer skill" → "Open house flyer").
    const id = startConversation(/^Use the (.+) skill$/.exec(first)?.[1] ?? (first || 'New conversation'));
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
  // US-EDIT-055 (ADR-005): on a saved design the server gets only what it lacks — new messages and the current branch.
  // Sent shortly after the turn settles, so quick branch flips are one pass; flushed on switch and unmount.
  const conversationSync = useMemo(() => createConversationSync(assistantConversationsApi), []);
  const pendingSync = useRef<{ timer?: ReturnType<typeof setTimeout>; job?: { id: string; designId: string; title: string; thread: ExportedThread } }>({});
  const flushSync = () => {
    const state = pendingSync.current;
    clearTimeout(state.timer);
    const job = state.job;
    state.job = undefined;
    if (job) void conversationSync.sync(job.id, job);
  };
  useEffect(() => () => flushSync(), []);
  useEffect(() => {
    if (!activeId || thread.isRunning || thread.messages.length === 0) return;
    if (threadIds.current.get(activeId) !== runtime.threads.getState().mainThreadId) return;
    const exported = runtime.thread.export();
    saveConversationThread(activeId, exported);
    if (!designId) return;
    const title = useV3Assistant.getState().conversations.find(conversation => conversation.id === activeId)?.title ?? 'New conversation';
    const state = pendingSync.current;
    if (state.job && state.job.id !== activeId) flushSync();
    state.job = { id: activeId, designId, title, thread: exported as unknown as ExportedThread };
    clearTimeout(state.timer);
    state.timer = setTimeout(flushSync, SERVER_SAVE_DELAY_MS);
  }, [activeId, thread.isRunning, thread.messages, runtime, designId, conversationSync]);

  // History lists this design's saved conversations as well as this session's.
  useEffect(() => {
    if (view !== 'history' || !designId) return;
    let current = true;
    assistantConversationsApi.list(designId).then(saved => { if (current) mergeConversations(saved); }, () => {});
    return () => { current = false; };
  }, [view, designId]);

  const restoreConversation = async (id: string) => {
    const known = threadIds.current.get(id);
    if (known) { await runtime.threads.switchToThread(known); selectConversation(id); return; }
    let saved = getConversationThread(id) as ExportedMessageRepository | undefined;
    if (!saved && designId) {
      // US-EDIT-055: rebuilt from its messages on the branch that was current; a legacy conversation from its thread.
      const detail = await assistantConversationsApi.get(id);
      if (detail.messages?.length) {
        saved = fromServerMessages(detail) as unknown as ExportedMessageRepository;
        conversationSync.adopt(id, detail.messages.map(message => message.id), detail.currentLeafId, detail.title);
      } else if (detail.thread) {
        saved = fromServerThread(detail.thread);
        conversationSync.adopt(id, detail.thread.messages.map(({ message }) => message.id), detail.thread.headId ?? null, detail.title);
      }
      if (saved) saveConversationThread(id, saved);
    }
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

  // US-EDIT-060 (board C2-5): an Ask continued here. Open the copied conversation from the server, with the element's
  // @ chip (and any words that reached beyond it) in the composer and the option the Ask showed. Nothing is sent or run.
  const handoff = useV3Assistant(state => state.handoff);
  useEffect(() => {
    if (!handoff) return;
    const taken = takeAssistantHandoff();
    if (!taken) return;
    designSwitch.current = designSwitch.current.then(async () => {
      setView('chat');
      setPending(null);
      mergeConversations([{ id: taken.conversationId, title: taken.title, updatedAt: Date.now() }]);
      await restoreConversation(taken.conversationId);
      const mention = taken.mention;
      setMentions(mention ? [{ kind: 'element', id: mention.id, role: mention.role, label: mention.label }] : []);
      runtime.thread.composer.setText([mention ? `@${mention.label}` : '', taken.draft?.trim() ?? ''].filter(Boolean).join(' ') + (taken.draft ? '' : ' '));
      const index = taken.variantIndex ?? 0;
      if (index > 0) {
        // The copied result starts its preview as it renders; then show the option the Ask was on.
        let tries = 0;
        const pick = () => {
          if (useV3DesignPreview.getState().variants.length > index) { pickVariant(index); return; }
          if (++tries < 60) setTimeout(pick, 50);
        };
        pick();
      }
      requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
    }).catch(() => {});
  }, [handoff]);

  // While the open-house question is the latest message, typed text is the answer (time), sent as an action.
  const starterOrigin = React.useContext(StarterOriginContext);
  const awaiting = !thread.isRunning && thread.messages.at(-1)?.role === 'assistant'
    ? questionSource(thread.messages, thread.messages.length - 1, starterOrigin.current) : undefined;
  const awaitingTime = awaiting === 'make-version';
  // The "not in your listing" question takes a typed yes or no the same way.
  const awaitingUnlisted = awaiting === 'generate-background';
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
  useEffect(() => {
    if (!awaitingUnlisted) return;
    const composer = runtime.thread.composer;
    const question = runtime.thread.getState().messages.at(-1)?.content.find(part => part.type === 'data' && part.name === 'question');
    const args = (question as { data?: { args?: Record<string, unknown> } } | undefined)?.data?.args;
    let last: BackdropUnlistedAnswer | null = null;
    const sync = () => {
      const answer = typedUnlistedAnswer(composer.getState().text);
      if (answer === last) return;
      last = answer;
      composer.setRunConfig(answer ? backgroundAnswer(args, answer) : {});
    };
    sync();
    const unsubscribe = composer.subscribe(sync);
    return () => { unsubscribe(); composer.setRunConfig({}); };
  }, [awaitingUnlisted, runtime]);
  // The "change it in Listing too?" question (owner decision 2026-12-29) takes a typed yes or no the same way.
  const awaitingListing = awaiting === 'rewrite-text';
  useEffect(() => {
    if (!awaitingListing) return;
    const composer = runtime.thread.composer;
    const question = runtime.thread.getState().messages.at(-1)?.content.find(part => part.type === 'data' && part.name === 'question');
    const data = (question as { data?: { args?: Record<string, unknown>; options?: string[] } } | undefined)?.data;
    if (!data?.options?.includes(LISTING_CHANGE_ANSWERS.confirmed)) return;
    let last: ListingChangeAnswer | null = null;
    const sync = () => {
      const typed = typedUnlistedAnswer(composer.getState().text);
      const answer: ListingChangeAnswer | null = typed === 'include' ? 'confirmed' : typed === 'leave-out' ? 'declined' : null;
      if (answer === last) return;
      last = answer;
      composer.setRunConfig(answer ? listingChangeAnswer(data.args, answer) : {});
    };
    sync();
    const unsubscribe = composer.subscribe(sync);
    return () => { unsubscribe(); composer.setRunConfig({}); };
  }, [awaitingListing, runtime]);

  const lastAssistant = [...thread.messages].reverse().find(message => message.role === 'assistant');
  const latestParts = lastAssistant?.content ?? [];
  const latestSteps = latestParts.find(part => part.type === 'data' && part.name === 'steps') as { data?: { steps?: string[] } } | undefined;
  const latestError = latestParts.find(part => part.type === 'data' && part.name === 'error') as { data?: { message?: string } } | undefined;
  const announcementText = latestError?.data?.message ?? latestSteps?.data?.steps?.at(-1) ?? '';
  // Mounted empty; text arrives after mount so the polite region announces it.
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => { setAnnouncement(announcementText); }, [announcementText]);

  // Rewrite the headline: select it so its suggestions (Shorter, More premium, Translate) appear above the input.
  const headlineId = useCanvasStore(state => { void state.elements; return headlineElementId(); });
  const rewriteHeadline = () => {
    if (!headlineId) return;
    useCanvasStore.getState().selectElement(headlineId);
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  const collapse = () => {
    closeAssistant();
    setPlusOpen(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-assistant-toggle]')?.focus());
  };
  const runStarter = (starter: Starter) => {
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
    useDesignCheck.getState().clear();
    setMentions([]);
    setListingRemoved(false);
    excludeListing.current = false;
  };
  /** History's "Chat ↗" on a quick edit: a new chat with that element selected and the action in the box. */
  const chatAbout = async (elementId: string | null, text: string) => {
    await startNew();
    if (elementId) useCanvasStore.getState().selectElement(elementId);
    setAssistantDraft(text);
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  const choose = (id: string) => {
    setView('chat');
    void restoreConversation(id).catch(() => {});
  };
  const remove = async (id: string) => {
    if (useV3Assistant.getState().activeId === id) await startNew();
    if (pendingSync.current.job?.id === id) { clearTimeout(pendingSync.current.timer); pendingSync.current.job = undefined; }
    conversationSync.forget(id);
    threadIds.current.delete(id);
    removeConversation(id);
    if (designId) void assistantConversationsApi.remove(id).catch(() => {});
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.stopPropagation();
    if (plusOpen) { setPlusOpen(false); return; }
    if (view === 'history') { setView('chat'); return; }
    collapse();
  };
  // Free actions are never blocked; paid ones only when the server says 0 are left (AC4). Unknown quota blocks nothing (AC5).
  const card = (starter: Starter, description: string, Icon: typeof Sparkles) => <button type="button" className="v3-assistant-card" onClick={() => runStarter(starter)}
    disabled={outOfCredits && isPaidAction(starter.actionId)}>
    <span className="v3-assistant-card-icon" aria-hidden="true"><Icon /></span>
    <span className="v3-assistant-card-text"><span className="v3-assistant-card-title">{starter.label}</span><span className="v3-assistant-card-desc">{description}</span></span>
    {isPaidAction(starter.actionId) && <span className="v3-assistant-cost">{costLabelFor(starter.actionId)}</span>}
  </button>;

  // Context: the applied listing (facts) and the canvas selection (target), both shown above the input.
  const selectionName = selected ? (selected.name?.trim() || selected.type) : selectedIds.length > 1 ? `${selectedIds.length} elements` : '';
  const showSelection = selectedIds.length > 0 && !selectionRemoved;
  const markSelection = (on: boolean) => {
    for (const id of selectedIds) {
      const key = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(id) : id;
      document.querySelectorAll(`[data-element-id="${key}"]`).forEach(node => on ? node.setAttribute('data-v3-mention', 'true') : node.removeAttribute('data-v3-mention'));
    }
  };
  useEffect(() => () => markSelection(false));
  const quick = (option: string) => {
    if (selected) window.dispatchEvent(new CustomEvent<QuickEditRunDetail>(QUICK_EDIT_RUN_EVENT, { detail: { elementId: selected.id, option } }));
  };
  type Suggestion = { label: string; run: () => void };
  let suggestLabel = '';
  let suggestions: Suggestion[] = [];
  let translatable = false;
  if (selected && showSelection) {
    const noun = slotNoun(linkedSlot, selected.type);
    if (selected.type === 'text') {
      suggestLabel = `For the selected ${noun}`;
      translatable = !linkedSlot;
      const ask = (text: string) => runtime.thread.append({ role: 'user', content: [{ type: 'text', text }] });
      // Linked wording is rewritten through the panel: the server asks before the listing field changes (2026-12-29).
      const rewrite = (label: string, tone: 'shorter' | 'premium') =>
        ({ label, run: () => runStarter({ label: `${label} ${noun}`, actionId: 'rewrite-text', args: { targetId: selected.id, tone } }) });
      suggestions = linkedSlot ? [
        rewrite('Shorter', 'shorter'),
        rewrite('More premium', 'premium'),
        { label: 'Fit to box', run: () => quick('Fit to box') },
        { label: 'Make it stand out', run: () => ask(`Make the ${noun} stand out (style only, keep the wording)`) },
        { label: 'Match brand colour', run: () => ask(`Match the ${noun} to the brand colour (style only)`) },
      ]
        : [['Shorter', 'Shorter'], ['More premium', 'More premium'], ['Fit to box', 'Fit to box']].map(([label, option]) => ({ label, run: () => quick(option) }));
    } else if (selected.type === 'image' && !selected.icon) {
      suggestLabel = `For the selected ${noun}`;
      suggestions = [['Re-centre', 'Re-centre on the home'], ['Brighten', 'Brighten'], ['Warmer tone', 'Warmer tone']].map(([label, option]) => ({ label, run: () => quick(option) }));
      if (selected.slot?.startsWith('property.') && onOpenPanel) suggestions.push({ label: 'Use another listing photo', run: () => onOpenPanel('Listing') });
    }
  } else if (!home && view === 'chat' && !thread.isRunning && !emptyCanvas
    // A result already offers its own Next steps; design-level chips appear only after a plain reply.
    && !lastAssistant?.content.some(part => part.type === 'tool-call')) {
    suggestLabel = 'Suggested';
    suggestions = [
      { label: 'Open house version', run: () => runStarter(versionStarter('Open house')) },
      { label: 'Design ideas', run: () => actions['design-ideas']() },
      ...(fixCount > 0 ? [{ label: `Fix ${fixCount} ${fixCount === 1 ? 'thing' : 'things'}`, run: () => setFixesOpen(value => !value) }] : []),
    ];
  }
  const linkedLabel = (() => { const key = linkedSlot.replace(/^(property|agent)\./, ''); return key === 'amount' ? 'Price' : key.charAt(0).toUpperCase() + key.slice(1); })();
  // AC3 (US-PAY-122): daily limit overrides the normal placeholder.
  const placeholder = fairUse.dailyLimitReached ? 'Free AI requests are back at midnight IST'
    : selected && showSelection ? `Ask about the selected ${selectionName.toLowerCase()}…`
    : listingName ? `Ask about ${listingName}, or select an element…` : 'Ask for a change, or select an element…';
  const plusItem = (label: string, Icon: typeof Sparkles, run: () => void) => <button type="button" role="menuitem" onClick={() => { setPlusOpen(false); run(); }}><Icon aria-hidden="true" />{label}</button>;
  // A pill-started request carries its action's cost; typed text shows the cost of the paid wording it contains (AC6).
  // A pending question prices its answer by the action that asked it (an open-house answer is make-version, free).
  const questionAction = !thread.isRunning && thread.messages.at(-1)?.role === 'assistant'
    ? questionSource(thread.messages, thread.messages.length - 1, starterOrigin.current) : undefined;
  const answeringAction = assistantActionIds.has(questionAction ?? '') ? questionAction as AssistantActionId : null;
  const sendActionId = pending ? pending.actionId : answeringAction ?? detectTypedCost(draft).actionId;
  const sendCost = sendActionId ? costLabelFor(sendActionId) : 'Free';
  const sendPaid = isPaidAction(sendActionId);
  // AC3 (US-PAY-122): daily limit blocks free sends; paid sends stay enabled per AC5.
  const sendBlocked = (outOfCredits && sendPaid) || (fairUse.dailyLimitReached && !sendPaid);

  // US-EDIT-081: fixes open the editor's own panels and reuse the rewrite action.
  const checkHandlers: DesignCheckHandlers = {
    openPanel: (name: CheckPanel) => { closeAssistant(); onOpenPanel?.(name); },
    shorterHeadline: (elementId: string) => {
      const element = useCanvasStore.getState().elements.find(item => item.id === elementId);
      runStarter({ label: 'Make the headline shorter', actionId: 'rewrite-text', args: { elementId, tone: 'shorter', ...(element?.type === 'text' ? { sourceText: element.content } : {}) } });
    },
  };
  // US-EDIT-081 AC5: Review & export runs the check first. An unchanged design is not checked again: a clean one
  // opens the export dialog, one with problems shows its answer. A check that finds nothing, or fails, opens the dialog.
  useEffect(() => {
    const onCheck = () => {
      const check = useDesignCheck.getState();
      const thread = runtime.thread.getState();
      if (thread.isRunning) { openExportReview(); return; }
      if (check.messageId && check.revision === currentRevision()) {
        if (check.clean) openExportReview();
        else { setView('chat'); openAssistant(); }
        return;
      }
      setView('chat');
      openAssistant();
      let started = false;
      const stop = runtime.thread.subscribe(() => {
        const state = runtime.thread.getState();
        if (state.isRunning) { started = true; return; }
        if (!started) return;
        stop();
        if (!useDesignCheck.getState().exportWhenDone) return;
        useDesignCheck.setState({ exportWhenDone: false });
        const content = state.messages[state.messages.length - 1]?.content ?? [];
        const failed = content.some(part => part.type === 'data' && part.name === 'error');
        const result = content.find(part => part.type === 'tool-call' && part.toolName === 'check-design') as { result?: unknown } | undefined;
        if (failed || (isDesignCheckResult(result?.result) && !result!.result.problems.length)) openExportReview();
      });
      runDesignCheck(runtime, true);
    };
    window.addEventListener(CHECK_BEFORE_EXPORT_EVENT, onCheck);
    return () => window.removeEventListener(CHECK_BEFORE_EXPORT_EVENT, onCheck);
  }, [runtime]);
  return <CheckHandlersContext.Provider value={checkHandlers}><StarterContext.Provider value={runStarter}><aside ref={panelRef} className="v3-assistant-panel" aria-label="AI Assistant" hidden={!open} onKeyDown={onKeyDown}>
    <header className="v3-assistant-header">
      <h2><AssistantIcon /><span className="v3-assistant-title">{!home && view === 'chat' && activeTitle ? activeTitle : 'Assistant'}</span></h2>
      {/* US-PAY-129 AC1: the balance in credits, with designs' worth. */}
      {credits && <span className="v3-assistant-quota">{creditsLeftLabel(credits)}</span>}
      <button type="button" className="v3-assistant-icon" aria-label="New chat" title="New chat" onClick={() => void startNew()}><Plus aria-hidden="true" /></button>
      <button type="button" className="v3-assistant-icon" aria-label="History" title="History" aria-pressed={view === 'history'} onClick={() => setView(view === 'history' ? 'chat' : 'history')}><History aria-hidden="true" /></button>
      <button type="button" className="v3-assistant-icon" aria-label="Close Assistant" title="Collapse" onClick={collapse}><PanelRightClose aria-hidden="true" /></button>
    </header>
    {outOfCredits && <Link href="/pricing" className="v3-assistant-plans">{paidGate.blockedLabel} · See plans</Link>}
    <div className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div>
    {view === 'history' ? <nav className="v3-assistant-history" aria-label="Conversations">
      <div className="v3-assistant-history-top">
        <label className="v3-assistant-history-search"><Search aria-hidden="true" />
          <input type="search" aria-label="Search conversations" placeholder="Search conversations" value={historyQuery} onChange={event => setHistoryQuery(event.target.value)} /></label>
        <button type="button" className="v3-assistant-new" aria-label="New conversation" onClick={() => void startNew()}><Plus aria-hidden="true" />New chat</button>
      </div>
      <div className="v3-assistant-history-tabs" role="tablist" aria-label="History filter">
        {([['all', 'All'], ['chats', `Chats · ${conversations.length}`], ['quick', 'Quick edits']] as const).map(([tab, label]) =>
          <button key={tab} type="button" role="tab" id={`v3-history-tab-${tab}`} aria-selected={historyTab === tab} aria-controls="v3-history-panel"
            onClick={() => setHistoryTab(tab)}>{label}</button>)}
      </div>
      <div id="v3-history-panel" role="tabpanel" aria-labelledby={`v3-history-tab-${historyTab}`} className="v3-assistant-history-panel">
      {historyTab !== 'quick' && <>
      {historyTab === 'all' && <h3 className="v3-assistant-history-heading">Chats</h3>}
      {conversations.length === 0 ? <p>No conversations yet.</p> : historyGroups.length === 0 ? <p>No conversations match “{historyQuery.trim()}”.</p>
        : historyGroups.map(group => <section key={group.label} aria-label={group.label} className="v3-assistant-history-group">
          <h3>{group.label}</h3>
          <ul>{group.items.map(conversation => <li key={conversation.id}>
            <button type="button" aria-current={conversation.id === activeId ? 'true' : undefined} onClick={() => choose(conversation.id)}
              aria-label={conversation.title} aria-describedby={conversation.status || conversation.updatedAt ? `v3-history-sub-${conversation.id}` : undefined}>
              <span className="v3-assistant-history-title"><AssistantText text={conversation.title} /></span>
              {(conversation.status || conversation.updatedAt) && <span className="v3-assistant-history-sub" id={`v3-history-sub-${conversation.id}`}>{[conversation.status, ago(conversation.updatedAt)].filter(Boolean).join(' · ')}</span>}
            </button>
            <button type="button" className="v3-assistant-history-delete" aria-label={`Delete ${conversation.title}`} title="Delete" onClick={() => void remove(conversation.id)}><Trash2 aria-hidden="true" /></button>
          </li>)}</ul>
        </section>)}
      </>}
      {historyTab !== 'chats' && <section aria-label="Quick edits" className="v3-assistant-history-quick">
        {historyTab === 'all' && <h3 className="v3-assistant-history-heading">Quick edits · by session</h3>}
        <QuickEditsHistory designId={designId ?? null} onChat={(elementId, text) => void chatAbout(elementId, text)} />
      </section>}
      </div>
    </nav> : home && designFromListing ? <DesignFromListingCard propertyId={appliedPropertyId} onClose={() => setDesignFromListing(false)}
      onOpenListing={() => { setDesignFromListing(false); actions['open-listing'](); }} />
    : home ? <section className="v3-assistant-home" aria-label="Start">
      <div className="v3-assistant-intro">
        <h3>{emptyCanvas ? `Your blank ${formatName ?? 'page'} is ready` : 'What do you want to make?'}</h3>
        {emptyCanvas && <p>Choose a template in the left toolbar, or add your own text and photos. Once something is on the page, select it and ask me to change it.</p>}
        <p>{listingName ? 'I work from your listing and this design.' : 'Apply a listing so I can use its facts.'}</p>
      </div>
      <div className="v3-assistant-listing-card">
        <span className="v3-assistant-listing-icon" aria-hidden="true"><House /></span>
        <span className="v3-assistant-listing-text"><strong>{listingName || 'No listing applied'}</strong>
          <span>{[listingName ? listingMeta : '', `${photoCount} ${photoCount === 1 ? 'photo' : 'photos'}`].filter(Boolean).join(' · ')}</span></span>
        <button type="button" onClick={() => actions['open-listing']()}>{!listingName ? 'Choose listing' : photoCount === 0 ? 'Add photos' : 'Open listing'}</button>
      </div>
      {!emptyCanvas && <ExportCheckCard onOpenListing={() => actions['open-listing']()} />}
      <p className="v3-assistant-section">Suggested</p>
      <div className="v3-assistant-cards">
        {!emptyCanvas && <button type="button" className="v3-assistant-card v3-assistant-card-check" onClick={() => runDesignCheck(runtime)}>
          <span className="v3-assistant-card-icon" aria-hidden="true"><ShieldCheck /></span>
          <span className="v3-assistant-card-text"><span className="v3-assistant-card-title">Check before you send</span><span className="v3-assistant-card-desc">Listing facts, placeholders and layout. Also runs when you press Review &amp; export · Free</span></span>
        </button>}
        {emptyCanvas ? <>
          {studioHref && <Link href={studioHref} className="v3-assistant-card">
            <span className="v3-assistant-card-icon" aria-hidden="true"><LayoutTemplate /></span>
            <span className="v3-assistant-card-text"><span className="v3-assistant-card-title">Pick a template in Studio</span><span className="v3-assistant-card-desc">Studio makes a first version for you from a template you like · Free</span></span>
          </Link>}
          {<button type="button" className="v3-assistant-card" onClick={() => setDesignFromListing(true)} disabled={outOfCredits}>
            <span className="v3-assistant-card-icon" aria-hidden="true"><Sparkles /></span>
            <span className="v3-assistant-card-text"><span className="v3-assistant-card-title">Design from my listing</span><span className="v3-assistant-card-desc">An AI design from your photo, or an illustrative image</span></span>
            <span className="v3-assistant-cost">{AI_DESIGN_COST_LABEL}</span>
          </button>}
          {card({ label: 'Design ideas from my listing', actionId: 'design-ideas' }, 'Layouts built from your listing facts', LayoutGrid)}
          {card({ label: 'Generate a background', actionId: 'generate-background' }, 'A new backdrop; your text stays', Sparkles)}
        </> : <>
          <div className="v3-assistant-card v3-assistant-card-group">
            <span className="v3-assistant-card-icon" aria-hidden="true"><Layers /></span>
            <span className="v3-assistant-card-text"><span className="v3-assistant-card-title">Make a version</span><span className="v3-assistant-card-desc">Updates this design for the next step of the sale</span>
              <span className="v3-assistant-versions" role="group" aria-label="Make a version">
                {VERSIONS.map(version => <button type="button" key={version} onClick={() => runStarter(versionStarter(version))}>{version}</button>)}
              </span>
            </span>
          </div>
          {<button type="button" className="v3-assistant-card" onClick={() => setDesignFromListing(true)} disabled={outOfCredits}>
            <span className="v3-assistant-card-icon" aria-hidden="true"><Sparkles /></span>
            <span className="v3-assistant-card-text"><span className="v3-assistant-card-title">Design from my listing</span><span className="v3-assistant-card-desc">An AI design from your photo, or an illustrative image</span></span>
            <span className="v3-assistant-cost">{AI_DESIGN_COST_LABEL}</span>
          </button>}
          {card({ label: 'Design ideas from my listing', actionId: 'design-ideas' }, 'Fresh layouts using your facts', LayoutGrid)}
          {headlineId && <button type="button" className="v3-assistant-card" onClick={rewriteHeadline}>
            <span className="v3-assistant-card-icon" aria-hidden="true"><Type /></span>
            <span className="v3-assistant-card-text"><span className="v3-assistant-card-title">Rewrite the headline</span><span className="v3-assistant-card-desc">Shorter, more premium, Hindi or Gujarati</span></span>
          </button>}
          {card({ label: 'Generate a background', actionId: 'generate-background' }, 'A new backdrop; your text stays', Sparkles)}
        </>}
      </div>
      <p className="v3-assistant-hint"><kbd>Enter</kbd> to send · <kbd>Shift</kbd>+<kbd>Enter</kbd> new line · <kbd>@</kbd> context · <kbd>/</kbd> skills</p>
    </section> : <ThreadPrimitive.Root className="v3-assistant-thread">
      <ThreadPrimitive.Viewport className="v3-assistant-viewport">
        <ThreadPrimitive.Messages components={{ UserMessage, AssistantMessage, UserEditComposer }} />
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>}
    <div className="v3-assistant-compose">
      {fixesOpen && !home && <ExportCheckCard onOpenListing={() => actions['open-listing']()} defaultExpanded />}
      {linkedSlot && showSelection && selected?.type === 'text' && <button type="button" className="v3-assistant-linked-link" onClick={() => actions['open-listing']()}>Change the {linkedLabel.toLowerCase()} in Listing →</button>}
      {sendBlocked && sendPaid && draft.trim() && creditsDismissed !== draft && <div className="v3-assistant-credits" role="alert">
        <p><strong>{paidGate.blockedLabel}</strong></p>
        <p>This costs {sendCost}. Free actions still work. Your request is saved.</p>
        <div><Link href="/pricing" className="v3-assistant-credits-plans">See plans</Link><button type="button" onClick={() => setCreditsDismissed(draft)}>Not now</button></div>
      </div>}
      {fairUse.dailyLimitReached && <div className="v3-assistant-daily-limit" role="status">
        <p><strong>Daily limit reached</strong> · resets at midnight IST</p>
        <p>Paid skills and manual editing still work.</p>
      </div>}
      {suggestions.length > 0 && <div className="v3-assistant-suggest" role="group" aria-label={suggestLabel}>
        <span>{suggestLabel}</span>
        <div>{suggestions.map(suggestion => <button type="button" key={suggestion.label} onClick={suggestion.run}>{suggestion.label}</button>)}
          {translatable && <span className="v3-assistant-translate" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setTranslateOpen(false); }}>
            <button type="button" aria-haspopup="menu" aria-expanded={translateOpen} onClick={() => setTranslateOpen(value => !value)}>Translate<ChevronDown aria-hidden="true" /></button>
            {translateOpen && <span role="menu" aria-label="Translate to" className="v3-assistant-translate-menu">
              {TRANSLATIONS.map(([name, option]) => <button type="button" role="menuitem" key={option} onClick={() => { setTranslateOpen(false); quick(option); }}>{name} <span lang={name === 'Gujarati' ? 'gu' : name === 'Marathi' ? 'mr' : 'hi'}>{option}</span></button>)}
            </span>}
          </span>}</div>
      </div>}
      <ComposerPrimitive.Root className="v3-assistant-composer">
        {skillsOpen && <SkillsMenu entries={skillOptions} unavailable={unavailableSkills.filter(matchesQuery)} active={activeOption} tab={skillsTab} favourites={favourites}
          onTab={tab => { setSkillsTab(tab); setActiveOption(0); }} onHover={setActiveOption} onRun={runSkill} onFavourite={id => setFavourites(toggleFavouriteSkill(id))} />}
        {options.length > 0 && <div className="v3-assistant-mention-panel">
          <div className="v3-assistant-mention-query" aria-hidden="true"><span>@</span>{picker?.query ? <strong>{picker.query}</strong> : <span className="v3-assistant-mention-hint">{MENTION_SEARCH_HINT}</span>}</div>
          <div className="v3-assistant-mentions" role="listbox" id="v3-assistant-mention-list" aria-label="Mention">
            {MENTION_SECTIONS.map(section => {
              const rows = options.map((option, index) => ({ option, index })).filter(({ option }) => mentionSection(option.kind) === section);
              return rows.length > 0 && <div key={section} role="group" aria-label={section}>
                <span className="v3-assistant-skills-group" aria-hidden="true">{section}</span>
                {rows.map(({ option, index }) => <div key={`${option.kind}:${option.id}`} role="option" id={`v3-mention-${index}`} aria-selected={index === activeOption}
                  className="v3-assistant-mention-option" onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActiveOption(index)} onClick={() => pickMention(option)}>
                  {option.thumb ? <img src={option.thumb} alt="" /> : <span className={`v3-assistant-mention-kind v3-assistant-mention-${option.kind}`} aria-hidden="true">{option.kind === 'fact' ? <House /> : <Layers />}</span>}
                  <span className="v3-assistant-mention-text"><strong>{option.label}</strong>{option.detail && <span>{option.detail}</span>}</span>
                  <span className="v3-assistant-mention-role" aria-hidden="true">{option.kind === 'element' ? ROLE_LABELS.target : FACTS_LABEL}</span>
                </div>)}
              </div>;
            })}
          </div>
          <div className="v3-assistant-mention-foot" aria-hidden="true"><span>↑↓ move · Enter add · Esc close</span><span>{mentions.length} of {ASSISTANT_MENTION_MAX} context items</span></div>
        </div>}
        {((listingName && !listingRemoved) || showSelection || mentions.length > 0) && <div className="v3-assistant-context" role="group" aria-label="Context">
          {showSelection && <span className="v3-assistant-chip v3-assistant-chip-target" onMouseEnter={() => markSelection(true)} onMouseLeave={() => markSelection(false)}>
            <span className="v3-assistant-chip-role">Selected</span>{selectionName}
            {linkedSlot && <span className="v3-assistant-chip-linked" title="Its wording comes from the listing">Linked · Listing → {linkedLabel}</span>}
            <button type="button" aria-label={`Remove ${selectionName} from this request`} onClick={() => { markSelection(false); setSelectionRemoved(true); excludeSelection.current = true; }}><X aria-hidden="true" /></button>
          </span>}
          {mentions.map(mention => <span key={`${mention.kind}:${mention.id}`} className={`v3-assistant-chip v3-assistant-chip-mention v3-assistant-chip-${mention.role}`}
            onMouseEnter={() => mention.kind === 'element' && markElement(mention.id, true)} onMouseLeave={() => mention.kind === 'element' && markElement(mention.id, false)}>
            {mention.kind === 'element'
              ? <select className="v3-assistant-chip-role" aria-label={`Role of @${mention.label}`} value={mention.role}
                onChange={event => setRole(mention, event.target.value as AssistantMention['role'])}>
                <option value="target">{ROLE_LABELS.target}</option><option value="reference">{ROLE_LABELS.reference}</option>
              </select>
              : <span className="v3-assistant-chip-role">{FACTS_LABEL}</span>}
            @{mention.label}
            <button type="button" aria-label={`Remove @${mention.label}`} onClick={() => removeMention(mention)}><X aria-hidden="true" /></button>
          </span>)}
          {listingName && !listingRemoved && <span className="v3-assistant-chip v3-assistant-chip-facts" title="Facts come from this listing"><House aria-hidden="true" />{listingName}
            <button type="button" aria-label={`Don't use ${listingName} in this chat`} onClick={() => { setListingRemoved(true); excludeListing.current = true; }}><X aria-hidden="true" /></button>
          </span>}
        </div>}
        <div className="v3-assistant-input-wrap">
        {mentions.length > 0 && <div ref={mirrorRef} className="v3-assistant-input-mirror" aria-hidden="true">{highlightMentions(draft, mentions.map(mention => mention.label))}{'\u200b'}</div>}
        <ComposerPrimitive.Input ref={inputRef} aria-label="Ask the Assistant" placeholder={placeholder} rows={1} maxRows={6}
          aria-autocomplete="list" aria-expanded={options.length > 0 || skillOptions.length > 0}
          aria-controls={skillOptions.length > 0 ? 'v3-assistant-skill-list' : options.length > 0 ? 'v3-assistant-mention-list' : undefined}
          aria-activedescendant={skillOptions.length > 0 ? `v3-skill-${activeOption}` : options.length > 0 ? `v3-mention-${activeOption}` : undefined}
          onInput={updatePicker} onClick={updatePicker} onBlur={() => setPicker(null)}
          onKeyUp={event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) updatePicker(); }}
          onKeyDown={event => {
            if (skillOptions.length > 0) {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                setActiveOption(index => (index + (event.key === 'ArrowDown' ? 1 : skillOptions.length - 1)) % skillOptions.length);
                return;
              }
              if (event.key === 'Enter' || event.key === 'Tab') { event.preventDefault(); runSkill(skillOptions[activeOption] ?? skillOptions[0]); return; }
            }
            if (skillsOpen && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setSkillsDismissed(draft); return; }
            if (options.length > 0) {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                setActiveOption(index => (index + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length);
                return;
              }
              if (event.key === 'Enter' || event.key === 'Tab') { event.preventDefault(); pickMention(options[activeOption] ?? options[0]); return; }
              if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setPicker(null); return; }
            }
            if (sendBlocked && event.key === 'Enter' && !event.shiftKey) event.preventDefault();
          }}
          onScroll={event => { if (mirrorRef.current) mirrorRef.current.scrollTop = event.currentTarget.scrollTop; }}
          cancelOnEscape={false} unstable_focusOnRunStart={false} unstable_focusOnScrollToBottom={false} unstable_focusOnThreadSwitched={false} submitMode="enter" />
        </div>
        <div className="v3-assistant-composer-row">
          <div className="v3-assistant-plus" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPlusOpen(false); }}>
            <button type="button" className="v3-assistant-plus-button" aria-label="Add photo, template or listing" aria-haspopup="menu" aria-expanded={plusOpen} onClick={() => setPlusOpen(!plusOpen)}><Plus aria-hidden="true" /></button>
            {plusOpen && <div role="menu" aria-label="Add" className="v3-assistant-plus-menu">
              {onOpenPanel && plusItem('Upload a photo', Upload, () => onOpenPanel('Uploads'))}
              {plusItem('Pick a template', LayoutTemplate, onPickTemplate)}
              {plusItem('Open listing', House, () => actions['open-listing']())}
            </div>}
          </div>
          <span className="v3-assistant-composer-hint" aria-hidden="true"><kbd>@</kbd> context · <kbd>/</kbd> skills</span>
          {thread.isRunning
            ? <ComposerPrimitive.Cancel className="v3-assistant-stop" aria-label="Stop"><Square aria-hidden="true" /><span>Stop</span></ComposerPrimitive.Cancel>
            : <ComposerPrimitive.Send className="v3-assistant-send" disabled={sendBlocked} aria-label={sendPaid ? `Send · ${sendCost}` : 'Send'}>
              {sendPaid && <span className="v3-assistant-send-cost">{sendCost}</span>}<ArrowUp aria-hidden="true" />
            </ComposerPrimitive.Send>}
        </div>
      </ComposerPrimitive.Root>
    </div>
  </aside></StarterContext.Provider></CheckHandlersContext.Provider>;
}
