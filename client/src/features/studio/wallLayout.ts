import { ratioOf, type StudioTemplate } from './kinds';

/** US-EDIT-090 — where each card sits on the template wall, a surface with no edges: it repeats in both directions. */
export interface WallCell {
  key: string; template: StudioTemplate;
  /** A repeat of a card that is already on the wall. It can be picked, but assistive tech meets each template once. */
  repeat: boolean;
  x: number; y: number; width: number; height: number; tilt: number;
  /** The height after which this cell's column starts again, and how far above the view it may sit before it does. */
  loop: number; lead: number;
}
export interface WallPlan { cells: WallCell[]; loop: number; lead: number }

const TILT = [-2.2, 1.6, -1.1, 2.4, -1.8, 1.2, -2.6, 0.9, 2];
const TOP = [40, 92, 20, 72, 30, 104, 56];
const NUDGE = [0, 5, -5, 3, -3];

export const wrap = (value: number, lead: number, loop: number) => ((value + lead) % loop + loop) % loop - lead;

const PUSH = 25;
/** How far a card steps aside for the one being pointed at: its neighbours fully, the next ones out a little, the rest not at all. */
export function pushFrom(from: { x: number; y: number; height: number }, to: { x: number; y: number; height: number }, width: number): { x: number; y: number } {
  const x = to.x - from.x, y = to.y + to.height / 2 - from.y - from.height / 2;
  const away = Math.hypot(x / (width * 1.13), y / ((from.height + to.height) / 2 + width * 0.13));
  const strength = PUSH * Math.min(1, Math.max(0, (2.25 - away) / 1.25)), length = Math.hypot(x, y) || 1;
  return { x: x / length * strength, y: y / length * strength };
}

/** Deals the templates into the columns in view first, so the best matches are on screen when the wall opens. */
export function planWall(templates: StudioTemplate[], width: number, height: number): WallPlan {
  const card = width < 600 ? 136 : 184, gap = width < 600 ? 16 : 26, pitch = card + gap;
  const lead = card + 24;
  const count = Math.ceil((width + lead) / pitch) + 1;
  if (!templates.length || width <= 0 || height <= 0) return { cells: [], loop: count * pitch, lead };
  const inView = Math.max(1, Math.floor((width + gap) / pitch));
  const left = (width - (inView * pitch - gap)) / 2;
  const tallest = Math.max(...templates.map(ratioOf)) * card;
  const enough = height + tallest + 48;
  const columns = Array.from({ length: count }, (_, at) => ({ at, length: 0, rank: at < inView ? 0 : height * 0.7, ids: new Set<string>(), last: '' }));
  const cells: (WallCell & { column: number })[] = [];
  const used = new Map<string, number>();
  for (let next = 0; next < templates.length || columns.some(column => column.length < enough); next += 1) {
    const repeat = next >= templates.length;
    const open = repeat ? columns.filter(column => column.length < enough) : columns;
    const column = open.reduce((least, item) => item.length + item.rank < least.length + least.rank ? item : least);
    // A repeat is the template shown least so far, and keeps clear of its own copies in this column and the ones beside it.
    const beside = [columns[(column.at + 1) % count], columns[(column.at + count - 1) % count]];
    const cost = ({ id }: StudioTemplate) => (used.get(id) ?? 0) + (column.last === id ? 20 : 0) + (column.ids.has(id) ? 4 : 0) + beside.filter(item => item.ids.has(id)).length * 2;
    const template = repeat ? templates.reduce((best, item) => cost(item) < cost(best) ? item : best) : templates[next];
    const copy = used.get(template.id) ?? 0;
    const size = ratioOf(template) * card;
    cells.push({
      key: `${template.id}:${copy}`, template, repeat, column: column.at,
      x: left + column.at * pitch + NUDGE[next % NUDGE.length], y: TOP[column.at % TOP.length] + column.length, width: card, height: size,
      tilt: TILT[next % TILT.length], loop: 0, lead: tallest + 24,
    });
    column.length += size + gap;
    column.last = template.id;
    column.ids.add(template.id);
    used.set(template.id, copy + 1);
  }
  return { cells: cells.map(({ column, ...cell }) => ({ ...cell, loop: columns[column].length })), loop: count * pitch, lead };
}
