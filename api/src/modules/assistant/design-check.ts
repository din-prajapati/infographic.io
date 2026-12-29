import {
  DESIGN_CHECK_FACT_LABELS, DESIGN_CHECK_MAX_PROBLEMS,
  type AssistantActionArgs, type DesignCheckCode, type DesignCheckFact, type DesignCheckFix, type DesignCheckGroup,
  type DesignCheckProblem, type DesignCheckResultData,
} from '@shared/assistant';
import { formatListingPrice, parseListingPrice, type ListingRecord } from '@shared/listingWorkflow';
import type { AssistantPropertyFacts } from './actions/registry';

/**
 * US-EDIT-080 — the deterministic part of "Check before you send". Everything here is code: which listing facts the
 * design shows and whether they match the saved listing, what is left as a placeholder, and which layout problems the
 * browser measured. The model only rewords `title` and `text` (check-design.action.ts). Pure: no I/O, no logging.
 */
export type CheckArgs = AssistantActionArgs<'check-design'>;
type CheckElement = CheckArgs['elements'][number];

export interface DesignCheck {
  matched: DesignCheckFact[];
  /** Every problem found, in order, before the list is cut. */
  all: DesignCheckProblem[];
  /** The element name each problem is about, by problem number (for the wording prompt; never shown as is). */
  names: Map<number, string>;
  looked: DesignCheckResultData['looked'];
}

const GROUP_ORDER: Record<DesignCheckGroup, number> = { fact: 0, placeholder: 1, layout: 2 };

const PRICE_SLOTS = new Set(['property.price', 'property.amount']);
const ADDRESS_SLOTS = new Set(['property.location', 'property.address']);
const PHONE_SLOTS = new Set(['agent.phone']);
const RERA_SLOTS = new Set(['agent.rera', 'agent.license']);

