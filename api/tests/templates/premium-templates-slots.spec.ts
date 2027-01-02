import { describe, it, expect } from 'vitest';
import { PREMIUM_CANVAS_TEMPLATES } from '../../scripts/data/premium-templates.data';
import { createEmptyListing } from '../../../shared/listingWorkflow';
import { applyListingSnapshot, createListingSnapshot } from '../../../client/src/lib/v3ListingWorkflow';
import type { CanvasElement } from '../../../client/src/lib/canvasTypes';
import { createHash } from 'node:crypto';

const ORIGINAL_TEMPLATE_HASHES = {
  'premium-ig-story-listing': '86262af0856ba5f26add77a22c9ca4de365b64e1a6386a8edcef9bdfce6be285',
  'premium-square-listing': '1458228a103c12b9f0bc0ebe83fd00cafb91ec6f0deaed4ee342e1f5e24aac60',
  'premium-open-house-flyer': 'e3b3917be6be5825221e7ee4ea3495cad611098a283da78e6bc798c215979647',
  'premium-market-report': '486fb6a46b3ceca8b608ba66458fdfecee549179dc2101c088fc195e73d5cc85',
  'premium-mls-listing-sheet': '408b6d0784603b50d0e419bfef3c26463024267b1a7041f0a384f166f63555a7',
  'premium-whatsapp-listing-post': 'c401a3116af383be3d8c07031f952e2c5d790fe5634f1bb9ceaebcd76da0fa49',
  'premium-whatsapp-listing-status': 'e89240787e17dbfff3ea89143f1609f0e5301fd96119f9b9bd58bdf9701d3f1f',
  'premium-in-tower-story': 'c663bc19725d25ee0dc625c9725b3463239fca4db33e2752a7d6e9c55e1fac1d',
};

