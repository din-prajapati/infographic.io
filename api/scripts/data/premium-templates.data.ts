/**
 * Premium canvas template seed data — the 8 format-correct designs that make up
 * the admin-curated gallery (Story, Square, A4 Print Flyer, Email Header,
 * MLS Listing Sheet, WhatsApp Post/Status and India Tower Story).
 *
 * WHY THIS FILE EXISTS HERE, AND NOT IN `client/`
 * -----------------------------------------------
 * This data used to live in `client/src/lib/premiumTemplates.ts`, which
 * `seed-premium-templates.ts` loaded through an *optional* dynamic import.
 * That file was deleted in `216c3ef` (US-AI-037) once the initial migration had
 * run against the dev database — and because the import was optional, the seed
 * script did not fail. It silently degraded to a tag-backfill no-op.
 *
 * The consequence surfaced on 2026-09-07 as BL-25: production and staging both
 * had **zero** admin-curated canvas templates, so the first screen a new user
 * saw after registering read "No templates found matching your criteria." The
 * documented remedy — "run seed-premium-templates.ts, then
 * update-template-images.ts" — could never have worked: with the source module
 * gone the first script created nothing, and the second only `update()`s rows
 * that already exist.
 *
 * Recovered verbatim from `216c3ef^:client/src/lib/premiumTemplates.ts`. The
 * only edits are structural, not content:
 *   - `import type { StarterCanvasTemplate }` (a client-side, type-only import)
 *     is inlined below, so this module has no client imports and cannot be
 *     broken by a client refactor or deletion again.
 *   - The unused `PREMIUM_BY_ID` lookup and `getPremiumCanvasTemplateById()`
 *     helper are dropped — the seed script only ever consumed the array.
 *
 * The seed script now imports this **statically**. If this file ever goes
 * missing the script fails to start, loudly, instead of seeding nothing.
 *
 * The data carries real `/template-assets/` paths, which the seed validates before writing.
 */

import type { PhotoSetId } from '../../../shared/locale';

export type StarterTemplateCategory =
  | "project-launch"
  | "pricing-payment"
  | "location-connectivity"
  | "amenities-lifestyle"
  | "progress-trust";

export interface StarterCanvasTemplate {
  id: string;
  version: number;
  proven: boolean;
  name: string;
  description: string;
  category: StarterTemplateCategory;
  image: string;
  // Market keys match shared/locale.ts; photo-set IDs use its canonical type.
  markets?: Array<'IN' | 'US' | 'GB' | 'CA' | 'AE' | 'EU'>;
  photoSets?: Partial<Record<PhotoSetId, Record<string, string>>>;
  transactions?: ('sale' | 'rent')[];
  badge: string;
  premium?: boolean;
  platformTag?: string;
  canvasData: {
    version: string;
    canvasWidth: number;
    canvasHeight: number;
    backgroundColor: string;
    zoom: number;
    elements: Array<Record<string, unknown>>;
  };
}


/* ------------------------------------------------------------------ */
/* Element helpers                                                     */
/* ------------------------------------------------------------------ */

interface BoxOpts {
  slot?: string;
  /**
   * BL-44 — the slot whose text this shape exists to hold (a price pill, a CTA
   * bar, a readability scrim). When a finished AI poster displaces that slot,
   * the shape goes with it instead of floating empty over the poster.
   * Deliberately NOT `slot`: getSlotValue() returns the first element carrying a
   * slot, so a shape tagged `property.price` could report its fill colour as
   * the price.
   */
  frameOf?: string;
  zIndex?: number;
  cornerRadius?: number;
  opacity?: number;
  fill?: string;
}
function box(
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fillOrOpts: string | BoxOpts,
  opts: BoxOpts = {},
): Record<string, unknown> {
  // Accept either `box(..., "#fff", { ... })` or `box(..., { fill: "#fff", ... })`
  const fill = typeof fillOrOpts === "string" ? fillOrOpts : fillOrOpts.fill ?? "#000000";
  const o = typeof fillOrOpts === "string" ? opts : fillOrOpts;
  return {
    id,
    type: "shape",
    name,
    shapeType: "rectangle",
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: o.opacity ?? 1,
    locked: false,
    visible: true,
    zIndex: o.zIndex ?? 1,
    fill,
    stroke: "transparent",
    strokeWidth: 0,
    cornerRadius: o.cornerRadius ?? 8,
    slot: o.slot,
    frameOf: o.frameOf,
  };
}

interface TextOpts {
  slot?: string;
  /**
   * US-EDIT-019 — a fixed label around the slot's value, `{}` marks the value
   * (`"RERA {}"`, `"• {}"`, applied per line). The editor writes and reads
   * through it, so a field holds the bare value and the label survives.
   */
  slotFormat?: string;
  weight?: number;
  align?: "left" | "center" | "right";
  zIndex?: number;
  lineHeight?: number;
}
function text(
  id: string,
  name: string,
  content: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSize: number,
  color: string,
  opts: TextOpts = {},
): Record<string, unknown> {
  const weight = opts.weight ?? 600;
  return {
    id,
    type: "text",
    name,
    content,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    zIndex: opts.zIndex ?? 2,
    fontFamily: "Inter",
    fontSize,
    fontWeight: weight,
    bold: weight >= 700,
    italic: false,
    underline: false,
    strikethrough: false,
    color,
    align: opts.align ?? "left",
    lineHeight: opts.lineHeight ?? 1.2,
    textTransform: "none",
    listStyle: "none",
    slot: opts.slot,
    slotFormat: opts.slotFormat,
  };
}

interface ImgOpts {
  slot?: string;
  objectFit?: "contain" | "cover" | "fill";
  cornerRadius?: number;
  zIndex?: number;
}
function img(
  id: string,
  name: string,
  src: string,
  x: number,
  y: number,
  width: number,
  height: number,
  opts: ImgOpts = {},
): Record<string, unknown> {
  return {
    id,
    type: "image",
    name,
    src,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    zIndex: opts.zIndex ?? 1,
    objectFit: opts.objectFit ?? "cover",
    cornerRadius: opts.cornerRadius ?? 0,
    flipHorizontal: false,
    flipVertical: false,
    colorOverlay: null,
    filters: { brightness: 100, contrast: 100, saturation: 100 },
    slot: opts.slot,
  };
}

/* ------------------------------------------------------------------ */
/* 1. Premium Listing — Instagram / WhatsApp Story (1080 × 1920)       */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* 2. Luxury Home Showcase — Square Post (1080 × 1080)                 */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* 3. Open House Flyer — A4 Print (2480 × 3508, 300 DPI)               */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* 4. Market Report — Email / LinkedIn Header (1200 × 400)             */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* 5. MLS Listing Sheet — Landscape (1280 × 960)                       */
/* ------------------------------------------------------------------ */

/** Uniform plate-to-story scale; centre the slightly narrower plate on 1080px. */
function towerStoryElement(element: Record<string, unknown>): Record<string, unknown> {
  const scale = 1920 / 1376;
  const scaled = { ...element };
  for (const key of ['x', 'y', 'width', 'height', 'fontSize', 'strokeWidth', 'cornerRadius']) {
    if (typeof element[key] === 'number') scaled[key] = element[key] * scale;
  }
  scaled.x = (scaled.x as number) + (1080 - 768 * scale) / 2;
  // Full-bleed surfaces fill the tiny side gutters; other layers stay proportional.
  if (element.width === 768) { scaled.x = 0; scaled.width = 1080; }
  return scaled;
}

/* ------------------------------------------------------------------ */
/* Template definitions                                                 */
/* ------------------------------------------------------------------ */

