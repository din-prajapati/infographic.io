import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { create } from 'zustand';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '../../ui/alert-dialog';
import { useCanvasStore } from '../../../hooks/useCanvasStore';
import { aiImageAuditsApi, usersApi } from '../../../lib/api';
import { DEFAULT_AI_IMAGE_POLICY, type AiImagePolicy } from '@shared/ai-image-policy';
import { writesProvenance } from '../../../lib/exportProvenance';
import type { AiImageLabelKind, CanvasElement, ImageElement } from '../../../lib/canvasTypes';

/**
 * US-EDIT-066 (ADR-007 §1 tier 2, §4.2) — the one disclosure label for AI images.
 *
 * One drawing rule serves the editor chip and every export: `aiLabelChipGeometry` decides size and place,
 * `AI_LABEL_STYLE` decides colours and font, the DOM chip and `drawAiLabel` both read them. The chip sits at the
 * image's lower-left corner, always inside the image box, and turns with the image (never flips).
 */
export const AI_LABEL_TEXT: Record<AiImageLabelKind, string> = {
  illustrative: 'Illustrative image',
  'illustrative-property': 'Illustrative image — not the actual property',
  'digitally-enhanced': 'Digitally enhanced',
  'virtually-staged': 'Virtually staged',
};

export const AI_LABEL_REMOVE_CONFIRM = "I'll disclose this elsewhere where required.";
export const AI_LABEL_REMINDER = 'Many listing rules ask you to disclose edited or generated images';

/** Near-opaque slate chip with white text: ≥ 4.5:1 whatever the image under it (TC-EDIT-066-07). */
export const AI_LABEL_STYLE = {
  background: { r: 15, g: 23, b: 42, a: 0.92 },
  color: '#ffffff',
  fontWeight: 600,
  fontFamily: 'Inter, Arial, sans-serif',
} as const;
export const aiLabelBackgroundCss = () => {
  const { r, g, b, a } = AI_LABEL_STYLE.background;
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};
export const aiLabelFont = (fontSize: number) => `${AI_LABEL_STYLE.fontWeight} ${fontSize}px ${AI_LABEL_STYLE.fontFamily}`;

export interface AiLabelChipGeometry {
  /** Offsets from the image's top-left corner, in canvas pixels. */
  x: number; y: number; width: number; height: number;
  fontSize: number; paddingX: number; radius: number; text: string;
}

