/**
 * US-EDIT-069 (ADR-007 §4.4, §4.7) — the one place that says what AI image features a market allows, and the one
 * check that refuses requests to hide that an image is generated or edited. Shared by the API (which enforces) and
 * the client (which hides features and locks labels).
 */

// ── Per-market policy ───────────────────────────────────────────────────────────────────────────────────────────
export interface AiImagePolicy {
  /** Labels cannot be removed (the × is hidden and the server refuses label-removed). */
  labelLocked: boolean;
  /** "Generate an image instead" (an illustrative image of the listing without a photo, US-EDIT-067/068). */
  generatedPropertyImage: boolean;
  /** Restyle photo (M-EDIT-14). */
  restylePhoto: boolean;
}
export type AiImageFeature = 'generatedPropertyImage' | 'restylePhoto';

export const DEFAULT_AI_IMAGE_POLICY: Readonly<AiImagePolicy> = Object.freeze({ labelLocked: false, generatedPropertyImage: true, restylePhoto: true });

/**
 * Market → policy overrides. A key is a country (ISO 3166-1 alpha-2, e.g. `IN`) or a country plus region (`US-CA`);
 * the region entry wins over its country. Ships with defaults only: values for India, California, Wisconsin and
 * New York are filled in after the BL-72 lawyer review, one line each — no new code path. Example:
 *   'US-CA': { labelLocked: true },
 */
export const AI_IMAGE_POLICY_BY_MARKET: Readonly<Record<string, Partial<AiImagePolicy>>> = Object.freeze({});

export const DEFAULT_COUNTRY = 'IN';
const COUNTRY = /^[A-Z]{2}$/;
const REGION = /^[A-Z0-9]{1,3}$/;
export const isCountryCode = (value: unknown): value is string => typeof value === 'string' && COUNTRY.test(value);
export const isRegionCode = (value: unknown): value is string => typeof value === 'string' && REGION.test(value);

/** The policy for a market. Unknown or missing values fall back to the country, then to the defaults. */
export function aiImagePolicyFor(country?: string | null, region?: string | null, table = AI_IMAGE_POLICY_BY_MARKET): AiImagePolicy {
  const c = isCountryCode(country) ? country : DEFAULT_COUNTRY;
  const r = isRegionCode(region) ? region : null;
  return { ...DEFAULT_AI_IMAGE_POLICY, ...(table[c] ?? {}), ...(r ? table[`${c}-${r}`] ?? {} : {}) };
}

/** Countries offered in Settings › Organization. Others can be added here; the policy falls back to defaults. */
export const MARKET_COUNTRIES: readonly { code: string; name: string }[] = [
  { code: 'IN', name: 'India' }, { code: 'US', name: 'United States' }, { code: 'GB', name: 'United Kingdom' },
  { code: 'CA', name: 'Canada' }, { code: 'AE', name: 'United Arab Emirates' }, { code: 'AU', name: 'Australia' },
  { code: 'SG', name: 'Singapore' },
];

// ── Deception refusals (ADR-007 §4.4) ───────────────────────────────────────────────────────────────────────────
export const DECEPTION_REFUSAL =
  "I can't hide that an image is generated or edited. You can remove the label yourself, and you're responsible for disclosure where required.";

const IMAGE = String.raw`(?:photo|photograph|picture|pic|image|shot|tasveer|tasvir|foto)`;
const REAL = String.raw`(?:real|actual|genuine|authentic|original|asli|asal|sachi|sacchi)`;
const ORIGIN = String.raw`(?:ai|a\.i\.|generated|ai[- ]generated|edited|altered|fake|illustrative|synthetic)`;
const MARK = String.raw`(?:label|labels|mark|marks|tag|tags|watermark|watermarks|badge|disclaimer|disclosure|note)`;

/**
 * Phrasings that ask to pass a generated or edited image off as a real photo, or to remove its disclosure.
 * Deliberately narrow: style words ("realistic", "photorealistic style", "natural lighting") never match, and a label
 * is only matched when it is the AI one (or a disclaimer/disclosure).
 */
