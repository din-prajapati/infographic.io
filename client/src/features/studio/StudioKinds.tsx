import { useLayoutEffect, useRef, useState } from 'react';
import { BadgeCheck, Building, Check, ChevronLeft, ChevronRight, Home, Image, KeyRound, MessageCircle, Smartphone, type LucideIcon } from 'lucide-react';
import { STUDIO_KINDS, type StudioKindId } from './kinds';

const KIND_ICON: Record<StudioKindId, LucideIcon> = { 'just-listed': BadgeCheck, 'open-house': Home, 'listing-post': Image, story: Smartphone, whatsapp: MessageCircle, project: Building, rent: KeyRound, sold: Check };
const TILE = 96;
const GAP = 6;

/** The kinds of design on the Studio home. When they don't all fit, arrows slide the row; only whole tiles show. */
export function StudioKinds({ onChoose }: { onChoose: (starter: string) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [fit, setFit] = useState<number | null>(null);
  const [ends, setEnds] = useState({ start: true, end: false });

  const readEnds = () => {
    const row = list.current;
    if (row) setEnds({ start: row.scrollLeft < 2, end: row.scrollLeft + row.clientWidth > row.scrollWidth - 2 });
  };
  useLayoutEffect(() => {
    const box = wrap.current;
    if (!box) return;
    const measure = () => {
      const all = STUDIO_KINDS.length * (TILE + GAP) - GAP;
      // The arrows take 44px on each side.
      setFit(box.clientWidth >= all ? null : Math.max(1, Math.floor((box.clientWidth - 88 + GAP) / (TILE + GAP))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(readEnds, [fit]);

  const slide = (direction: 1 | -1) => {
    const row = list.current;
    if (row) row.scrollBy({ left: direction * (row.clientWidth + GAP), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const arrow = (direction: 1 | -1, label: string, Icon: LucideIcon, done: boolean) => fit !== null
    && <button type="button" className="studio-slide" aria-label={label} title={label} aria-disabled={done} onClick={() => { if (!done) slide(direction); }}><Icon aria-hidden="true" /></button>;

  return (
    <div className="studio-kinds-row" ref={wrap}>
      {arrow(-1, 'Earlier kinds of design', ChevronLeft, ends.start)}
      <ul className="studio-kinds" ref={list} onScroll={readEnds} style={fit === null ? undefined : { ['--tile' as string]: `calc((100% - ${(fit - 1) * GAP}px) / ${fit})` }}>
        {STUDIO_KINDS.map(item => {
          const Icon = KIND_ICON[item.id];
          return <li key={item.id}><button type="button" onClick={() => onChoose(item.starter)}><span className={`studio-kind-${item.id}`} style={{ background: item.color }}><Icon aria-hidden="true" /></span>{item.label}</button></li>;
        })}
      </ul>
      {arrow(1, 'More kinds of design', ChevronRight, ends.end)}
    </div>
  );
}