describe('US-TPL-011 portrait adaptations', () => {
  const variants = [
    { id: 'premium-portrait-listing', base: 'premium-square-listing', prefix: 'p45-sq-', rental: false },
    { id: 'premium-whatsapp-portrait-post', base: 'premium-whatsapp-listing-post', prefix: 'p45-wp-', rental: false },
    { id: 'premium-rental-portrait-listing', base: 'premium-square-listing', prefix: 'r45-sq-', rental: true },
    { id: 'premium-whatsapp-rental-portrait-post', base: 'premium-whatsapp-listing-post', prefix: 'r45-wp-', rental: true },
  ];

  // Contract change (owner decision 2026-12-29): viewing invitations are plain contact copy, without button styling.
  it.each(variants)('$id places a plain viewing invitation near agent contact without a CTA rectangle', ({ id, base, prefix, rental }) => {
    const template = PREMIUM_CANVAS_TEMPLATES.find(t => t.id === id)!;
    const elements = template.canvasData.elements;
    const luxury = base === 'premium-square-listing';
    const invitation = elements.find(e => e.id === `${prefix}ctatext`);
    expect(invitation).toMatchObject({
      type: 'text', content: rental ? 'Book a viewing' : 'Arrange a viewing',
      x: luxury ? 580 : 48, y: luxury ? 1090 : 1140,
      width: luxury ? 440 : 984, height: luxury ? 28 : 30,
      fontSize: luxury ? 20 : 22, fontWeight: 500, color: '#475569', align: 'left',
    });
    expect(invitation!.slot).toBeUndefined();
    expect(elements.find(e => e.id === `${prefix}cta`)).toBeUndefined();
    const contact = elements.find(e => e.id === `${prefix}${luxury ? 'agentcard' : 'agentbg'}`)!;
    expect(Number(contact.y) - (Number(invitation!.y) + Number(invitation!.height))).toBe(luxury ? 10 : 20);
  });

  // Contract: adding variants leaves every property of the original eight definitions byte-for-byte equivalent as JSON.
  it('preserves the original eight complete definitions, including ids, geometry, slots and photo sets', () => {
    for (const [id, digest] of Object.entries(ORIGINAL_TEMPLATE_HASHES)) {
      const source = PREMIUM_CANVAS_TEMPLATES.find(t => t.id === id);
      expect(source, id).toBeDefined();
      expect(createHash('sha256').update(JSON.stringify(source)).digest('hex'), id).toBe(digest);
    }
  });

  // Contract: each new layout is a native portrait artboard with the same source slots and existing regional photos.
  it.each(variants)('TC-TPL-011-01/06: $id is an adapted proven portrait using existing assets', ({ id, base, prefix, rental }) => {
    const template = PREMIUM_CANVAS_TEMPLATES.find(t => t.id === id);
    expect(template, id).toBeDefined();
    const original = PREMIUM_CANVAS_TEMPLATES.find(t => t.id === base)!;
    expect(template).toMatchObject({ version: 1, proven: true, premium: true,
      canvasData: { canvasWidth: 1080, canvasHeight: 1350, zoom: 1 } });
    expect(template!.markets).toEqual(original.markets);
    expect(template!.image).toBe(original.image);
    expect(template!.transactions).toEqual(rental ? ['rent'] : undefined);
    const elements = template!.canvasData.elements;
    const originalSlots = original.canvasData.elements.filter(e => e.slot !== undefined).map(e => e.slot).sort();
    expect(elements.filter(e => e.slot !== undefined).map(e => e.slot).sort()).toEqual(originalSlots);
    for (const [set, sources] of Object.entries(original.photoSets!)) {
      expect(Object.values(template!.photoSets![set as keyof typeof original.photoSets]!).sort())
        .toEqual(Object.values(sources!).sort());
      expect(template!.photoSets![set as keyof typeof original.photoSets]![`${prefix}hero`])
        .toBe(sources![base === 'premium-square-listing' ? 'sq-hero' : 'wp-hero']);
    }
    expect(elements.every(e => String(e.id).startsWith(prefix))).toBe(true);
    expect(elements.find(e => e.slot === 'property.heroImage')).toMatchObject({ type: 'image', objectFit: 'cover' });
    for (const e of elements) {
      expect(e.x, `${id}/${e.id} left`).toBeGreaterThanOrEqual(0);
      expect(e.y, `${id}/${e.id} top`).toBeGreaterThanOrEqual(0);
      expect(Number(e.x) + Number(e.width), `${id}/${e.id} right`).toBeLessThanOrEqual(1080);
      expect(Number(e.y) + Number(e.height), `${id}/${e.id} bottom`).toBeLessThanOrEqual(1350);
      if (e.type === 'text') expect(e.fontSize, `${id}/${e.id} readable size`).toBeGreaterThanOrEqual(18);
    }
    // Reflow changes relative positions and sizes rather than multiplying every Y/height/font by 1.25.
    const hero = elements.find(e => e.slot === 'property.heroImage')!;
    const oldHero = original.canvasData.elements.find(e => e.slot === 'property.heroImage')!;
    expect([hero.width, hero.height]).not.toEqual([oldHero.width, Number(oldHero.height) * 1.25]);
    const cta = elements.find(e => e.type === 'text' && e.content === (rental ? 'Book a viewing' : 'Arrange a viewing'));
    expect(cta).toBeDefined();
    expect(cta!.slot).toBeUndefined();
  });
});

// US-EDIT-052 (BL-58) contract
// AC1/TC-01: every listing template has exactly one `property.intent` and one
//   `property.status` element, fully inside the artboard.
// AC4/TC-02: bound-slot counts equal the frozen pre-change baseline plus exactly
//   those two slots per listing template; the market report is unchanged.
// AC1/TC-03: the two new text boxes do not intersect any other text box.

