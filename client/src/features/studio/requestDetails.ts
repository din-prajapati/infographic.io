/** US-EDIT-091 — what Studio reads from the typed request. Fixed rules, no AI; anything else belongs to the editor. */
export interface OpenHouse { day?: string; time?: string }
export type DesignLabel = 'SOLD' | 'RENTED' | 'JUST LISTED';
export interface RequestDetails { openHouse: OpenHouse | null; label: DesignLabel | null }

const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
const WEEKDAY = /\b(sun|mon|tue|tues|wed|wednes|thu|thur|thurs|fri|sat|satur)(?:day)?\b/i;
const TIME = '(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?';
const RANGE = new RegExp(`\\b${TIME}\\s*(?:to|till|until|-|–|—)\\s*${TIME}(?![\\d])`, 'i');
const SINGLE = /\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/i;

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The request without the listing's own name, so a name never reads as an instruction. */
export const withoutName = (text: string, name: string | undefined) =>
  name?.trim() ? text.replace(new RegExp(escape(name.trim()), 'gi'), ' ') : text;

const dated = (date: Date) => `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;

function readDay(text: string, today: Date): string | undefined {
  // "Tomorrow" goes out of date on a flyer, so it is written as the date it means.
  const relative = /\b(today|tonight|tomorrow)\b/i.exec(text);
  if (relative) return dated(new Date(today.getFullYear(), today.getMonth(), today.getDate() + (/tomorrow/i.test(relative[1]) ? 1 : 0)));
  const weekday = WEEKDAY.exec(text);
  const dayName = weekday ? DAYS.find(day => day.startsWith(weekday[1].slice(0, 3).toUpperCase())) : undefined;
  const date = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b`, 'i').exec(text);
  const reversed = date ? null : new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i').exec(text);
  const number = Number(date?.[1] ?? reversed?.[2]);
  const month = (date?.[2] ?? reversed?.[1])?.slice(0, 3).toUpperCase();
  const calendar = month && number >= 1 && number <= 31 ? `${number} ${month}` : undefined;
  return [dayName, calendar].filter(Boolean).join(' ') || undefined;
}

const clock = (hour: string, minute?: string) => `${Number(hour)}${minute && minute !== '00' ? `:${minute}` : ''}`;
const half = (value?: string) => value ? value.replace(/\./g, '').toUpperCase() : '';
const valid = (hour: string, minute?: string) => Number(hour) >= 1 && Number(hour) <= 12 && Number(minute ?? 0) < 60;

function readTime(text: string): string | undefined {
  const range = RANGE.exec(text);
  if (range) {
    const [, h1, m1, p1, h2, m2, p2] = range;
    // "4 to 6 PM" is a time; "3 to 4 bedrooms" is not.
    if ((p1 || p2) && valid(h1, m1) && valid(h2, m2)) {
      const end = half(p2) || half(p1);
      const start = half(p1) && half(p1) !== end ? ` ${half(p1)}` : '';
      return `${clock(h1, m1)}${start} – ${clock(h2, m2)} ${end}`;
    }
  }
  const single = SINGLE.exec(text);
  return single && valid(single[1], single[2]) ? `${clock(single[1], single[2])} ${half(single[3])}` : undefined;
}

export function readRequest(rawText: string, listingName?: string, today = new Date()): RequestDetails {
  const text = withoutName(rawText, listingName);
  const day = readDay(text, today);
  const time = readTime(text);
  const label: DesignLabel | null = /\bsold\b/i.test(text) ? 'SOLD' : /\brented\b/i.test(text) ? 'RENTED' : /\b(just|newly)[\s-]+listed\b/i.test(text) ? 'JUST LISTED' : null;
  return { openHouse: day || time ? { ...(day ? { day } : {}), ...(time ? { time } : {}) } : null, label };
}

/** The saved listing the text names, when it is not the one already attached. The longest name wins. */
export function namedListing<T extends { id: string; name: string }>(text: string, listings: T[], currentId: string | undefined): T | null {
  const named = listings
    .filter(item => item.name.trim().length >= 4 && new RegExp(`(^|[^\\p{L}\\p{N}])${escape(item.name.trim())}($|[^\\p{L}\\p{N}])`, 'iu').test(text))
    .sort((a, b) => b.name.trim().length - a.name.trim().length);
  // The attached listing is named too: keep it, whatever else the text contains.
  if (!named.length || named.some(item => item.id === currentId && item.name.trim().length === named[0].name.trim().length)) return null;
  return named[0].id === currentId ? null : named[0];
}
