// Canvas element types and interfaces

import type { AiComposition } from './api';
export type { V3ListingSnapshot } from './v3ListingWorkflow';
export type BindingDescriptor = { kind: 'field'; slot: string } | { kind: 'image'; slot: string } | { kind: 'compound'; slot: string; parts: ['beds', 'baths', 'area', 'areaUnit'] } | { kind: 'independent' };

export type ElementType = 'text' | 'shape' | 'image' | 'line';
export type StrokeStyle = 'solid' | 'dashed' | 'short-dashed' | 'dotted';
export interface PaintStop { color: string; opacity: number }
export type Paint = { type: 'none' } | ({ type: 'solid' } & PaintStop)
  | { type: 'linear'; angle: 0 | 90 | 135; stops: PaintStop[] }
  | { type: 'radial'; center: 'center' | 'corner'; stops: PaintStop[] };
export type PaintSlot = 'color' | 'fill' | 'stroke' | 'overlay';
export interface BackgroundSnapshot { color: string; paint?: Paint }
export type LineType = 'straight' | 'curved' | 'elbow';
export type LineDecoration = 'none' | 'arrow' | 'circle' | 'bar';
export interface Point { x: number; y: number }
export interface ElementShadow { color: string; opacity: number; blur: number; offsetX: number; offsetY: number }
export type ShapeType = 'rectangle' | 'circle' | 'ellipse' | 'triangle' | 'star' | 'speechBubble' | 'arrowLeft' | 'arrowRight';
export type TextAlign = 'left' | 'center' | 'right';
export type TextTransform = 'none' | 'uppercase' | 'lowercase' | 'capitalize';
export type ListStyle = 'none' | 'bullet' | 'numbered';

export interface BaseElement {
  paints?: Partial<Record<PaintSlot, Paint>>;
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  visible: boolean;
  zIndex: number;
  name: string;
  /**
   * Semantic slot tag (e.g. "brand.logo", "property.price") that links an
   * element to the sidebar Customize panel so brand/content edits propagate
   * to the right element without manual selection. Additive — optional on
   * all elements and absent on legacy designs.
   */
  slot?: string;
  binding?: BindingDescriptor;
  /**
   * BL-44 — the slot whose text this element exists to hold (a price pill, a
   * CTA bar, a readability scrim). When an AI poster displaces slot layers, a
   * frame goes with them rather than floating empty over the poster. Kept
   * separate from `slot` so a frame never reads as the slot's value. Optional;
   * absent on legacy designs and on templates seeded before BL-44.
   */
  frameOf?: string;
  /**
   * US-EDIT-019 — a fixed label around the slot's value, with one `{}` where
   * the value goes (`"RERA {}"`, `"• {}"`). Applied per line. The binding
   * renders it on write and strips it on read, so the field holds the bare
   * value. Optional; absent means the element shows the value as is.
   */
  slotFormat?: string;
}

export interface TextElement extends BaseElement {
  type: 'text';
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  color: string;
  align: TextAlign;
  lineHeight: number;
  /** Tracking in thousandths of an em; absent means zero. */
  letterSpacing?: number;
  /** Vertical content anchor within the existing fixed text box. */
  textAnchor?: 'start' | 'middle' | 'end';
  textTransform: TextTransform;
  listStyle: ListStyle;
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeType: ShapeType;
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeStyle?: StrokeStyle;
  shadow?: ElementShadow;
  /** Independent additional shadow copies; absent preserves legacy single-shadow artwork. */
  shadowLayers?: ElementShadow[];
  cornerRadius: number;
  /** Optional text rendered inside the shape */
  textContent?: string;
  textStyle?: {
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    color: string;
    align: 'left' | 'center' | 'right';
  };
}

