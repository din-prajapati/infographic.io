import { unavailableResult, type ResolvedResult, type ResultResolver } from './index';
import { generationsApi } from '../../../../../lib/api';
import { ApiError } from '../../../../../lib/queryClient';
import { createImageElement } from '../../../../../lib/canvasUtils';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { useV3DesignPreview, type AssistantCandidate } from '../../../../../hooks/useV3DesignPreview';
import { keepCandidate } from '../../../../../lib/v3AssistantApply';
import type { CanvasElement, ImageElement } from '../../../../../lib/canvasTypes';

const FAILED = "The backdrops didn't finish. Your design is unchanged.";
const POLL_MS = 2000;
const MAX_POLLS = 150;
const MAX_POLL_ERRORS = 3;
const MAX_CANDIDATES = 3;

const failed = (): ResolvedResult => ({ status: 'notice', message: FAILED, actions: [] });
const outOfQuota = (): ResolvedResult => ({ status: 'notice', message: '0 left this month',
  actions: [{ label: 'See plans', action: 'see-plans' }] });
// Without a photo the pipeline bakes text into the image, so no paid start happens (AC6).
const needsPhoto = (): ResolvedResult => ({ status: 'notice', message: 'Add a listing photo first so the backdrop can match it.',
  actions: [{ label: 'Open Listing', action: 'open-listing' }] });
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const isQuotaError = (error: unknown) => error instanceof ApiError && (error.status === 402 || error.status === 403);

/** Only a provider https URL may reach the server; data: and http: references are dropped (AC6). */
function httpsOnly(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  try { return new URL(value.trim()).protocol === 'https:' ? value.trim() : undefined; } catch { return undefined; }
}

function listingPhoto(): string | undefined {
  const photos = useV3ListingStore.getState().snapshot.applied.photos ?? [];
  for (const photo of photos) { const url = httpsOnly(photo?.src); if (url) return url; }
  return undefined;
}

async function followGeneration(id: string, onProgress?: (step: string) => void): Promise<boolean> {
  let errors = 0;
  let lastStep = '';
  for (let poll = 0; poll < MAX_POLLS; poll++) {
    try {
      const status = await generationsApi.getStatus(id);
      const step = typeof status.currentStep === 'string' ? status.currentStep.trim() : '';
      if (step && step !== lastStep) { lastStep = step; onProgress?.(step); }
      if (status.status === 'completed') return true;
      if (status.status === 'failed') return false;
    } catch {
      // Status reads are free; only the paid start is never repeated.
      if (++errors > MAX_POLL_ERRORS) return false;
    }
    await wait(POLL_MS);
  }
  return false;
}

/** Swap only the backdrop layer; every other element (text, photo) is the committed object as-is (AC3). */
function withBackdrop(elements: CanvasElement[], url: string, name: string): CanvasElement[] {
  const index = elements.findIndex(el => el.type === 'image' && (el as ImageElement).aiComposition === 'background');
  if (index >= 0) {
    return elements.map((el, i) => i === index ? { ...(el as ImageElement), src: url, aiSourceUrl: url } : el);
  }
  const { canvasWidth, canvasHeight } = useCanvasStore.getState();
  const lowest = elements.reduce((min, el) => Math.min(min, el.zIndex), 0);
  const backdrop: ImageElement = { ...createImageElement(url, 0, 0, canvasWidth, canvasHeight), name: `Backdrop · ${name}`,
    zIndex: lowest - 1, objectFit: 'cover', isAiImport: true, aiSourceUrl: url, aiComposition: 'background' };
  return [backdrop, ...elements];
}

export const resolveBackground: ResultResolver = async (data, onProgress) => {
  const payload = data as { kind?: unknown; prompt?: unknown; names?: unknown; photoReference?: unknown } | null;
  if (payload?.kind !== 'background' || typeof payload.prompt !== 'string' || !payload.prompt.trim()) return unavailableResult();
  const prompt = payload.prompt.trim();
  const names = Array.isArray(payload.names) ? payload.names.filter((n): n is string => typeof n === 'string' && Boolean(n.trim())) : [];
  const photoReference = httpsOnly(payload.photoReference) ?? listingPhoto();
  if (!photoReference) return needsPhoto();

  // AC4: the endpoint has no idempotency (BL-63), so a failed paid start is never retried here.
  let id: string;
  try {
    const started = await generationsApi.generate({ prompt, photoReference });
    if (!started?.id) return failed();
    id = started.id;
  } catch (error) {
    return isQuotaError(error) ? outOfQuota() : failed();
  }

  if (!await followGeneration(id, onProgress)) return failed();
  let urls: string[];
  try {
    const variations = await generationsApi.getVariations(id);
    urls = (Array.isArray(variations) ? variations : []).map(v => v?.imageUrl).filter((u): u is string => typeof u === 'string' && Boolean(u.trim()));
  } catch { return failed(); }
  urls = urls.slice(0, MAX_CANDIDATES);
  if (!urls.length) return failed();

  let costLabel = '1 credit used';
  try {
    const quota = await generationsApi.getUsageQuota();
    if (typeof quota?.remaining === 'number') costLabel = `1 credit used · ${quota.remaining} left`;
  } catch { /* the count is shown only when the server reports it */ }

  const committed = useCanvasStore.getState().elements;
  const variantNames = urls.map((_, i) => names[i]?.trim() || `Backdrop ${i + 1}`);
  const candidates: AssistantCandidate[] = urls.map((url, i) => ({ kind: 'design', elements: withBackdrop(committed, url, variantNames[i]) }));
  return {
    status: 'ready', title: 'New backdrops', candidates,
    variants: variantNames.map(name => ({ name })),
    changed: ['Backdrop'], notTouched: ['photo', 'wording', 'facts'], costLabel,
    onKeep: () => {
      // An old card must never keep another result's proposal.
      if (JSON.stringify(useV3DesignPreview.getState().variants) !== JSON.stringify(candidates)) return { kept: false, skipped: [] };
      return keepCandidate();
    },
  };
};