type Measure = (text: string, font: string) => number;
let measureCanvas: CanvasRenderingContext2D | null | undefined;
/** Canvas text metrics where the browser has them; a conservative estimate otherwise (tests, no canvas). */
export const measureLabelText: Measure = (text, font) => {
  if (measureCanvas === undefined) {
    try { measureCanvas = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d'); } catch { measureCanvas = null; }
  }
  if (measureCanvas) { measureCanvas.font = font; return measureCanvas.measureText(text).width; }
  return text.length * (Number.parseFloat(font.split(' ')[1]) || 12) * 0.58;
};

/**
 * Size and place of the chip for an image box. The font scales with the image (2.6% of its shorter side, 10–24 px),
 * then shrinks until the chip fits inside the image width. Never leaves the image bounds.
 */
export function aiLabelChipGeometry(box: { width: number; height: number }, kind: AiImageLabelKind, measure: Measure = measureLabelText): AiLabelChipGeometry {
  const text = AI_LABEL_TEXT[kind];
  const shortSide = Math.max(1, Math.min(box.width, box.height));
  const margin = Math.max(4, Math.round(shortSide * 0.02));
  let fontSize = Math.min(24, Math.max(10, Math.round(shortSide * 0.026)));
  const layout = (size: number) => {
    const paddingX = Math.round(size * 0.6);
    return { paddingX, width: Math.ceil(measure(text, aiLabelFont(size)) + paddingX * 2), height: Math.round(size * 1.9) };
  };
  let dims = layout(fontSize);
  while (fontSize > 6 && dims.width > box.width - margin * 2) { fontSize -= 1; dims = layout(fontSize); }
  const width = Math.max(0, Math.min(dims.width, box.width - margin * 2));
  const height = Math.max(0, Math.min(dims.height, box.height - margin * 2));
  return { x: margin, y: Math.max(0, box.height - margin - height), width, height, fontSize, paddingX: dims.paddingX, radius: Math.round(height / 2), text };
}

/** The labels an export draws: visible image elements with a label that is on. */
export function aiLabelsToDraw(elements: CanvasElement[]): ImageElement[] {
  return elements.filter((el): el is ImageElement => el.type === 'image' && el.visible && !!el.aiLabel?.on);
}

/**
 * Draws the chip for one image on an export canvas, in canvas coordinates. Called after the image is drawn and its
 * flip undone, so the text never mirrors; it turns with the image. Full opacity, whatever the image's opacity.
 */
export function drawAiLabel(ctx: CanvasRenderingContext2D, element: ImageElement): void {
  if (!element.aiLabel?.on) return;
  const g = aiLabelChipGeometry(element, element.aiLabel.kind);
  if (g.width <= 0 || g.height <= 0) return;
  ctx.save();
  ctx.globalAlpha = 1;
  if (element.rotation) {
    const cx = element.x + element.width / 2;
    const cy = element.y + element.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate((element.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }
  const x = element.x + g.x;
  const y = element.y + g.y;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, g.width, g.height, g.radius);
  else ctx.rect(x, y, g.width, g.height);
  ctx.fillStyle = aiLabelBackgroundCss();
  ctx.fill();
  ctx.fillStyle = AI_LABEL_STYLE.color;
  ctx.font = aiLabelFont(g.fontSize);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(g.text, x + g.paddingX, y + g.height / 2, g.width - g.paddingX * 2);
  ctx.restore();
}

// ── Contrast (WCAG 2.1) ─────────────────────────────────────────────────────────────────────────────────────────
const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = ([r, g, b]: number[]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
/** Contrast of the chip text against the chip background laid over an image pixel of this colour. */
export function aiLabelContrastOver(rgb: [number, number, number]): number {
  const { r, g, b, a } = AI_LABEL_STYLE.background;
  const blended = [r * a + rgb[0] * (1 - a), g * a + rgb[1] * (1 - a), b * a + rgb[2] * (1 - a)];
  const text = luminance([255, 255, 255]);
  const bg = luminance(blended);
  return (Math.max(text, bg) + 0.05) / (Math.min(text, bg) + 0.05);
}

// ── Market policy (US-EDIT-066 AC6, US-EDIT-069) ───────────────────────────────────────────────────────────────
/**
 * The organization's AI image policy (shared/ai-image-policy.ts), loaded from the server. `labelLocked` hides the ×;
 * `generatedPropertyImage` hides "Generate an image instead". The server enforces both; this only hides what it refuses.
 */
export const useAiLabelPolicy = create<AiImagePolicy & { setLabelLocked: (locked: boolean) => void; setPolicy: (policy: AiImagePolicy) => void }>(set => ({
  ...DEFAULT_AI_IMAGE_POLICY,
  setLabelLocked: labelLocked => set({ labelLocked }),
  setPolicy: policy => set({ labelLocked: policy.labelLocked, generatedPropertyImage: policy.generatedPropertyImage, restylePhoto: policy.restylePhoto }),
}));

let policyRequest: Promise<void> | null = null;
/** Loads the market policy once per page (again after `force`, e.g. when Settings changes the market). */
export function loadAiImagePolicy(force = false): Promise<void> {
  if (!policyRequest || force) {
    policyRequest = usersApi.getMarket()
      .then(response => { if (response?.data?.policy) useAiLabelPolicy.getState().setPolicy(response.data.policy); })
      .catch(() => { policyRequest = null; });
  }
  return policyRequest;
}
/** Call where AI image features show (the Assistant panel); loads the market policy on mount. */
export function useAiImagePolicySync(): void {
  useEffect(() => { void loadAiImagePolicy(); }, []);
}

// ── Turning a label on or off (AC3) ─────────────────────────────────────────────────────────────────────────────
const newEventId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `ev-${Date.now()}-${Math.random().toString(36).slice(2)}`);

/**
 * Sets one image's label on or off as one undo step and records it on the audit (label-removed / label-restored).
 * Refused while the market locks labels. Recording is best effort: a failed request never undoes the agent's change.
 */
export function setAiLabelOn(elementId: string, on: boolean): boolean {
  const store = useCanvasStore.getState();
  const element = store.elements.find(el => el.id === elementId);
  if (!element || element.type !== 'image' || !element.aiLabel || element.aiLabel.on === on) return false;
  if (!on && useAiLabelPolicy.getState().labelLocked) return false;
  store.updateElement(elementId, { aiLabel: { ...element.aiLabel, on } } as Partial<CanvasElement>);
  const clientEventId = newEventId();
  const event = on
    ? { type: 'label-restored' as const, labelOn: true as const, clientEventId }
    : { type: 'label-removed' as const, labelOn: false as const, clientEventId };
  void aiImageAuditsApi.recordEvent(element.aiLabel.auditId, event).catch(() => undefined);
  return true;
}

/** AC5 — one `exported` event per labelled image, with its label state at this moment and the format. */
export function recordAiLabelExport(elements: CanvasElement[], format: 'png' | 'jpg' | 'pdf'): number {
  const exportId = newEventId();
  const labelled = elements.filter((el): el is ImageElement => el.type === 'image' && !!el.aiLabel?.auditId);
  // US-EDIT-072 AC4 — the file carried the provenance XMP (same rule as the export: a PNG with a visible AI image).
  const provenance = format === 'png' && writesProvenance(elements) ? { provenance: 'xmp' as const } : {};
  for (const el of labelled) {
    void aiImageAuditsApi.recordEvent(el.aiLabel!.auditId, { type: 'exported', labelOn: !!el.aiLabel!.on, clientEventId: `${exportId}:${el.id}`, format, ...provenance }).catch(() => undefined);
  }
  return labelled.length;
}

// ── The editor chip ─────────────────────────────────────────────────────────────────────────────────────────────
/**
 * The chip on the canvas, laid over its image at the same z-index (so later layers cover it, as in the export).
 * `readOnly` (preview) hides the ×; so does the market lock.
 */
export function AiImageLabel({ element, readOnly = false }: { element: ImageElement; readOnly?: boolean }) {
  const locked = useAiLabelPolicy(state => state.labelLocked);
  const [confirming, setConfirming] = useState(false);
  const label = element.aiLabel;
  if (!label?.on || !element.visible) return null;
  const g = aiLabelChipGeometry(element, label.kind);
  const removable = !readOnly && !locked;
  return <div aria-hidden={false} data-ai-label={label.kind} style={{
    position: 'absolute', left: element.x, top: element.y, width: element.width, height: element.height,
    transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined, zIndex: element.zIndex, pointerEvents: 'none', overflow: 'hidden',
  }}>
    <span role="note" aria-label={`AI image label: ${g.text}`} style={{
      position: 'absolute', left: g.x, top: g.y, height: g.height, maxWidth: g.width, boxSizing: 'border-box', display: 'inline-flex',
      alignItems: 'center', gap: Math.round(g.fontSize * 0.35), padding: `0 ${removable ? Math.round(g.paddingX / 2) : g.paddingX}px 0 ${g.paddingX}px`,
      borderRadius: g.radius, background: aiLabelBackgroundCss(), color: AI_LABEL_STYLE.color, font: aiLabelFont(g.fontSize),
      lineHeight: 1, whiteSpace: 'nowrap',
    }}>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{g.text}</span>
      {removable && <button type="button" aria-label="Remove AI image label" title="Remove label" onClick={event => { event.stopPropagation(); setConfirming(true); }}
        onPointerDown={event => event.stopPropagation()}
        style={{ pointerEvents: 'auto', display: 'inline-flex', background: 'transparent', border: 0, padding: 0, color: 'inherit', cursor: 'pointer' }}>
        <X width={g.fontSize} height={g.fontSize} aria-hidden="true" />
      </button>}
    </span>
    <AlertDialog open={confirming} onOpenChange={setConfirming}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove the “{g.text}” label?</AlertDialogTitle>
          <AlertDialogDescription>{AI_LABEL_REMOVE_CONFIRM}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => { setAiLabelOn(element.id, false); setConfirming(false); }}>Remove label</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}
