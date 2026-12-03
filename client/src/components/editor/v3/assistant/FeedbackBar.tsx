import React, { useState } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { ASSISTANT_FEEDBACK_REASONS, ASSISTANT_FEEDBACK_REASON_LABELS, type AssistantFeedbackReason } from '@shared/assistant';
import { assistantApi } from '../../../../lib/assistantApi';

type Rating = 'up' | 'down';
/** Votes survive the message remounting (scrolling, History switch) within this page session. */
const votes = new Map<string, { rating: Rating; reason?: AssistantFeedbackReason }>();

/** M-EDIT-10 — thumbs up / down on one recorded run. A thumbs down offers fixed reasons, never free text. */
export function FeedbackBar({ runId }: { runId: string }) {
  const [vote, setVote] = useState(() => votes.get(runId));
  const [failed, setFailed] = useState(false);
  const send = async (rating: Rating, reason?: AssistantFeedbackReason) => {
    const previous = vote;
    const next = { rating, ...(reason ? { reason } : {}) };
    setVote(next); setFailed(false); votes.set(runId, next);
    try {
      await assistantApi.feedback({ runId, rating, ...(reason ? { reason } : {}) });
    } catch {
      setVote(previous); setFailed(true);
      if (previous) votes.set(runId, previous); else votes.delete(runId);
    }
  };
  return <div className="v3-assistant-feedback">
    <div className="v3-assistant-feedback-row" role="group" aria-label="Rate this reply">
      <button type="button" aria-label="Good reply" title="Good reply" aria-pressed={vote?.rating === 'up'} onClick={() => void send('up')}><ThumbsUp aria-hidden="true" /></button>
      <button type="button" aria-label="Bad reply" title="Bad reply" aria-pressed={vote?.rating === 'down'} onClick={() => void send('down', vote?.rating === 'down' ? vote.reason : undefined)}><ThumbsDown aria-hidden="true" /></button>
    </div>
    {vote?.rating === 'down' && <div className="v3-assistant-feedback-reasons" role="group" aria-label="What went wrong?">
      {ASSISTANT_FEEDBACK_REASONS.map(reason => <button type="button" key={reason} aria-pressed={vote.reason === reason}
        onClick={() => void send('down', reason)}>{ASSISTANT_FEEDBACK_REASON_LABELS[reason]}</button>)}
    </div>}
    <p className="v3-assistant-feedback-status" aria-live="polite">{failed ? "Couldn't send that. Try again." : vote?.reason || vote?.rating === 'up' ? 'Thanks for the feedback' : ''}</p>
  </div>;
}
