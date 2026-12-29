import { errorLogFields } from '../../../common/utils/log-privacy';
import { Logger } from '@nestjs/common';
import { assistantActionArgsSchemas } from '@shared/assistant';
import { formatListingPrice } from '@shared/listingWorkflow';
import { AssistantLlmService } from '../assistant-llm.service';
import type { AssistantActionHandler } from './registry';

const logger = new Logger('MakeVersionAction');
const LABEL_KINDS = { 'open house': 'open-house', sold: 'sold', 'price improved': 'price-improved', 'just listed': 'just-listed' } as const;
const MAX_TIME = 22;
const MAX_CTA = 40;

/** Produces a proposal only. The client stages it through Listing when the user chooses Keep. */
export const makeVersionAction: AssistantActionHandler = async function* ({ args, context, user, signal }) {
  if (signal.aborted) return;
  const parsed = assistantActionArgsSchemas['make-version'].safeParse(args);
  const labelKind = parsed.success && !parsed.data.kind && parsed.data.instruction
    ? LABEL_KINDS[parsed.data.instruction.trim().toLowerCase() as keyof typeof LABEL_KINDS] : undefined;
  const kind = parsed.success ? parsed.data.kind ?? labelKind : undefined;
  if (!parsed.success || !kind) {
    yield { type: 'error', code: 'unavailable', message: 'Choose Just listed, Open house, Sold, or Price improved to make a version.' };
    yield { type: 'done' };
    return;
  }

  const { time: rawTime, skip, pendingPrice } = parsed.data;
  const time = rawTime?.trim() || undefined;
  if (kind === 'open-house' && !time && !skip) {
    yield { type: 'question', text: 'When is the open house?' };
    yield { type: 'done' };
    return;
  }

  if (kind === 'price-improved' && !pendingPrice) {
    // The client decides eligibility (pending vs applied price); without one it gets a notice to act on.
    const current = (context.property && formatListingPrice({ ...context.property } as unknown as Parameters<typeof formatListingPrice>[0])) || 'no price';
    yield {
      type: 'result',
      actionId: 'make-version',
      data: { kind: 'make-version-notice', message: `Update the price in Listing first. Your listing still says ${current}.`, action: 'open-listing' },
    };
    yield { type: 'done' };
    return;
  }

  const data: { kind: 'make-version'; status: string; ctaText?: string; assumed?: string; price?: string; note?: string } = {
    kind: 'make-version',
    status: kind === 'sold' ? 'SOLD' : kind === 'price-improved' ? 'PRICE IMPROVED' : kind === 'just-listed' ? 'JUST LISTED' : 'OPEN HOUSE',
  };
  if (kind === 'open-house' && !skip && time) {
    // Statuses must fit one line on the narrowest template (35 characters).
    const shown = time.length > MAX_TIME ? `${time.slice(0, MAX_TIME - 1).trimEnd()}…` : time;
    data.status = `OPEN HOUSE · ${shown}`;
    if (shown !== time) data.assumed = 'The open house time was shortened to fit.';
  }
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
        : kind === 'just-listed'
          ? 'Write one short real estate call to action inviting buyers to book a viewing of a newly listed home.'
          : 'Write one short real estate call to action inviting visitors to an open house.';
      const ctaText = await withTimeout(async child => {
        const llm = new AssistantLlmService();
        let text = '';
        for await (const chunk of llm.streamText(`${prompt} Return only the button wording. Do not add listing facts, dates, prices or contact details.`, child, user.planTier)) {
          if (child.aborted) throw new Error('CTA request aborted');
          text += chunk;
          if (text.length > 500) throw new Error('CTA reply too long');
        }
        return text.trim().replace(/^["'“‘]+|["'”’]+$/g, '').trim();
      }, MODEL_TIMEOUT_MS, signal);
      if (!ctaText) throw new Error('Empty CTA reply');
      data.ctaText = ctaText.length > MAX_CTA ? `${ctaText.slice(0, MAX_CTA - 1).trimEnd()}…` : ctaText;
    } catch (error) {
      if (signal.aborted) return;
      // Reason code only: an error message could echo listing text.
      logger.warn(`make-version CTA failed: ${error instanceof Error && error.name === 'ModelTimeoutError' ? 'timeout' : 'model_error'}`, errorLogFields(error));
      // No CTA replacement means the client retains the original text, including on timeout.
      data.note = 'Button wording left as it was';
    }
  }

  if (signal.aborted) return;
  yield { type: 'result', actionId: 'make-version', data };
  yield { type: 'done' };
};
