import { describe, expect, it } from 'vitest';
import type { StudioTemplate } from '../kinds';
import { planWall, pushFrom, wrap } from '../wallLayout';

const SHAPES = [[1080, 1080], [1080, 1920], [2480, 3508], [1200, 628]];
const templates = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `t${index}`, name: `T${index}`, canvasData: { canvasWidth: SHAPES[index % 4][0], canvasHeight: SHAPES[index % 4][1], elements: [] } }) as unknown as StudioTemplate);

describe('TC-EDIT-090-05 — the endless template wall', () => {
  it.each([[1, 1400, 700], [3, 300, 600], [16, 1364, 676], [60, 2400, 1200]])('%i templates on %ix%i: each once as itself, and every spot stays covered however far it moves', (count, width, height) => {
    const plan = planWall(templates(count), width, height);
    expect(new Set(plan.cells.map(cell => cell.key)).size).toBe(plan.cells.length);
    expect(plan.cells.filter(cell => !cell.repeat).map(cell => cell.template.id).sort()).toEqual(templates(count).map(item => item.id).sort());
    for (const [panX, panY] of [[0, 0], [-733, 1290], [98765, -43210]]) {
      const placed = plan.cells.map(cell => ({ cell, x: wrap(cell.x + panX, plan.lead, plan.loop), y: wrap(cell.y + panY, cell.lead, cell.loop) }));
      for (let x = 10; x < width; x += 97) for (let y = 10; y < height; y += 97) {
        expect(placed.some(({ cell, ...at }) => x > at.x - 40 && x < at.x + cell.width + 40 && y > at.y - 40 && y < at.y + cell.height + 40), `${x},${y} after ${panX},${panY}`).toBe(true);
      }
    }
  });

  it('opens with the first templates whole and in view', () => {
    const { cells } = planWall(templates(16), 1364, 676);
    for (const cell of cells.slice(0, 6)) {
      expect(cell.x).toBeGreaterThanOrEqual(0);
      expect(cell.x + cell.width).toBeLessThanOrEqual(1364);
      expect(cell.y).toBeLessThan(120);
    }
  });

  it('with few templates, neighbouring columns never repeat each other in the same order', () => {
    const plan = planWall(templates(11), 1364, 934);
    const columns = new Map<number, string[]>();
    for (const cell of plan.cells) { const at = Math.round(cell.x / 210); columns.set(at, [...(columns.get(at) ?? []), cell.template.id]); }
    const list = [...columns.entries()].sort(([a], [b]) => a - b).map(([, ids]) => ids);
    list.forEach((ids, at) => { const beside = list[(at + 1) % list.length]; expect(ids.filter(id => beside.includes(id)).length, `columns ${at} and ${at + 1}`).toBeLessThanOrEqual(2); });
  });

  it('the card pointed at gets room: neighbours step away from it, far cards stay put', () => {
    const from = { x: 500, y: 300, height: 240 };
    const right = pushFrom(from, { x: 710, y: 300, height: 240 }, 184), above = pushFrom(from, { x: 500, y: 34, height: 240 }, 184);
    expect(right.x).toBeGreaterThan(20); expect(Math.abs(right.y)).toBeLessThan(1);
    expect(above.y).toBeLessThan(-20); expect(Math.abs(above.x)).toBeLessThan(1);
    const next = pushFrom(from, { x: 920, y: 300, height: 240 }, 184);
    expect(next.x).toBeGreaterThan(0); expect(next.x).toBeLessThan(10);
    expect(pushFrom(from, { x: 1130, y: 300, height: 240 }, 184).x).toBe(0);
  });

  it('has nothing to place before the wall is measured, or without templates', () => {
    expect(planWall(templates(4), 0, 0).cells).toEqual([]);
    expect(planWall([], 1000, 700).cells).toEqual([]);
  });
});
