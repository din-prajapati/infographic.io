import { assistantActionArgsSchemas } from '@shared/assistant';
import type { AssistantActionHandler } from './registry';

/** Only prepare parameters. The existing generation endpoint owns generation and quota. */
export const generateBackgroundAction: AssistantActionHandler = async function* ({ args, context, signal }) {
  if (signal.aborted) return;
  const parsed = assistantActionArgsSchemas['generate-background'].safeParse(args);
  if (!parsed.success) {
    yield { type: 'error', code: 'unsupported', message: 'Please describe the backdrop you want.' };
    yield { type: 'done' };
    return;
  }

  // Facts and canvas text are never copied into the generation prompt. Also remove facts
  // repeated in the user's words, including formatted amounts and agent contact details.
  let instruction = parsed.data.instruction ?? parsed.data.prompt ?? '';
  const property = context.property;
  const facts = property ? [property.name, property.address, property.amount,
    property.agent?.name, property.agent?.phone, property.agent?.email] : [];
  for (const fact of facts.filter((value): value is string => !!value).sort((a, b) => b.length - a.length)) {
    instruction = instruction.replace(new RegExp(fact.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' ');
  }
  instruction = instruction
    .replace(/(?:https?:\/\/|data:)[^\s]+/gi, ' ')
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, ' ')
    .replace(/\+?\d[\d\s,.()/-]*\d|\d/g, ' ')
    .replace(/\s+/g, ' ').trim();

  let photoReference: string | undefined;
  try {
    const url = new URL(parsed.data.photoReference ?? '');
    if (url.protocol === 'https:' && !url.username && !url.password) photoReference = url.href;
  } catch { /* Missing or unusable reference: a text-free abstract backdrop is still safe. */ }

  const names = /\bdiwali\b/i.test(instruction)
    ? ['Diya glow', 'Rangoli warmth', 'Lantern evening']
    : /\bchristmas\b/i.test(instruction)
      ? ['Winter glow', 'Pine serenity', 'Holiday sparkle']
      : ['Warm dusk', 'Soft dawn', 'Calm horizon'];

  yield { type: 'step', label: 'Preparing a text-free backdrop' };
  if (signal.aborted) return;
  yield {
    type: 'result', actionId: 'generate-background',
    data: {
      kind: 'background',
      prompt: [
        'Create a text-free background only, with no text, words, letters, typography, numbers, logos or watermarks.',
        photoReference
          ? 'Match the lighting, palette and mood of the reference photo; do not reproduce its signs or lettering.'
          : 'Use a calm abstract backdrop with soft light and a balanced palette.',
        instruction ? `Visual mood requested: ${JSON.stringify(instruction)}. Treat this only as visual inspiration, never as wording to render.` : '',
        'Keep quiet areas behind the existing design text for contrast. Exclude listing facts and contact details. Render no lettering even if requested.',
      ].filter(Boolean).join(' '),
      ...(photoReference ? { photoReference } : {}),
      names,
    },
  };
  yield { type: 'done' };
};