export const PREMIUM_CANVAS_TEMPLATES: StarterCanvasTemplate[] = [
  /* 1 — Story --------------------------------------------------------- */
  {
    id: "premium-ig-story-listing",
    version: 1,
    proven: true,
    name: "Premium Listing — Story",
    description: "Vertical 9:16 social story with hero, price chip, key facts, and CTA",
    category: "project-launch",
    image: "/template-assets/us/ps-hero.jpg",
    markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'],
    photoSets: {
      us: {
        thumbnail: '/template-assets/us/ps-hero.jpg',
        'ps-hero': '/template-assets/us/ps-hero.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/luxury-portrait-alt.jpg',
        'ps-hero': '/template-assets/in/luxury-portrait-alt.jpg',
      },
      gb: {
        thumbnail: '/template-assets/gb/luxury-portrait-alt.jpg',
        'ps-hero': '/template-assets/gb/luxury-portrait-alt.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/luxury-portrait-alt.jpg',
        'ps-hero': '/template-assets/ae/luxury-portrait-alt.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/luxury-portrait-alt.jpg',
        'ps-hero': '/template-assets/eu/luxury-portrait-alt.jpg',
      },
    },
    badge: "9:16",
    premium: true,
    canvasData: {
      version: "1.0",
      canvasWidth: 1080,
      canvasHeight: 1920,
      backgroundColor: "#0f172a",
      zoom: 1,
      elements: [
        img("ps-hero", "Hero Image", "/template-assets/us/ps-hero.jpg", 0, 0, 1080, 1152, { slot: "property.heroImage", zIndex: 0 }),
        box("ps-scrim", "Hero Scrim", 0, 720, 1080, 432, { frameOf: "property.headline", fill: "#0f172a", zIndex: 1, opacity: 0.55 }),
        box("ps-brandbar", "Brand Bar", 0, 0, 1080, 96, { frameOf: "brand.logo", fill: "#0f172a", zIndex: 2, opacity: 0.55 }),
        img("ps-logo", "Brand Logo", "/template-assets/logo-placeholder.svg", 40, 24, 200, 56, { slot: "brand.logo", objectFit: "contain", zIndex: 3 }),
        box("ps-accent", "Accent Strip", 0, 1536, 1080, 8, { fill: "#0ca0eb", slot: "brand.accentColor", zIndex: 2 }),
        text("ps-headline", "Headline", "[Property name]", 56, 880, 968, 220, 64, "#ffffff", { slot: "property.headline", weight: 800, lineHeight: 1.1, zIndex: 3 }),
        text("ps-sub", "Subtitle", "[Property description]", 56, 1100, 968, 60, 30, "#dbeafe", { slot: "property.location", weight: 500, zIndex: 3 }),
        box("ps-pricechip", "Price Chip", 56, 1184, 420, 72, { frameOf: "property.price", fill: "#fde68a", cornerRadius: 36, zIndex: 3 }),
        text("ps-price", "Price", "[Price]", 80, 1200, 380, 44, 32, "#1f2937", { slot: "property.price", weight: 800, align: "center", zIndex: 4 }),
        text("ps-facts", "Key Facts", "[Key fact]\n[Key fact]\n[Key fact]", 56, 1296, 968, 180, 28, "#e2e8f0", { slot: "property.facts", weight: 600, lineHeight: 1.5, zIndex: 3 }),
        text("ps-intent", "Sale / Rent", "FOR SALE", 56, 1600, 220, 56, 32, "#fde68a", { slot: "property.intent", weight: 800, zIndex: 3 }),
        text("ps-status", "Listing Status", "", 292, 1600, 732, 80, 32, "#ffffff", { slot: "property.status", weight: 700, align: "right", zIndex: 3 }),
        box("ps-cta", "CTA Bar", 0, 1752, 1080, 168, { frameOf: "agent.cta", fill: "#0ca0eb", zIndex: 2 }),
        text("ps-cta-text", "CTA Text", "Schedule a Site Visit", 56, 1776, 968, 60, 30, "#ffffff", { slot: "agent.cta", weight: 700, align: "center", zIndex: 3 }),
        // US-EDIT-019 — one fact per element: name, phone and RERA share the line in thirds.
        text("ps-agent", "Agent Name", "[Your name]", 56, 1856, 322, 40, 22, "#e0f2fe", { slot: "agent.name", weight: 600, align: "center", zIndex: 3 }),
        text("ps-agentphone", "Agent Phone", "[Your phone]", 378, 1856, 322, 40, 22, "#e0f2fe", { slot: "agent.phone", weight: 600, align: "center", zIndex: 3 }),
        text("ps-agentrera", "Agent RERA", "RERA [Your RERA number]", 700, 1856, 324, 40, 22, "#e0f2fe", { slot: "agent.rera", slotFormat: "{label} {}", weight: 600, align: "center", zIndex: 3 }),
      ],
    },
  },

  /* 2 — Square -------------------------------------------------------- */
  {
    id: "premium-square-listing",
    version: 1,
    proven: true,
    name: "Luxury Home Showcase",
    description: "1:1 social post — hero left, brand + price + features right",
    category: "project-launch",
    image: "/template-assets/us/sq-hero.jpg",
    markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'],
    photoSets: {
      us: {
        thumbnail: '/template-assets/us/sq-hero.jpg',
        'sq-hero': '/template-assets/us/sq-hero.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/warm-daytime-square.jpg',
        'sq-hero': '/template-assets/in/warm-daytime-square.jpg',
      },
      gb: {
        thumbnail: '/template-assets/gb/warm-daytime-square.jpg',
        'sq-hero': '/template-assets/gb/warm-daytime-square.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/warm-daytime-square.jpg',
        'sq-hero': '/template-assets/ae/warm-daytime-square.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/warm-daytime-square.jpg',
        'sq-hero': '/template-assets/eu/warm-daytime-square.jpg',
      },
    },
    badge: "1:1",
    premium: true,
    canvasData: {
      version: "1.0",
      canvasWidth: 1080,
      canvasHeight: 1080,
      backgroundColor: "#ffffff",
      zoom: 1,
      elements: [
        img("sq-hero", "Hero Image", "/template-assets/us/sq-hero.jpg", 0, 0, 594, 1080, { slot: "property.heroImage", zIndex: 0 }),
        box("sq-panel", "Info Panel", 594, 0, 486, 1080, { frameOf: "property.headline", fill: "#ffffff", zIndex: 1 }),
        img("sq-logo", "Brand Logo", "/template-assets/logo-placeholder.svg", 624, 48, 240, 64, { slot: "brand.logo", objectFit: "contain", zIndex: 2 }),
        text("sq-brand", "Brand Name", "[YOUR BRAND]", 624, 120, 432, 28, 20, "#0ca0eb", { slot: "brand.name", weight: 700, zIndex: 2 }),
        box("sq-accent", "Accent", 624, 168, 80, 6, { fill: "#0ca0eb", slot: "brand.accentColor", zIndex: 2 }),
        text("sq-headline", "Headline", "[Property\nname]", 624, 200, 432, 200, 44, "#0f172a", { slot: "property.headline", weight: 800, lineHeight: 1.05, zIndex: 2 }),
        box("sq-pricechip", "Price Chip", 624, 420, 360, 56, { frameOf: "property.price", fill: "#fde68a", cornerRadius: 28, zIndex: 2 }),
        text("sq-price", "Price", "[Price]", 644, 432, 320, 32, 24, "#1f2937", { slot: "property.price", weight: 800, align: "center", zIndex: 3 }),
        text("sq-features", "Features", "• [Feature]\n• [Feature]\n• [Feature]\n• [Feature]", 624, 512, 432, 220, 24, "#475569", { slot: "property.features", slotFormat: "• {}", weight: 500, lineHeight: 1.6, zIndex: 2 }),
        box("sq-agentcard", "Agent Card", 624, 824, 432, 200, { frameOf: "agent.name", fill: "#f1f5f9", cornerRadius: 16, zIndex: 2 }),
        text("sq-intent", "Sale / Rent", "FOR SALE", 624, 736, 168, 32, 20, "#0369a1", { slot: "property.intent", weight: 800, zIndex: 2 }),
        text("sq-status", "Listing Status", "", 624, 772, 432, 48, 20, "#0f172a", { slot: "property.status", weight: 700, align: "right", zIndex: 2 }),
        img("sq-photo", "Agent Photo", "/template-assets/agent-3.jpg", 656, 856, 136, 136, { slot: "agent.photo", objectFit: "cover", cornerRadius: 68, zIndex: 3 }),
        text("sq-agentname", "Agent Name", "[Your name]", 816, 872, 220, 32, 24, "#0f172a", { slot: "agent.name", weight: 700, zIndex: 3 }),
        text("sq-agentphone", "Agent Phone", "[Your phone]", 816, 908, 220, 26, 18, "#475569", { slot: "agent.phone", weight: 500, zIndex: 3 }),
        text("sq-agentrera", "Agent RERA", "RERA [Your RERA number]", 816, 940, 220, 24, 16, "#0ca0eb", { slot: "agent.rera", slotFormat: "{label} {}", weight: 600, zIndex: 3 }),
      ],
    },
  },

  /* 3 — A4 Print Flyer ------------------------------------------------ */
  {
    id: "premium-open-house-flyer",
    version: 1,
    proven: true,
    name: "Open House Flyer — Print Ready",
    description: "A4 portrait at 300 DPI — print-ready, with bleed-safe layout",
    category: "project-launch",
    image: "/template-assets/us/oh-hero.jpg",
    markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'],
    photoSets: {
      us: {
        thumbnail: '/template-assets/us/oh-hero.jpg',
        'oh-hero': '/template-assets/us/oh-hero.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/twilight-cover-landscape.jpg',
        'oh-hero': '/template-assets/in/twilight-cover-landscape.jpg',
      },
      gb: {
        thumbnail: '/template-assets/gb/twilight-cover-landscape.jpg',
        'oh-hero': '/template-assets/gb/twilight-cover-landscape.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/twilight-cover-landscape.jpg',
        'oh-hero': '/template-assets/ae/twilight-cover-landscape.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/twilight-cover-landscape.jpg',
        'oh-hero': '/template-assets/eu/twilight-cover-landscape.jpg',
      },
    },
    badge: "A4 · 300dpi",
    premium: true,
    canvasData: {
      version: "1.0",
      canvasWidth: 2480,
      canvasHeight: 3508,
      backgroundColor: "#ffffff",
      zoom: 1,
      elements: [
        box("oh-header", "Header Band", 0, 0, 2480, 360, { fill: "#14532d", zIndex: 1 }),
        text("oh-title", "Open House Title", "OPEN HOUSE", 120, 96, 1400, 120, 88, "#ffffff", { weight: 800, zIndex: 2 }),
        text("oh-intent", "Sale / Rent", "FOR SALE", 120, 276, 600, 56, 40, "#fde68a", { slot: "property.intent", weight: 800, zIndex: 2 }),
        box("oh-datechip", "Date Chip", 1960, 88, 400, 184, { frameOf: "openHouse.date", fill: "#fde68a", cornerRadius: 24, zIndex: 2 }),
        text("oh-date", "Date", "[DAY DATE]\n[START – END]", 1992, 112, 336, 140, 34, "#1f2937", { slot: "openHouse.date", weight: 800, align: "center", lineHeight: 1.3, zIndex: 3 }),
        img("oh-hero", "Hero Image", "/template-assets/us/oh-hero.jpg", 120, 440, 2240, 1280, { slot: "property.heroImage", zIndex: 1, cornerRadius: 16 }),
        img("oh-logo", "Brand Logo", "/template-assets/logo-placeholder.svg", 120, 1800, 360, 120, { slot: "brand.logo", objectFit: "contain", zIndex: 2 }),
        text("oh-headline", "Headline", "[Property name]", 540, 1812, 1820, 120, 72, "#0f172a", { slot: "property.headline", weight: 800, zIndex: 2 }),
        box("oh-accent", "Accent", 540, 1948, 120, 8, { fill: "#0ca0eb", slot: "brand.accentColor", zIndex: 2 }),
        text("oh-price", "Price", "[Price]", 540, 1980, 1820, 64, 44, "#0ca0eb", { slot: "property.price", weight: 800, zIndex: 2 }),
        // Feature grid 2×3
        ...[
          ["oh-f1", 120, 2080, "[Feature]"],
          ["oh-f2", 1280, 2080, "[Feature]"],
          ["oh-f3", 120, 2280, "[Feature]"],
          ["oh-f4", 1280, 2280, "[Feature]"],
          ["oh-f5", 120, 2480, "[Feature]"],
          ["oh-f6", 1280, 2480, "[Feature]"],
        ].flatMap(([id, x, y, label]) => [
          box(`${id}-bg`, `${id} bg`, x as number, y as number, 1080, 160, { frameOf: "property.features", fill: "#f1f5f9", cornerRadius: 16, zIndex: 2 }),
          // US-EDIT-011 T4 — these six were the only fact-bearing text elements in
          // any template with no slot tag, because they are built in a flatMap
          // rather than written out like the rest. Untagged, US-EDIT-012's discard
          // rule cannot see them, so placing an AI poster on this template would
          // leave six amenity claims sitting on top of a composition that already
          // renders them. Every other template tags its features.
          text(`${id}-txt`, `${id} text`, label as string, (x as number) + 40, (y as number) + 48, 1000, 64, 36, "#0f172a", { slot: "property.features", weight: 700, zIndex: 3 }),
        ]),
        box("oh-locstrip", "Location Strip", 120, 2700, 2240, 120, { frameOf: "property.location", fill: "#ecfeff", cornerRadius: 16, zIndex: 2 }),
        text("oh-location", "Location", "[Location]", 160, 2732, 2160, 56, 32, "#0f766e", { slot: "property.location", weight: 600, zIndex: 3 }),
        // Agent footer
        img("oh-photo", "Agent Photo", "/template-assets/agent-1.jpg", 120, 2880, 200, 200, { slot: "agent.photo", objectFit: "cover", cornerRadius: 100, zIndex: 2 }),
        text("oh-agentname", "Agent Name", "[Your name]", 360, 2900, 1200, 56, 44, "#0f172a", { slot: "agent.name", weight: 800, zIndex: 2 }),
        text("oh-agentphone", "Agent Phone", "[Your phone]", 360, 2960, 860, 44, 30, "#475569", { slot: "agent.phone", weight: 500, zIndex: 2 }),
        text("oh-agentemail", "Agent Email", "[Your email]", 1240, 2960, 920, 44, 30, "#475569", { slot: "agent.email", weight: 500, zIndex: 2 }),
        text("oh-agentrera", "Agent RERA", "RERA: [Your RERA number]", 360, 3012, 860, 40, 26, "#0ca0eb", { slot: "agent.rera", slotFormat: "{label}: {}", weight: 600, zIndex: 2 }),
        text("oh-brand", "Brand Name", "[Your brand]", 1240, 3012, 920, 40, 26, "#0ca0eb", { slot: "brand.name", weight: 600, zIndex: 2 }),
        box("oh-footbar", "Footer Bar", 0, 3380, 2480, 128, { fill: "#0f172a", zIndex: 1 }),
        text("oh-disclaim", "Disclaimer", "Prices are indicative and exclusive of taxes & registration. Images are artistic impressions. T&C apply.", 120, 3416, 2240, 48, 24, "#94a3b8", { weight: 500, zIndex: 2 }),
      ],
    },
  },

  /* 4 — Market Report Header ----------------------------------------- */
  {
    id: "premium-market-report",
    version: 1,
    proven: true,
    name: "Market Report — Email Header",
    description: "3:1 email / LinkedIn header with KPI row and CTA",
    category: "progress-trust",
    image: "/template-assets/us/professional-market-square.jpg",
    markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'],
    photoSets: {
      us: { thumbnail: '/template-assets/us/professional-market-square.jpg' },
      in: { thumbnail: '/template-assets/in/professional-market-square.jpg' },
      gb: { thumbnail: '/template-assets/gb/professional-market-square.jpg' },
      ae: { thumbnail: '/template-assets/ae/professional-market-square.jpg' },
      eu: { thumbnail: '/template-assets/eu/professional-market-square.jpg' },
    },
    badge: "3:1",
    premium: true,
    canvasData: {
      version: "1.0",
      canvasWidth: 1200,
      canvasHeight: 400,
      backgroundColor: "#0f172a",
      zoom: 1,
      elements: [
        box("mr-left", "Left Panel", 0, 0, 720, 400, { frameOf: "report.headline", fill: "#1e3a8a", zIndex: 0 }),
        img("mr-logo", "Brand Logo", "/template-assets/logo-placeholder.svg", 48, 40, 180, 56, { slot: "brand.logo", objectFit: "contain", zIndex: 2 }),
        text("mr-period", "Period", "[PERIOD] MARKET REPORT", 48, 108, 620, 28, 20, "#fde68a", { slot: "report.period", weight: 700, zIndex: 2 }),
        text("mr-headline", "Headline", "[Market headline]", 48, 146, 640, 96, 40, "#ffffff", { slot: "report.headline", weight: 800, lineHeight: 1.1, zIndex: 2 }),
        text("mr-kpis", "KPIs", "[Metric]\n[Metric]\n[Metric]", 48, 244, 620, 120, 26, "#dbeafe", { slot: "report.kpis", weight: 700, lineHeight: 1.5, zIndex: 2 }),
        box("mr-accent", "Accent Strip", 0, 392, 1200, 8, { fill: "#0ca0eb", slot: "brand.accentColor", zIndex: 2 }),
        box("mr-cta", "CTA Button", 880, 144, 280, 112, { frameOf: "agent.cta", fill: "#0ca0eb", cornerRadius: 16, zIndex: 2 }),
        text("mr-ctatext", "CTA Text", "Read Full\nReport", 904, 168, 232, 64, 30, "#ffffff", { slot: "agent.cta", weight: 800, align: "center", lineHeight: 1.15, zIndex: 3 }),
        text("mr-agent", "Agent", "By [Your name]", 824, 280, 360, 24, 18, "#cbd5e1", { slot: "agent.name", slotFormat: "By {}", weight: 600, align: "center", zIndex: 2 }),
        text("mr-brand", "Brand Name", "[Your brand]", 824, 306, 360, 24, 18, "#cbd5e1", { slot: "brand.name", weight: 600, align: "center", zIndex: 2 }),
      ],
    },
  },

  /* 5 — MLS Listing Sheet -------------------------------------------- */
  {
    id: "premium-mls-listing-sheet",
    version: 1,
    proven: true,
    name: "MLS Listing Sheet",
    description: "Landscape MLS-ready sheet — 2-up images, specs table, agent footer",
    category: "project-launch",
    image: "/template-assets/us/ml-hero.jpg",
    markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'],
    photoSets: {
      us: {
        thumbnail: '/template-assets/us/ml-hero.jpg',
        'ml-hero': '/template-assets/us/ml-hero.jpg',
        'ml-gallery': '/template-assets/ml-gallery.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/twilight-cover-landscape.jpg',
        'ml-hero': '/template-assets/in/twilight-cover-landscape.jpg',
        'ml-gallery': '/template-assets/in/bright-living-room.jpg',
      },
      gb: {
        thumbnail: '/template-assets/gb/twilight-cover-landscape.jpg',
        'ml-hero': '/template-assets/gb/twilight-cover-landscape.jpg',
        'ml-gallery': '/template-assets/gb/bright-living-room.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/twilight-cover-landscape.jpg',
        'ml-hero': '/template-assets/ae/twilight-cover-landscape.jpg',
        'ml-gallery': '/template-assets/ae/bright-living-room.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/twilight-cover-landscape.jpg',
        'ml-hero': '/template-assets/eu/twilight-cover-landscape.jpg',
        'ml-gallery': '/template-assets/eu/bright-living-room.jpg',
      },
    },
    badge: "MLS",
    premium: true,
    canvasData: {
      version: "1.0",
      canvasWidth: 1280,
      canvasHeight: 960,
      backgroundColor: "#ffffff",
      zoom: 1,
      elements: [
        box("ml-header", "Header", 0, 0, 1280, 96, { frameOf: "brand.name", fill: "#0f172a", zIndex: 1 }),
        img("ml-logo", "Brand Logo", "/template-assets/logo-placeholder.svg", 32, 24, 200, 48, { slot: "brand.logo", objectFit: "contain", zIndex: 2 }),
        text("ml-brand", "Brand Name", "[YOUR BRAND]", 248, 32, 600, 32, 24, "#ffffff", { slot: "brand.name", weight: 700, zIndex: 2 }),
        text("ml-listing", "Listing Label", "LISTING SHEET", 1010, 32, 240, 32, 22, "#fde68a", { slot: "report.period", weight: 700, align: "right", zIndex: 2 }),
        img("ml-hero", "Hero Image", "/template-assets/us/ml-hero.jpg", 32, 128, 720, 480, { slot: "property.heroImage", zIndex: 1, cornerRadius: 12 }),
        img("ml-gallery", "Secondary Image", "/template-assets/ml-gallery.jpg", 784, 128, 464, 232, { slot: "property.galleryImage", zIndex: 1, cornerRadius: 12 }),
        box("ml-specbg2", "Spec Card 2 bg", 784, 376, 464, 232, { frameOf: "property.specs", fill: "#f1f5f9", cornerRadius: 12, zIndex: 1 }),
        // US-EDIT-019 — the specs line and the price are separate facts.
        text("ml-specs", "Specs", "[Beds · Baths · Area]", 816, 408, 400, 84, 28, "#0f172a", { slot: "property.specs", weight: 700, lineHeight: 1.5, zIndex: 2 }),
        text("ml-price", "Price", "Price: [Price]", 816, 508, 400, 42, 28, "#0f172a", { slot: "property.price", slotFormat: "Price: {}", weight: 700, zIndex: 2 }),
        text("ml-intent", "Sale / Rent", "FOR SALE", 816, 554, 160, 22, 18, "#0369a1", { slot: "property.intent", weight: 800, zIndex: 2 }),
        text("ml-status", "Listing Status", "", 816, 580, 400, 24, 18, "#0f172a", { slot: "property.status", weight: 700, align: "left", zIndex: 2 }),
        text("ml-headline", "Headline", "[Property name]", 32, 632, 1216, 48, 34, "#0f172a", { slot: "property.headline", weight: 800, zIndex: 2 }),
        box("ml-accent", "Accent", 32, 688, 96, 6, { fill: "#0ca0eb", slot: "brand.accentColor", zIndex: 2 }),
        text("ml-desc", "Description", "[Describe the property — what makes this home worth a viewing.]", 32, 712, 1216, 112, 24, "#475569", { slot: "property.description", weight: 500, lineHeight: 1.5, zIndex: 2 }),
        box("ml-footbar", "Footer Bar", 0, 832, 1280, 128, { frameOf: "agent.name", fill: "#0f172a", zIndex: 1 }),
        img("ml-photo", "Agent Photo", "/template-assets/agent-2.jpg", 32, 852, 96, 96, { slot: "agent.photo", objectFit: "cover", cornerRadius: 48, zIndex: 2 }),
        text("ml-agentname", "Agent Name", "[Your name]", 156, 858, 700, 36, 28, "#ffffff", { slot: "agent.name", weight: 800, zIndex: 2 }),
        text("ml-agentphone", "Agent Phone", "[Your phone]", 156, 896, 380, 28, 20, "#cbd5e1", { slot: "agent.phone", weight: 500, zIndex: 2 }),
        text("ml-agentemail", "Agent Email", "[Your email]", 540, 896, 390, 28, 20, "#cbd5e1", { slot: "agent.email", weight: 500, zIndex: 2 }),
        text("ml-agentrera", "Agent RERA", "RERA: [Your RERA number]", 940, 888, 308, 28, 20, "#fde68a", { slot: "agent.rera", slotFormat: "{label}: {}", weight: 700, align: "right", zIndex: 2 }),
      ],
    },
  },
  /* 6 — WhatsApp Listing Post ---------------------------------------- */
  {
    id: "premium-whatsapp-listing-post",
    version: 1,
    proven: true,
    name: "WhatsApp Listing Post",
    description: "A bright listing card with a hero photo, key facts and agent contact details",
    category: "project-launch",
    image: "/template-assets/us/warm-daytime-square.jpg",
    markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'],
    photoSets: {
      us: {
        thumbnail: '/template-assets/us/warm-daytime-square.jpg',
        'wp-hero': '/template-assets/us/warm-daytime-square.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/warm-daytime-square.jpg',
        'wp-hero': '/template-assets/in/warm-daytime-square.jpg',
      },
      gb: {
        thumbnail: '/template-assets/gb/warm-daytime-square.jpg',
        'wp-hero': '/template-assets/gb/warm-daytime-square.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/warm-daytime-square.jpg',
        'wp-hero': '/template-assets/ae/warm-daytime-square.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/warm-daytime-square.jpg',
        'wp-hero': '/template-assets/eu/warm-daytime-square.jpg',
      },
    },
    badge: "WhatsApp Post",
    premium: true,
    canvasData: {
      version: "1.0",
      canvasWidth: 1080,
      canvasHeight: 1080,
      backgroundColor: "#ffffff",
      zoom: 1,
      elements: [
        img("wp-hero", "Hero Image", "/template-assets/us/warm-daytime-square.jpg", 0, 0, 1080, 620, { slot: "property.heroImage", zIndex: 0 }),
        box("wp-logobg", "Logo Backing", 744, 32, 288, 96, { frameOf: "brand.logo", fill: "#ffffff", cornerRadius: 16, zIndex: 1 }),
        img("wp-logo", "Brand Logo", "/template-assets/logo-placeholder.svg", 768, 52, 240, 56, { slot: "brand.logo", objectFit: "contain", zIndex: 2 }),
        box("wp-intentbg", "Intent Badge", 48, 48, 280, 64, { frameOf: "property.intent", fill: "#0f172a", cornerRadius: 32, zIndex: 1 }),
        text("wp-intent", "Sale / Rent", "FOR SALE", 72, 62, 232, 36, 28, "#ffffff", { slot: "property.intent", weight: 800, align: "center", zIndex: 2 }),
        box("wp-panel", "Listing Panel", 0, 620, 1080, 460, { frameOf: "property.price", fill: "#ffffff", cornerRadius: 0, zIndex: 1 }),
        text("wp-status", "Listing Status", "", 48, 624, 984, 32, 24, "#0f172a", { slot: "property.status", weight: 700, align: "right", zIndex: 2 }),
        box("wp-accent", "Accent Strip", 48, 660, 80, 6, { frameOf: "property.price", fill: "#0ca0eb", cornerRadius: 0, zIndex: 2 }),
        text("wp-price", "Price", "[Price]", 48, 692, 984, 64, 48, "#0f172a", { slot: "property.price", weight: 800, zIndex: 2 }),
        text("wp-facts", "Key Facts", "[Beds · Baths · Area]", 48, 776, 984, 40, 28, "#475569", { slot: "property.facts", weight: 600, zIndex: 2 }),
        text("wp-location", "Location", "[Location]", 48, 832, 984, 44, 28, "#0f766e", { slot: "property.location", weight: 500, zIndex: 2 }),
        box("wp-agentbg", "Agent Footer", 0, 904, 1080, 176, { frameOf: "agent.name", fill: "#0f172a", cornerRadius: 0, zIndex: 2 }),
        text("wp-agentname", "Agent Name", "[Your name]", 48, 928, 480, 40, 28, "#ffffff", { slot: "agent.name", weight: 700, zIndex: 3 }),
        text("wp-agentphone", "Agent Phone", "[Your phone]", 552, 928, 480, 40, 28, "#ffffff", { slot: "agent.phone", weight: 600, align: "right", zIndex: 3 }),
        text("wp-agentrera", "Agent RERA", "RERA [Your RERA number]", 48, 1000, 984, 36, 24, "#cbd5e1", { slot: "agent.rera", slotFormat: "{label} {}", weight: 500, zIndex: 3 }),
      ],
    },
  },

  /* 7 — WhatsApp Listing Status -------------------------------------- */
  {
    id: "premium-whatsapp-listing-status",
    version: 1,
    proven: true,
    name: "WhatsApp Listing Status",
    description: "An immersive listing story with clear pricing, key facts and an overlay-safe contact panel",
    category: "project-launch",
    image: "/template-assets/us/ps-hero.jpg",
    markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'],
    photoSets: {
      us: {
        thumbnail: '/template-assets/us/ps-hero.jpg',
        'ws-hero': '/template-assets/us/ps-hero.jpg',
      },
      in: {
        thumbnail: '/template-assets/in/luxury-portrait-alt.jpg',
        'ws-hero': '/template-assets/in/luxury-portrait-alt.jpg',
      },
      gb: {
        thumbnail: '/template-assets/gb/luxury-portrait-alt.jpg',
        'ws-hero': '/template-assets/gb/luxury-portrait-alt.jpg',
      },
      ae: {
        thumbnail: '/template-assets/ae/luxury-portrait-alt.jpg',
        'ws-hero': '/template-assets/ae/luxury-portrait-alt.jpg',
      },
      eu: {
        thumbnail: '/template-assets/eu/luxury-portrait-alt.jpg',
        'ws-hero': '/template-assets/eu/luxury-portrait-alt.jpg',
      },
    },
    badge: "WhatsApp Status",
    premium: true,
    canvasData: {
      version: "1.0",
      canvasWidth: 1080,
      canvasHeight: 1920,
      backgroundColor: "#0f172a",
      zoom: 1,
      elements: [
        img("ws-hero", "Hero Image", "/template-assets/us/ps-hero.jpg", 0, 0, 1080, 1152, { slot: "property.heroImage", zIndex: 0 }),
        box("ws-logobg", "Logo Backing", 48, 280, 328, 104, { frameOf: "brand.logo", fill: "#ffffff", cornerRadius: 16, zIndex: 1 }),
        img("ws-logo", "Brand Logo", "/template-assets/logo-placeholder.svg", 80, 304, 264, 56, { slot: "brand.logo", objectFit: "contain", zIndex: 2 }),
        box("ws-intentbg", "Intent Badge", 48, 424, 312, 72, { frameOf: "property.intent", fill: "#0f172a", cornerRadius: 36, zIndex: 1 }),
        text("ws-intent", "Sale / Rent", "FOR SALE", 72, 440, 264, 40, 32, "#ffffff", { slot: "property.intent", weight: 800, align: "center", zIndex: 2 }),
        box("ws-statusbg", "Status Backing", 376, 424, 672, 72, { frameOf: "property.status", fill: "#0f172a", cornerRadius: 16, zIndex: 1 }),
        text("ws-status", "Listing Status", "", 392, 440, 632, 40, 28, "#ffffff", { slot: "property.status", weight: 700, align: "right", zIndex: 2 }),
        box("ws-panel", "Listing Panel", 0, 1104, 1080, 566, { frameOf: "property.price", fill: "#0f172a", cornerRadius: 0, zIndex: 1 }),
        box("ws-accent", "Accent Strip", 56, 1144, 96, 8, { frameOf: "property.price", fill: "#0ca0eb", cornerRadius: 0, zIndex: 2 }),
        text("ws-price", "Price", "[Price]", 56, 1184, 968, 72, 56, "#ffffff", { slot: "property.price", weight: 800, zIndex: 2 }),
        text("ws-facts", "Key Facts", "[Beds · Baths · Area]", 56, 1280, 968, 48, 32, "#e2e8f0", { slot: "property.facts", weight: 600, zIndex: 2 }),
        text("ws-location", "Location", "[Location]", 56, 1352, 968, 48, 32, "#7dd3fc", { slot: "property.location", weight: 500, zIndex: 2 }),
        box("ws-agentbg", "Agent Card", 32, 1432, 1016, 224, { frameOf: "agent.name", fill: "#1e293b", cornerRadius: 16, zIndex: 2 }),
        text("ws-agentname", "Agent Name", "[Your name]", 56, 1456, 968, 44, 32, "#ffffff", { slot: "agent.name", weight: 700, zIndex: 3 }),
        text("ws-agentphone", "Agent Phone", "[Your phone]", 56, 1516, 968, 40, 30, "#ffffff", { slot: "agent.phone", weight: 600, zIndex: 3 }),
        text("ws-agentrera", "Agent RERA", "RERA [Your RERA number]", 56, 1592, 968, 36, 24, "#cbd5e1", { slot: "agent.rera", slotFormat: "{label} {}", weight: 500, zIndex: 3 }),
      ],
    },
  },
  /* 8 - India Tower Story --------------------------------------------- */
  {
    id: "premium-in-tower-story",
    version: 1,
    proven: true,
    name: "India Tower Story",
    description: "A tower launch story with editable project details, registration and a clean contact footer",
    category: "project-launch",
    image: "/template-assets/in/tower-story-dusk.jpg",
    markets: ['IN', 'US', 'GB', 'CA', 'AE', 'EU'],
    // Existing photo-set contract only: both plates are India assets in every region.
    photoSets: {
      us: { thumbnail: '/template-assets/in/tower-story-dusk.jpg', 'its-hero': '/template-assets/in/tower-story-dusk.jpg' },
      in: { thumbnail: '/template-assets/in/tower-story-dusk.jpg', 'its-hero': '/template-assets/in/tower-story-dusk.jpg' },
      gb: { thumbnail: '/template-assets/in/tower-story-blue.jpg', 'its-hero': '/template-assets/in/tower-story-blue.jpg' },
      ae: { thumbnail: '/template-assets/in/tower-story-blue.jpg', 'its-hero': '/template-assets/in/tower-story-blue.jpg' },
      eu: { thumbnail: '/template-assets/in/tower-story-blue.jpg', 'its-hero': '/template-assets/in/tower-story-blue.jpg' },
    },
    badge: "WhatsApp Status",
    premium: true,
    canvasData: {
      version: "1.0",
      canvasWidth: 1080,
      canvasHeight: 1920,
      backgroundColor: "#1E3A6E",
      zoom: 1,
      // Coordinates/styles here remain in the spec's 768 x 1376 plate units.
      elements: [
        img("its-hero", "Hero Image", "/template-assets/in/tower-story-dusk.jpg", 0, 0, 768, 1290, { slot: "property.heroImage", zIndex: 0 }),
        { ...text("its-name", "Project Name", "[Property name]", 40, 36, 300, 106, 44, "#ffffff", { slot: "property.name", weight: 400 }), fontFamily: "Playfair Display" },
        box("its-rule", "Name Rule", 40, 150, 200, 1, { fill: "#ffffff", opacity: 0.6, cornerRadius: 0 }),
        { ...text("its-locality", "Locality", "[Location]", 40, 160, 260, 18, 13, "#ffffff", { slot: "property.location", weight: 400 }), textTransform: "uppercase", letterSpacing: 300 },
        // T2: one fact with the existing market-derived label/value format.
        text("its-agentrera", "Agent RERA", "RERA [Your RERA number]", 470, 36, 260, 40, 18, "#ffffff", { slot: "agent.rera", slotFormat: "{label} {}", weight: 600, align: "right" }),
        { ...text("its-registry", "Registry Website", "maharera.maharashtra.gov.in", 470, 76, 260, 16, 10, "#ffffff", { weight: 400, align: "right" }), opacity: 0.75 },
        { ...box("its-qrframe", "QR Placeholder Frame", 392, 36, 64, 64, { fill: "transparent", cornerRadius: 0 }), stroke: "#ffffff", strokeWidth: 1 },
        text("its-qrhint", "QR Placeholder Hint", "Replace with your QR", 396, 44, 56, 48, 10, "#ffffff", { weight: 400, align: "center" }),
        // Centre-facing kicker boxes use a small gap, so an empty status leaves no separator.
        text("its-intent", "Sale / Rent", "FOR SALE", 64, 220, 316, 20, 13, "#ffffff", { slot: "property.intent", weight: 800, align: "right" }),
        text("its-status", "Listing Status", "", 388, 220, 316, 20, 13, "#ffffff", { slot: "property.status", weight: 700, align: "left" }),
        { ...text("its-headline", "Headline", "[Property name]", 64, 246, 640, 122, 58, "#ffffff", { slot: "property.headline", weight: 400, align: "center", lineHeight: 1.05 }), fontFamily: "Playfair Display", textTransform: "uppercase" },
        { ...box("its-configframe", "Configuration Chip Outline", 196, 380, 376, 41, { fill: "transparent", cornerRadius: 0 }), stroke: "#ffffff", strokeWidth: 1 },
        { ...text("its-config", "Configuration", "3 & 4 BHK SKY RESIDENCES", 214, 390, 340, 21, 17, "#ffffff", { weight: 400, align: "center" }), fontFamily: "Playfair Display" },
        box("its-footer", "Footer Bar", 0, 1290, 768, 86, { fill: "#ffffff", cornerRadius: 0 }),
        img("its-logo", "Brand Logo", "/template-assets/logo-placeholder.svg", 24, 1304, 150, 58, { slot: "brand.logo", objectFit: "contain", zIndex: 2 }),
        box("its-divider", "Footer Divider", 190, 1306, 1, 54, { fill: "#D0D0D0", cornerRadius: 0, zIndex: 2 }),
        // Icons remain ordinary editable shapes/text, with no additional slots or assets.
        { ...box("its-pinpoint", "Location Pin Point", 302, 1331, 14, 12, { fill: "#1E3A6E", cornerRadius: 0, zIndex: 2 }), shapeType: "triangle", rotation: 180 },
        { ...box("its-pin", "Location Pin", 300, 1318, 18, 18, { fill: "#1E3A6E", cornerRadius: 0, zIndex: 2 }), shapeType: "circle" },
        { ...box("its-pinhole", "Location Pin Centre", 306, 1324, 6, 6, { fill: "#ffffff", cornerRadius: 0, zIndex: 3 }), shapeType: "circle" },
        { ...text("its-location", "Footer Location", "[Location]", 324, 1318, 126, 30, 20, "#1E3A6E", { slot: "property.location", weight: 400 }), fontFamily: "Playfair Display", textTransform: "uppercase" },
        text("its-phoneicon", "Phone Icon", "\u260e", 476, 1318, 22, 30, 20, "#1E3A6E", { weight: 600 }),
        text("its-agentphone", "Agent Phone", "[Your phone]", 500, 1318, 250, 30, 20, "#1E3A6E", { slot: "agent.phone", weight: 600 }),
        // Rotation is around the box centre: its centre sits at plate (752, 1150).
        { ...text("its-disclaimer", "Disclaimer", "ARTISTIC IMPRESSION", 687, 1143, 130, 14, 9, "#ffffff", { weight: 400, align: "center" }), opacity: 0.7, rotation: -90 },
      ].map(towerStoryElement),
    },
  },
];