const MARKET_REPORT_ID = 'premium-market-report';
const NEW_SLOTS = ['property.intent', 'property.status'] as const;
// US-EDIT-053 AC3 (orchestrator, 2026-12-01): the open-house flyer's fixed "OPEN HOUSE" title already states the
// status, so the flyer keeps only the intent badge. Every US-EDIT-052 assertion below applies this one exception.
const FLYER_EXCEPTION_ID = 'premium-open-house-flyer';
// Contract change (US-TPL-012, owner request 2027-01-01): ten Just Listed designs, five for India and five for the US.
// Like the flyer, their fixed title already states the status, so they carry the intent badge only.
const titleStatesStatus = (id: string) => id === FLYER_EXCEPTION_ID || id.includes('-just-listed-');
const slotsFor = (id: string): readonly string[] => (titleStatesStatus(id) ? ['property.intent'] : NEW_SLOTS);

// Frozen from the data on main before US-EDIT-052 (slot -> element count).
const BASELINE: Record<string, Record<string, number>> = {
  'premium-ig-story-listing': {
    'agent.cta': 1, 'agent.name': 1, 'agent.phone': 1, 'agent.rera': 1,
    'brand.accentColor': 1, 'brand.logo': 1, 'property.facts': 1,
    'property.headline': 1, 'property.heroImage': 1, 'property.location': 1,
    'property.price': 1,
  },
  'premium-square-listing': {
    'agent.name': 1, 'agent.phone': 1, 'agent.photo': 1, 'agent.rera': 1,
    'brand.accentColor': 1, 'brand.logo': 1, 'brand.name': 1,
    'property.features': 1, 'property.headline': 1, 'property.heroImage': 1,
    'property.price': 1,
  },
  'premium-open-house-flyer': {
    'agent.email': 1, 'agent.name': 1, 'agent.phone': 1, 'agent.photo': 1,
    'agent.rera': 1, 'brand.accentColor': 1, 'brand.logo': 1, 'brand.name': 1,
    'openHouse.date': 1, 'property.features': 6, 'property.headline': 1,
    'property.heroImage': 1, 'property.location': 1, 'property.price': 1,
  },
  'premium-market-report': {
    'agent.cta': 1, 'agent.name': 1, 'brand.accentColor': 1, 'brand.logo': 1,
    'brand.name': 1, 'report.headline': 1, 'report.kpis': 1, 'report.period': 1,
  },
  'premium-mls-listing-sheet': {
    'agent.email': 1, 'agent.name': 1, 'agent.phone': 1, 'agent.photo': 1,
    'agent.rera': 1, 'brand.accentColor': 1, 'brand.logo': 1, 'brand.name': 1,
    'property.description': 1, 'property.galleryImage': 1, 'property.headline': 1,
    'property.heroImage': 1, 'property.price': 1, 'property.specs': 1,
    'report.period': 1,
  },
  // US-TPL-006: non-badge slots frozen from the shipped WhatsApp definitions.
  'premium-whatsapp-listing-post': {
    'agent.name': 1, 'agent.phone': 1, 'agent.rera': 1, 'brand.logo': 1,
    'property.facts': 1, 'property.heroImage': 1, 'property.location': 1, 'property.price': 1,
  },
  'premium-in-tower-story': {
    'agent.phone': 1, 'agent.rera': 1, 'brand.logo': 1,
    'property.name': 1, 'property.headline': 1, 'property.heroImage': 1, 'property.location': 2,
  },
  'premium-whatsapp-listing-status': {
    'agent.name': 1, 'agent.phone': 1, 'agent.rera': 1, 'brand.logo': 1,
    'property.facts': 1, 'property.heroImage': 1, 'property.location': 1, 'property.price': 1,
  },
};

