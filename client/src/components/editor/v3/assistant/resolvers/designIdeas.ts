import type { ResultResolver, ResolvedResult } from './index';
import { loadTemplateById } from '../../../../../lib/storage';
import { createDesignFromTemplate, type ListingCanvasDocument } from '../../../../../lib/v3TemplateWorkflow';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { resolveCandidate, useV3DesignPreview } from '../../../../../hooks/useV3DesignPreview';
import { keepCandidate } from '../../../../../lib/v3AssistantApply';
import { isBuiltInPropertySamplePhoto } from '../../../../../lib/v3TemplatePhotos';

// The canvas history stores element-array identities. Track origins for the history
// branch created by Keep so Undo/Redo restores provenance with the artwork.
type CanvasState = ReturnType<typeof useCanvasStore.getState>;
// Mirrors the validator limit `cornerRadius: [0, 100]` in hooks/useV3ElementPreview.ts (not exported there).
const MAX_CORNER_RADIUS = 100;
const origins = new WeakMap<CanvasState['elements'], CanvasState['canvasOrigin']>();
useCanvasStore.subscribe((next, previous) => {
  if (!origins.has(previous.elements) && !origins.has(next.elements)) return;
  origins.set(previous.elements, previous.canvasOrigin);
  const undoing = next.elements === previous.history.past.at(-1)
    && next.history.past.length === previous.history.past.length - 1;
  const redoing = next.elements === previous.history.future[0]
    && next.history.future.length === previous.history.future.length - 1;
  if ((undoing || redoing) && origins.has(next.elements)) {
    const origin = origins.get(next.elements)!;
    if (next.canvasOrigin !== origin) useCanvasStore.getState().setCanvasOrigin(origin);
  } else origins.set(next.elements, next.canvasOrigin);
});

// Keep never resizes the artboard, so a template drawn for another size is scaled (uniformly, centred) to fit the current one.
export function fitToCanvas(elements: CanvasState['elements'], from: { width: number; height: number }): CanvasState['elements'] {
  const { canvasWidth: width, canvasHeight: height } = useCanvasStore.getState();
  if (!(from.width > 0 && from.height > 0) || (from.width === width && from.height === height)) return elements;
  const scale = Math.min(width / from.width, height / from.height);
  const dx = (width - from.width * scale) / 2, dy = (height - from.height * scale) / 2;
  const point = (p: { x: number; y: number }) => ({ x: p.x * scale, y: p.y * scale });
  return elements.map(element => {
    const next = { ...element, x: element.x * scale + dx, y: element.y * scale + dy, width: element.width * scale, height: element.height * scale };
    if (next.type === 'text') next.fontSize *= scale;
    // Keep shapes true to the template: a circular headshot stays circular (Codex review, PR #108).
    if (typeof (next as { cornerRadius?: unknown }).cornerRadius === 'number') (next as { cornerRadius: number }).cornerRadius = Math.min(MAX_CORNER_RADIUS, (next as { cornerRadius: number }).cornerRadius * scale);
    if (next.type === 'line') { next.start = point(next.start); next.end = point(next.end); next.control = point(next.control); next.elbowOffset *= scale; }
    return next;
  });
}

/**
 * Keeps the previewed design built from a template as one undo step, links its text to the listing (the template
 * document's listing snapshot) and records the template origin. Refuses when the preview is no longer `candidates`,
 * so an old card never keeps another result's proposal. Shared by design ideas and Design from my listing (US-EDIT-074).
 */
export function keepTemplateDesign(candidates: unknown[], document: ListingCanvasDocument, templateId: string): { kept: boolean; skipped: string[] } {
  const preview = useV3DesignPreview.getState();
  if (JSON.stringify(preview.variants) !== JSON.stringify(candidates)) return { kept: false, skipped: [] };
  const before = useCanvasStore.getState();
  origins.set(before.elements, before.canvasOrigin);
  const result = keepCandidate();
  if (!result.kept) return result;
  const current = useV3ListingStore.getState().snapshot;
  useV3ListingStore.setState({ snapshot: { ...document.v3Listing!, pending: current.pending,
    selectedListingId: current.selectedListingId, selectedListingVersion: current.selectedListingVersion }, lastApply: null });
  useCanvasStore.getState().setCanvasOrigin({ templateId });
  return result;
}

/**
 * US-EDIT-086 AC1/AC5: what keeping this idea changes, worked out from the design and the idea — never a fixed list.
 * If the current design cannot be read, it names the template only.
 */