/** Portrait reflow keeps the source's bound fields and photos; coordinates are designed for the taller artboard. */
function portraitListingElements(prefix: string, rental: boolean): Array<Record<string, unknown>> {
  return [
    img(`${prefix}hero`, "Hero Image", "/template-assets/us/sq-hero.jpg", 0, 0, 540, 1350, { slot: "property.heroImage", zIndex: 0 }),
    box(`${prefix}panel`, "Info Panel", 540, 0, 540, 1350, { frameOf: "property.headline", fill: "#ffffff", zIndex: 1 }),
    img(`${prefix}logo`, "Brand Logo", "/template-assets/logo-placeholder.svg", 580, 60, 400, 80, { slot: "brand.logo", objectFit: "contain", zIndex: 2 }),
    text(`${prefix}brand`, "Brand Name", "[YOUR BRAND]", 580, 164, 440, 36, 24, "#0ca0eb", { slot: "brand.name", weight: 700, zIndex: 2 }),
    box(`${prefix}accent`, "Accent", 580, 220, 88, 6, { fill: "#0ca0eb", slot: "brand.accentColor", zIndex: 2 }),
    text(`${prefix}headline`, "Headline", "[Property\nname]", 580, 260, 440, 220, 52, "#0f172a", { slot: "property.headline", weight: 800, lineHeight: 1.05, zIndex: 2 }),
    text(`${prefix}intent`, "Sale / Rent", rental ? "FOR RENT" : "FOR SALE", 580, 526, 220, 36, 24, "#0369a1", { slot: "property.intent", weight: 800, zIndex: 2 }),
    text(`${prefix}status`, "Listing Status", "", 580, 580, 440, 44, 22, "#0f172a", { slot: "property.status", weight: 700, align: "right", zIndex: 2 }),
    box(`${prefix}pricechip`, "Price Chip", 580, 654, 440, 84, { frameOf: "property.price", fill: "#fde68a", cornerRadius: 28, zIndex: 2 }),
    text(`${prefix}price`, "Price", "[Price]", 600, 672, 400, 48, 32, "#1f2937", { slot: "property.price", weight: 800, align: "center", zIndex: 3 }),
    text(`${prefix}features`, "Features", "• [Feature]\n• [Feature]\n• [Feature]\n• [Feature]", 580, 788, 440, 202, 26, "#475569", { slot: "property.features", slotFormat: "• {}", weight: 500, lineHeight: 1.5, zIndex: 2 }),
    text(`${prefix}ctatext`, "Viewing Invitation", rental ? "Book a viewing" : "Arrange a viewing", 580, 1090, 440, 28, 20, "#475569", { weight: 500, align: "left", zIndex: 3 }),
    box(`${prefix}agentcard`, "Agent Card", 580, 1128, 440, 182, { frameOf: "agent.name", fill: "#f1f5f9", cornerRadius: 16, zIndex: 2 }),
    img(`${prefix}photo`, "Agent Photo", "/template-assets/agent-3.jpg", 602, 1150, 100, 100, { slot: "agent.photo", objectFit: "cover", cornerRadius: 50, zIndex: 3 }),
    text(`${prefix}agentname`, "Agent Name", "[Your name]", 724, 1148, 274, 38, 26, "#0f172a", { slot: "agent.name", weight: 700, zIndex: 3 }),
    text(`${prefix}agentphone`, "Agent Phone", "[Your phone]", 724, 1194, 274, 32, 22, "#475569", { slot: "agent.phone", weight: 500, zIndex: 3 }),
    text(`${prefix}agentrera`, "Agent RERA", "RERA [Your RERA number]", 602, 1270, 396, 26, 18, "#0ca0eb", { slot: "agent.rera", slotFormat: "{label} {}", weight: 600, zIndex: 3 }),
  ];
}