// Contract change (owner decision 2026-12-29): portrait derivatives preserve their source's exact bound-slot contract.
BASELINE['premium-portrait-listing'] = { ...BASELINE['premium-square-listing'] };
BASELINE['premium-rental-portrait-listing'] = { ...BASELINE['premium-square-listing'] };
BASELINE['premium-whatsapp-portrait-post'] = { ...BASELINE['premium-whatsapp-listing-post'] };
BASELINE['premium-whatsapp-rental-portrait-post'] = { ...BASELINE['premium-whatsapp-listing-post'] };
// US-TPL-012: bound slots of the Just Listed designs.
BASELINE['premium-in-just-listed-marigold'] = { 'agent.name': 1, 'agent.phone': 1, 'agent.rera': 1, 'brand.logo': 1, 'property.facts': 1, 'property.heroImage': 1, 'property.location': 1, 'property.name': 1, 'property.price': 1 };
BASELINE['premium-in-just-listed-evening-status'] = { 'agent.name': 1, 'agent.phone': 1, 'agent.rera': 1, 'brand.logo': 1, 'property.facts': 1, 'property.heroImage': 1, 'property.location': 1, 'property.name': 1, 'property.price': 1 };
BASELINE['premium-in-just-listed-three-photos'] = { 'agent.name': 1, 'agent.phone': 1, 'agent.rera': 1, 'brand.logo': 1, 'property.facts': 1, 'property.galleryImage': 2, 'property.heroImage': 1, 'property.location': 1, 'property.name': 1, 'property.price': 1 };
BASELINE['premium-in-just-listed-skyline'] = { 'agent.name': 1, 'agent.phone': 1, 'agent.rera': 1, 'brand.logo': 1, 'property.facts': 1, 'property.heroImage': 1, 'property.location': 1, 'property.name': 1, 'property.price': 1 };
BASELINE['premium-in-just-listed-terracotta'] = { 'agent.name': 1, 'agent.phone': 1, 'agent.rera': 1, 'brand.logo': 1, 'property.facts': 1, 'property.heroImage': 1, 'property.location': 1, 'property.name': 1, 'property.price': 1 };
BASELINE['premium-us-just-listed-front-porch'] = { 'agent.name': 1, 'agent.phone': 1, 'brand.logo': 1, 'brand.name': 1, 'property.facts': 1, 'property.galleryImage': 3, 'property.heroImage': 1, 'property.location': 1, 'property.name': 1, 'property.price': 1 };
BASELINE['premium-us-just-listed-poster-story'] = { 'agent.name': 1, 'agent.phone': 1, 'brand.logo': 1, 'property.facts': 1, 'property.heroImage': 1, 'property.location': 1, 'property.name': 1, 'property.price': 1 };
BASELINE['premium-us-just-listed-after-dark'] = { 'agent.name': 1, 'agent.phone': 1, 'brand.name': 1, 'property.facts': 1, 'property.heroImage': 1, 'property.location': 1, 'property.name': 1, 'property.price': 1 };
BASELINE['premium-us-just-listed-brick-headline'] = { 'agent.name': 1, 'agent.phone': 1, 'agent.photo': 1, 'agent.rera': 1, 'brand.logo': 1, 'brand.name': 1, 'property.facts': 1, 'property.heroImage': 1, 'property.location': 1, 'property.name': 1, 'property.price': 1 };
BASELINE['premium-us-just-listed-flyer'] = { 'agent.email': 1, 'agent.name': 1, 'agent.phone': 1, 'agent.photo': 1, 'agent.rera': 1, 'brand.logo': 1, 'brand.name': 1, 'property.facts': 1, 'property.features': 1, 'property.galleryImage': 3, 'property.heroImage': 1, 'property.location': 1, 'property.name': 1, 'property.price': 1 };

type El = Record<string, any>;
const listingTemplates = PREMIUM_CANVAS_TEMPLATES.filter((t) => t.id !== MARKET_REPORT_ID);

function slotCounts(els: El[]): Record<string, number> {
  const m: Record<string, number> = {};
  for (const e of els) if (e.slot) m[e.slot] = (m[e.slot] ?? 0) + 1;
  return m;
}
const sorted = (o: Record<string, number>) =>
  Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

