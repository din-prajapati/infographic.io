/** Infographic layout — matches API orientation field and canvas artboard presets. */
export type InfographicOrientation = 'landscape' | 'portrait' | 'square';

import { QUALITY_TIER_COPY, availableQualityTiers, type QualityTier } from '@shared/quality';

/** US-PAY-119: the create bar offers quality tiers (Standard, HD, Ultra), never model names. */
export type { QualityTier };

export const ORIENTATION_OPTIONS: Array<{
  id: InfographicOrientation;
  label: string;
  description: string;
}> = [
  { id: 'landscape', label: 'Landscape', description: '16:9 — listings, presentations' },
  { id: 'portrait', label: 'Portrait', description: '9:16 — stories, mobile feeds' },
  { id: 'square', label: 'Square', description: '1:1 — social posts' },
];

/** The tiers a person can pick right now — empty of HD and Ultra while QUALITY_TIERS_ENABLED is false. */
export const QUALITY_OPTIONS: Array<{ id: QualityTier; label: string; description: string }> =
  availableQualityTiers().map(id => ({ id, ...QUALITY_TIER_COPY[id] }));

/** The picker is shown only when there is a real choice; with tiers off every design is Standard and no picker shows. */
export const SHOW_QUALITY_PICKER = QUALITY_OPTIONS.length > 1;

export function previewAspectClass(orientation: InfographicOrientation): string {
  switch (orientation) {
    case 'portrait':
      return 'aspect-[9/16]';
    case 'square':
      return 'aspect-square';
    default:
      return 'aspect-video';
  }
}
