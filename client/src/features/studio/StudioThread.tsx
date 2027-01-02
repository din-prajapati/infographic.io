import { useEffect, useRef } from 'react';
import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Building2, ChevronRight, CircleAlert, ExternalLink, Loader2 } from 'lucide-react';
import type { MarketId } from '@shared/locale';
import { AssistantIcon } from '@/components/editor/v3/assistant/AssistantIcon';
import { designsApi } from '@/lib/api';
import { buildV3EditorUrl } from '@/lib/v3EditorUrl';
import type { ListingCanvasDocument } from '@/lib/v3TemplateWorkflow';
import type { StudioBlock, StudioTurn } from './chats';
import type { StudioTemplate } from './kinds';
import { usePreview } from './previews';
import type { StudioChat } from './studioRun';
import { TemplatePicture } from './StudioWall';

const seconds = (ms: number) => ms < 950 ? 'under 1s' : `${Math.round(ms / 1000)}s`;

function Step({ block }: { block: Extract<StudioBlock, { type: 'step' }> }) {
  if (block.state !== 'done') return <p className="studio-step" data-state={block.state}>{block.state === 'busy' ? <Loader2 className="studio-spin" aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}{block.text}{block.state === 'failed' && <span className="sr-only">: this step failed</span>}</p>;
  return (
    <details className="studio-step-done">
      <summary className="studio-step"><ChevronRight aria-hidden="true" />{block.text}{block.ms !== undefined && <time>{seconds(block.ms)}</time>}</summary>
      <div className="studio-step-more">
        <ul>{block.details.map((line, index) => <li key={index}>{line}</li>)}</ul>
        {block.picture && <img className="studio-draft" src={block.picture} alt="The draft at this step" />}
      </div>
    </details>
  );
}

/** The design as it is now: after edits in the editor, the picture here follows. */
function DesignCard({ block, chatId }: { block: Extract<StudioBlock, { type: 'design' }>; chatId: string }) {
  const design = useQuery({ queryKey: ['studio', 'design', block.designId], queryFn: () => designsApi.getOne(block.designId), staleTime: 0, refetchOnMount: 'always', retry: (count, error) => (error as { status?: number }).status !== 404 && count < 2 });
  const canvas = design.data?.canvasData as ListingCanvasDocument | undefined;
  const { src, failed } = usePreview(canvas ? `saved:${block.designId}:${design.data!.updatedAt}` : null, () => canvas!, 720);
  if ((design.error as { status?: number } | null)?.status === 404) return <p className="studio-gone" role="status">This design was deleted.</p>;
  const picture = src ?? block.picture ?? (failed || design.isError ? design.data?.thumbnail : undefined);
  return (
    <div className="studio-result">
      <div className="studio-result-picture">{picture ? <img src={picture} alt={`Preview of ${block.name}`} /> : design.isError ? <p>The preview couldn’t be loaded.</p> : <span className="studio-skeleton" />}</div>
      <Link href={buildV3EditorUrl({ designId: block.designId, studio: chatId })} className="studio-edit">Edit this design<ExternalLink aria-hidden="true" /></Link>
    </div>
  );
}

interface Props { chat: StudioChat; market: MarketId | null; templateOf: (turn: StudioTurn) => StudioTemplate | null; onRetry: (turn: StudioTurn) => void; onSave: () => void }
export function StudioThread({ chat, market, templateOf, onRetry, onSave }: Props) {
  const end = useRef<HTMLDivElement>(null);
  const last = chat.turns.at(-1);
  const progress = `${chat.turns.length}:${last?.blocks.length}:${last?.status}`;
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'end' }); }, [progress, chat.id]);
  return (
    <section className="studio-thread" aria-label="Chat">
      <h1 className="sr-only">{chat.title}</h1>
      {chat.turns.map(turn => {
        const template = templateOf(turn);
        return (
          <article key={turn.id} className="studio-turn" aria-label={turn.text}>
            <div className="studio-ask">
              <div className="studio-ask-with">
                {template && <span className="studio-ask-thumb" title={template.name}><TemplatePicture template={template} market={market} width={160} /></span>}
                <span className="studio-chip">{turn.request.listingCover ? <img src={turn.request.listingCover} alt="" /> : <span className="studio-chip-blank"><Building2 aria-hidden="true" /></span>}<strong>{turn.request.listingName}</strong></span>
              </div>
              <p>{turn.text}</p>
            </div>
            <div className="studio-answer">
              <span className="studio-mark"><AssistantIcon /></span>
              <div className="studio-answer-body">
              {turn.blocks.map((block, index) => block.type === 'say' ? <p key={index}>{block.text}</p> : block.type === 'step' ? <Step key={index} block={block} /> : <DesignCard key={index} block={block} chatId={chat.id} />)}
              {turn.status === 'failed' && <button type="button" className="ws-btn" onClick={() => onRetry(turn)}>Try again</button>}
              </div>
            </div>
          </article>
        );
      })}
      {chat.unsaved && <p className="studio-gone" role="alert">This chat couldn’t be saved, so it won’t be here next time. Your design is safe in Designs. <button type="button" className="studio-link" onClick={onSave}>Save the chat again</button></p>}
      <p className="sr-only" role="status">{last?.status === 'running' ? 'Working on your design' : last?.status === 'done' && last.blocks.some(block => block.type === 'design') ? 'Your design is ready' : ''}</p>
      <div ref={end} className="studio-thread-end" />
    </section>
  );
}