describe('premium templates property.intent / property.status (US-EDIT-052)', () => {
  // AC3: the data file keeps the create-time version (1). `seed --refresh` bumps the stored row to
  // previousVersion + 1 (seed-premium-templates.ts:347-348), so editing data must NOT change `version`.
  it('data keeps create-time version 1 and proven true (refresh bumps the stored version)', () => {
    for (const t of PREMIUM_CANVAS_TEMPLATES) {
      expect(t.version, t.id).toBe(1);
      expect(t.proven, t.id).toBe(true);
    }
  });

  // AC2: Apply writes the resolved intent/status into the actual template texts,
  // including clearing an already-populated status when the listing becomes empty.
  describe('AC2 applied listing text', () => {
    for (const t of listingTemplates) {
      for (const transaction of ['sale', 'rent'] as const) {
        for (const status of ['Just listed', 'Open house', 'Sold', '']) {
          it(`${t.id}: Apply renders ${transaction} and status ${JSON.stringify(status)}`, () => {
            const elements = t.canvasData.elements as unknown as CanvasElement[];
            const record = createEmptyListing();
            record.property.transaction = transaction;
            record.property.status = 'Previous status';
            const first = applyListingSnapshot(createListingSnapshot(record, elements), elements);
            first.snapshot.pending.property.status = status;
            const applied = applyListingSnapshot(first.snapshot, first.elements);
            expect(applied.elements.find(e => e.slot === 'property.intent')?.content)
              .toBe(transaction === 'rent' ? 'FOR RENT' : 'FOR SALE');
            const statusEl = applied.elements.find(e => e.slot === 'property.status');
            if (titleStatesStatus(t.id)) expect(statusEl).toBeUndefined(); // US-EDIT-053 AC3
            else expect(statusEl?.content).toBe(status);
          });
        }
      }
    }
  });

  // TC-05 / AC5 (orchestrator-added 2026-12-01): before any listing is applied the new elements
  // print no placeholder — status is empty, intent is FOR SALE, no [bracketed] text.
  it('default contents: status empty, intent FOR SALE or rental-only FOR RENT, no bracket placeholders', () => {
    for (const t of listingTemplates) {
      const els = t.canvasData.elements as unknown as { slot?: string; content?: string }[];
      if (titleStatesStatus(t.id)) expect(els.find((e) => e.slot === 'property.status'), t.id).toBeUndefined(); // US-EDIT-053 AC3
      else expect(els.find((e) => e.slot === 'property.status')?.content, t.id).toBe('');
      // Contract change (owner decision 2026-12-29): rental-only variants default to FOR RENT; existing defaults stay FOR SALE.
      expect(els.find((e) => e.slot === 'property.intent')?.content, t.id)
        .toBe(t.transactions?.length === 1 && t.transactions[0] === 'rent' ? 'FOR RENT' : 'FOR SALE');
      for (const e of els.filter((x) => x.slot === 'property.status' || x.slot === 'property.intent')) {
        expect(e.content ?? '', t.id).not.toMatch(/\[.*\]/);
      }
    }
  });

  it('sanity: template set matches the baseline ids (no template added/removed)', () => {
    expect(PREMIUM_CANVAS_TEMPLATES.map((t) => t.id).sort()).toEqual(Object.keys(BASELINE).sort());
    expect(listingTemplates.length).toBeGreaterThan(0);
  });

  describe('TC-EDIT-052-01 slots present and inside the artboard', () => {
    for (const t of listingTemplates) {
      for (const slot of slotsFor(t.id)) { // flyer: intent only (US-EDIT-053 AC3)
        it(`${t.id}: exactly one ${slot}, inside canvas`, () => {
          const { canvasWidth: W, canvasHeight: H, elements } = t.canvasData;
          const found = (elements as El[]).filter((e) => e.slot === slot);
          expect(found).toHaveLength(1);
          const e = found[0];
          expect(e.type).toBe('text');
          expect(e.x).toBeGreaterThanOrEqual(0);
          expect(e.y).toBeGreaterThanOrEqual(0);
          expect(e.width).toBeGreaterThan(0);
          expect(e.height).toBeGreaterThan(0);
          expect(e.x + e.width).toBeLessThanOrEqual(W);
          expect(e.y + e.height).toBeLessThanOrEqual(H);
        });
      }
    }

    it('market report has neither new slot (excluded)', () => {
      const mr = PREMIUM_CANVAS_TEMPLATES.find((t) => t.id === MARKET_REPORT_ID)!;
      const slots = (mr.canvasData.elements as El[]).map((e) => e.slot);
      for (const s of NEW_SLOTS) expect(slots).not.toContain(s);
    });
  });

  describe('TC-EDIT-052-02 bound-slot snapshot (AC4)', () => {
    for (const t of PREMIUM_CANVAS_TEMPLATES) {
      it(`${t.id}: slots equal baseline${t.id === MARKET_REPORT_ID ? '' : ' + intent + status'}`, () => {
        const expected = { ...BASELINE[t.id] };
        if (t.id !== MARKET_REPORT_ID) for (const s of slotsFor(t.id)) expected[s] = 1; // flyer: intent only (US-EDIT-053 AC3)
        expect(sorted(slotCounts(t.canvasData.elements as El[]))).toEqual(sorted(expected));
      });
    }
  });

  describe('TC-EDIT-052-03 no overlap with other text boxes', () => {
    for (const t of listingTemplates) {
      it(`${t.id}: new text boxes do not intersect other text elements`, () => {
        const texts = (t.canvasData.elements as El[]).filter((e) => e.type === 'text');
        const added = texts.filter((e) => NEW_SLOTS.includes(e.slot));
        expect(added).toHaveLength(slotsFor(t.id).length); // guards against vacuous pass; flyer has 1 (US-EDIT-053 AC3)
        for (const a of added) {
          for (const o of texts) {
            if (o === a) continue;
            const overlap =
              a.x < o.x + o.width && o.x < a.x + a.width &&
              a.y < o.y + o.height && o.y < a.y + a.height;
            expect(overlap, `${a.id} intersects ${o.id}`).toBe(false);
          }
        }
      });
    }
  });
});

