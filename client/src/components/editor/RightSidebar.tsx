import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ScrollArea } from "../ui/scroll-area";
import {
  Palette,
  Type,
  Sparkles,
  Plus,
  Edit2,
  Trash2,
  MoreVertical,
  Loader2,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ZoomIn,
  Maximize2,
  X,
  RefreshCw,
  Check,
} from "lucide-react";
import { Button } from "../ui/button";
import { Separator } from "../ui/separator";
import { PropertyDetailsForm } from "./PropertyDetailsForm";
import { AgentInfoForm } from "./AgentInfoForm";
import {
  TemplateSection,
  BRAND_SLOT_FIELDS,
  PROPERTY_SLOT_FIELDS,
  AGENT_SLOT_FIELDS,
} from "./TemplateSlotSection";
import { useCanvasStore } from "../../hooks/useCanvasStore";
import { createTextElement } from "../../lib/canvasUtils";
import { TextElement } from "../../lib/canvasTypes";
import { BrandPaletteDialog, BrandPalette } from "./BrandPaletteDialog";
import {
  resolveActivePalette,
  pickLightestSwatch,
  pickCanvasBackground,
  DEFAULT_CANVAS_BACKGROUND,
} from "../../lib/brandPalette";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { usePropertyStore } from "../../hooks/usePropertyStore";
import { resolveLocale } from "@shared/locale";
import { useAgentStore } from "../../hooks/useAgentStore";
import { generationsApi, ResultVariation } from "../../lib/api";
import { useGenerationWebSocket, GenerationProgress } from "../../hooks/useGenerationWebSocket";
import { loadAiVariationToCanvas, deriveOrientationFromCanvas } from "../../lib/canvasState";
import { useGenerationPrefs } from "@/hooks/useGenerationPrefs";

type TabType = "design" | "property-details" | "agent-info";

/** Parse #RGB or #RRGGBB for canvas / theme swatches (non-hex falls through). */
function parseHexColor(input: string): { r: number; g: number; b: number } | null {
  const s = input.trim();
  const m = s.match(/^#([0-9a-f]{6}|[0-9a-f]{3})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) {
    h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  }
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function relativeLuminance(rgb: { r: number; g: number; b: number }): number {
  const lin = (v: number) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const R = lin(rgb.r);
  const G = lin(rgb.g);
  const B = lin(rgb.b);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

function canvasBackgroundIsLight(canvasBg: string): boolean {
  const rgb = parseHexColor(canvasBg);
  if (!rgb) return true;
  return relativeLuminance(rgb) >= 0.45;
}

function canvasBackgroundIsDark(canvasBg: string): boolean {
  const rgb = parseHexColor(canvasBg);
  if (!rgb) return false;
  return relativeLuminance(rgb) < 0.35;
}

function isInkTooLightForLightCanvas(hex: string): boolean {
  const rgb = parseHexColor(hex);
  if (!rgb) return false;
  return relativeLuminance(rgb) > 0.58;
}

function isInkTooDarkForDarkCanvas(hex: string): boolean {
  const rgb = parseHexColor(hex);
  if (!rgb) return false;
  return relativeLuminance(rgb) < 0.35;
}

function pickDarkestReadableSwatch(palette: string[]): string | null {
  let best: string | null = null;
  let bestLum = Infinity;
  for (const c of palette) {
    const rgb = parseHexColor(c);
    if (!rgb) continue;
    const lum = relativeLuminance(rgb);
    if (lum < bestLum) {
      bestLum = lum;
      best = c;
    }
  }
  return best !== null && bestLum <= 0.5 ? best : null;
}

function pickLightestReadableSwatch(palette: string[]): string | null {
  const lightest = pickLightestSwatch(palette);
  return lightest !== null && lightest.luminance >= 0.65 ? lightest.color : null;
}

// Built-in brand color palettes
const defaultBrandPalettes: BrandPalette[] = [
  {
    id: "luxury-gold",
    name: "Luxury Gold",
    colors: ["#1F1F1F", "#D4AF37", "#FFFFFF", "#F5F5F5", "#8B7355"],
    description: "Premium & sophisticated"
  },
  {
    id: "modern-blue",
    name: "Modern Blue",
    colors: ["#0F172A", "#3B82F6", "#60A5FA", "#DBEAFE", "#FFFFFF"],
    description: "Professional & trustworthy"
  },
  {
    id: "natural-green",
    name: "Natural Green",
    colors: ["#14532D", "#16A34A", "#86EFAC", "#F0FDF4", "#FFFFFF"],
    description: "Fresh & eco-friendly"
  },
  {
    id: "elegant-navy",
    name: "Elegant Navy",
    colors: ["#1E293B", "#334155", "#94A3B8", "#E2E8F0", "#FFFFFF"],
    description: "Classic & timeless"
  },
  {
    id: "sunset-orange",
    name: "Sunset Orange",
    colors: ["#7C2D12", "#EA580C", "#FB923C", "#FED7AA", "#FFFFFF"],
    description: "Warm & inviting"
  },
  {
    id: "royal-purple",
    name: "Royal Purple",
    colors: ["#4C1D95", "#7C3AED", "#A78BFA", "#EDE9FE", "#FFFFFF"],
    description: "Bold & creative"
  },
];

// Quick text styles
const textStyles = [
  {
    name: "Headline Large",
    fontSize: 48,
    fontWeight: 700,
    color: "#1F1F1F",
    example: "Aa"
  },
  {
    name: "Headline Medium",
    fontSize: 36,
    fontWeight: 600,
    color: "#1F1F1F",
    example: "Aa"
  },
  {
    name: "Title",
    fontSize: 24,
    fontWeight: 600,
    color: "#374151",
    example: "Aa"
  },
  {
    name: "Subtitle",
    fontSize: 18,
    fontWeight: 500,
    color: "#6B7280",
    example: "Aa"
  },
  {
    name: "Body Large",
    fontSize: 16,
    fontWeight: 400,
    color: "#1F1F1F",
    example: "Aa"
  },
  {
    name: "Body",
    fontSize: 14,
    fontWeight: 400,
    color: "#374151",
    example: "Aa"
  },
  {
    name: "Caption",
    fontSize: 12,
    fontWeight: 400,
    color: "#6B7280",
    example: "Aa"
  },
  {
    name: "Price Tag",
    fontSize: 28,
    fontWeight: 700,
    color: "#16A34A",
    example: "$"
  },
];

const STORAGE_KEY = "custom-brand-palettes";

// Load custom palettes from localStorage.
//
// The stored JSON is user-writable and survives across app versions, so entries
// can arrive with `colors` missing, null, or empty. Those are dropped here rather
// than guarded at every read: the palette cards index `colors[0]` directly, so a
// malformed entry reaching the grid would throw during render and take the whole
// right panel down with it (US-PANEL-01 AC4).
function loadCustomPalettes(): BrandPalette[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p): p is BrandPalette => resolveActivePalette(p) !== null);
  } catch {
    return [];
  }
}

