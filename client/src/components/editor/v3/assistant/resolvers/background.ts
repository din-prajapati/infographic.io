import { leftOutMessage } from './designFromListing';
import { unavailableResult, type ResolvedResult, type ResultResolver } from './index';
import { generationsApi } from '../../../../../lib/api';
import { ApiError } from '../../../../../lib/queryClient';
import { deriveOrientationFromCanvas } from '../../../../../lib/canvasState';
import { createImageElement } from '../../../../../lib/canvasUtils';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3DesignPreview, type AssistantCandidate } from '../../../../../hooks/useV3DesignPreview';
import { keepCandidate } from '../../../../../lib/v3AssistantApply';
import type { AiImageLabelState, CanvasElement, ImageElement } from '../../../../../lib/canvasTypes';

/**
 * US-EDIT-051 — Generate a background. The server action prepared `{ propertyId, mood, requestId, names }`; this
 * starts `POST /infographics/generations` with `backdrop` (US-EDIT-062), follows its status, and previews up to three
 * text-free backdrops. Only the background layer changes; every other element is the committed object as-is (AC3).
 *
 * The browser never sends a photo: the server finds the listing photo itself. The server prices and charges the run
 * (US-EDIT-063); this file never charges. One press = one `requestId`: a network retry of the start reuses it (the
 * server returns the first generation), and a remounted card reuses the same run instead of starting another.
 */
export const BACKDROPS_FAILED = "The backdrops didn't finish. Your design is unchanged. No credits were used.";
export const BACKDROPS_NEED_LISTING = 'Save this listing first, so the backdrop can use its photo.';
export const BACKDROPS_NO_CREDITS = 'Not enough credits';
export const BACKDROPS_TYPICAL_HOME_NOTE = 'These show a typical home, not your property.';
export const BACKDROPS_NO_PHOTO_NOTE = 'Made without a listing photo. Add one in Listing for backdrops that match it.';

const POLL_MS = 2000;
const MAX_POLLS = 150;
const MAX_POLL_ERRORS = 3;
const MAX_CANDIDATES = 3;
/** Retries of the start after a network or server error: same requestId, so never a second run or charge. */
const START_RETRIES = 2;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** The agent said yes to a feature the Listing lacks: say what that means for the label. */
export const addedMessage = (features: readonly string[]) =>
  `You chose to include ${features.join(', ')}, not in your listing. The image is labelled "Illustrative image".`;

/** 1080 × 1350 and the like; a portrait image is otherwise 9:16. */
const isFourByFive = (width: number, height: number) => height > 0 && Math.abs(width / height - 0.8) < 0.01;
const failed = (): ResolvedResult => ({ status: 'notice', message: BACKDROPS_FAILED, actions: [] });
const noCredits = (): ResolvedResult => ({ status: 'notice', message: BACKDROPS_NO_CREDITS, actions: [{ label: 'See plans', action: 'see-plans' }] });
const needsListing = (): ResolvedResult => ({ status: 'notice', message: BACKDROPS_NEED_LISTING, actions: [{ label: 'Open Listing', action: 'open-listing' }] });
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
/** A start worth retrying with the same requestId: no response, or a server error. Never a 4xx (incl. 402). */
const retryable = (error: unknown) => !(error instanceof ApiError) || error.status === 0 || error.status >= 500;

async function start(body: Parameters<typeof generationsApi.generate>[0]): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      const started = await generationsApi.generate(body);
      if (!started?.id) throw new ApiError('No generation id', 502);
      return started.id;
    } catch (error) {
      if (attempt >= START_RETRIES || !retryable(error)) throw error;
      await wait(1000 * (attempt + 1));
    }
  }
}

async function follow(id: string, onStep: (label: string) => void): Promise<boolean> {
  let errors = 0;
  let last = '';
  for (let poll = 0; poll < MAX_POLLS; poll++) {
    try {
      const status = await generationsApi.getStatus(id);
      const label = typeof status.stepLabel === 'string' ? status.stepLabel.trim() : '';
      if (label && label !== last) { last = label; onStep(label); }
      if (status.status === 'completed') return true;
      if (status.status === 'failed') return false;
    } catch {
      // Status reads are free; a few misses are tolerated.
      if (++errors > MAX_POLL_ERRORS) return false;
    }
    await wait(POLL_MS);
  }
  return false;
}