/** Currency amounts and Indian-unit amounts ("₹1.2 Cr", "Rs 85,00,000", "1.2 crore", "$950,000"). */
const PRICE_CANDIDATE = /(?:₹|Rs\.?|INR|US\$|CA\$|C\$|USD|GBP|CAD|AED|EUR|\$|£|€)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:crores?|cr|lakhs?|lacs?|million|m|k)\b)?|\b\d[\d,]*(?:\.\d+)?\s?(?:crores?|cr|lakhs?|lacs?)\b/gi;
const PHONE_CANDIDATE = /(?<![A-Za-z0-9])\+?\d[\d\s().-]{8,}\d(?![A-Za-z0-9])/g;
const RERA_CANDIDATE = /\bRERA\b[^A-Za-z0-9]{0,6}((?:No\.?|Number|Reg\.?)?\s*[:#-]?\s*[A-Z0-9][A-Z0-9/ -]{4,40}[A-Z0-9])/gi;
const PLACEHOLDER_TEXT = [
  /\[[^\]\n]{1,60}\]/,
  /\breplace (?:with|this)\b/i,
  /\byour [a-z' ]{1,30} here\b/i,
  /\blorem ipsum\b/i,
  /\b(?:add|insert|enter) (?:your|the) [a-z ]{1,30}\b/i,
  // US-EDIT-084: the editor's own new-text words.
  /\b(?:double[- ]?click|click|tap) to edit\b/i,
  /\badd an? (?:heading|subheading|title|text|body text)\b/i,
];
/** US-EDIT-084: a bedroom count ("3 & 4 BHK", "4 BHK", "2-bed", "4 bedrooms"); group 1 holds the numbers. */
const BEDS_CANDIDATE = /\b(\d{1,2}(?:\s*(?:&|and|,|\/|or|to|-)\s*\d{1,2})*)\s*-?\s*(?:BHK|RK|bed(?:room)?s?|br)\b/gi;
const BEDS_SLOTS = new Set(['property.beds', 'property.specs', 'property.facts']);
/** What an empty linked text is called in the panel. */
const SLOT_NAMES: Record<string, string> = { 'property.headline': 'The headline', 'property.name': 'The property name', 'property.description': 'The description', 'property.location': 'The address', 'property.address': 'The address', 'property.price': 'The price', 'agent.name': "The agent's name", 'agent.phone': 'The phone', 'agent.rera': 'The RERA number', 'brand.tagline': 'The tagline' };

const digitsOf = (value: string) => value.replace(/\D/g, '');
const compact = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '');
const words = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const snippet = (value: string, max = 60) => {
  const one = value.replace(/\s+/g, ' ').trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
};

function listingPrice(property: AssistantPropertyFacts): string {
  if (property.amount === null || property.amount === '') return '';
  const record = {
    amount: property.amount, currency: property.currency || 'INR', country: property.country ?? '',
    transaction: property.transaction === 'rent' ? 'rent' : 'sale', rentalPeriod: property.rentalPeriod || 'month',
  } as unknown as ListingRecord['property'];
  return formatListingPrice(record);
}

/** Two amounts are the same price when they differ by less than half a percent (the design rounds "1.23 Cr"). */
function samePrice(found: string, property: AssistantPropertyFacts): boolean | null {
  const parsed = parseListingPrice(found.replace(/\s+/g, ' ').trim(), property.country || undefined);
  const listed = Number(property.amount);
  if (!parsed || !Number.isFinite(listed) || listed <= 0) return null;
  if (property.currency && parsed.currency !== property.currency) return false;
  return Math.abs(Number(parsed.amount) - listed) / listed < 0.005;
}

interface FactHit { fact: DesignCheckFact; element: CheckElement; found: string; ok: boolean; linked: boolean }

function factHits(element: CheckElement, property: AssistantPropertyFacts): FactHit[] {
  const text = element.text ?? '';
  if (!text.trim()) return [];
  const slot = element.slot ?? '';
  const hits: FactHit[] = [];

  // Price: linked text is compared whole; any other text only where it shows an amount.
  if (property.amount) {
    const candidates = text.match(PRICE_CANDIDATE) ?? [];
    for (const found of candidates) {
      const same = samePrice(found, property);
      if (same !== null) hits.push({ fact: 'price', element, found: found.trim(), ok: same, linked: PRICE_SLOTS.has(slot) });
    }
  }

  const phone = digitsOf(property.agent?.phone ?? '');
  if (phone.length >= 10 && !RERA_SLOTS.has(slot)) {
    for (const match of text.matchAll(PHONE_CANDIDATE)) {
      // A long registration number after "RERA" is not a phone number.
      if (/\bRERA\b[^A-Za-z0-9]{0,6}(?:(?:No|Number|Reg)\.?)?[^A-Za-z0-9]{0,3}$/i.test(text.slice(0, match.index))) continue;
      const found = match[0];
      const digits = digitsOf(found);
      if (digits.length < 10 || digits.length > 15) continue;
      hits.push({ fact: 'phone', element, found: found.trim(), ok: digits.slice(-10) === phone.slice(-10), linked: PHONE_SLOTS.has(slot) });
    }
  }

  const licence = compact(property.agent?.license ?? '');
  if (licence) {
    if (RERA_SLOTS.has(slot)) {
      const shown = compact(text.replace(/\bRERA\b|\b(?:No|Number|Reg)\b\.?/gi, ''));
      hits.push({ fact: 'rera', element, found: snippet(text, 40), ok: shown.includes(licence), linked: true });
    } else {
      for (const match of text.matchAll(RERA_CANDIDATE)) {
        const shown = compact(match[1].replace(/^(?:No\.?|Number|Reg\.?)/i, ''));
        hits.push({ fact: 'rera', element, found: snippet(match[1].trim(), 40), ok: shown.includes(licence) || licence.includes(shown), linked: false });
      }
    }
  }

  // Bedrooms: every count the text states must be the listing's.
  const beds = property.beds.trim();
  if (/^\d{1,2}$/.test(beds)) {
    for (const match of text.matchAll(BEDS_CANDIDATE)) {
      const counts = match[1].match(/\d{1,2}/g) ?? [];
      hits.push({ fact: 'beds', element, found: snippet(match[0].trim(), 40), ok: counts.every(count => Number(count) === Number(beds)), linked: BEDS_SLOTS.has(slot) });
    }
  }

  // An address is too free-form to find in other text: only linked address text is compared.
  if (ADDRESS_SLOTS.has(slot) && property.address.trim()) {
    const shown = words(text);
    const listed = words(property.address);
    hits.push({ fact: 'address', element, found: snippet(text, 60), ok: !!shown && (listed.includes(shown) || shown.includes(listed)), linked: true });
  }
  return hits;
}

const listingValueOf = (fact: DesignCheckFact, property: AssistantPropertyFacts): string =>
  fact === 'price' ? listingPrice(property)
    : fact === 'phone' ? property.agent?.phone ?? ''
      : fact === 'rera' ? property.agent?.license ?? ''
        : fact === 'beds' ? bedsValue(property)
          : property.address;
/** How the listing's bedroom count is written: "3 BHK" in India, "3-bed" elsewhere. */
function bedsValue(property: AssistantPropertyFacts): string {
  const beds = property.beds.trim();
  return !beds ? '' : (property.country ?? 'IN') === 'IN' ? `${beds} BHK` : `${beds}-bed`;
}

const nameOf = (element: CheckElement | undefined, fallback: string) => {
  const name = element?.name?.trim();
  return name ? snippet(name, 40) : fallback;
};
const imageFix = (slot: string | undefined): DesignCheckFix =>
  slot?.startsWith('agent.') ? 'open-agent' : slot?.startsWith('brand.') ? 'open-brand' : 'open-uploads';
const textPlaceholderFix = (slot: string | undefined): DesignCheckFix =>
  slot?.startsWith('agent.') ? 'open-agent' : slot?.startsWith('brand.') ? 'open-brand' : slot?.startsWith('property.') ? 'open-listing' : 'show';

/** The fixed wording for a problem: used when the model is not called, fails, or writes something unusable. */
export function fixedWording(problem: Omit<DesignCheckProblem, 'title' | 'text' | 'n'>, name: string): { title: string; text: string } {
  switch (problem.code) {
    case 'wrong-fact': {
      if (problem.fact === 'beds') {
        return { title: "The bedroom count doesn't match your listing", text: `The design says ${problem.found ?? ''}, but your listing is a ${problem.listingValue ?? ''}.` };
      }
      const label = DESIGN_CHECK_FACT_LABELS[problem.fact ?? 'price'];
      const title = `The ${label.charAt(0).toLowerCase() + label.slice(1)} doesn't match your listing`;
      return { title, text: `The design shows "${problem.found ?? ''}", but your listing has ${problem.listingValue ?? ''}.` };
    }
    case 'listing-updates':
      return { title: "Listing updates aren't applied yet", text: 'Some linked text still shows older listing details. Apply them so the design matches your listing.' };
    case 'placeholder-text':
      if (!problem.found) return { title: `${name} is empty`, text: 'Nothing is filled in, so this box would go out blank.' };
      return { title: `${name} is still a placeholder`, text: `"${problem.found ?? ''}" would go out as it is.` };
    case 'empty-image':
      return { title: `${name} has no image`, text: 'An empty frame would go out as it is.' };
    case 'sample-photo':
      return { title: `${name} is a sample photo`, text: 'Replace it with a photo of your property before you send it.' };
    case 'overflow':
      return { title: `${name} runs out of its box`, text: 'Part of the text is cut off or spills over its frame.' };
    case 'small-price':
      return { title: 'The price is hard to find', text: 'It is much smaller than the headline, and buyers look for the price first.' };
  }
}

function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

export function checkDesign(args: CheckArgs, property: AssistantPropertyFacts | undefined): DesignCheck {
  const elements = args.elements;
  const byId = new Map(elements.map(element => [element.id, element]));
  type Draft = Omit<DesignCheckProblem, 'n' | 'title' | 'text'> & { name: string };
  const drafts: Draft[] = [];
  const seen = new Set<string>();
  const add = (draft: Draft) => {
    const key = `${draft.code}:${draft.elementId ?? ''}:${draft.fact ?? ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    drafts.push(draft);
  };

  // 1. Listing facts.
  const matched: DesignCheckFact[] = [];
  if (property) {
    const hits = elements.flatMap(element => factHits(element, property));
    const wrong = new Set(hits.filter(hit => !hit.ok).map(hit => hit.fact));
    for (const fact of ['price', 'rera', 'address', 'phone', 'beds'] as const) {
      if (hits.some(hit => hit.fact === fact) && !wrong.has(fact)) matched.push(fact);
    }
    for (const hit of hits.filter(item => !item.ok)) {
      add({
        code: 'wrong-fact', group: 'fact', elementId: hit.element.id, fact: hit.fact,
        listingValue: listingValueOf(hit.fact, property), found: hit.found,
        // Linked text follows Listing: check Listing. Typed text gets the listing's value put in.
        fix: hit.linked ? 'open-listing' : 'use-listing-value',
        name: nameOf(hit.element, 'Text'),
      });
    }
  }
  if (args.layout.some(item => item.code === 'pending' || item.code === 'stale')) {
    add({ code: 'listing-updates', group: 'fact', fix: 'apply-listing', name: 'Listing' });
  }

  // 2. Placeholders.
  const placeholderIds = new Set<string>();
  for (const element of elements) {
    const text = element.text ?? '';
    // US-EDIT-084: linked text that is still empty would go out blank (the editor draws "Double click to edit").
    if (element.type === 'text' && element.slot && !text.trim()) {
      placeholderIds.add(element.id);
      add({ code: 'placeholder-text', group: 'placeholder', elementId: element.id, found: '', fix: textPlaceholderFix(element.slot), name: SLOT_NAMES[element.slot] ?? nameOf(element, 'A text') });
      continue;
    }
    const match = PLACEHOLDER_TEXT.map(re => re.exec(text)).find(Boolean);
    if (!match) continue;
    placeholderIds.add(element.id);
    add({ code: 'placeholder-text', group: 'placeholder', elementId: element.id, found: snippet(match[0], 40), fix: textPlaceholderFix(element.slot), name: nameOf(element, 'Text') });
  }
  for (const item of args.layout) {
    if (item.code !== 'empty-image' && item.code !== 'sample-photo') continue;
    const element = item.elementId ? byId.get(item.elementId) : undefined;
    add({ code: item.code, group: 'placeholder', ...(item.elementId ? { elementId: item.elementId } : {}), fix: imageFix(element?.slot), name: nameOf(element, item.code === 'sample-photo' ? 'A photo' : 'An image frame') });
  }

  // 3. Layout the browser measured.
  for (const item of args.layout) {
    if (item.code !== 'overflow' && item.code !== 'small-price') continue;
    if (item.code === 'overflow' && item.elementId && placeholderIds.has(item.elementId)) continue;
    const element = item.elementId ? byId.get(item.elementId) : undefined;
    const fix: DesignCheckFix = item.code === 'small-price' ? 'price-stand-out' : element?.slot === 'property.headline' ? 'shorter-headline' : 'fit-to-box';
    add({ code: item.code, group: 'layout', ...(item.elementId ? { elementId: item.elementId } : {}), fix, name: nameOf(element, item.code === 'overflow' ? 'Some text' : 'The price') });
  }

  const names = new Map<number, string>();
  const ordered = drafts
    .map((draft, index) => ({ draft, index }))
    .sort((a, b) => GROUP_ORDER[a.draft.group] - GROUP_ORDER[b.draft.group]
      || Number(b.draft.code === 'wrong-fact') - Number(a.draft.code === 'wrong-fact') || a.index - b.index)
    .map(({ draft }, index) => {
      const { name, ...problem } = draft;
      names.set(index + 1, name);
      return { n: index + 1, ...problem, ...fixedWording(problem, name) } as DesignCheckProblem;
    });

  return { matched, all: ordered, names, looked: lookedAt(args, property) };
}

function lookedAt(args: CheckArgs, property: AssistantPropertyFacts | undefined): DesignCheck['looked'] {
  const listing = property
    ? ['Listing: ' + (property.name || 'Untitled listing'),
      property.beds ? `${property.beds} BHK` : '', property.baths ? `${property.baths} bath` : '', property.area,
      listingPrice(property), property.transaction === 'rent' ? 'for rent' : property.transaction ? 'for sale' : '']
      .filter(Boolean).join(' · ')
    : 'Listing: none applied, so the facts were not checked';
  const size = args.canvasWidth && args.canvasHeight ? ` · ${args.canvasWidth} × ${args.canvasHeight}` : '';
  const counts = new Map<string, number>();
  for (const item of args.layout) counts.set(item.code, (counts.get(item.code) ?? 0) + 1);
  const named: [string, string][] = [['overflow', 'overflow'], ['empty-image', 'empty image'], ['sample-photo', 'sample photo'], ['small-price', 'small price'], ['stale', 'out-of-date field'], ['pending', 'unapplied update']];
  const parts = named.filter(([code]) => counts.get(code)).map(([code, label]) => plural(counts.get(code)!, label));
  const images = args.elements.filter(element => element.type === 'image').length;
  return {
    listing,
    design: `Design: ${plural(args.elements.length, 'element')}${size}`,
    checks: `Export checks: ${parts.length ? parts.join(', ') : 'nothing flagged'}`,
    ...(images === 0 ? { notUsed: 'Not used: photos (none on the design)' } : {}),
  };
}

/** Cuts the list to the panel's limit; numbers stay 1..N. */
export function topProblems(all: DesignCheckProblem[]): DesignCheckProblem[] {
  return all.slice(0, DESIGN_CHECK_MAX_PROBLEMS);
}

export const CHECK_FACT_ORDER: readonly DesignCheckFact[] = ['price', 'rera', 'address', 'phone', 'beds'];
export type { DesignCheckCode };