// Save custom palettes to localStorage
function saveCustomPalettes(palettes: BrandPalette[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(palettes));
  } catch (error) {
    console.error("Failed to save custom palettes:", error);
  }
}

function buildPropertyPrompt(
  property: ReturnType<typeof usePropertyStore.getState>["property"],
  agent: ReturnType<typeof useAgentStore.getState>["agent"],
): string {
  const parts: string[] = [
    `${property.type} property`,
    property.address ? `at ${property.address}` : "",
    property.price ? `listed at ${property.price}` : "",
    property.beds || property.baths
      ? `${property.beds} bedrooms, ${property.baths} bathrooms`
      : "",
    property.sqft ? `${property.sqft} sqft` : "",
    property.features.length > 0 ? `features: ${property.features.join(", ")}` : "",
    property.description ? property.description : "",
    agent.name ? `Agent: ${agent.name}` : "",
    agent.brokerage ? agent.brokerage : "",
  ].filter(Boolean);
  return parts.join(". ");
}

export function RightSidebar() {
  const [activeTab, setActiveTab] = useState<TabType>("design");
  const [customPalettes, setCustomPalettes] = useState<BrandPalette[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPalette, setEditingPalette] = useState<BrandPalette | null>(null);
  const [selectedTheme, setSelectedTheme] = useState<BrandPalette | null>(null);

  // Generation state
  const [generating, setGenerating] = useState(false);
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationStep, setGenerationStep] = useState("");
  const [generationNotice, setGenerationNotice] = useState<string | null>(null);
  const [variations, setVariations] = useState<ResultVariation[] | null>(null);
  // The generation the displayed variations belong to. Distinct from
  // `generationId`, which drives the WebSocket subscription and is correctly
  // nulled at completion — nulling it also destroyed the id the editable path
  // needs at "Use This" time, which made planVariationLoad degrade to flat on
  // every single click (found live, 2026-08-13). The id must travel with the
  // results it produced, not with the in-flight generation state.
  const [resultsGenerationId, setResultsGenerationId] = useState<string | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [selectedVariationId, setSelectedVariationId] = useState<string | null>(null);
  const [loadingVariationId, setLoadingVariationId] = useState<string | null>(null);
  const [lightboxVariation, setLightboxVariation] = useState<ResultVariation | null>(null);
  // Socket and REST polling can observe the same terminal state. Keep the
  // completion path idempotent so they cannot race into duplicate result loads.
  const terminalStateHandledRef = useRef(false);
  const generationIdRef = useRef<string | null>(null);
  generationIdRef.current = generationId;

  // US-EDIT-009 — the render-mode preference and its compose-progress
  // affordance are gone from
  // this panel. Quick Generate always loads flat; extracting text is an action
  // taken on the canvas afterwards, where CanvasEditToolbar owns the progress
  // affordance for the compose it actually runs.

  // US-EDIT-005 — mirrors resultsGenerationId into the shared store so the
  // floating CanvasEditToolbar (mounted in CenterCanvas, a sibling with no
  // other access to this id) can call POST /:id/compose with the real id.
  const setActiveGenerationId = useGenerationPrefs((s) => s.setActiveGenerationId);

  const addElement = useCanvasStore((state) => state.addElement);
  const elements = useCanvasStore((state) => state.elements);
  const updateElement = useCanvasStore((state) => state.updateElement);

  // Reactive set of slot tags present on the canvas — drives which template
  // sections appear in the Design / Property / Agent tabs.
  const activeSlots: ReadonlySet<string> = new Set(
    elements.map((el) => el.slot).filter((s): s is string => Boolean(s)),
  );
  // US-EDIT-018 AC7 — a placed AI poster carries its listing text as pixels,
  // so the forms cannot change what it shows; they feed the next generation.
  const hasAiPoster = elements.some(
    (el) => el.type === 'image' && (el as { aiComposition?: string }).aiComposition === 'poster',
  );
  const posterNote = hasAiPoster ? (
    <p
      className="mx-3 mt-3 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
      data-testid="ai-poster-note"
    >
      This design's text is part of the image. Changes here apply to your next generation.
    </p>
  ) : null;
  const setBackgroundColor = useCanvasStore((state) => state.setBackgroundColor);
  const setSelectedThemeColors = useCanvasStore((state) => state.setSelectedThemeColors);
  const backgroundColor = useCanvasStore((state) => state.backgroundColor);
  const canvasWidth = useCanvasStore((state) => state.canvasWidth);
  const canvasHeight = useCanvasStore((state) => state.canvasHeight);

  // Single source of truth for "is a brand actually in play" — drives the indicator,
  // the Quick Styles colour mapping, and what Generate sends.
  const activePalette = resolveActivePalette(selectedTheme);

  // The canvas background from before any palette was applied, so "None Selected"
  // can put it back rather than leaving the last brand's colour stranded on canvas.
  const preBrandBackgroundRef = useRef<string | null>(null);

  // Load custom palettes on mount. No palette is auto-selected: a generation must
  // never carry a brand the agent did not pick (US-PANEL-01 D1). Until they choose
  // one, the indicator reads "None" and the prompt omits colour hints entirely.
  useEffect(() => {
    setCustomPalettes(loadCustomPalettes());
  }, []);

  const handleGenerationCompleted = useCallback(async (completedGenerationId: string) => {
    if (terminalStateHandledRef.current) return;
    terminalStateHandledRef.current = true;

    try {
      const vars = await generationsApi.getVariations(completedGenerationId);
      setVariations(vars);
      // Pair the results with their generation so the editable path can
      // call POST /:id/compose after the in-flight id below is torn down.
      setResultsGenerationId(completedGenerationId);
      setActiveGenerationId(completedGenerationId);
      setShowResults(true);
      setGenerationNotice(null);
    } catch {
      // The paid work completed; never present this as a reason to regenerate.
      setGenerationNotice(
        "Your design finished but could not be loaded. Check My Designs before generating again.",
      );
      toast.error("Failed to load completed design");
    } finally {
      setGenerating(false);
      setGenerationId(null);
    }
  }, [setActiveGenerationId]);

  const handleGenerationFailed = useCallback((errorMessage: string) => {
    if (terminalStateHandledRef.current) return;
    terminalStateHandledRef.current = true;
    toast.error(errorMessage);
    setGenerating(false);
    setGenerationId(null);
  }, []);

  // WebSocket progress is immediate when delivered, but terminal-state
  // delivery must not depend on it: Railway/staging has dropped this event.
  const handleWebSocketProgress = useCallback(
    (progress: GenerationProgress) => {
      setGenerationProgress(progress.progress ?? 0);
      setGenerationStep(progress.stepLabel ?? "");

      if (progress.status === "completed" && progress.generationId) {
        void handleGenerationCompleted(progress.generationId);
      } else if (progress.status === "failed") {
        handleGenerationFailed(progress.errorMessage ?? "Generation failed");
      }
    },
    [handleGenerationCompleted, handleGenerationFailed],
  );

  useGenerationWebSocket({
    generationId,
    onProgress: handleWebSocketProgress,
  });

  // BL-24: The socket is best-effort progress transport, not a reliable
  // terminal-state transport. Poll the canonical generation record while the
  // request is in flight so a completed paid design always reaches its results.
  useEffect(() => {
    if (!generationId) return;

    let cancelled = false;
    let polls = 0;
    let pollInFlight = false;
    const POLL_INTERVAL_MS = 2_500;
    const MAX_POLLS = 80; // ~3.3 minutes; generations normally finish in seconds.

    const checkStatus = async () => {
      const currentId = generationIdRef.current;
      if (!currentId || cancelled || terminalStateHandledRef.current) return;

      try {
        const status = await generationsApi.getStatus(currentId);
        if (status.status === "completed") {
          await handleGenerationCompleted(currentId);
        } else if (status.status === "failed") {
          handleGenerationFailed(status.errorMessage ?? "Generation failed");
        }
        // Deliberately no `else`. This poll is the terminal-state transport;
        // the socket is the progress transport, and they must not both write
        // the progress bar. GET /:id/status returns only { id, status,
        // errorMessage } — it has never carried progress or currentStep — so
        // reading them here resolved to `?? 0` / "Generating…" on every tick
        // and dragged the bar backwards every 2.5s on the path where the
        // socket is working. Optional fields on GenerationStatus mean tsc
        // cannot flag it; only the server contract can. AIChatBox's
        // checkStatusOnce is the reference and behaves the same way.
      } catch (error) {
        console.warn("[RightSidebar] Generation status poll failed (will retry):", error);
      }
    };

    const poll = async () => {
      if (pollInFlight || cancelled || terminalStateHandledRef.current) return;
      pollInFlight = true;
      polls += 1;
      await checkStatus();
      pollInFlight = false;
      if (polls >= MAX_POLLS) {
        window.clearInterval(intervalId);
        if (!terminalStateHandledRef.current) {
          terminalStateHandledRef.current = true;
          setGenerating(false);
          setGenerationId(null);
          setGenerationNotice(
            "We could not confirm this design's status. Check My Designs before generating again.",
          );
        }
      }
    };

    const intervalId = window.setInterval(() => {
      void poll();
    }, POLL_INTERVAL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") void checkStatus();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [generationId, handleGenerationCompleted, handleGenerationFailed]);

  const handleGenerate = async () => {
    const property = usePropertyStore.getState().property;
    const agent = useAgentStore.getState().agent;

    if (!property.address.trim()) {
      toast.error("Address is required", {
        description: "Fill in the Property Address before generating.",
      });
      return;
    }
    if (!property.price.trim()) {
      toast.error("Price is required", {
        description: "Fill in the listing Price before generating.",
      });
      return;
    }

    const prompt = buildPropertyPrompt(property, agent);

    // US-GEN-003: resolve here, not server-side — the currency symbol lives only in the
    // raw string the agent typed, and extraction reduces price to a bare number.
    const resolved = resolveLocale({
      override: property.locale || null,
      rawPriceText: property.price,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    const themeColors = activePalette?.colors ?? [];
    const brandColors: string[] | undefined =
      themeColors.length > 0
        ? themeColors
        : agent.brandColors.length > 0
          ? agent.brandColors
          : undefined;

    terminalStateHandledRef.current = false;
    setGenerationNotice(null);
    setGenerating(true);
    setVariations(null);
    setSelectedVariationId(null);
    setShowResults(true);
    setGenerationProgress(0);
    setGenerationStep("Starting…");

    try {
      const result = await generationsApi.generate({
        prompt,
        // Structured headline, not just prose in the prompt: the backend persists
        // it into propertyData (and skips the LLM headline call), which is what
        // the editable compose path reads canonical values from. Without this the
        // editable canvas gets an empty headline slot (found live, 2026-08-13).
        headline: property.headline.trim() || undefined,
        variations: 3,
        model: "ideogram-turbo",
        orientation: deriveOrientationFromCanvas(canvasWidth, canvasHeight),
        locale: resolved.id ?? undefined,
        currencyToken: resolved.currencyToken ?? undefined,
        ...(property.transaction !== undefined ? { transaction: property.transaction } : {}),
        ...(property.rentalPeriod !== undefined ? { rentalPeriod: property.rentalPeriod } : {}),
        agent: {
          name: agent.name || undefined,
          brokerage: agent.brokerage || undefined,
          phone: agent.phone || undefined,
          email: agent.email || undefined,
          brandColors,
        },
      });
      generationIdRef.current = result.id;
      setGenerationId(result.id);
      // WebSocket provides progress; the REST status poll guarantees a terminal state.
    } catch (err: any) {
      const msg = err?.message ?? "Generation failed. Please try again.";
      if (msg.toLowerCase().includes("monthly limit")) {
        toast.error("Monthly limit reached", {
          description: msg,
          action: { label: "View plans", onClick: () => { window.location.href = "/pricing"; } },
        });
      } else {
        toast.error("Generation failed", { description: msg });
      }
      setGenerating(false);
      generationIdRef.current = null;
      setGenerationId(null);
    }
  };

  const handleUseDesign = async (variation: ResultVariation) => {
    setLoadingVariationId(variation.id);
    try {
      // US-EDIT-009 — "Use This Design" always places the flat raster. The
      // planVariationLoad call that used to sit here decided flat-vs-editable
      // from the session preference; with the preference gone it could only
      // ever have returned flat. Extracting text is a separate, explicit act
      // on the canvas (CanvasEditToolbar), which owns the upgrade and
      // monthly-limit handling that lived in this block.
      // US-EDIT-012 — pass what the server said this image is. Undefined for a
      // generation that predates US-EDIT-011, which the canvas reads as a
      // background: today's behaviour, unchanged.
      await loadAiVariationToCanvas(
        variation.imageUrl,
        variation.title ?? "AI Design",
        undefined,
        variation.composition,
        // US-EDIT-018 AC5 — a placed poster fills the fields with what it printed.
        variation.listing,
      );
      setSelectedVariationId(variation.id);
      toast.success("Design loaded", {
        description: "Add text overlays with Quick Styles in the Design tab.",
      });
    } catch {
      toast.error("Failed to load design");
    } finally {
      setLoadingVariationId(null);
    }
  };

  // Get all palettes (default + custom)
  const allPalettes = [...defaultBrandPalettes, ...customPalettes];

  // Semantic color mapping — adjusted so ink stays readable on current canvas background
  const getColorForStyle = (
    theme: BrandPalette | null,
    styleName: string,
    canvasBg: string,
  ): string => {
    const defaultColors: Record<string, string> = {
      "Headline Large": "#1F1F1F",
      "Headline Medium": "#1F1F1F",
      "Title": "#1F1F1F",
      "Subtitle": "#374151",
      "Body Large": "#374151",
      "Body": "#374151",
      "Caption": "#6B7280",
      "Price Tag": "#16A34A",
    };

    if (!theme || !theme.colors || theme.colors.length === 0) {
      return defaultColors[styleName] || "#1F1F1F";
    }

    const colors = theme.colors;
    const lastColor = colors[colors.length - 1];

    const styleMap: Record<string, number> = {
      "Headline Large": 0,
      "Headline Medium": 0,
      "Title": 0,
      "Subtitle": 1,
      "Body Large": 2,
      "Body": 2,
      "Caption": 3,
      "Price Tag": 4,
    };

    const colorIndex = styleMap[styleName] ?? 0;
    let raw = colors[Math.min(colorIndex, colors.length - 1)] || lastColor;

    const bodyLike = ["Body Large", "Body", "Caption"];
    const headingLike = ["Headline Large", "Headline Medium", "Title", "Subtitle"];

    if (canvasBackgroundIsLight(canvasBg)) {
      if (bodyLike.includes(styleName) && isInkTooLightForLightCanvas(raw)) {
        const dark = pickDarkestReadableSwatch(colors);
        raw = dark ?? defaultColors[styleName] ?? "#374151";
        if (isInkTooLightForLightCanvas(raw)) {
          raw = defaultColors[styleName] ?? "#374151";
        }
      }
      if (styleName === "Price Tag" && isInkTooLightForLightCanvas(raw)) {
        raw = defaultColors["Price Tag"];
      }
    }

    if (canvasBackgroundIsDark(canvasBg)) {
      const needsLightInk =
        bodyLike.includes(styleName) ||
        headingLike.includes(styleName) ||
        styleName === "Price Tag";
      if (needsLightInk && isInkTooDarkForDarkCanvas(raw)) {
        const light = pickLightestReadableSwatch(colors);
        raw = light ?? "#F4F4F5";
        if (isInkTooDarkForDarkCanvas(raw)) {
          raw = "#F4F4F5";
        }
      }
    }

    return raw;
  };

  // Clear the brand selection — the explicit "no brand colours" choice.
  //
  // Restores the canvas background the palette overwrote. Element colours are left
  // as they are: applying a palette rewrites each element's own `color`/`fill`, and
  // those may have been edited by hand since, so blanket-reverting them would destroy
  // work. The background has no such ambiguity — the palette is its only author here.
  const clearBrandPalette = () => {
    setSelectedTheme(null);
    setSelectedThemeColors(null);
    setBackgroundColor(preBrandBackgroundRef.current ?? DEFAULT_CANVAS_BACKGROUND);
    preBrandBackgroundRef.current = null;
    toast.success("Brand cleared", {
      description: "Generations will not be given brand colors.",
    });
  };

  // Apply brand palette to canvas
  const applyBrandPalette = (palette: BrandPalette) => {
    try {
      if (!palette.colors || palette.colors.length === 0) {
        toast.error("Invalid palette", {
          description: "This palette has no colors.",
        });
        return;
      }

      // Set selected theme
      setSelectedTheme(palette);
      
      // Store theme colors for placeholder
      setSelectedThemeColors(palette.colors);

      // Remember what the canvas looked like before any brand touched it, so
      // "None Selected" can restore it. Only captured on the no-brand → brand
      // transition; switching between palettes must not overwrite the original.
      if (!activePalette) {
        preBrandBackgroundRef.current = backgroundColor;
      }

      setBackgroundColor(pickCanvasBackground(palette.colors));

      // Apply colors to existing elements
      if (elements.length > 0) {
        elements.forEach((element, index) => {
          const colorIndex = index % (palette.colors.length - 1); // Use all colors except the last (background)
          const color = palette.colors[colorIndex];

          if (element.type === 'text') {
            updateElement(element.id, { color });
          } else if (element.type === 'shape') {
            // Use primary color for fill, darker shade for stroke
            const fillColor = color;
            const strokeColor = palette.colors[Math.min(colorIndex + 1, palette.colors.length - 2)] || color;
            updateElement(element.id, { fill: fillColor, stroke: strokeColor });
          }
        });

        toast.success("Brand palette applied", {
          description: `Applied "${palette.name}" to your canvas.`,
        });
      } else {
        // Just set background if no elements
        toast.success("Background updated", {
          description: `Canvas background set to "${palette.name}" palette.`,
        });
      }
    } catch (error) {
      console.error("Error applying brand palette:", error);
      toast.error("Failed to apply palette", {
        description: "An error occurred while applying the brand palette.",
      });
    }
  };

  // Add text with style preset
  const addStyledText = (style: typeof textStyles[0], color: string) => {
    try {
      // Calculate position - stagger based on existing elements to avoid overlap
      const textCount = elements.filter(el => el.type === 'text').length;
      const x = 100 + (textCount % 3) * 350; // Stagger horizontally
      const y = 100 + Math.floor(textCount / 3) * 150; // New row every 3 elements
      
      // Create base text element
      const newText = createTextElement(x, y, style.name);
      
      // Calculate width based on text content and font size
      const estimatedWidth = Math.max(200, style.name.length * (style.fontSize * 0.6));
      
      // Apply style properties with theme color
      const styledText: TextElement = {
        ...newText,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        color: color, // Use mapped color from selected theme
        bold: style.fontWeight >= 700,
        width: estimatedWidth,
        height: style.fontSize * 1.5,
        name: style.name,
      };
      
      addElement(styledText);
      
      toast.success("Text added", {
        description: `Added "${style.name}" text element to canvas.`,
      });
    } catch (error) {
      console.error("Error adding styled text:", error);
      toast.error("Failed to add text", {
        description: "An error occurred while adding the text element.",
      });
    }
  };

  // Handle saving custom palette
  const handleSavePalette = (palette: BrandPalette) => {
    if (editingPalette) {
      // Update existing custom palette
      const updated = customPalettes.map(p => 
        p.id === palette.id ? palette : p
      );
      setCustomPalettes(updated);
      saveCustomPalettes(updated);
      toast.success("Palette updated", {
        description: `"${palette.name}" has been updated.`,
      });
    } else {
      // Add new custom palette
      const updated = [...customPalettes, palette];
      setCustomPalettes(updated);
      saveCustomPalettes(updated);
      toast.success("Palette created", {
        description: `"${palette.name}" has been added to your palettes.`,
      });
    }
    setEditingPalette(null);
  };

  // Handle deleting custom palette
  const handleDeletePalette = (paletteId: string) => {
    const palette = customPalettes.find(p => p.id === paletteId);
    if (!palette) return;

    const updated = customPalettes.filter(p => p.id !== paletteId);
    setCustomPalettes(updated);
    saveCustomPalettes(updated);
    
    toast.success("Palette deleted", {
      description: `"${palette.name}" has been removed.`,
    });
  };

  // Handle editing custom palette
  const handleEditPalette = (palette: BrandPalette) => {
    setEditingPalette(palette);
    setIsDialogOpen(true);
  };

  // Check if palette is custom (not in default list)
  const isCustomPalette = (palette: BrandPalette) => {
    return !defaultBrandPalettes.some(p => p.id === palette.id);
  };

  return (
    <div className="w-80 h-full bg-sidebar flex flex-col" style={{ borderLeft: '1px solid var(--glass-border, rgba(180, 200, 220, 0.35))' }}>
      {/* Generate Button - Sticky at Top */}
      <div className="p-3 border-b bg-sidebar">
        <Button
          onClick={handleGenerate}
          disabled={generating}
          className="w-full h-10 gap-2 bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-70"
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {generationStep || "Generating…"}
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Quick Generate
            </>
          )}
        </Button>
        {!generating && (
          <p className="text-[10px] text-muted-foreground text-center mt-1.5">
            From your Property &amp; Agent details
          </p>
        )}
        {generationNotice && (
          <p className="text-[10px] text-amber-700 dark:text-amber-300 text-center mt-1.5" role="status">
            {generationNotice} <a href="/my-designs" className="underline font-medium">My Designs</a>
          </p>
        )}
        {/* Active brand indicator — answers "what colors will this generation use?"
            before the credit is spent. Hidden mid-generation so it never competes
            with the progress bar. */}
        {!generating && (
          activePalette ? (
            <div
              data-testid="brand-indicator"
              className="mt-2 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground"
            >
              <span>
                Brand:{" "}
                <span data-testid="brand-indicator-name" className="font-medium text-foreground">
                  {activePalette.name}
                </span>
              </span>
              <span className="flex items-center gap-0.5">
                {activePalette.colors.slice(0, 5).map((color, i) => (
                  <span
                    key={`${color}-${i}`}
                    data-testid="brand-indicator-dot"
                    className="w-2 h-2 rounded-full border border-border"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </span>
            </div>
          ) : (
            <button
              data-testid="brand-indicator"
              onClick={() => setActiveTab("design")}
              className="mt-2 w-full text-[10px] text-muted-foreground hover:text-foreground transition-colors text-center"
            >
              Brand:{" "}
              <span data-testid="brand-indicator-name" className="underline underline-offset-2">
                None — select in Design tab
              </span>
            </button>
          )
        )}
        {generating && generationProgress > 0 && (
          <div className="mt-2 h-1 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-500"
              style={{ width: `${generationProgress}%` }}
            />
          </div>
        )}
      </div>

      {/* Lightbox — shared with AI Chat pattern */}
      <AnimatePresence>
        {lightboxVariation && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/85 p-6"
            onClick={() => setLightboxVariation(null)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative flex flex-col items-center gap-3 max-w-[85vw] max-h-[85vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setLightboxVariation(null)}
                className="absolute -top-4 -right-4 w-9 h-9 bg-white rounded-full flex items-center justify-center shadow-xl hover:bg-gray-100 transition-colors z-10"
              >
                <X className="w-4 h-4 text-gray-700" />
              </button>
              <img
                src={lightboxVariation.imageUrl}
                alt={lightboxVariation.title ?? "Preview"}
                className="max-w-full max-h-[72vh] rounded-xl object-contain shadow-2xl"
              />
              <div className="flex items-center gap-3">
                <p className="text-white font-medium text-sm">
                  {lightboxVariation.title ?? "Design Preview"}
                </p>
              </div>
              <Button
                className="bg-white text-gray-900 hover:bg-gray-100 font-medium"
                onClick={() => { handleUseDesign(lightboxVariation); setLightboxVariation(null); }}
                disabled={!!loadingVariationId}
              >
                {loadingVariationId === lightboxVariation.id ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                )}
                Use This Design
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results view — shown after generation completes */}
      {variations !== null && showResults ? (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Results header */}
          <div className="flex items-center justify-between px-3 py-2 border-b">
            <button
              onClick={() => setShowResults(false)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-3 h-3" />
              Edit Details
            </button>
            <span className="text-xs font-medium text-foreground">
              {variations.length} Result{variations.length !== 1 ? "s" : ""}
            </span>
          </div>

          {/* AI Chat nudge — pill matching "3 results ready" style */}
          <div className="mx-3 my-3 flex items-center justify-between text-xs bg-ai-accent/10 text-ai-accent rounded-md px-3 py-2 border border-ai-accent/20">
            <span className="flex items-center gap-1.5 font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              Want to iterate? Use AI Chat
            </span>
            <ArrowRight className="w-3 h-3 text-ai-accent/70 shrink-0" />
          </div>

          {/* Variation cards */}
          <div className="flex-1 min-h-0">
          <ScrollArea className="h-full">
            <div className="p-3 space-y-3">
              {variations.map((variation, idx) => {
                const isSelected = selectedVariationId === variation.id;
                return (
                <div
                  key={variation.id}
                  className={`rounded-lg border-2 overflow-hidden transition-all ${
                    isSelected
                      ? "border-primary shadow-[0_0_0_2px_hsl(var(--primary)/0.2)]"
                      : "border-border"
                  }`}
                >
                  {/* Thumbnail — click to lightbox */}
                  <div
                    className="relative bg-muted aspect-video cursor-zoom-in group"
                    onClick={() => setLightboxVariation(variation)}
                    title="Click to preview full size"
                  >
                    <img
                      src={variation.imageUrl}
                      alt={variation.title ?? `Variation ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    {/* Always-visible preview badge */}
                    <div className="absolute top-1.5 left-1.5 flex items-center gap-1 bg-black/60 text-white rounded-full px-1.5 py-0.5 pointer-events-none">
                      <Maximize2 className="w-2.5 h-2.5" />
                      <span className="text-[9px] font-medium leading-none">Preview</span>
                    </div>
                    {/* Selected checkmark */}
                    {isSelected && (
                      <div className="absolute top-1.5 right-1.5 w-5 h-5 bg-primary rounded-full flex items-center justify-center shadow">
                        <Check className="w-3 h-3 text-primary-foreground" />
                      </div>
                    )}
                  </div>
                  {/* Card footer */}
                  <div className="p-2.5 space-y-2">
                    <p className="text-xs font-medium text-foreground">
                      {variation.title ?? `Variation ${idx + 1}`}
                    </p>
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        className="flex-1 h-8 gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs"
                        onClick={() => handleUseDesign(variation)}
                        disabled={loadingVariationId === variation.id}
                      >
                        {loadingVariationId === variation.id ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                            <span className="truncate">Loading…</span>
                          </>
                        ) : isSelected ? (
                          <>
                            <Check className="w-3 h-3" />
                            Applied
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            Use This
                          </>
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 p-0 shrink-0 text-muted-foreground hover:text-foreground"
                        onClick={() => setLightboxVariation(variation)}
                        title="Preview full size"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
                );
              })}

              {/* Regenerate */}
              <Button
                size="sm"
                variant="outline"
                onClick={handleGenerate}
                className="w-full h-8 gap-1.5 text-xs border-border"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Regenerate all
              </Button>
            </div>
          </ScrollArea>
          </div>
        </div>
      ) : (
        <>
      {/* Results-ready pill — shown when results exist but user is back in form view */}
      {variations !== null && !showResults && (
        <button
          onClick={() => setShowResults(true)}
          className="mx-3 mt-3 flex items-center justify-between text-xs bg-primary/10 text-primary rounded-md px-3 py-2 hover:bg-primary/15 transition-colors border border-primary/20"
        >
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {variations.length} results ready
          </span>
          <span className="flex items-center gap-0.5 text-primary/70">
            View
            <ArrowRight className="w-3 h-3" />
          </span>
        </button>
      )}

      {/* Tab Switcher — 3 tabs (Customize merged into each tab contextually) */}
      <div className="px-3 pt-3">
        <div className="bg-muted rounded-lg p-0.5 flex text-xs">
          <button
            onClick={() => setActiveTab("design")}
            className={`
              flex-1 h-7 rounded-md transition-all font-medium
              ${activeTab === "design"
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
              }
            `}
          >
            Design
          </button>
          <button
            onClick={() => setActiveTab("property-details")}
            className={`
              flex-1 h-7 rounded-md transition-all font-medium
              ${activeTab === "property-details"
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
              }
            `}
          >
            Property
          </button>
          <button
            onClick={() => setActiveTab("agent-info")}
            className={`
              flex-1 h-7 rounded-md transition-all font-medium
              ${activeTab === "agent-info"
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
              }
            `}
          >
            Agent
          </button>
        </div>
      </div>

      {/* Tab Content - Scrollable */}
      <div className="flex-1 min-h-0">
        {activeTab === "design" ? (
          <ScrollArea className="h-full">
            <div className="p-3 space-y-6">
              {/* Template Brand — only shown when brand.* slots exist on canvas */}
              {/* brand.name removed — agency name is the Agent tab's Brokerage field (Q2). */}
              <TemplateSection
                title="Template Brand"
                subtitle="Swap logo and accent color for this template"
                fields={BRAND_SLOT_FIELDS}
                activeSlots={activeSlots}
              />

              {/* Brand Styles Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-purple-600" />
                    <h3 className="font-medium">Brand Styles</h3>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingPalette(null);
                      setIsDialogOpen(true);
                    }}
                    className="h-7 px-2 gap-1.5 text-xs"
                  >
                    <Plus className="w-3 h-3" />
                    Custom
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Select a theme to see how colors will be applied to Quick Styles below. The selected theme determines the colors used when adding text elements.
                </p>
                
                {/* Theme Cards Grid */}
                <div className="grid grid-cols-2 gap-2">
                  {/* Explicit no-brand option. Without it the panel is a one-way door:
                      once any palette is picked there is no way back to "no brand", so an
                      agent who wants the model to choose its own colours is stuck. Shown
                      first because it is the state the editor now opens in. */}
                  <div className="group relative">
                    <button
                      data-testid="brand-palette-none"
                      onClick={clearBrandPalette}
                      className={`w-full p-3 rounded-lg border-2 transition-all flex flex-col items-center gap-2 ${
                        !activePalette
                          ? "border-foreground bg-muted"
                          : "border-border hover:border-ai-accent/40 hover:bg-ai-accent/10" /* AI brand — intentional */
                      }`}
                    >
                      {/* Light chip + default ink — an honest preview of what Quick Styles
                          actually use with no palette selected. Same trick as the Quick
                          Styles swatches below, which force a white chip so dark ink stays
                          legible against the sidebar. */}
                      <div className="w-full h-20 rounded-lg flex items-center justify-center bg-white border border-dashed border-border">
                        <span className="text-2xl font-semibold" style={{ color: "#1F1F1F" }}>
                          Aa
                        </span>
                      </div>
                      <div className="w-full text-center">
                        <div className="text-sm font-medium text-foreground">
                          None Selected
                        </div>
                      </div>
                    </button>
                  </div>

                  {allPalettes.map((palette) => {
                    const isCustom = isCustomPalette(palette);
                    const isSelected = activePalette?.id === palette.id;
                    const primaryColor = palette.colors[0] || '#FFFFFF';
                    const textColor = palette.colors[1] || palette.colors[palette.colors.length - 1] || '#000000';
                    
                    return (
                      <div
                        key={palette.id}
                        className="group relative"
                      >
                        <button
                          onClick={() => applyBrandPalette(palette)}
                          className={`w-full p-3 rounded-lg border-2 transition-all flex flex-col items-center gap-2 ${
                            isSelected
                              ? "border-foreground bg-muted"
                              : "border-border hover:border-ai-accent/40 hover:bg-ai-accent/10" /* AI brand — intentional */
                          }`}
                        >
                          {/* Color Swatch Preview */}
                          <div
                            className="w-full h-20 rounded-lg flex items-center justify-center"
                            style={{ backgroundColor: primaryColor }}
                          >
                            <span
                              className="text-2xl font-semibold"
                              style={{ color: textColor }}
                            >
                              Aa
                            </span>
                          </div>
                          {/* Theme Name */}
                          <div className="w-full text-center">
                            <div className="text-sm font-medium text-foreground flex items-center justify-center gap-1.5">
                              {palette.name}
                              {isCustom && (
                                <span className="text-xs px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-700 dark:text-purple-300">
                                  Custom
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                        
                        {/* Custom palette actions */}
                        {isCustom && (
                          <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 bg-background/90 hover:bg-background"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <MoreVertical className="w-3 h-3" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEditPalette(palette);
                                  }}
                                >
                                  <Edit2 className="w-4 h-4 mr-2" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeletePalette(palette.id);
                                  }}
                                  className="text-red-600"
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <Separator />

              {/* Quick Styles Section */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Type className="w-4 h-4 text-blue-600" />
                  <h3 className="font-medium">Quick Styles</h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  Add styled text to your canvas after loading a generated design.
                </p>
                
                <div className="grid grid-cols-2 gap-2">
                  {textStyles.map((style, index) => {
                    const styleColor = getColorForStyle(activePalette, style.name, backgroundColor);
                    return (
                      <button
                        key={index}
                        onClick={() => addStyledText(style, styleColor)}
                        className="p-3 rounded-lg border border-border hover:border-primary/50 hover:bg-primary/10 transition-all group flex flex-col items-center gap-2"
                      >
                        {/* Light “canvas” chip so dark headline colors stay legible on dark sidebar */}
                        <div className="w-full flex items-center justify-center rounded-md border border-border bg-white py-2 min-h-[2.75rem]">
                          <span
                            className="text-center leading-none"
                            style={{
                              fontSize: Math.min(style.fontSize / 1.5, 32),
                              fontWeight: style.fontWeight,
                              color: styleColor,
                            }}
                          >
                            {style.example}
                          </span>
                        </div>
                        {/* Style Name */}
                        <div className="text-xs text-foreground/90 text-center font-medium">
                          {style.name}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {style.fontSize}px
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Separator />

              {/* Help Text */}
              <div className="p-3 bg-muted rounded-lg border border-border">
                <div className="flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-ai-accent mt-0.5 flex-shrink-0" />
                  <div className="text-xs text-foreground">
                    <div className="font-medium mb-1">Quick Tip</div>
                    Select an element on the canvas to edit its properties in the floating toolbar above it
                  </div>
                </div>
              </div>
            </div>
          </ScrollArea>
        ) : activeTab === "property-details" ? (
          // Forms always render (AC6 — a canvas with no slots is not an empty tab).
          // TemplateSection gates itself internally; the outer guard prevents the
          // wrapper div from rendering on a blank canvas, which is today's behaviour.
          <ScrollArea className="h-full">
            {activeSlots.size > 0 && (
              <div className="px-3 pt-3">
                <TemplateSection
                  title="Template Content"
                  subtitle="Hero image, Open House, and Market Report fields"
                  fields={PROPERTY_SLOT_FIELDS}
                  activeSlots={activeSlots}
                />
              </div>
            )}
            {posterNote}
            <PropertyDetailsForm />
          </ScrollArea>
        ) : (
          <ScrollArea className="h-full">
            {activeSlots.size > 0 && (
              <div className="px-3 pt-3">
                <TemplateSection
                  title="Template Agent"
                  subtitle="Swap agent photo and call-to-action"
                  fields={AGENT_SLOT_FIELDS}
                  activeSlots={activeSlots}
                />
              </div>
            )}
            {posterNote}
            <AgentInfoForm />
          </ScrollArea>
        )}
      </div>
      </>
      )}

      {/* Brand Palette Dialog */}
      <BrandPaletteDialog
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false);
          setEditingPalette(null);
        }}
        onSave={handleSavePalette}
        initialPalette={editingPalette}
      />
    </div>
  );
}
