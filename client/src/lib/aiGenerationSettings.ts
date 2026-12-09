/** Infographic layout — matches API orientation field and canvas artboard presets. */
export type InfographicOrientation = 'landscape' | 'portrait' | 'square';

import { QUALITY_TIER_COPY, availableQualityTiers, type QualityTier } from '@shared/quality';
import { creditsFor } from '@shared/credits';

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

/** US-PAY-128: the tiers on sale (Standard and HD; Ultra after US-PAY-124), each with its AI-design credit cost. */
export const QUALITY_OPTIONS: Array<{ id: QualityTier; label: string; description: string; credits: number }> =
  availableQualityTiers().map(id => ({ id, ...QUALITY_TIER_COPY[id], credits: creditsFor('ai-design', id) }));

/** The query key for GET /usage/quality (plan access and trials per tier). */
export const QUALITY_ACCESS_KEY = ['/api/v1/usage/quality'] as const;

/** The picker is shown only when there is a real choice (more than one tier on sale). */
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
