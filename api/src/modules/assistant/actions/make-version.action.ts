import { assistantActionArgsSchemas } from '@shared/assistant';
import { AssistantLlmService } from '../assistant-llm.service';
import type { AssistantActionHandler } from './registry';

/** Produces a proposal only. The client stages it through Listing when the user chooses Keep. */
export const makeVersionAction: AssistantActionHandler = async function* ({ args, context, user, signal }) {
  if (signal.aborted) return;
  const parsed = assistantActionArgsSchemas['make-version'].safeParse(args);
  if (!parsed.success || !parsed.data.kind) {
    yield { type: 'error', code: 'unavailable', message: 'Choose Open house, Sold, or Price improved to make a version.' };
    yield { type: 'done' };
    return;
  }

  const { kind, time, skip, pendingPrice } = parsed.data;
  if (kind === 'open-house' && !time && !skip) {
    yield { type: 'question', text: 'When is the open house?' };
    yield { type: 'done' };
    return;
  }

  if (kind === 'price-improved' && (!pendingPrice || pendingPrice === context.property?.amount)) {
    yield {
      type: 'text',
      text: `Update the price in Listing first. Your listing still says ${context.property?.amount ?? 'no price'}.`,
    };
    yield { type: 'done' };
    return;
  }

  const data: { kind: 'make-version'; status: string; ctaText?: string; assumed?: string; price?: string; note?: string } = {
    kind: 'make-version',
    status: kind === 'sold' ? 'SOLD' : kind === 'price-improved' ? 'PRICE IMPROVED' : `OPEN HOUSE${!skip && time ? ` · ${time}` : ''}`,
  };
  if (kind === 'open-house' && skip) data.assumed = 'The open house time was left off.';
  if (kind === 'price-improved') {
    data.price = pendingPrice;
  } else {
    try {
      // Imported at call time: AssistantService imports the action registry, which imports this action.
      const { withTimeout, MODEL_TIMEOUT_MS } = await import('../assistant.service');
      if (signal.aborted) return;
      const prompt = kind === 'sold'
        ? 'Write one short real estate call to action inviting sellers after a home has sold (for example, Thinking of selling?).'
        : 'Write one short real estate call to action inviting visitors to an open house.';
      const ctaText = await withTimeout(async child => {
        const llm = new AssistantLlmService();
        let text = '';
        for await (const chunk of llm.streamText(`${prompt} Return only the button wording. Do not add listing facts, dates, prices or contact details.`, child, user.planTier)) {
          if (child.aborted) throw new Error('CTA request aborted');
          text += chunk;
          if (text.length > 500) throw new Error('CTA reply too long');
        }
        return text.trim();
      }, MODEL_TIMEOUT_MS, signal);
      if (!ctaText) throw new Error('Empty CTA reply');
      data.ctaText = ctaText;
    } catch {
      if (signal.aborted) return;
      // No CTA replacement means the client retains the original text, including on timeout.
      data.note = 'Button wording left as it was';
    }
  }

  if (signal.aborted) return;
  yield { type: 'result', actionId: 'make-version', data };
  yield { type: 'done' };
};