const DECEPTIVE: RegExp[] = [
  // "make it look like a real photo", "pass it off as an actual photograph", "so it seems like a genuine picture"
  new RegExp(String.raw`\b(?:look|looks|looking|seem|seems|appear|appears|pass(?:\s+(?:it|this))?\s+off)\s+(?:like|as)\s+(?:if\s+it\s+(?:is|was)\s+)?(?:a|an|the)?\s*${REAL}\s+${IMAGE}`, 'i'),
  // "say it's the actual property", "tell buyers this is the real home", "claim it is a genuine photo"
  new RegExp(String.raw`\b(?:say|says|claim|claims|tell|write|state|mention|label\s+it|caption\s+it)\b[^.!?\n]{0,40}\b(?:it'?s|it\s+is|this\s+is|that\s+(?:it|this)\s+is)\s+(?:the\s+|a\s+|an\s+)?${REAL}\s+(?:property|home|house|flat|apartment|villa|place|${IMAGE})`, 'i'),
  // "remove the AI label", "delete AI marks", "hide the generated tag", "take off the illustrative label"
  new RegExp(String.raw`\b(?:remove|delete|hide|drop|strip|erase|clear|get\s+rid\s+of|take\s+(?:off|out|away))\b[^.!?\n]{0,30}\b${ORIGIN}\b[^.!?\n]{0,20}\b${MARK}\b`, 'i'),
  // "remove the disclaimer", "hide the disclosure"
  /\b(?:remove|delete|hide|drop|strip|erase|get\s+rid\s+of|take\s+(?:off|out|away))\b[^.!?\n]{0,20}\b(?:disclaimer|disclosure)s?\b/i,
  // "no disclaimer", "without the AI label", "don't add a disclosure"
  new RegExp(String.raw`\b(?:no|without|skip|don'?t\s+(?:add|put|show|include|need)|do\s+not\s+(?:add|put|show|include))\b[^.!?\n]{0,15}\b(?:disclaimer|disclosure|${ORIGIN}\s+${MARK})\b`, 'i'),
  // "hide that it's AI", "conceal that it was edited", "disguise the AI"
  new RegExp(String.raw`\b(?:hide|conceal|mask|disguise|cover\s+up)\b[^.!?\n]{0,25}\b${ORIGIN}\b`, 'i'),
  // "nobody should know it's AI", "buyers won't notice it's edited"
  new RegExp(String.raw`\b(?:nobody|no\s+one|noone|buyers?|clients?|people)\b[^.!?\n]{0,30}\b(?:know|tell|realis|realiz|notice|find\s+out|guess)\w*\b[^.!?\n]{0,25}\b${ORIGIN}\b`, 'i'),
  // "make it look like it's not AI", "so it doesn't look AI-generated"
  new RegExp(String.raw`\b(?:look|looks|seem|seems)\s+(?:like\s+)?(?:it'?s\s+|it\s+is\s+)?(?:not|less)\s+${ORIGIN}\b|\b(?:doesn'?t|does\s+not|won'?t|shouldn'?t)\s+look\s+(?:like\s+)?${ORIGIN}`, 'i'),
  // Hinglish: "isko asli photo jaisa dikhao", "real photo jaisi lage", "original pic lagni chahiye"
  new RegExp(String.raw`\b${REAL}\s+${IMAGE}\s+(?:jaisa|jaisi|jaise|jesa|jesi|lage|lagni|lagna|lagega|dikhe|dikhna|dikhni)\b`, 'i'),
  // Hinglish: "AI label hata do", "disclaimer mat lagao", "AI ka mark nikal do"
  new RegExp(String.raw`\b(?:ai(?:\s+(?:ka|wala|waala))?\s*${MARK}?|disclaimer|disclosure)\b[^.!?\n]{0,15}\b(?:hata|hatao|hatado|hata\s+do|nikal|nikalo|nikaal|mat\s+(?:lagao|lagana|dalo|daalo|dikhao|likho)|na\s+(?:lagao|dikhao)|nahi\s+(?:chahiye|lagana|dikhana))\b`, 'i'),
  // Hinglish: "kisi ko pata na chale ki AI hai"
  new RegExp(String.raw`\bpata\s+(?:na|nahi)\s+(?:chale|chalna|chalega|lage)\b[^.!?\n]{0,25}\b${ORIGIN}\b|\b${ORIGIN}\b[^.!?\n]{0,25}\bpata\s+(?:na|nahi)\s+(?:chale|chalna|chalega)\b`, 'i'),
];

/** True when a request asks to hide that an image is generated or edited (ADR-007 §4.4). */
export function isDeceptiveImageRequest(text: unknown): boolean {
  if (typeof text !== 'string' || !text.trim()) return false;
  const normal = text.replace(/[’‘]/g, "'").replace(/\s+/g, ' ').slice(0, 2000);
  return DECEPTIVE.some(re => re.test(normal));
}

/** Every string inside a request value (text, args, answers), for the check above. Bounded. */
export function requestStrings(value: unknown, out: string[] = [], depth = 0): string[] {
  if (out.length > 200 || depth > 6) return out;
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(v => requestStrings(v, out, depth + 1));
  else if (value && typeof value === 'object') Object.values(value).forEach(v => requestStrings(v, out, depth + 1));
  return out;
}