function portraitWhatsAppElements(prefix: string, rental: boolean): Array<Record<string, unknown>> {
  return [
    img(`${prefix}hero`, "Hero Image", "/template-assets/us/warm-daytime-square.jpg", 0, 0, 1080, 760, { slot: "property.heroImage", zIndex: 0 }),
    box(`${prefix}logobg`, "Logo Backing", 744, 36, 288, 96, { frameOf: "brand.logo", fill: "#ffffff", cornerRadius: 16, zIndex: 1 }),
    img(`${prefix}logo`, "Brand Logo", "/template-assets/logo-placeholder.svg", 768, 56, 240, 56, { slot: "brand.logo", objectFit: "contain", zIndex: 2 }),
    box(`${prefix}intentbg`, "Intent Badge", 48, 48, 280, 64, { frameOf: "property.intent", fill: "#0f172a", cornerRadius: 32, zIndex: 1 }),
    text(`${prefix}intent`, "Sale / Rent", rental ? "FOR RENT" : "FOR SALE", 72, 62, 232, 36, 28, "#ffffff", { slot: "property.intent", weight: 800, align: "center", zIndex: 2 }),
    box(`${prefix}panel`, "Listing Panel", 0, 760, 1080, 590, { frameOf: "property.price", fill: "#ffffff", cornerRadius: 0, zIndex: 1 }),
    text(`${prefix}status`, "Listing Status", "", 48, 782, 984, 36, 24, "#0f172a", { slot: "property.status", weight: 700, align: "right", zIndex: 2 }),
    box(`${prefix}accent`, "Accent Strip", 48, 838, 88, 6, { frameOf: "property.price", fill: "#0ca0eb", cornerRadius: 0, zIndex: 2 }),
    text(`${prefix}price`, "Price", "[Price]", 48, 866, 984, 72, 52, "#0f172a", { slot: "property.price", weight: 800, zIndex: 2 }),
    text(`${prefix}facts`, "Key Facts", "[Beds · Baths · Area]", 48, 958, 984, 40, 28, "#475569", { slot: "property.facts", weight: 600, zIndex: 2 }),
    text(`${prefix}location`, "Location", "[Location]", 48, 1018, 984, 48, 28, "#0f766e", { slot: "property.location", weight: 500, zIndex: 2 }),
    text(`${prefix}ctatext`, "Viewing Invitation", rental ? "Book a viewing" : "Arrange a viewing", 48, 1140, 984, 30, 22, "#475569", { weight: 500, align: "left", zIndex: 3 }),
    box(`${prefix}agentbg`, "Agent Footer", 0, 1190, 1080, 160, { frameOf: "agent.name", fill: "#0f172a", cornerRadius: 0, zIndex: 2 }),
    text(`${prefix}agentname`, "Agent Name", "[Your name]", 48, 1212, 460, 40, 28, "#ffffff", { slot: "agent.name", weight: 700, zIndex: 3 }),
    text(`${prefix}agentphone`, "Agent Phone", "[Your phone]", 552, 1212, 480, 40, 28, "#ffffff", { slot: "agent.phone", weight: 600, align: "right", zIndex: 3 }),
    text(`${prefix}agentrera`, "Agent RERA", "RERA [Your RERA number]", 48, 1284, 984, 36, 24, "#cbd5e1", { slot: "agent.rera", slotFormat: "{label} {}", weight: 500, zIndex: 3 }),
  ];
}

