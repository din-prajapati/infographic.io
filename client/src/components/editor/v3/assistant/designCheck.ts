import { create } from 'zustand';
import {
  DESIGN_CHECK_MAX_ELEMENTS, DESIGN_CHECK_MAX_LAYOUT, DESIGN_CHECK_TEXT_MAX,
  type AssistantActionArgs, type DesignCheckLayoutCode, type DesignCheckResultData,
} from '@shared/assistant';
import { captureCanvasData } from '../../../../lib/canvasState';
import { exportRevision, overflowingV3TextIds, reviewV3Export, type ReviewDocument } from '../../../../lib/v3ExportReview';
import { isBuiltInPropertySamplePhoto } from '../../../../lib/v3TemplatePhotos';
import type { CanvasElement } from '../../../../lib/canvasTypes';
import { isSampleText } from '../../../../lib/v3ListingWorkflow';

/**
 * US-EDIT-081 — the browser half of "Check before you send". It sends the design's visible elements and the layout
 * findings only the rendered canvas can measure; the server (US-EDIT-080) compares facts and finds placeholders.
 */
export const CHECK_REQUEST_TEXT = 'Check before I send';
export type CheckArgs = AssistantActionArgs<'check-design'>;

type Doc = ReviewDocument & { v3Listing?: ReviewDocument['v3Listing'] };

const slotOf = (doc: Doc, element: CanvasElement): string | undefined =>
  doc.v3Listing?.appliedBindings?.[element.id]?.slot ?? doc.v3Listing?.bindings?.[element.id]?.slot ?? element.slot ?? undefined;

/** The price is "hard to find" when its text is under half the headline's size. */
export function isPriceSmall(doc: Doc): string | null {
  const texts = doc.elements.filter((element): element is Extract<CanvasElement, { type: 'text' }> => element.type === 'text' && element.visible);
  const price = texts.find(element => slotOf(doc, element) === 'property.price');
  const headline = texts.find(element => slotOf(doc, element) === 'property.headline');
  return price && headline && price.fontSize < headline.fontSize / 2 ? price.id : null;
}

export function buildCheckArgs(doc: Doc = captureCanvasData() as Doc, overflowing: string[] = overflowingV3TextIds()): CheckArgs {
  const visible = doc.elements.filter(element => element.visible);
  const elements = visible.slice(0, DESIGN_CHECK_MAX_ELEMENTS).map(element => {
    const slot = slotOf(doc, element);
    // Sample text is sent as a placeholder, so the check asks for the real value instead of reading it as a fact.
    const text = isSampleText(doc.v3Listing, element) ? `[${(element.name || 'Sample text').slice(0, 80)}]` : element.type === 'text' ? element.content.slice(0, DESIGN_CHECK_TEXT_MAX) : undefined;
    return { id: element.id, type: element.type, ...(slot ? { slot } : {}), ...(element.name ? { name: element.name.slice(0, 80) } : {}), ...(text ? { text } : {}) };
  });
  const layout: { code: DesignCheckLayoutCode; elementId?: string }[] = [];
  const add = (code: DesignCheckLayoutCode, elementId?: string) => {
    if (layout.length < DESIGN_CHECK_MAX_LAYOUT && !layout.some(item => item.code === code && item.elementId === elementId)) layout.push({ code, ...(elementId ? { elementId } : {}) });
  };
  for (const finding of reviewV3Export(doc, overflowing)) {
    if (finding.code === 'overflow' && finding.elementId) add('overflow', finding.elementId);
    else if (finding.code === 'image' && finding.elementId) add('empty-image', finding.elementId);
    else if (finding.code === 'stale') add('stale', finding.elementId);
    else if (finding.code === 'pending') add('pending');
  }
  for (const element of visible) {
    if (element.type === 'image' && isBuiltInPropertySamplePhoto(slotOf(doc, element), element.src)) add('sample-photo', element.id);
  }
  const small = isPriceSmall(doc);
  if (small) add('small-price', small);
  return {
    elements, layout,
    ...(Number.isInteger(doc.canvasWidth) && doc.canvasWidth > 0 ? { canvasWidth: doc.canvasWidth } : {}),
    ...(Number.isInteger(doc.canvasHeight) && doc.canvasHeight > 0 ? { canvasHeight: doc.canvasHeight } : {}),
  };
}

export const isDesignCheckResult = (value: unknown): value is DesignCheckResultData =>
  !!value && typeof value === 'object' && (value as { kind?: unknown }).kind === 'design-check' && Array.isArray((value as { problems?: unknown }).problems);

/**
 * The latest check in this session: its numbered dots on the canvas, which fixes were handled, and the design revision
 * it checked (so Review & export does not re-run an unchanged design). Never part of the design document.
 */
export interface CheckDot { n: number; elementId: string }
interface DesignCheckState {
  /** The message id of the check whose dots are shown. */
  messageId: string | null;
  dots: CheckDot[];
  handled: number[];
  /** The design revision the latest check was sent with, and whether it found nothing. */
  revision: string | null;
  clean: boolean | null;
  /** Set by Review & export: open the export dialog when this check finds nothing (or fails). */
  exportWhenDone: boolean;
  show: (messageId: string, dots: CheckDot[], clean: boolean) => void;
  handle: (n: number) => void;
  clear: () => void;
}
export const useDesignCheck = create<DesignCheckState>((set, get) => ({
  messageId: null, dots: [], handled: [], revision: null, clean: null, exportWhenDone: false,
  show: (messageId, dots, clean) => {
    if (get().messageId === messageId) return;
    set({ messageId, dots, handled: [], clean });
  },
  handle: n => set(state => state.handled.includes(n) ? state : { handled: [...state.handled, n], dots: state.dots.filter(dot => dot.n !== n) }),
  clear: () => set({ messageId: null, dots: [], handled: [], revision: null, clean: null, exportWhenDone: false }),
}));

/** The revision of the design as it is now, for comparing with the last check. */
export const currentRevision = (): string => exportRevision(captureCanvasData() as Doc);

/** Window events between the editor header and the panel. */
export const CHECK_BEFORE_EXPORT_EVENT = 'v3:check-before-export';
export const OPEN_EXPORT_REVIEW_EVENT = 'v3:open-export-review';
export const openExportReview = () => window.dispatchEvent(new CustomEvent(OPEN_EXPORT_REVIEW_EVENT));
