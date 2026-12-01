import { describe, it, expect } from 'vitest';
import { PREMIUM_CANVAS_TEMPLATES } from '../../scripts/data/premium-templates.data';
import { createEmptyListing } from '../../../shared/listingWorkflow';
import { applyListingSnapshot, createListingSnapshot } from '../../../client/src/lib/v3ListingWorkflow';
import type { CanvasElement } from '../../../client/src/lib/canvasTypes';

// US-EDIT-052 (BL-58) contract
// AC1/TC-01: every listing template has exactly one `property.intent` and one
//   `property.status` element, fully inside the artboard.
// AC4/TC-02: bound-slot counts equal the frozen pre-change baseline plus exactly
//   those two slots per listing template; the market report is unchanged.
// AC1/TC-03: the two new text boxes do not intersect any other text box.

const MARKET_REPORT_ID = 'premium-market-report';
const NEW_SLOTS = ['property.intent', 'property.status'] as const;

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
};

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
            expect(applied.elements.find(e => e.slot === 'property.status')?.content).toBe(status);
          });
        }
      }
    }
  });

  // TC-05 / AC5 (orchestrator-added 2026-12-01): before any listing is applied the new elements
  // print no placeholder — status is empty, intent is FOR SALE, no [bracketed] text.
  it('default contents: status empty, intent FOR SALE, no bracket placeholders', () => {
    for (const t of listingTemplates) {
      const els = t.canvasData.elements as unknown as { slot?: string; content?: string }[];
      expect(els.find((e) => e.slot === 'property.status')?.content, t.id).toBe('');
      expect(els.find((e) => e.slot === 'property.intent')?.content, t.id).toBe('FOR SALE');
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
      for (const slot of NEW_SLOTS) {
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
        if (t.id !== MARKET_REPORT_ID) for (const s of NEW_SLOTS) expected[s] = 1;
        expect(sorted(slotCounts(t.canvasData.elements as El[]))).toEqual(sorted(expected));
      });
    }
  });

  describe('TC-EDIT-052-03 no overlap with other text boxes', () => {
    for (const t of listingTemplates) {
      it(`${t.id}: new text boxes do not intersect other text elements`, () => {
        const texts = (t.canvasData.elements as El[]).filter((e) => e.type === 'text');
        const added = texts.filter((e) => NEW_SLOTS.includes(e.slot));
        expect(added).toHaveLength(2); // guards against vacuous pass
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