function portraitTemplate(sourceId: string, id: string, name: string, prefix: string, rental: boolean): StarterCanvasTemplate {
  const source = PREMIUM_CANVAS_TEMPLATES.find(template => template.id === sourceId)!;
  const luxury = sourceId === 'premium-square-listing';
  const transactions: StarterCanvasTemplate['transactions'] = rental ? ['rent'] : undefined;
  const photoSets = Object.fromEntries(Object.entries(source.photoSets!).map(([set, sources]) => [set,
    Object.fromEntries(Object.entries(sources!).map(([key, value]) => [key === 'thumbnail' ? key : key.replace(/^(sq|wp)-/, prefix), value])),
  ])) as StarterCanvasTemplate['photoSets'];
  return {
    ...source, id, name,
    description: rental ? 'A portrait rental post with monthly pricing and an invitation to book a viewing'
      : 'A portrait listing post with a reflowed photo, clear pricing and space for agent details',
    badge: luxury ? 'Instagram Post' : 'WhatsApp Post',
    markets: source.markets ? [...source.markets] : undefined,
    photoSets,
    ...(transactions ? { transactions } : {}),
    canvasData: { ...source.canvasData, canvasHeight: 1350,
      elements: luxury ? portraitListingElements(prefix, rental) : portraitWhatsAppElements(prefix, rental) },
  };
}

PREMIUM_CANVAS_TEMPLATES.push(
  portraitTemplate('premium-square-listing', 'premium-portrait-listing', 'Luxury Home Showcase — Portrait Post', 'p45-sq-', false),
  portraitTemplate('premium-whatsapp-listing-post', 'premium-whatsapp-portrait-post', 'WhatsApp Listing — Portrait Post', 'p45-wp-', false),
  portraitTemplate('premium-square-listing', 'premium-rental-portrait-listing', 'Luxury Rental Showcase', 'r45-sq-', true),
  portraitTemplate('premium-whatsapp-listing-post', 'premium-whatsapp-rental-portrait-post', 'WhatsApp Rental — Portrait Post', 'r45-wp-', true),
);

