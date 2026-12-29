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
    box(`${prefix}cta`, "Viewing Button", 580, 1032, 440, 64, { fill: "#0369a1", cornerRadius: 18, zIndex: 2 }),
    text(`${prefix}ctatext`, "Viewing Invitation", rental ? "Book a viewing" : "Arrange a viewing", 592, 1047, 416, 34, 26, "#ffffff", { weight: 700, align: "center", zIndex: 3 }),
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
    box(`${prefix}cta`, "Viewing Button", 48, 1092, 440, 64, { fill: "#0f766e", cornerRadius: 18, zIndex: 2 }),
    text(`${prefix}ctatext`, "Viewing Invitation", rental ? "Book a viewing" : "Arrange a viewing", 64, 1107, 408, 34, 26, "#ffffff", { weight: 700, align: "center", zIndex: 3 }),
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
