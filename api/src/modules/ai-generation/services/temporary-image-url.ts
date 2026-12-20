/** US-EDIT-073 AC6 — links to generated images on the provider's own host, which stop working after about a day. */
const PROVIDER_HOST = /(^|\.)ideogram\.ai$/i;

export interface SavedImage {
  /** The provider's temporary link. */
  from: string;
  /** Our permanent one. */
  to: string;
}

export function isTemporaryImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && PROVIDER_HOST.test(parsed.hostname);
  } catch {
    return false;
  }
}

/** Whether `value` (any JSON) uses one of the links; without `saved`, whether it may hold any provider link. */
export function hasTemporaryImage(value: unknown, saved?: readonly SavedImage[]): boolean {
  const text = JSON.stringify(value) ?? '';
  return saved ? saved.some(({ from }) => text.includes(JSON.stringify(from))) : /https:\/\/(?:[\w-]+\.)*ideogram\.ai\//i.test(text);
}

/** The same JSON with each temporary link replaced. Only whole strings are replaced, never part of a text. */
export function swapImageUrls<T>(value: T, saved: readonly SavedImage[]): T {
  if (typeof value === 'string') return (saved.find(({ from }) => from === value)?.to ?? value) as T;
  if (Array.isArray(value)) return value.map((item) => swapImageUrls(item, saved)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, swapImageUrls(item, saved)])) as T;
  }
  return value;
}