/**
 * Swap only the backdrop layer; every other element (text, photo) is the committed object as-is (AC3).
 * ADR-007 §2a: a photo-based backdrop carries the Illustrative label; a decorative one carries none (an old label on the
 * replaced backdrop is dropped, since it described a different image).
 */
export function withBackdrop(elements: CanvasElement[], url: string, name: string, label?: AiImageLabelState): CanvasElement[] {
  const labelled = (el: ImageElement): ImageElement => {
    const { aiLabel: _previous, ...rest } = el;
    return label ? { ...rest, aiLabel: { ...label } } : rest;
  };
  const index = elements.findIndex(el => el.type === 'image' && (el as ImageElement).aiComposition === 'background');
  if (index >= 0) {
    return elements.map((el, i) => (i === index ? labelled({ ...(el as ImageElement), src: url, aiSourceUrl: url }) : el));
  }
  const { canvasWidth, canvasHeight } = useCanvasStore.getState();
  const lowest = elements.reduce((min, el) => Math.min(min, el.zIndex ?? 0), 0);
  const backdrop: ImageElement = {
    ...createImageElement(url, 0, 0, canvasWidth, canvasHeight), name: `Backdrop · ${name}`,
    zIndex: lowest - 1, objectFit: 'cover', isAiImport: true, aiSourceUrl: url, aiComposition: 'background',
  };
  return [labelled(backdrop), ...elements];
}

async function creditsLine(charged: number): Promise<string> {
  const used = `${charged} ${charged === 1 ? 'credit' : 'credits'} used`;
  try {
    const credits = await generationsApi.getCredits();
    if (credits?.remaining === -1) return used;
    if (typeof credits?.remaining === 'number' && credits.remaining >= 0) return `${used} · ${credits.remaining} left`;
  } catch { /* the balance is shown only when the server reports it */ }
  return used;
}