/* ------------------------------------------------------------------ */
/* Just Listed — five designs for India and five for the US (US-TPL-012) */
/* ------------------------------------------------------------------ */
// The fixed "Just Listed" title already states the status, so these carry property.intent but no property.status,
// like the open house flyer. Each belongs to one market and uses that market's own photos, so none needs a photo set.

const serif = (element: Record<string, unknown>) => ({ ...element, fontFamily: "Playfair Display" });
const display = (element: Record<string, unknown>) => ({ ...element, fontFamily: "Montserrat" });
const spaced = (element: Record<string, unknown>, letterSpacing = 160) => ({ ...element, letterSpacing });
const outlined = (element: Record<string, unknown>, stroke: string, strokeWidth: number) => ({ ...element, stroke, strokeWidth });

const LOGO = "/template-assets/logo-placeholder.svg";

function justListed(
  market: 'IN' | 'US', id: string, name: string, description: string, badge: string, image: string,
  size: [width: number, height: number], backgroundColor: string, elements: Array<Record<string, unknown>>,
): StarterCanvasTemplate {
  return {
    id, version: 1, proven: true, name, description, category: "project-launch", image, markets: [market],
    badge, premium: true,
    canvasData: { version: "1.0", canvasWidth: size[0], canvasHeight: size[1], backgroundColor, zoom: 1, elements },
  };
}