export function ideaChanges(name: string, idea: { elements: { type: string; slot?: string; src?: string }[]; canvasWidth?: number; canvasHeight?: number }, current: { templateName?: string | null; canvasWidth?: number; canvasHeight?: number } | null): string[] {
  if (!current) return [`Template: ${name}`];
  const lines = [current.templateName && current.templateName !== name ? `Template: ${current.templateName} → ${name}` : `Template: ${name}`];
  const { canvasWidth: w, canvasHeight: h } = idea;
  if (w && h && current.canvasWidth && current.canvasHeight && (w !== current.canvasWidth || h !== current.canvasHeight)) {
    lines.push(`Layout fitted from ${w} × ${h} to your ${current.canvasWidth} × ${current.canvasHeight}`);
  }
  const photos = idea.elements.filter(element => element.type === 'image' && element.slot?.startsWith('property.'));
  if (photos.length) lines.push(photos.some(photo => isBuiltInPropertySamplePhoto(photo.slot, photo.src)) ? 'Photos: template sample, replace before you send' : 'Photos: from your listing');
  if (idea.elements.some(element => element.type === 'text' && element.slot)) lines.push('Listing text: filled from your listing');
  return lines;
}

/** The current design as the idea card compares it: its size and the name of the template it came from. */
async function currentDesign(): Promise<{ templateName?: string | null; canvasWidth?: number; canvasHeight?: number } | null> {
  try {
    const { canvasWidth, canvasHeight, canvasOrigin } = useCanvasStore.getState();
    const templateId = (canvasOrigin as { templateId?: string } | null)?.templateId;
    const source = templateId ? await loadTemplateById(templateId).catch(() => null) : null;
    return { templateName: source?.name ?? null, canvasWidth, canvasHeight };
  } catch { return null; }
}

const noTemplates = (): ResolvedResult => ({ status: 'notice', message: 'No usable templates could be loaded.',
  actions: [{ label: 'Pick a template', action: 'pick-template' }] });

export const resolveDesignIdeas: ResultResolver = async data => {
  const snapshot = structuredClone(useV3ListingStore.getState().snapshot);
  if (!snapshot.appliedListingId) return { status: 'notice', message: 'Which listing?',
    actions: [{ label: 'Open Listing', action: 'open-listing' }] };
  const payload = data as { kind?: unknown; templates?: unknown; assumed?: unknown; currentTemplate?: unknown } | null;
  if (payload?.kind !== 'design-ideas' || !Array.isArray(payload.templates)) return noTemplates();
  const current = await currentDesign();
  // A design made from a template knows it on the server even when this session has no canvas origin.
  if (current && !current.templateName && typeof payload.currentTemplate === 'string') current.templateName = payload.currentTemplate;
  const loaded = await Promise.all(payload.templates.slice(0, 3).map(async (entry: unknown) => {
    try {
      const template = entry as { id?: unknown; name?: unknown } | null;
      if (typeof template?.id !== 'string' || !template.id || typeof template.name !== 'string' || !template.name.trim()) return null;
      const source = await loadTemplateById(template.id);
      if (!source?.canvasData) return null;
      const document = createDesignFromTemplate(source.canvasData as ListingCanvasDocument,
        snapshot.applied, snapshot.appliedListingId, snapshot.selectedListingVersion);
      const elements = fitToCanvas(document.elements, { width: document.canvasWidth, height: document.canvasHeight });
      const candidate = { kind: 'design' as const, elements, backgroundColor: document.backgroundColor };
      if (!resolveCandidate(candidate).document) return null;
      return { template, document, candidate };
    } catch { return null; }
  }));
  const usable = loaded.filter(entry => entry !== null);
  if (!usable.length) return noTemplates();
  const candidates = usable.map(entry => entry.candidate);
  return {
    status: 'ready', title: 'Design ideas from my listing', candidates,
    variants: usable.map(entry => ({ name: entry.template.name as string,
      changed: ideaChanges(entry.template.name as string, entry.document as never, current) })),
    changed: [], notTouched: ['your listing facts'],
    assumed: typeof payload.assumed === 'string' ? payload.assumed : undefined, costLabel: 'Free',
    onKeep: () => {
      const chosen = usable[useV3DesignPreview.getState().variantIndex];
      // An old card must never keep another result's proposal.
      if (!chosen) return { kept: false, skipped: [] };
      return keepTemplateDesign(candidates, chosen.document, chosen.template.id as string);
    },
  };
};