async function runBackdrop(payload: { propertyId: string; mood: string; acceptedFeatures: string[]; requestId: string; names: string[] }, onStep: (label: string) => void): Promise<ResolvedResult> {
  let id: string;
  const { canvasWidth, canvasHeight } = useCanvasStore.getState();
  try {
    id = await start({
      prompt: 'Generate a background',
      // The shape of the canvas; without it the server makes a landscape image and the canvas crops it.
      orientation: deriveOrientationFromCanvas(canvasWidth, canvasHeight),
      backdrop: { propertyId: payload.propertyId, requestId: payload.requestId,
        ...(isFourByFive(canvasWidth, canvasHeight) ? { shape: '4x5' as const } : {}), ...(payload.mood ? { mood: payload.mood } : {}),
        ...(payload.acceptedFeatures.length ? { acceptedFeatures: payload.acceptedFeatures } : {}) },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 402) return noCredits();
    if (error instanceof ApiError && error.status === 404) return needsListing();
    if (error instanceof ApiError && error.status === 400 && error.code === 'refused') {
      return { status: 'notice', message: error.message, actions: [] };
    }
    return failed();
  }

  if (!await follow(id, onStep)) return failed();
  let variations: Awaited<ReturnType<typeof generationsApi.getVariations>>;
  try {
    variations = await generationsApi.getVariations(id);
  } catch { return failed(); }
  const list = (Array.isArray(variations) ? variations : [])
    .filter(v => typeof v?.imageUrl === 'string' && /^https:\/\//i.test(v.imageUrl))
    .slice(0, MAX_CANDIDATES);
  if (!list.length) return failed();
  const charged = list.find(v => typeof v.creditsCharged === 'number')?.creditsCharged ?? 0;
  // ADR-007 §2a: the server says whether the listing photo was used. Photo-based → Illustrative label against the run's
  // audit; without an audit id it is not shown at all (never an unlabelled photo-based image).
  const usedPhoto = list[0].backdropUsedPhoto === true;
  const auditId = list.find(v => typeof v.auditId === 'string' && v.auditId)?.auditId;
  // So does one showing a feature the Listing lacks, which the agent was asked about and kept (owner decision 2026-12-19).
  const added = Array.from(new Set(list.flatMap(v => (Array.isArray(v.addedFeatures) ? v.addedFeatures : []))));
  // And so does a typical home for the Listing, made from words (owner decision 2026-12-20).
  const showsHome = list[0].backdropShowsHome === true;
  const needsLabel = usedPhoto || showsHome || added.length > 0;
  if (needsLabel && !auditId) return failed();
  const label: AiImageLabelState | undefined = needsLabel && auditId ? { kind: 'illustrative', on: true, auditId } : undefined;
  const costLabel = await creditsLine(charged);
  // Features the Listing lacks were removed from the mood by the server; say which, so the result isn't a surprise.
  const leftOut = Array.from(new Set(list.flatMap(v => (Array.isArray(v.leftOutFeatures) ? v.leftOutFeatures : []))));
  const note = [leftOut.length ? leftOutMessage(leftOut) : '', added.length ? addedMessage(added) : '', showsHome ? BACKDROPS_TYPICAL_HOME_NOTE : usedPhoto ? '' : BACKDROPS_NO_PHOTO_NOTE].filter(Boolean).join(' ');

  const committed = useCanvasStore.getState().elements;
  const variantNames = list.map((_, i) => payload.names[i]?.trim() || `Backdrop ${i + 1}`);
  const candidates: AssistantCandidate[] = list.map((v, i) => ({ kind: 'design', elements: withBackdrop(committed, v.imageUrl, variantNames[i], label) }));
  return {
    status: 'ready', title: 'New backdrops', candidates,
    variants: variantNames.map((name, i) => ({ name, thumbnail: list[i].imageUrl })),
    changed: ['Backdrop'], notTouched: ['photo', 'wording', 'facts'], costLabel,
    ...(note ? { note } : {}),
    onKeep: () => {
      // An old card must never keep another result's proposal.
      if (JSON.stringify(useV3DesignPreview.getState().variants) !== JSON.stringify(candidates)) return { kept: false, skipped: [] };
      return keepCandidate();
    },
  };
}

/** One run per press (requestId): a remounted card joins it instead of starting another. */
type Run = { result: Promise<ResolvedResult>; step: string; listeners: Set<(label: string) => void> };
const runs = new Map<string, Run>();

/** Test hook. */
export function forgetBackdropRuns(): void { runs.clear(); }

export const resolveBackground: ResultResolver = (data, onProgress) => {
  const payload = data as { kind?: unknown; propertyId?: unknown; mood?: unknown; requestId?: unknown; names?: unknown; acceptedFeatures?: unknown } | null;
  if (payload?.kind !== 'background' || typeof payload.requestId !== 'string' || !UUID_V4.test(payload.requestId)) return unavailableResult();
  // AC6: no saved Property → nothing starts.
  if (typeof payload.propertyId !== 'string' || !payload.propertyId.trim()) return needsListing();
  const requestId = payload.requestId;
  const existing = runs.get(requestId);
  if (existing) {
    if (onProgress) {
      existing.listeners.add(onProgress);
      if (existing.step) onProgress(existing.step);
    }
    return existing.result;
  }
  const run: Run = { result: Promise.resolve(unavailableResult()), step: '', listeners: new Set(onProgress ? [onProgress] : []) };
  runs.set(requestId, run);
  const names = Array.isArray(payload.names) ? payload.names.filter((n): n is string => typeof n === 'string') : [];
  const acceptedFeatures = Array.isArray(payload.acceptedFeatures) ? payload.acceptedFeatures.filter((f): f is string => typeof f === 'string') : [];
  run.result = runBackdrop(
    { propertyId: payload.propertyId, acceptedFeatures, mood: typeof payload.mood === 'string' ? payload.mood.trim() : '', requestId, names },
    label => { run.step = label; run.listeners.forEach(listener => listener(label)); },
  ).finally(() => run.listeners.clear());
  return run.result;
};
