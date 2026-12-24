/**
 * US-EDIT-075 — Ideogram 4.6 Remix for "Design from my listing" with a photo, behind
 * IDEOGRAM_PHOTO_REMIX_MODEL (default off). All provider calls are mocked: never call Ideogram,
 * not even with dry_run (2026-12-21: a dry_run request to this endpoint was billed 8 images).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn() } }));
vi.mock('fs', async () => ({ readFileSync: vi.fn() }));

import { getModelCost } from '../../src/config/ai-models.config';
import {
  PHOTO_REMIX_4_6_IMAGE_WEIGHT,
  PHOTO_REMIX_4_6_MODEL_KEY,
  PHOTO_REMIX_4_6_QUALITY,
  PHOTO_REMIX_4_6_SIZE,
  resolvePhotoRemixModel,
} from '../../src/config/image-generation.config';

const SWITCH = 'IDEOGRAM_PHOTO_REMIX_MODEL';

afterEach(() => {
  delete process.env[SWITCH];
});

describe('US-EDIT-075 T2 — photo remix model switch (AC1)', () => {
  it('TC-EDIT-075-01 defaults to Ideogram 4.0 when the switch is unset', () => {
    delete process.env[SWITCH];
    expect(resolvePhotoRemixModel()).toBe('ideogram-4');
  });

  it('TC-EDIT-075-01 ideogram-4 keeps 4.0', () => {
    expect(resolvePhotoRemixModel({ [SWITCH]: 'ideogram-4' })).toBe('ideogram-4');
  });

  it('TC-EDIT-075-01 ideogram-4-6 turns 4.6 on (from process.env by default)', () => {
    process.env[SWITCH] = 'ideogram-4-6';
    expect(resolvePhotoRemixModel()).toBe('ideogram-4-6');
  });

  it.each(['', 'ideogram-4.6', 'IDEOGRAM-4-6', 'true', ' ideogram-4-6 '])(
    'TC-EDIT-075-01 anything but exactly ideogram-4-6 stays off (%j)',
    (value) => {
      expect(resolvePhotoRemixModel({ [SWITCH]: value })).toBe('ideogram-4');
    },
  );

  it('the 4.6 request constants: no image_weight by default, medium quality, source size', () => {
    expect(PHOTO_REMIX_4_6_IMAGE_WEIGHT).toBeUndefined();
    expect(PHOTO_REMIX_4_6_QUALITY).toBe('medium');
    expect(PHOTO_REMIX_4_6_SIZE).toBe('source');
    expect(PHOTO_REMIX_4_6_MODEL_KEY).toBe('ideogram-4-6-remix');
  });
});

describe('US-EDIT-075 T2 — 4.6 remix price (AC5)', () => {
  it('TC-EDIT-075-09 ideogram-4-6-remix is priced at $0.06 per image (UNVERIFIED)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(getModelCost('ideogram-4-6-remix')).toBe(0.06);
    // A real entry, not the unknown-model fallback.
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