// US-EDIT-053 contract (badge polish)
// AC1+AC5/TC-01: every kept `property.status` element fits a 32-char status on one line, using the
//   documented heuristic chars * 0.62 * fontSize <= width (bold Inter caps), OR its box is tall enough
//   for two lines (height >= 2 * fontSize * lineHeight, default 1.2) and that box intersects no other text.
// AC2/TC-02: WCAG contrast >= 4.5 between each intent/status colour and the fill under the element centre
//   (topmost shape whose rect contains the centre with zIndex below the text, else backgroundColor).
// AC3/TC-03: the open-house flyer has no `property.status` and exactly one `property.intent`.
// AC4/TC-04: other bindings and data version unchanged (see also the US-EDIT-052 suite above).

const FLYER_ID = 'premium-open-house-flyer';
const MAX_STATUS_CHARS = 32;
const CHAR_WIDTH_EM = 0.62;

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function fillBeneath(t: (typeof PREMIUM_CANVAS_TEMPLATES)[number], text: El): string {
  const cx = text.x + text.width / 2;
  const cy = text.y + text.height / 2;
  const under = (t.canvasData.elements as El[])
    .filter((e) => e.type === 'shape' && e.fill && e.zIndex < text.zIndex &&
      cx >= e.x && cx <= e.x + e.width && cy >= e.y && cy <= e.y + e.height)
    .sort((a, b) => b.zIndex - a.zIndex);
  return under[0]?.fill ?? t.canvasData.backgroundColor;
}

