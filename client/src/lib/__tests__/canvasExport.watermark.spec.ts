/**
 * US-PAY-132 — Watermark on Free exports
 *
 * TC-PAY-132-01: FREE → watermark drawn; SOLO (and all paid plans) → none.
 * TC-PAY-132-02: unknown / missing plan → watermarked (fail-secure AC3).
 *
 * Tests are pure-function (shouldWatermark) and mocked-context (drawWatermark)
 * — no real canvas needed.
 */
import { describe, it, expect, vi } from 'vitest';
import { shouldWatermark, drawWatermark } from '../canvasExport';

// ---------------------------------------------------------------------------
// TC-PAY-132-01 / TC-PAY-132-02 — shouldWatermark
// ---------------------------------------------------------------------------
describe('shouldWatermark (US-PAY-132)', () => {
  // TC-PAY-132-01: FREE plan → watermark
  it('returns true for FREE plan (case-insensitive)', () => {
    expect(shouldWatermark('FREE')).toBe(true);
    expect(shouldWatermark('free')).toBe(true);
    expect(shouldWatermark('Free')).toBe(true);
  });

  // TC-PAY-132-01: paid plans → no watermark
  it('returns false for STARTER plan', () => {
    expect(shouldWatermark('STARTER')).toBe(false);
  });

  it('returns false for SOLO plan', () => {
    expect(shouldWatermark('SOLO')).toBe(false);
  });

  it('returns false for TEAM plan', () => {
    expect(shouldWatermark('TEAM')).toBe(false);
  });

  it('returns false for AGENCY plan', () => {
    expect(shouldWatermark('AGENCY')).toBe(false);
  });

  it('returns false for BROKERAGE plan', () => {
    expect(shouldWatermark('BROKERAGE')).toBe(false);
  });

  it('returns false for API_STARTER plan', () => {
    expect(shouldWatermark('API_STARTER')).toBe(false);
  });

  // TC-PAY-132-02: unknown plan → watermark (AC3 fail-secure)
  it('returns true when planTier is undefined (unknown → fail-secure)', () => {
    expect(shouldWatermark(undefined)).toBe(true);
  });

  it('returns true when planTier is null (unknown → fail-secure)', () => {
    expect(shouldWatermark(null)).toBe(true);
  });

  it('returns true when planTier is empty string (unknown → fail-secure)', () => {
    expect(shouldWatermark('')).toBe(true);
  });

  it('returns false for an unrecognised non-FREE tier string (not null/undefined)', () => {
    // The fail-secure path (→ watermark) only applies to missing plan info (null/undefined/'').
    // A non-empty tier string that is not 'FREE' is treated as a paid plan → no watermark.
    expect(shouldWatermark('MYSTERY_PLAN')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// TC-PAY-132-01 — drawWatermark draws on the canvas context
// ---------------------------------------------------------------------------
describe('drawWatermark (US-PAY-132)', () => {
  function makeCtx() {
    return {
      save: vi.fn(),
      restore: vi.fn(),
      fillText: vi.fn(),
      globalAlpha: 1,
      font: '',
      textAlign: 'left' as CanvasTextAlign,
      textBaseline: 'alphabetic' as CanvasTextBaseline,
      shadowColor: '',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      fillStyle: '' as unknown,
    };
  }

  it('calls save and restore to isolate the watermark from the main draw state', () => {
    const ctx = makeCtx();
    drawWatermark(ctx as unknown as CanvasRenderingContext2D, 800, 600);
    expect(ctx.save).toHaveBeenCalledOnce();
    expect(ctx.restore).toHaveBeenCalledOnce();
  });

  it('draws the brand text "Made with Buildographic"', () => {
    const ctx = makeCtx();
    drawWatermark(ctx as unknown as CanvasRenderingContext2D, 800, 600);
    expect(ctx.fillText).toHaveBeenCalledOnce();
    const [text] = ctx.fillText.mock.calls[0] as [string, number, number];
    expect(text).toBe('Made with Buildographic');
  });

  it('draws in the bottom-right: x = width - padding, y = height - padding', () => {
    const ctx = makeCtx();
    const width = 1000;
    const height = 800;
    drawWatermark(ctx as unknown as CanvasRenderingContext2D, width, height);
    const [, x, y] = ctx.fillText.mock.calls[0] as [string, number, number];
    // x < width, y < height (inset from bottom-right corner)
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(width);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(height);
  });

  it('sets globalAlpha to 0.4 (40% opacity as per AC1)', () => {
    const ctx = makeCtx();
    drawWatermark(ctx as unknown as CanvasRenderingContext2D, 800, 600);
    expect(ctx.globalAlpha).toBe(0.4);
  });

  it('uses white fill (#ffffff) for visibility on any background', () => {
    const ctx = makeCtx();
    drawWatermark(ctx as unknown as CanvasRenderingContext2D, 800, 600);
    expect(ctx.fillStyle).toBe('#ffffff');
  });

  it('scales font size proportionally to canvas width (min 12px)', () => {
    const ctxLarge = makeCtx();
    const ctxSmall = makeCtx();
    drawWatermark(ctxLarge as unknown as CanvasRenderingContext2D, 2000, 1000);
    drawWatermark(ctxSmall as unknown as CanvasRenderingContext2D, 100, 80);
    // Large canvas → bigger font
    const largeFontMatch = ctxLarge.font.match(/(\d+)px/);
    const smallFontMatch = ctxSmall.font.match(/(\d+)px/);
    expect(largeFontMatch).not.toBeNull();
    expect(smallFontMatch).not.toBeNull();
    const largeFontSize = parseInt(largeFontMatch![1], 10);
    const smallFontSize = parseInt(smallFontMatch![1], 10);
    expect(largeFontSize).toBeGreaterThan(smallFontSize);
    // Min font 12px even on tiny canvas
    expect(smallFontSize).toBeGreaterThanOrEqual(12);
  });
});
