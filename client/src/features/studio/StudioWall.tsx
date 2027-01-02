import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { MarketId } from '@shared/locale';
import { sortForKind, type StudioKindId, type StudioTemplate } from './kinds';
import { templatePreview, usePreview } from './previews';
import { useWallPan } from './useWallPan';
import { planWall } from './wallLayout';

export function TemplatePicture({ template, market, width }: { template: StudioTemplate; market: MarketId | null; width: number }) {
  const picture = useMemo(() => template.canvasData ? templatePreview(template, market) : null, [template, market]);
  const { src, failed } = usePreview(picture && `${picture.key}:${width}`, picture?.build ?? (() => { throw new Error('No layout'); }), width);
  const shown = src ?? (failed || !picture ? template.thumbnail : null);
  return shown ? <img src={shown} alt="" draggable={false} /> : <span className="studio-skeleton" />;
}

interface Props {
  templates: StudioTemplate[]; market: MarketId | null; kind: StudioKindId | null; selectedId: string | undefined;
  loading: boolean; failed: boolean; onRetry: () => void; onPick: (template: StudioTemplate) => void; onClose: () => void;
}
/**
 * US-EDIT-090 — the template wall: matching templates first, on a surface that moves in every direction and never ends.
 * Each template is one button; the repeats that fill the surface are hidden from assistive tech.
 */
export function StudioWall(props: Props) {
  const { templates, kind, loading, failed, onRetry, onClose } = props;
  return (
    <section className="studio-wall" aria-label="Templates">
      {/* Another kind of design deals the wall afresh, with its matches in view. */}
      {templates.length > 0 && <Surface key={kind ?? 'all'} {...props} />}
      <button type="button" className="studio-wall-close" aria-label="Close templates" title="Close templates" onClick={onClose}><X aria-hidden="true" /></button>
      {loading && !templates.length && <p role="status" className="studio-wall-note">Loading templates…</p>}
      {failed && <p role="alert" className="studio-wall-note">Templates couldn’t be loaded. <button type="button" className="studio-link" onClick={onRetry}>Try again</button></p>}
      {!loading && !failed && !templates.length && <p role="status" className="studio-wall-note">No templates are available yet.</p>}
    </section>
  );
}

function Surface({ templates, market, kind, selectedId, onPick }: Props) {
  const surface = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const node = surface.current;
    if (!node) return;
    const measure = () => setSize(now => now.width === node.clientWidth && now.height === node.clientHeight ? now : { width: node.clientWidth, height: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  // Sample homes follow the gallery's own order, so a picture does not change when the matching kind does.
  const plan = useMemo(() => planWall(sortForKind(templates, kind), size.width, size.height), [templates, kind, size]);
  const pan = useWallPan(surface, plan);
  return (
    <div className="studio-surface" ref={surface}>
      {plan.cells.map(({ key, template, repeat, width, height, tilt }, index) => {
        const on = template.id === selectedId;
        return (
          <div key={key} className="studio-cell" ref={pan.hold(key)} style={{ width, height }} aria-hidden={repeat || undefined}>
            <button type="button" className="studio-card" tabIndex={repeat ? -1 : undefined} aria-pressed={on} aria-label={`${template.name} template`}
              style={{ rotate: on ? '0deg' : `${tilt}deg`, animationDelay: `${(index * 7 % 13) * 30}ms` }}
              onMouseDown={event => event.preventDefault()} onFocus={event => { if (event.currentTarget.matches(':focus-visible')) { pan.reveal(key); pan.standOut(key); } }} onBlur={() => pan.standOut(null)}
              onPointerEnter={event => { if (event.pointerType === 'mouse' && !event.buttons) pan.standOut(key); }} onPointerLeave={() => pan.standOut(null)}
              onClick={event => { if (event.detail && pan.wasDragged()) return; onPick(template); }}>
              <TemplatePicture template={template} market={market} width={412} />
              {on && <span className="studio-tick"><Check aria-hidden="true" /></span>}
            </button>
          </div>
        );
      })}
    </div>
  );
}