/** US-EDIT-066 — which disclosure an AI image carries. The visible text is AI_LABEL_TEXT in AiImageLabel.tsx. */
export type AiImageLabelKind = 'illustrative' | 'illustrative-property' | 'digitally-enhanced' | 'virtually-staged';
export interface AiImageLabelState {
  kind: AiImageLabelKind;
  on: boolean;
  /** The AiImageAudit row (US-EDIT-065) that label changes and exports are recorded against. */
  auditId: string;
  note?: string;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  /** Curated self-contained SVG artwork; absent for ordinary photos and legacy images. */
  icon?: { id: string; color: string; strokeWidth: number; version: 1; opacity?: number };
  src: string;
  borderColor?: string;
  borderWidth?: number;
  borderStyle?: StrokeStyle;
  /** How the image fills its element box. */
  objectFit?: 'contain' | 'cover' | 'fill';
  /** AI-generated full-bleed import — uses background-image for reliable fit */
  isAiImport?: boolean;
  /**
   * The original provider URL this element was imported from. `src` holds the
   * proxied base64 data: URL the canvas renders from, which is megabytes and
   * cannot be sent back to the API (POST /:id/compose 500s on the 100kb JSON
   * body limit). Anything that needs to re-reference the source image server-
   * side must use this, not `src`.
   */
  aiSourceUrl?: string;
  /** Detected orientation when imported from AI (landscape 16:9, portrait 9:16, square 1:1) */
  aiOrientation?: 'landscape' | 'portrait' | 'square';
  /**
   * US-EDIT-011 — whether this image is a plain background or a finished poster
   * with the listing facts baked into its pixels. Carried from the generation
   * record via `ResultVariation.composition`.
   *
   * `isAiImport` cannot substitute: it is `true` on both paths, which is why the
   * canvas previously had to infer from pixels and got BL-27 wrong.
   *
   * **Absent means legacy** — an element placed before this shipped, or one whose
   * generation predates it. Absent MUST be read as `'background'` (today's
   * retain-everything behaviour), never as `'poster'`.
   */
  aiComposition?: AiComposition;
  /**
   * US-EDIT-066 (ADR-007 §1 tier 2, §4.2) — the disclosure label on an AI-generated or AI-altered image. Set by the
   * feature that made the image; `on` by default. Removing it is the agent's recorded act (audit `label-removed`).
   * Absent on ordinary photos and on images made before this shipped.
   */
  aiLabel?: AiImageLabelState;
  cornerRadius: number;
  flipHorizontal: boolean;
  flipVertical: boolean;
  colorOverlay: { color: string; opacity: number } | null;
  filters: {
    brightness: number;
    contrast: number;
    saturation: number;
  };
  /** Crop region in original-image pixel coordinates */
  crop?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface LineElement extends BaseElement {
  type: 'line';
  lineType: LineType;
  start: Point;
  end: Point;
  control: Point;
  elbowAxis: 'horizontal' | 'vertical';
  elbowOffset: number;
  stroke: string;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  /** Absent keeps legacy dotted-round / otherwise-butt rendering. */
  lineCap?: 'butt' | 'round';
  startDecoration: LineDecoration;
  endDecoration: LineDecoration;
}

export type CanvasElement = TextElement | ShapeElement | ImageElement | LineElement;

export interface CanvasState {
  elements: CanvasElement[];
  selectedElementIds: string[];
  canvasWidth: number;
  canvasHeight: number;
  zoom: number;
  backgroundColor: string;
  backgroundPaint?: Paint;
  activeTool: 'select' | 'text' | 'image' | 'rectangle' | 'circle' | 'hand' | 'delete' | 'pen' | 'line-straight' | 'line-curved' | 'line-elbow';
  clipboard: CanvasElement[];
  selectedThemeColors: string[] | null; // Colors from selected theme for placeholder
  canvasPanX: number;
  canvasPanY: number;
  history: {
    past: CanvasElement[][];
    future: CanvasElement[][];
    pastBackgrounds?: BackgroundSnapshot[];
    futureBackgrounds?: BackgroundSnapshot[];
  };
  /**
   * Tracks the deliberate origin of the current canvas (set when a template is
   * explicitly loaded via setCanvasOrigin). null = blank/default canvas.
   * Used by loadAiVariationToCanvas to decide whether to insert as a layer (AC3)
   * or auto-resize (AC4). Callers such as EditorLayout can set this on template load.
   */
  canvasOrigin: { templateId: string } | null;
}

export interface CanvasActions {
  // Element operations
  addElement: (element: CanvasElement) => void;
  updateElement: (id: string, updates: Partial<CanvasElement>) => void;
  deleteElement: (id: string) => void;
  deleteElements: (ids: string[]) => void;
  duplicateElement: (id: string) => void;
  
  // Selection
  selectElement: (id: string, addToSelection?: boolean) => void;
  selectElements: (ids: string[]) => void;
  clearSelection: () => void;
  
  // Layer management
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  
  // Clipboard
  copyToClipboard: () => void;
  pasteFromClipboard: () => void;
  
  // History
  undo: () => void;
  redo: () => void;
  pushToHistory: (snapshot?: CanvasElement[]) => void;
  
  // Tools
  setActiveTool: (tool: CanvasState['activeTool']) => void;
  
  // Canvas settings
  setZoom: (zoom: number) => void;
  setBackgroundColor: (color: string) => void;
  setBackgroundPaint: (paint: Paint) => void;
  setSelectedThemeColors: (colors: string[] | null) => void;
  setPan: (x: number, y: number) => void;
  resetPan: () => void;
  
  // Utility
  clearCanvas: () => void;
  loadCanvas: (state: Partial<CanvasState>) => void;
  getSelectedElements: () => CanvasElement[];
  /** Explicitly mark the canvas as having a template origin (call when loading a template). */
  setCanvasOrigin: (origin: { templateId: string } | null) => void;
}

export type CanvasStore = CanvasState & CanvasActions;