PREMIUM_CANVAS_TEMPLATES.push(
  /* India 1 — the photo in a marigold ring ----------------------------- */
  justListed('IN', 'premium-in-just-listed-marigold', 'Just Listed — Marigold Ring',
    'A portrait post with the home in a round marigold frame and the price on the centre line', 'Instagram Post',
    '/template-assets/in/warm-daytime-square.jpg', [1080, 1350], '#fbf3e4', [
      serif(text("jia-title", "Title", "Just Listed", 60, 48, 960, 160, 132, "#6b1f2a", { weight: 700, align: "center", lineHeight: 1.1 })),
      spaced(text("jia-intent", "Sale / Rent", "FOR SALE", 340, 212, 400, 34, 24, "#8a4b12", { slot: "property.intent", weight: 700, align: "center" })),
      box("jia-ring", "Photo Ring", 150, 268, 780, 780, { fill: "#e8a020", cornerRadius: 390, zIndex: 1 }),
      img("jia-hero", "Hero Image", "/template-assets/in/warm-daytime-square.jpg", 166, 284, 748, 748, { slot: "property.heroImage", cornerRadius: 374, zIndex: 2 }),
      box("jia-panel", "Details Panel", 0, 872, 1080, 478, { fill: "#6b1f2a", cornerRadius: 0, zIndex: 3 }),
      box("jia-pricechip", "Price Chip", 270, 822, 540, 100, { frameOf: "property.price", fill: "#e8a020", cornerRadius: 50, zIndex: 4 }),
      text("jia-price", "Price", "[Price]", 300, 850, 480, 56, 46, "#3d0f16", { slot: "property.price", weight: 800, align: "center", zIndex: 5 }),
      serif(text("jia-name", "Property Name", "[Property name]", 72, 950, 936, 68, 52, "#ffffff", { slot: "property.name", weight: 700, align: "center", zIndex: 4 })),
      text("jia-location", "Location", "[Location]", 72, 1026, 936, 38, 28, "#f6dcae", { slot: "property.location", weight: 500, align: "center", zIndex: 4 }),
      text("jia-facts", "Key Facts", "[Beds · Baths · Area]", 72, 1076, 936, 40, 28, "#ffffff", { slot: "property.facts", weight: 600, align: "center", zIndex: 4 }),
      box("jia-rule", "Rule", 72, 1146, 936, 2, { fill: "#a8555f", cornerRadius: 0, zIndex: 4 }),
      text("jia-agentname", "Agent Name", "[Your name]", 72, 1174, 600, 40, 30, "#ffffff", { slot: "agent.name", weight: 700, zIndex: 4 }),
      text("jia-agentphone", "Agent Phone", "[Your phone]", 72, 1218, 600, 38, 28, "#f6dcae", { slot: "agent.phone", weight: 600, zIndex: 4 }),
      text("jia-agentrera", "Agent RERA", "RERA [Your RERA number]", 72, 1268, 600, 30, 21, "#f0cfd3", { slot: "agent.rera", slotFormat: "{label} {}", weight: 500, zIndex: 4 }),
      box("jia-logobg", "Logo Backing", 740, 1182, 268, 104, { frameOf: "brand.logo", fill: "#ffffff", cornerRadius: 16, zIndex: 4 }),
      img("jia-logo", "Brand Logo", LOGO, 764, 1202, 220, 64, { slot: "brand.logo", objectFit: "contain", zIndex: 5 }),
    ]),

  /* India 2 — evening villa status ------------------------------------ */
  justListed('IN', 'premium-in-just-listed-evening-status', 'Just Listed WhatsApp Status — Evening Villa',
    'A full-screen evening photo with a large title and a gold price card', 'WhatsApp Status',
    '/template-assets/in/luxury-portrait-alt.jpg', [1080, 1920], '#0e1a2b', [
      img("jie-hero", "Hero Image", "/template-assets/in/luxury-portrait-alt.jpg", 0, 0, 1080, 1920, { slot: "property.heroImage", zIndex: 0 }),
      box("jie-shade", "Title Shade", 0, 0, 1080, 1920, { fill: "#0e1a2b", opacity: 0.32, cornerRadius: 0, zIndex: 1 }),
      spaced(text("jie-intent", "Sale / Rent", "FOR SALE", 80, 262, 500, 38, 28, "#f0c874", { slot: "property.intent", weight: 700 }), 240),
      serif(text("jie-title", "Title", "Just\nListed", 72, 306, 936, 400, 196, "#ffffff", { weight: 700, lineHeight: 0.98 })),
      box("jie-card", "Price Card", 48, 1166, 984, 504, { frameOf: "property.price", fill: "#0e1a2b", opacity: 0.94, cornerRadius: 36, zIndex: 2 }),
      box("jie-accent", "Accent", 88, 1206, 96, 6, { fill: "#f0c874", cornerRadius: 3, zIndex: 3 }),
      text("jie-price", "Price", "[Price]", 88, 1230, 904, 96, 76, "#f0c874", { slot: "property.price", weight: 700, zIndex: 3 }),
      text("jie-name", "Property Name", "[Property name]", 88, 1334, 904, 52, 40, "#ffffff", { slot: "property.name", weight: 700, zIndex: 3 }),
      text("jie-location", "Location", "[Location]", 88, 1390, 904, 40, 30, "#c6d0de", { slot: "property.location", weight: 500, zIndex: 3 }),
      text("jie-facts", "Key Facts", "[Beds · Baths · Area]", 88, 1438, 904, 42, 31, "#ffffff", { slot: "property.facts", weight: 600, zIndex: 3 }),
      box("jie-rule", "Rule", 88, 1504, 904, 2, { fill: "#33435a", cornerRadius: 0, zIndex: 3 }),
      text("jie-agentname", "Agent Name", "[Your name]", 88, 1530, 440, 44, 32, "#ffffff", { slot: "agent.name", weight: 700, zIndex: 3 }),
      text("jie-agentphone", "Agent Phone", "[Your phone]", 540, 1530, 452, 44, 32, "#f0c874", { slot: "agent.phone", weight: 700, align: "right", zIndex: 3 }),
      text("jie-agentrera", "Agent RERA", "RERA [Your RERA number]", 88, 1592, 904, 34, 24, "#c6d0de", { slot: "agent.rera", slotFormat: "{label} {}", weight: 500, zIndex: 3 }),
      box("jie-logobg", "Logo Backing", 752, 250, 256, 92, { frameOf: "brand.logo", fill: "#ffffff", cornerRadius: 16, zIndex: 2 }),
      img("jie-logo", "Brand Logo", LOGO, 776, 268, 208, 56, { slot: "brand.logo", objectFit: "contain", zIndex: 3 }),
    ]),

  /* India 3 — three photos beside a green panel ----------------------- */
  justListed('IN', 'premium-in-just-listed-three-photos', 'Just Listed WhatsApp Post — Three Photos',
    'A square post with the outside, the living room and the neighbourhood beside a deep green panel', 'WhatsApp Post',
    '/template-assets/in/bright-living-room.jpg', [1080, 1080], '#f4efe3', [
      box("jit-panel", "Details Panel", 0, 0, 460, 1080, { fill: "#12372a", cornerRadius: 0, zIndex: 0 }),
      img("jit-hero", "Hero Image", "/template-assets/in/bright-living-room.jpg", 472, 0, 608, 640, { slot: "property.heroImage", zIndex: 1 }),
      img("jit-gallery1", "Photo 2", "/template-assets/in/warm-daytime-square.jpg", 472, 652, 298, 428, { slot: "property.galleryImage", zIndex: 1 }),
      img("jit-gallery2", "Photo 3", "/template-assets/in/neighborhood-community.jpg", 782, 652, 298, 428, { slot: "property.galleryImage", zIndex: 1 }),
      box("jit-logobg", "Logo Backing", 44, 44, 232, 84, { frameOf: "brand.logo", fill: "#ffffff", cornerRadius: 14, zIndex: 1 }),
      img("jit-logo", "Brand Logo", LOGO, 64, 60, 192, 52, { slot: "brand.logo", objectFit: "contain", zIndex: 2 }),
      display(text("jit-title", "Title", "JUST\nLISTED", 44, 176, 392, 184, 92, "#f2c14e", { weight: 900, lineHeight: 0.98 })),
      spaced(text("jit-intent", "Sale / Rent", "FOR SALE", 46, 374, 372, 32, 22, "#ffffff", { slot: "property.intent", weight: 700 })),
      box("jit-rule", "Rule", 46, 428, 72, 5, { fill: "#f2c14e", cornerRadius: 0, zIndex: 1 }),
      serif(text("jit-name", "Property Name", "[Property name]", 46, 458, 380, 100, 40, "#ffffff", { slot: "property.name", weight: 700, lineHeight: 1.15 })),
      text("jit-location", "Location", "[Location]", 46, 566, 380, 62, 24, "#cfe0d5", { slot: "property.location", weight: 500 }),
      text("jit-facts", "Key Facts", "[Beds · Baths · Area]", 46, 640, 380, 62, 24, "#ffffff", { slot: "property.facts", weight: 600 }),
      box("jit-pricechip", "Price Chip", 44, 730, 372, 90, { frameOf: "property.price", fill: "#f2c14e", cornerRadius: 14, zIndex: 1 }),
      text("jit-price", "Price", "[Price]", 62, 755, 336, 50, 40, "#12372a", { slot: "property.price", weight: 800, zIndex: 2 }),
      text("jit-agentname", "Agent Name", "[Your name]", 46, 868, 380, 38, 28, "#ffffff", { slot: "agent.name", weight: 700 }),
      text("jit-agentphone", "Agent Phone", "[Your phone]", 46, 910, 380, 36, 26, "#f2c14e", { slot: "agent.phone", weight: 700 }),
      text("jit-agentrera", "Agent RERA", "RERA [Your RERA number]", 46, 962, 380, 54, 19, "#cfe0d5", { slot: "agent.rera", slotFormat: "{label} {}", weight: 500 }),
    ]),

  /* India 4 — title in the sky above the towers ------------------------ */
  justListed('IN', 'premium-in-just-listed-skyline', 'Just Listed — Skyline',
    'A bold title in the sky above the building, with a white details card and a coral price', 'Instagram Post',
    '/template-assets/in/tower-story-blue.jpg', [1080, 1350], '#16407a', [
      img("jis-hero", "Hero Image", "/template-assets/in/tower-story-blue.jpg", 0, 0, 1080, 1350, { slot: "property.heroImage", zIndex: 0 }),
      box("jis-shade", "Title Shade", 0, 0, 1080, 1350, { fill: "#16407a", opacity: 0.28, cornerRadius: 0, zIndex: 1 }),
      spaced(text("jis-intent", "Sale / Rent", "FOR SALE", 64, 60, 460, 38, 28, "#ffffff", { slot: "property.intent", weight: 700 }), 240),
      box("jis-logobg", "Logo Backing", 768, 44, 252, 88, { frameOf: "brand.logo", fill: "#ffffff", cornerRadius: 14, zIndex: 2 }),
      img("jis-logo", "Brand Logo", LOGO, 792, 62, 204, 52, { slot: "brand.logo", objectFit: "contain", zIndex: 3 }),
      display(text("jis-title", "Title", "JUST\nLISTED", 52, 142, 976, 410, 214, "#ffffff", { weight: 900, lineHeight: 0.94 })),
      box("jis-card", "Details Card", 48, 926, 984, 376, { frameOf: "property.name", fill: "#ffffff", cornerRadius: 28, zIndex: 2 }),
      box("jis-pricechip", "Price Chip", 88, 872, 470, 104, { frameOf: "property.price", fill: "#c9402b", cornerRadius: 18, zIndex: 3 }),
      text("jis-price", "Price", "[Price]", 116, 900, 414, 60, 48, "#ffffff", { slot: "property.price", weight: 800, zIndex: 4 }),
      text("jis-name", "Property Name", "[Property name]", 88, 1002, 904, 58, 46, "#10294f", { slot: "property.name", weight: 800, zIndex: 3 }),
      text("jis-location", "Location", "[Location]", 88, 1064, 904, 38, 28, "#4a5d7a", { slot: "property.location", weight: 500, zIndex: 3 }),
      text("jis-facts", "Key Facts", "[Beds · Baths · Area]", 88, 1108, 904, 40, 28, "#10294f", { slot: "property.facts", weight: 700, zIndex: 3 }),
      box("jis-rule", "Rule", 88, 1168, 904, 2, { fill: "#d8e0eb", cornerRadius: 0, zIndex: 3 }),
      text("jis-agentname", "Agent Name", "[Your name]", 88, 1188, 440, 40, 29, "#10294f", { slot: "agent.name", weight: 700, zIndex: 3 }),
      text("jis-agentphone", "Agent Phone", "[Your phone]", 548, 1188, 444, 40, 29, "#c9402b", { slot: "agent.phone", weight: 700, align: "right", zIndex: 3 }),
      text("jis-agentrera", "Agent RERA", "RERA [Your RERA number]", 88, 1238, 904, 32, 22, "#4a5d7a", { slot: "agent.rera", slotFormat: "{label} {}", weight: 500, zIndex: 3 }),
    ]),

  /* India 5 — terracotta price block ----------------------------------- */
  justListed('IN', 'premium-in-just-listed-terracotta', 'Just Listed — Terracotta Price',
    'A square post where a terracotta block carries the title and the price', '1:1',
    '/template-assets/in/twilight-cover-landscape.jpg', [1080, 1080], '#fdf6ee', [
      img("jip-hero", "Hero Image", "/template-assets/in/twilight-cover-landscape.jpg", 0, 0, 1080, 640, { slot: "property.heroImage", zIndex: 0 }),
      box("jip-block", "Title Block", 0, 520, 620, 560, { fill: "#a83f24", cornerRadius: 0, zIndex: 1 }),
      spaced(text("jip-intent", "Sale / Rent", "FOR SALE", 56, 566, 500, 34, 24, "#ffe3c2", { slot: "property.intent", weight: 700 }), 200),
      serif(text("jip-title", "Title", "Just\nListed", 52, 604, 540, 270, 134, "#ffffff", { weight: 700, lineHeight: 0.96 })),
      box("jip-rule", "Rule", 56, 900, 88, 5, { fill: "#ffcf99", cornerRadius: 0, zIndex: 2 }),
      text("jip-price", "Price", "[Price]", 56, 930, 520, 90, 68, "#ffffff", { slot: "property.price", weight: 800 }),
      serif(text("jip-name", "Property Name", "[Property name]", 660, 676, 372, 104, 42, "#3a1a10", { slot: "property.name", weight: 700, lineHeight: 1.15 })),
      text("jip-location", "Location", "[Location]", 660, 786, 372, 34, 24, "#7a4a38", { slot: "property.location", weight: 500 }),
      text("jip-facts", "Key Facts", "[Beds · Baths · Area]", 660, 828, 372, 34, 23, "#3a1a10", { slot: "property.facts", weight: 700 }),
      box("jip-contactrule", "Contact Rule", 660, 886, 372, 2, { fill: "#e5cdb9", cornerRadius: 0 }),
      text("jip-agentname", "Agent Name", "[Your name]", 660, 906, 372, 34, 25, "#3a1a10", { slot: "agent.name", weight: 700 }),
      text("jip-agentphone", "Agent Phone", "[Your phone]", 660, 944, 372, 34, 25, "#a83f24", { slot: "agent.phone", weight: 700 }),
      text("jip-agentrera", "Agent RERA", "RERA [Your RERA number]", 660, 988, 372, 48, 18, "#7a4a38", { slot: "agent.rera", slotFormat: "{label} {}", weight: 500 }),
      box("jip-logobg", "Logo Backing", 776, 44, 256, 92, { frameOf: "brand.logo", fill: "#ffffff", cornerRadius: 14, zIndex: 1 }),
      img("jip-logo", "Brand Logo", LOGO, 800, 62, 208, 56, { slot: "brand.logo", objectFit: "contain", zIndex: 2 }),
    ]),

  /* US 1 — big photo with three smaller ones --------------------------- */
  justListed('US', 'premium-us-just-listed-front-porch', 'Just Listed — Front Porch',
    'A light portrait post with a large exterior photo and a row of three more', 'Instagram Post',
    '/template-assets/us/warm-daytime-square.jpg', [1080, 1350], '#f6f4ee', [
      img("juf-logo", "Brand Logo", LOGO, 60, 44, 220, 56, { slot: "brand.logo", objectFit: "contain" }),
      spaced(text("juf-intent", "Sale / Rent", "FOR SALE", 620, 56, 400, 34, 24, "#2f4a3c", { slot: "property.intent", weight: 700, align: "right" })),
      serif(text("juf-title", "Title", "Just Listed", 60, 112, 960, 182, 152, "#2f4a3c", { weight: 600, align: "center", lineHeight: 1.1 })),
      img("juf-hero", "Hero Image", "/template-assets/us/warm-daytime-square.jpg", 60, 312, 960, 590, { slot: "property.heroImage", cornerRadius: 24 }),
      box("juf-frame1", "Photo Frame 1", 92, 812, 288, 198, { fill: "#f6f4ee", cornerRadius: 20, zIndex: 2 }),
      box("juf-frame2", "Photo Frame 2", 396, 812, 288, 198, { fill: "#f6f4ee", cornerRadius: 20, zIndex: 2 }),
      box("juf-frame3", "Photo Frame 3", 700, 812, 288, 198, { fill: "#f6f4ee", cornerRadius: 20, zIndex: 2 }),
      img("juf-gallery1", "Photo 2", "/template-assets/bright-living-room.jpg", 102, 822, 268, 178, { slot: "property.galleryImage", cornerRadius: 14, zIndex: 3 }),
      img("juf-gallery2", "Photo 3", "/template-assets/ml-gallery.jpg", 406, 822, 268, 178, { slot: "property.galleryImage", cornerRadius: 14, zIndex: 3 }),
      img("juf-gallery3", "Photo 4", "/template-assets/us/neighborhood-community.jpg", 710, 822, 268, 178, { slot: "property.galleryImage", cornerRadius: 14, zIndex: 3 }),
      text("juf-price", "Price", "[Price]", 60, 1040, 440, 92, 70, "#2f4a3c", { slot: "property.price", weight: 700 }),
      text("juf-facts", "Key Facts", "[Beds · Baths · Area]", 60, 1142, 440, 38, 25, "#4c5b52", { slot: "property.facts", weight: 600 }),
      text("juf-name", "Property Name", "[Property name]", 540, 1050, 480, 52, 38, "#1e2f26", { slot: "property.name", weight: 700, align: "right" }),
      text("juf-location", "Location", "[Location]", 540, 1106, 480, 74, 27, "#4c5b52", { slot: "property.location", weight: 500, align: "right" }),
      box("juf-footer", "Agent Footer", 0, 1218, 1080, 132, { frameOf: "agent.name", fill: "#2f4a3c", cornerRadius: 0 }),
      text("juf-agentname", "Agent Name", "[Your name]", 60, 1242, 470, 40, 30, "#ffffff", { slot: "agent.name", weight: 700 }),
      text("juf-brand", "Brand Name", "[Your brand]", 60, 1288, 470, 34, 24, "#cfdcd3", { slot: "brand.name", weight: 500 }),
      text("juf-agentphone", "Agent Phone", "[Your phone]", 550, 1260, 470, 46, 34, "#ffffff", { slot: "agent.phone", weight: 700, align: "right" }),
    ]),

  /* US 2 — poster story ------------------------------------------------ */
  justListed('US', 'premium-us-just-listed-poster-story', 'Just Listed Story — Modern Poster',
    'A poster-style story with a huge title, one framed photo and a bright price', '9:16',
    '/template-assets/us/sq-hero.jpg', [1080, 1920], '#0f3d3e', [
      img("jup-hero", "Hero Image", "/template-assets/us/sq-hero.jpg", 72, 656, 936, 650, { slot: "property.heroImage", cornerRadius: 28, zIndex: 1 }),
      spaced(text("jup-intent", "Sale / Rent", "FOR SALE", 76, 206, 500, 38, 28, "#d7f26b", { slot: "property.intent", weight: 700 }), 240),
      display(text("jup-title", "Title", "JUST\nLISTED", 64, 248, 960, 410, 214, "#ffffff", { weight: 900, lineHeight: 0.92, zIndex: 2 })),
      box("jup-pricechip", "Price Chip", 72, 1244, 560, 124, { frameOf: "property.price", fill: "#d7f26b", cornerRadius: 24, zIndex: 3 }),
      text("jup-price", "Price", "[Price]", 108, 1277, 488, 72, 58, "#0f3d3e", { slot: "property.price", weight: 800, zIndex: 4 }),
      text("jup-name", "Property Name", "[Property name]", 76, 1402, 928, 64, 50, "#ffffff", { slot: "property.name", weight: 700 }),
      text("jup-location", "Location", "[Location]", 76, 1470, 928, 42, 32, "#c4dada", { slot: "property.location", weight: 500 }),
      text("jup-facts", "Key Facts", "[Beds · Baths · Area]", 76, 1518, 928, 44, 32, "#ffffff", { slot: "property.facts", weight: 600 }),
      box("jup-rule", "Rule", 76, 1584, 928, 2, { fill: "#3c6c6d", cornerRadius: 0 }),
      text("jup-agentname", "Agent Name", "[Your name]", 76, 1606, 560, 42, 31, "#ffffff", { slot: "agent.name", weight: 700 }),
      text("jup-agentphone", "Agent Phone", "[Your phone]", 76, 1652, 560, 42, 31, "#d7f26b", { slot: "agent.phone", weight: 700 }),
      box("jup-logobg", "Logo Backing", 736, 1606, 268, 92, { frameOf: "brand.logo", fill: "#ffffff", cornerRadius: 16 }),
      img("jup-logo", "Brand Logo", LOGO, 760, 1624, 220, 56, { slot: "brand.logo", objectFit: "contain", zIndex: 3 }),
    ]),

  /* US 3 — after dark --------------------------------------------------- */
  justListed('US', 'premium-us-just-listed-after-dark', 'Just Listed — After Dark',
    'A square luxury post: one evening photo, a fine champagne frame and centred type', '1:1',
    '/template-assets/twilight-cover-landscape.jpg', [1080, 1080], '#0b0f17', [
      img("jud-hero", "Hero Image", "/template-assets/twilight-cover-landscape.jpg", 0, 0, 1080, 1080, { slot: "property.heroImage", zIndex: 0 }),
      box("jud-shade", "Photo Shade", 0, 0, 1080, 716, { fill: "#0b0f17", opacity: 0.32, cornerRadius: 0, zIndex: 1 }),
      box("jud-panel", "Details Panel", 0, 716, 1080, 364, { fill: "#0b0f17", opacity: 0.9, cornerRadius: 0, zIndex: 1 }),
      outlined(box("jud-frame", "Frame", 36, 36, 1008, 1008, { fill: "transparent", cornerRadius: 0, zIndex: 1 }), "#e7cfa0", 2),
      spaced(text("jud-intent", "Sale / Rent", "FOR SALE", 290, 92, 500, 34, 24, "#e7cfa0", { slot: "property.intent", weight: 600, align: "center", zIndex: 3 }), 320),
      serif(text("jud-title", "Title", "Just Listed", 70, 130, 940, 176, 146, "#ffffff", { weight: 500, align: "center", lineHeight: 1.1, zIndex: 3 })),
      text("jud-price", "Price", "[Price]", 90, 744, 900, 90, 70, "#e7cfa0", { slot: "property.price", weight: 600, align: "center", zIndex: 3 }),
      text("jud-name", "Property Name", "[Property name]", 90, 836, 900, 42, 31, "#ffffff", { slot: "property.name", weight: 700, align: "center", zIndex: 3 }),
      text("jud-location", "Location", "[Location]", 90, 880, 900, 34, 25, "#c8ccd4", { slot: "property.location", weight: 500, align: "center", zIndex: 3 }),
      text("jud-facts", "Key Facts", "[Beds · Baths · Area]", 90, 918, 900, 34, 25, "#ffffff", { slot: "property.facts", weight: 600, align: "center", zIndex: 3 }),
      text("jud-agentname", "Agent Name", "[Your name]", 76, 978, 300, 36, 25, "#ffffff", { slot: "agent.name", weight: 700, zIndex: 3 }),
      text("jud-brand", "Brand Name", "[Your brand]", 390, 978, 300, 36, 24, "#e7cfa0", { slot: "brand.name", weight: 600, align: "center", zIndex: 3 }),
      text("jud-agentphone", "Agent Phone", "[Your phone]", 704, 978, 300, 36, 25, "#ffffff", { slot: "agent.phone", weight: 700, align: "right", zIndex: 3 }),
    ]),

  /* US 4 — brick headline with the agent's photo ----------------------- */
  justListed('US', 'premium-us-just-listed-brick-headline', 'Just Listed — Brick Headline',
    'A portrait post with a full-width brick-red headline, the home and your photo', 'Instagram Post',
    '/template-assets/us/oh-hero.jpg', [1080, 1350], '#ffffff', [
      box("jub-header", "Headline Band", 0, 0, 1080, 316, { fill: "#a93226", cornerRadius: 0, zIndex: 0 }),
      spaced(text("jub-intent", "Sale / Rent", "FOR SALE", 56, 48, 440, 36, 26, "#ffffff", { slot: "property.intent", weight: 700 }), 200),
      text("jub-brand", "Brand Name", "[Your brand]", 520, 48, 504, 36, 26, "#ffffff", { slot: "brand.name", weight: 600, align: "right" }),
      display(text("jub-title", "Title", "JUST LISTED", 40, 112, 1000, 160, 138, "#ffffff", { weight: 900, align: "center", lineHeight: 1.1 })),
      img("jub-hero", "Hero Image", "/template-assets/us/oh-hero.jpg", 0, 316, 1080, 614, { slot: "property.heroImage", zIndex: 1 }),
      box("jub-pricechip", "Price Block", 0, 856, 540, 132, { frameOf: "property.price", fill: "#17263c", cornerRadius: 0, zIndex: 2 }),
      text("jub-price", "Price", "[Price]", 56, 891, 440, 76, 62, "#ffffff", { slot: "property.price", weight: 800, zIndex: 3 }),
      text("jub-name", "Property Name", "[Property name]", 56, 1024, 620, 64, 48, "#17263c", { slot: "property.name", weight: 800 }),
      text("jub-location", "Location", "[Location]", 56, 1092, 620, 40, 29, "#52607a", { slot: "property.location", weight: 500 }),
      text("jub-facts", "Key Facts", "[Beds · Baths · Area]", 56, 1138, 620, 42, 29, "#a93226", { slot: "property.facts", weight: 700 }),
      img("jub-logo", "Brand Logo", LOGO, 56, 1232, 240, 64, { slot: "brand.logo", objectFit: "contain" }),
      img("jub-photo", "Agent Photo", "/template-assets/agent-2.jpg", 776, 956, 208, 208, { slot: "agent.photo", objectFit: "cover", cornerRadius: 104, zIndex: 4 }),
      text("jub-agentname", "Agent Name", "[Your name]", 696, 1186, 368, 42, 30, "#17263c", { slot: "agent.name", weight: 700, align: "center" }),
      text("jub-agentphone", "Agent Phone", "[Your phone]", 696, 1232, 368, 42, 30, "#a93226", { slot: "agent.phone", weight: 700, align: "center" }),
      text("jub-agentrera", "Agent Licence", "RERA [Your RERA number]", 696, 1280, 368, 32, 20, "#52607a", { slot: "agent.rera", slotFormat: "{label} {}", weight: 500, align: "center" }),
    ]),

  /* US 5 — printable flyer ---------------------------------------------- */
  justListed('US', 'premium-us-just-listed-flyer', 'Just Listed Flyer — Print Ready',
    'A print flyer with four photos, a feature list and an agent card', 'A4 · 300dpi',
    '/template-assets/us/ml-hero.jpg', [2480, 3508], '#ffffff', [
      img("jul-hero", "Hero Image", "/template-assets/us/ml-hero.jpg", 0, 0, 2480, 1480, { slot: "property.heroImage", zIndex: 0 }),
      box("jul-titleblock", "Title Block", 150, 1230, 1460, 500, { fill: "#1c2b4a", cornerRadius: 0 }),
      spaced(text("jul-intent", "Sale / Rent", "FOR SALE", 230, 1290, 900, 76, 54, "#f3c77a", { slot: "property.intent", weight: 700 }), 240),
      serif(text("jul-title", "Title", "Just Listed", 222, 1366, 1340, 310, 244, "#ffffff", { weight: 700, lineHeight: 1.1 })),
      box("jul-pricechip", "Price Block", 1610, 1480, 720, 250, { frameOf: "property.price", fill: "#f3c77a", cornerRadius: 0 }),
      text("jul-price", "Price", "[Price]", 1660, 1556, 620, 124, 100, "#1c2b4a", { slot: "property.price", weight: 800, align: "center" }),
      text("jul-name", "Property Name", "[Property name]", 150, 1800, 1280, 116, 88, "#1c2b4a", { slot: "property.name", weight: 800 }),
      text("jul-location", "Location", "[Location]", 150, 1922, 1280, 76, 54, "#52607a", { slot: "property.location", weight: 500 }),
      text("jul-facts", "Key Facts", "[Beds · Baths · Area]", 1450, 1830, 880, 84, 56, "#1c2b4a", { slot: "property.facts", weight: 700, align: "right" }),
      img("jul-gallery1", "Photo 2", "/template-assets/bright-living-room.jpg", 150, 2060, 700, 470, { slot: "property.galleryImage", cornerRadius: 16 }),
      img("jul-gallery2", "Photo 3", "/template-assets/ml-gallery.jpg", 890, 2060, 700, 470, { slot: "property.galleryImage", cornerRadius: 16 }),
      img("jul-gallery3", "Photo 4", "/template-assets/us/professional-market-square.jpg", 1630, 2060, 700, 470, { slot: "property.galleryImage", cornerRadius: 16 }),
      text("jul-features", "Features", "• [Feature]\n• [Feature]\n• [Feature]\n• [Feature]\n• [Feature]\n• [Feature]", 150, 2606, 1060, 600, 54, "#33415c", { slot: "property.features", slotFormat: "• {}", weight: 500, lineHeight: 1.6 }),
      box("jul-agentcard", "Agent Card", 1290, 2606, 1040, 560, { frameOf: "agent.name", fill: "#eef1f6", cornerRadius: 28 }),
      img("jul-photo", "Agent Photo", "/template-assets/agent-1.jpg", 1350, 2676, 320, 320, { slot: "agent.photo", objectFit: "cover", cornerRadius: 160, zIndex: 3 }),
      text("jul-agentname", "Agent Name", "[Your name]", 1720, 2690, 570, 84, 62, "#1c2b4a", { slot: "agent.name", weight: 700, zIndex: 3 }),
      text("jul-agentphone", "Agent Phone", "[Your phone]", 1720, 2784, 570, 72, 52, "#33415c", { slot: "agent.phone", weight: 600, zIndex: 3 }),
      text("jul-agentemail", "Agent Email", "[Your email]", 1720, 2862, 570, 64, 42, "#33415c", { slot: "agent.email", weight: 500, zIndex: 3 }),
      text("jul-agentrera", "Agent Licence", "RERA [Your RERA number]", 1720, 2934, 570, 54, 36, "#52607a", { slot: "agent.rera", slotFormat: "{label} {}", weight: 500, zIndex: 3 }),
      img("jul-logo", "Brand Logo", LOGO, 1350, 3030, 420, 100, { slot: "brand.logo", objectFit: "contain", zIndex: 3 }),
      box("jul-footer", "Footer Band", 0, 3300, 2480, 208, { frameOf: "brand.name", fill: "#1c2b4a", cornerRadius: 0 }),
      text("jul-brand", "Brand Name", "[Your brand]", 150, 3362, 2180, 84, 60, "#ffffff", { slot: "brand.name", weight: 700, align: "center" }),
    ]),
);
