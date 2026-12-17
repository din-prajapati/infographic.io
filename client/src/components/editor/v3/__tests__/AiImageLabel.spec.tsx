/**
 * US-EDIT-066 — the shared AI image label (ADR-007 §1 tier 2, §4.2).
 *
 *   TC-EDIT-066-01  aiLabel round-trips through save, reload and autosave (one capture/restore path)
 *   TC-EDIT-066-02  export draws the chip when on, not when off
 *   TC-EDIT-066-03  remove → confirm → label-removed recorded; Cancel records nothing; restore → label-restored; one undo step
 *   TC-EDIT-066-04  Review & export lists labelled images; Turn label on restores it (component level; e2e in e2e/editor)
 *   TC-EDIT-066-05  each export records `exported` with labelOn and the format
 *   TC-EDIT-066-06  labelLocked hides × and refuses removal
 *   TC-EDIT-066-07  chip contrast ≥ 4.5:1 on a white and a black image
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { recordEvent } = vi.hoisted(() => ({ recordEvent: vi.fn() }));
vi.mock('../../../../lib/api', async (original) => ({
  ...(await original<typeof import('../../../../lib/api')>()),
  aiImageAuditsApi: { recordEvent },
  generationsApi: { getUsageQuota: vi.fn().mockResolvedValue({ planTier: 'solo' }) },
}));

import {
  AI_LABEL_REMINDER, AI_LABEL_REMOVE_CONFIRM, AI_LABEL_TEXT, AiImageLabel, aiLabelChipGeometry, aiLabelContrastOver, aiLabelsToDraw,
  drawAiLabel, recordAiLabelExport, setAiLabelOn, useAiLabelPolicy,
} from '../AiImageLabel';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { captureCanvasData, restoreCanvasData } from '../../../../lib/canvasState';
import type { ImageElement } from '../../../../lib/canvasTypes';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const image = (patch: Partial<ImageElement> = {}): ImageElement => ({
  id: 'img-1', type: 'image', x: 40, y: 60, width: 800, height: 500, rotation: 0, opacity: 1, zIndex: 1, visible: true, locked: false,
  src: 'data:image/png;base64,AAAA', cornerRadius: 0, flipHorizontal: false, flipVertical: false, colorOverlay: null,
  filters: { brightness: 100, contrast: 100, saturation: 100 },
  aiLabel: { kind: 'illustrative-property', on: true, auditId: 'audit-1' },
  ...patch,
} as ImageElement);

let host: HTMLDivElement | undefined;
let root: ReturnType<typeof createRoot> | undefined;
function render(node: React.ReactElement) {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  act(() => root!.render(node));
}
const buttonNamed = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === name || b.getAttribute('aria-label') === name);

beforeEach(() => {
  recordEvent.mockReset().mockResolvedValue({ stored: true });
  useAiLabelPolicy.setState({ labelLocked: false });
  useCanvasStore.getState().loadCanvas({ elements: [image()], selectedElementIds: [], history: { past: [], future: [] } });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = undefined; host = undefined; document.body.innerHTML = ''; });

describe('AiImageLabel', () => {
  it('AC1 shows the exact text for each kind', () => {
    expect(AI_LABEL_TEXT).toEqual({
      illustrative: 'Illustrative image',
      'illustrative-property': 'Illustrative image — not the actual property',
      'digitally-enhanced': 'Digitally enhanced',
      'virtually-staged': 'Virtually staged',
    });
    render(<AiImageLabel element={image()} />);
    expect(document.querySelector('[role=note]')?.textContent).toBe('Illustrative image — not the actual property');
  });

  it('TC-EDIT-066-01 aiLabel round-trips through capture (save and autosave) and restore (reload)', () => {
    const saved = JSON.parse(JSON.stringify(captureCanvasData()));
    useCanvasStore.getState().loadCanvas({ elements: [], history: { past: [], future: [] } });
    expect(restoreCanvasData(saved)).toBe(true);
    expect((useCanvasStore.getState().elements[0] as ImageElement).aiLabel).toEqual({ kind: 'illustrative-property', on: true, auditId: 'audit-1' });
  });

  it('AC2 the chip sits at the lower-left corner inside the image bounds, and shrinks to fit a narrow image', () => {
    for (const box of [{ width: 800, height: 500 }, { width: 120, height: 90 }, { width: 1600, height: 2400 }]) {
      const g = aiLabelChipGeometry(box, 'illustrative-property');
      expect(g.x).toBeGreaterThanOrEqual(0);
      expect(g.x + g.width).toBeLessThanOrEqual(box.width);
      expect(g.y).toBeGreaterThanOrEqual(0);
      expect(g.y + g.height).toBeLessThanOrEqual(box.height);
      expect(g.y + g.height).toBeGreaterThan(box.height * 0.8); // lower edge
      expect(g.x).toBeLessThan(box.width * 0.1); // left edge
    }
  });

  it('TC-EDIT-066-02 export draws the chip when on, not when off, with the editor geometry', () => {
    const calls: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (target, key: string) => key in target ? target[key] : (...args: unknown[]) => { calls.push(`${key}(${args.join(',')})`); },
      set: (target, key: string, value) => { target[key] = value; calls.push(`${key}=${value}`); return true; },
    }) as unknown as CanvasRenderingContext2D;
    const on = image();
    const off = image({ id: 'img-2', aiLabel: { kind: 'virtually-staged', on: false, auditId: 'audit-2' } });
    expect(aiLabelsToDraw([on, off, image({ id: 'img-3', aiLabel: undefined }), image({ id: 'img-4', visible: false })]).map(el => el.id)).toEqual(['img-1']);
    drawAiLabel(ctx, off);
    expect(calls).toEqual([]);
    drawAiLabel(ctx, on);
    const g = aiLabelChipGeometry(on, 'illustrative-property');
    expect(calls).toContain(`roundRect(${on.x + g.x},${on.y + g.y},${g.width},${g.height},${g.radius})`);
    expect(calls.find(c => c.startsWith('fillText('))).toContain('Illustrative image — not the actual property');
    expect(calls).toContain('globalAlpha=1');
  });

  it('TC-EDIT-066-03 × → confirm records label-removed as one undo step; restore records label-restored', async () => {
    render(<AiImageLabel element={image()} />);
    act(() => buttonNamed('Remove AI image label')!.click());
    expect(document.body.textContent).toContain(AI_LABEL_REMOVE_CONFIRM);
    const pastBefore = useCanvasStore.getState().history.past.length;
    await act(async () => buttonNamed('Remove label')!.click());
    expect((useCanvasStore.getState().elements[0] as ImageElement).aiLabel?.on).toBe(false);
    expect(useCanvasStore.getState().history.past.length).toBe(pastBefore + 1);
    expect(recordEvent).toHaveBeenCalledWith('audit-1', expect.objectContaining({ type: 'label-removed', labelOn: false, clientEventId: expect.any(String) }));

    expect(setAiLabelOn('img-1', true)).toBe(true);
    expect((useCanvasStore.getState().elements[0] as ImageElement).aiLabel?.on).toBe(true);
    expect(recordEvent).toHaveBeenLastCalledWith('audit-1', expect.objectContaining({ type: 'label-restored', labelOn: true }));
  });

  it('TC-EDIT-066-03 Cancel changes nothing and records nothing', async () => {
    render(<AiImageLabel element={image()} />);
    act(() => buttonNamed('Remove AI image label')!.click());
    await act(async () => buttonNamed('Cancel')!.click());
    expect((useCanvasStore.getState().elements[0] as ImageElement).aiLabel?.on).toBe(true);
    expect(useCanvasStore.getState().history.past.length).toBe(0);
    expect(recordEvent).not.toHaveBeenCalled();
  });

  it('a failed recording never undoes the agent’s change', async () => {
    recordEvent.mockRejectedValue(new Error('offline'));
    expect(setAiLabelOn('img-1', false)).toBe(true);
    await Promise.resolve();
    expect((useCanvasStore.getState().elements[0] as ImageElement).aiLabel?.on).toBe(false);
  });

  it('TC-EDIT-066-06 labelLocked hides × and refuses removal', () => {
    useAiLabelPolicy.setState({ labelLocked: true });
    render(<AiImageLabel element={image()} />);
    expect(buttonNamed('Remove AI image label')).toBeUndefined();
    expect(setAiLabelOn('img-1', false)).toBe(false);
    expect((useCanvasStore.getState().elements[0] as ImageElement).aiLabel?.on).toBe(true);
    expect(recordEvent).not.toHaveBeenCalled();
  });

  it('preview (readOnly) shows the chip without ×; an off label shows nothing', () => {
    render(<AiImageLabel element={image()} readOnly />);
    expect(document.querySelector('[role=note]')).not.toBeNull();
    expect(buttonNamed('Remove AI image label')).toBeUndefined();
    act(() => root!.render(<AiImageLabel element={image({ aiLabel: { kind: 'illustrative', on: false, auditId: 'a' } })} />));
    expect(document.querySelector('[role=note]')).toBeNull();
  });

  it('TC-EDIT-066-05 each export records one `exported` event per labelled image with labelOn and the format', () => {
    const elements = [image(), image({ id: 'img-2', aiLabel: { kind: 'digitally-enhanced', on: false, auditId: 'audit-2' } }), image({ id: 'plain', aiLabel: undefined })];
    expect(recordAiLabelExport(elements, 'png')).toBe(2);
    expect(recordEvent.mock.calls).toEqual([
      ['audit-1', expect.objectContaining({ type: 'exported', labelOn: true, format: 'png' })],
      ['audit-2', expect.objectContaining({ type: 'exported', labelOn: false, format: 'png' })],
    ]);
    // One id per export and image, so a retried request is stored once.
    const ids = recordEvent.mock.calls.map(call => call[1].clientEventId);
    expect(new Set(ids).size).toBe(2);
  });

  it('TC-EDIT-066-07 chip contrast is at least 4.5:1 over a white and a black image', () => {
    expect(aiLabelContrastOver([255, 255, 255])).toBeGreaterThanOrEqual(4.5);
    expect(aiLabelContrastOver([0, 0, 0])).toBeGreaterThanOrEqual(4.5);
    expect(aiLabelContrastOver([250, 220, 30])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('Review & export — AI in this design (TC-EDIT-066-04, component level)', () => {
  it('lists labelled images with their state, reminds once when a label is off, and Turn label on restores it', async () => {
    const { V3ExportReview } = await import('../V3ExportReview');
    const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
    useCanvasStore.getState().loadCanvas({
      elements: [image({ aiLabel: { kind: 'illustrative-property', on: false, auditId: 'audit-1' } }), image({ id: 'img-2', zIndex: 2, aiLabel: { kind: 'virtually-staged', on: true, auditId: 'audit-2' } })],
      history: { past: [], future: [] },
    });
    render(<QueryClientProvider client={new QueryClient()}><V3ExportReview title="Oak Road" onClose={() => undefined} /></QueryClientProvider>);
    const section = document.querySelector('[aria-label="AI in this design"]')!;
    expect(section.textContent).toContain('Illustrative image — not the actual property');
    expect(section.textContent).toContain('Label off');
    expect(section.textContent).toContain('Virtually staged');
    expect(section.textContent).toContain('Label on');
    expect(section.textContent!.split(AI_LABEL_REMINDER).length - 1).toBe(1);
    await act(async () => buttonNamed('Turn label on')!.click());
    expect((useCanvasStore.getState().elements[0] as ImageElement).aiLabel?.on).toBe(true);
    expect(recordEvent).toHaveBeenCalledWith('audit-1', expect.objectContaining({ type: 'label-restored' }));
    expect(document.querySelector('[aria-label="AI in this design"]')!.textContent).not.toContain(AI_LABEL_REMINDER);
  });
});
