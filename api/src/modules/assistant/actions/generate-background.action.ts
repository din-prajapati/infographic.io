import { randomUUID } from 'crypto';
import { assistantActionArgsSchemas, BACKDROP_UNLISTED_ANSWERS } from '@shared/assistant';
import { listingHasFeature, matchPropertyFeatures, type PropertyFeature } from '@shared/property-features';
import type { AssistantActionHandler } from './registry';

/** US-EDIT-062 — the longest mood the generation start accepts. */
export const BACKDROP_MOOD_MAX = 200;

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The user's words as a short visual mood: listing facts repeated in them (name, address, price, agent contact),
 * links, `data:` images, emails and every number are removed, then cut to 200 characters at a word boundary.
 */
export function moodFromWords(words: string, facts: (string | null | undefined)[]): string {
  // "Generate a background: …" is the request, not the mood; alone it means no mood.
  let mood = words.replace(/^\s*(?:please\s+)?(?:generate|create|make|add)\s+(?:me\s+)?(?:an?|the|some)?\s*(?:new\s+)?(?:backgrounds?|backdrops?)\b(?:\s+(?:for|with|of|showing))?[\s:,.–-]*/i, '');
  for (const fact of facts.filter((value): value is string => typeof value === 'string' && value.trim().length > 2)
    .sort((a, b) => b.length - a.length)) {
    mood = mood.replace(new RegExp(escape(fact.trim()), 'gi'), ' ');
  }
  mood = mood
    .replace(/(?:https?:\/\/|www\.|data:)\S+/gi, ' ')
    .replace(/[^\s@]+@[^\s@]+/g, ' ')
    .replace(/[+]?[\d₹$€£]+(?:[\s,.()/-]*\d)*/g, ' ')
    .replace(/["“”`]/g, '')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[,.;\s]+|[,;\s]+$/g, '');
  if (mood.length <= BACKDROP_MOOD_MAX) return mood;
  const cut = mood.slice(0, BACKDROP_MOOD_MAX);
  const space = cut.lastIndexOf(' ');
  return (space > BACKDROP_MOOD_MAX / 2 ? cut.slice(0, space) : cut).replace(/[,;\s]+$/, '');
}

/** Three names for the three backdrops, themed by the mood. */
export function backdropNames(mood: string): [string, string, string] {
  if (/\bdiwali\b|\bdiya/i.test(mood)) return ['Diya glow', 'Rangoli warmth', 'Lantern evening'];
  if (/\bchristmas\b|\bxmas\b/i.test(mood)) return ['Winter glow', 'Pine serenity', 'Holiday sparkle'];
  if (/\bholi\b/i.test(mood)) return ['Colour burst', 'Spring powder', 'Festive bloom'];
  if (/\beid\b/i.test(mood)) return ['Crescent night', 'Lantern gold', 'Evening calm'];
  if (/\bmonsoon\b|\brain/i.test(mood)) return ['Monsoon green', 'Rain-washed', 'Misty morning'];
  return ['Warm dusk', 'Soft dawn', 'Calm horizon'];
}

/** "The pool and gym aren't in your listing. Do you still want them in the background? …" */
export function unlistedQuestion(features: readonly PropertyFeature[]): string {
  const names = features.length > 1 ? `${features.slice(0, -1).join(', ')} and ${features[features.length - 1]}` : features[0];
  const many = features.length > 1;
  return `The ${names} ${many ? "aren't" : "isn't"} in your listing. Do you still want ${many ? 'them' : 'it'} in the background? `
    + 'If you do, the image is labelled "Illustrative image".';
}

/**
 * US-EDIT-051 — prepares a backdrop; it does not generate one. The client starts `POST /infographics/generations` with
 * `backdrop: { propertyId, mood, requestId }`; that start owns the price, the 402 and the charge (US-EDIT-062/063), so
 * this action yields no `cost` event and the Assistant run itself charges nothing.
 *
 * - `mood`: the user's words with listing facts and numbers removed (never a fact, a photo URL or a `data:` image).
 * - `requestId`: one per press. It lives in the result, so a remount or a retry of this result reuses it and the server
 *   returns the first generation instead of starting (and charging) another.
 * - `acceptedFeatures`: features the Listing lacks that the agent chose to keep. The action asks first, before anything
 *   starts or is charged (owner decision 2026-12-19, ADR-007 §2a); without a yes the server leaves them out.
 * - `propertyId`: the run's owned Property (loaded server-side); absent when the design has no saved Property.
 */
export const generateBackgroundAction: AssistantActionHandler = async function* ({ args, context, signal }) {
  if (signal.aborted) return;
  const parsed = assistantActionArgsSchemas['generate-background'].safeParse(args ?? {});
  if (!parsed.success) {
    yield { type: 'error', code: 'unsupported', message: 'Please describe the backdrop you want.' };
    yield { type: 'done' };
    return;
  }
  const property = context.property;
  const words = [parsed.data.instruction, parsed.data.prompt].find(value => typeof value === 'string' && value.trim()) ?? '';
  const mood = moodFromWords(words, property ? [
    property.name, property.address, property.amount, property.agent?.name, property.agent?.phone, property.agent?.email,
  ] : []);

  const unlisted = property ? matchPropertyFeatures(mood).filter(feature => !listingHasFeature(property.features ?? [], feature)) : [];
  if (unlisted.length && !parsed.data.unlisted) {
    // `words` keeps the request for the answer; it is the agent's own text, echoed back only to them.
    yield {
      type: 'question', text: unlistedQuestion(unlisted), options: Object.values(BACKDROP_UNLISTED_ANSWERS),
      actionId: 'generate-background', args: { prompt: words },
    };
    yield { type: 'done' };
    return;
  }

  yield { type: 'step', label: 'Preparing a text-free backdrop' };
  if (signal.aborted) return;
  yield {
    type: 'result',
    actionId: 'generate-background',
    data: {
      kind: 'background',
      ...(property?.id ? { propertyId: property.id } : {}),
      mood,
      ...(unlisted.length && parsed.data.unlisted === 'include' ? { acceptedFeatures: unlisted } : {}),
      requestId: randomUUID(),
      names: backdropNames(mood),
    },
  };
  yield { type: 'done' };
};