describe('premium templates badge polish (US-EDIT-053)', () => {
  it('WCAG helper sanity: black/white = 21, #0ca0eb on white < 4.5', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrast('#0ca0eb', '#ffffff')).toBeLessThan(4.5);
  });

  describe('TC-EDIT-053-01 status fits 32 chars (AC1/AC5)', () => {
    for (const t of listingTemplates.filter((x) => !titleStatesStatus(x.id))) {
      it(`${t.id}: 32-char status fits on ONE line, inside the artboard, no text overlap`, () => {
        const texts = (t.canvasData.elements as El[]).filter((e) => e.type === 'text');
        const st = texts.find((e) => e.slot === 'property.status')!;
        expect(st).toBeDefined();
        // Corrected 2026-12-01 per Codex review of #97: AC1 is one-line; wrapping is AC5.
        const needed = MAX_STATUS_CHARS * CHAR_WIDTH_EM * st.fontSize;
        expect(needed <= st.width,
          `${st.id}: ${needed}px needed for one line, width ${st.width}`).toBe(true);
        for (const o of texts) {
          if (o === st) continue;
          const overlap = st.x < o.x + o.width && o.x < st.x + st.width &&
            st.y < o.y + o.height && o.y < st.y + st.height;
          expect(overlap, `${st.id} intersects ${o.id}`).toBe(false);
        }
        expect(st.x + st.width).toBeLessThanOrEqual(t.canvasData.canvasWidth);
        expect(st.y + st.height).toBeLessThanOrEqual(t.canvasData.canvasHeight);
      });
    }
  });

  // AC5/TC-06. Tightened 2026-12-01 per Codex re-review of #97.
  // maxOneLineChars = floor(width / (0.62 * fontSize)). These EXACT capacities (computed from the data on
  // 2026-12-01) are the documented limit that US-EDIT-048 (and any layout change) must respect: a status longer
  // than this clips unless the box wraps to two lines. Changing a box means updating this map deliberately.
  const EXACT_ONE_LINE_CHARS: Record<string, number> = {
    'premium-ig-story-listing': 36,
    'premium-square-listing': 34,
    'premium-mls-listing-sheet': 35,
    'premium-whatsapp-listing-post': 66,
    'premium-whatsapp-listing-status': 36,
    'premium-in-tower-story': 39,
    // Contract change (owner decision 2026-12-29): native portrait status boxes retain the 32-character guarantee.
    'premium-portrait-listing': 32,
    'premium-rental-portrait-listing': 32,
    'premium-whatsapp-portrait-post': 66,
    'premium-whatsapp-rental-portrait-post': 66,
  };
  const LONG_STATUS = 'OPEN HOUSE · Sunday, 15 November · 4–6 pm · RSVP';
  const TWO_LINE_TEMPLATES = ['premium-ig-story-listing', 'premium-square-listing'];
  const statusOf = (t: (typeof PREMIUM_CANVAS_TEMPLATES)[number]) =>
    (t.canvasData.elements as El[]).find((e) => e.slot === 'property.status')!;
  const capacity = (st: El) => Math.floor(st.width / (CHAR_WIDTH_EM * st.fontSize));

  describe('TC-EDIT-053-06 status capacity (AC5)', () => {
    it('long status sample is 48 characters', () => {
      expect(LONG_STATUS).toHaveLength(48);
    });

    for (const t of listingTemplates.filter((x) => !titleStatesStatus(x.id))) {
      it(`${t.id}: exact one-line capacity equals frozen map`, () => {
        const st = statusOf(t);
        expect(st).toBeDefined();
        expect(capacity(st), `${st.id} capacity`).toBe(EXACT_ONE_LINE_CHARS[t.id]);
      });
    }

    for (const id of TWO_LINE_TEMPLATES) {
      it(`${id}: a 48-char status wraps to two lines without overlapping other content`, () => {
        const t = listingTemplates.find((x) => x.id === id)!;
        const els = t.canvasData.elements as El[];
        const st = statusOf(t);
        const lineHeight = st.lineHeight ?? 1.2;
        expect(st.height, `${st.id} too short for two lines`).toBeGreaterThanOrEqual(2 * st.fontSize * lineHeight);
        expect(2 * capacity(st), `${st.id} two-line capacity`).toBeGreaterThanOrEqual(LONG_STATUS.length);
        const inside = (o: El) => st.x >= o.x && st.y >= o.y &&
          st.x + st.width <= o.x + o.width && st.y + st.height <= o.y + o.height;
        for (const o of els) {
          if (o === st || !['text', 'shape', 'image'].includes(o.type)) continue;
          const overlap = st.x < o.x + o.width && o.x < st.x + st.width &&
            st.y < o.y + o.height && o.y < st.y + st.height;
          if (!overlap) continue;
          // Allowed: its own panel/card, i.e. a lower-zIndex shape/image that fully contains the box. Text never.
          const ownPanel = o.type !== 'text' && o.zIndex < st.zIndex && inside(o);
          expect(ownPanel, `${st.id} two-line box intersects ${o.id}`).toBe(true);
        }
        expect(st.x + st.width).toBeLessThanOrEqual(t.canvasData.canvasWidth);
        expect(st.y + st.height).toBeLessThanOrEqual(t.canvasData.canvasHeight);
      });
    }

    it('premium-mls-listing-sheet: no room for a second line, so the one-line capacity is the contract', () => {
      const t = listingTemplates.find((x) => x.id === 'premium-mls-listing-sheet')!;
      const st = statusOf(t);
      expect(st.height).toBeLessThan(2 * st.fontSize * (st.lineHeight ?? 1.2));
      expect(capacity(st)).toBe(EXACT_ONE_LINE_CHARS['premium-mls-listing-sheet']);
    });
  });

  describe('TC-EDIT-053-02 badge contrast >= 4.5:1 (AC2)', () => {
    for (const t of listingTemplates) {
      for (const slot of NEW_SLOTS) {
        if (titleStatesStatus(t.id) && slot === 'property.status') continue;
        it(`${t.id}: ${slot} colour vs fill beneath`, () => {
          const el = (t.canvasData.elements as El[]).find((e) => e.slot === slot)!;
          expect(el).toBeDefined();
          const bg = fillBeneath(t, el);
          const ratio = contrast(el.color, bg);
          expect(ratio, `${el.id} ${el.color} on ${bg}`).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
  });

  describe('TC-EDIT-053-03 flyer has no duplicate status (AC3)', () => {
    const flyer = PREMIUM_CANVAS_TEMPLATES.find((t) => t.id === FLYER_ID)!;
    it('flyer has zero property.status elements', () => {
      expect((flyer.canvasData.elements as El[]).filter((e) => e.slot === 'property.status')).toHaveLength(0);
    });
    it('flyer keeps exactly one property.intent', () => {
      expect((flyer.canvasData.elements as El[]).filter((e) => e.slot === 'property.intent')).toHaveLength(1);
    });
    it('every other listing template still has exactly one status and one intent', () => {
      for (const t of listingTemplates.filter((x) => !titleStatesStatus(x.id))) {
        const c = slotCounts(t.canvasData.elements as El[]);
        expect(c['property.status'], t.id).toBe(1);
        expect(c['property.intent'], t.id).toBe(1);
      }
    });
  });

  describe('TC-EDIT-053-04 bindings and version unchanged (AC4)', () => {
    it('non-badge bound slots equal the frozen baseline; market report untouched; version 1', () => {
      for (const t of PREMIUM_CANVAS_TEMPLATES) {
        const c = slotCounts(t.canvasData.elements as El[]);
        delete c['property.intent'];
        delete c['property.status'];
        expect(sorted(c), t.id).toEqual(sorted(BASELINE[t.id]));
        expect(t.version, t.id).toBe(1);
      }
    });
  });
});
