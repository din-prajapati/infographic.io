import type { QualityTier } from '@shared/quality';

/**
 * US-PAY-119 (ADR-006 rules 8–9) — the ONLY place a quality tier's model is set. Server only: never import this from
 * client code and never send these names to the browser. Changing a tier's model here changes what every new design
 * of that tier uses, with no price or UI change; the usage ledger (US-PAY-123) shows whether the margin holds.
 *
 * Standard is Ideogram V4 DEFAULT (`ideogram-4`) — the text quality customers already get in production. Decided
 * 2026-12-08: ideogram.service.ts records a 2026-07-03 experiment in which TURBO text rendering was weaker than
 * DEFAULT, so V4 Turbo and Nano Banana must first pass a test on 10–20 real posters (text sharpness, and make editable
 * working on their images) before Standard moves to either. HD and Ultra both use V4 QUALITY until M-PAY-07 picks
 * Ultra's model (e.g. Nano Banana Pro, after the same test).
 */
export interface QualityTierModel {
  provider: 'ideogram';
  model: string;
  /** Options per AI design. Fixed per tier; the browser cannot change it. */
  variations: number;
}

export const QUALITY_TIER_MODELS: Record<QualityTier, QualityTierModel> = {
  standard: { provider: 'ideogram', model: 'ideogram-4', variations: 3 },
  hd: { provider: 'ideogram', model: 'ideogram-4-quality', variations: 3 },
  ultra: { provider: 'ideogram', model: 'ideogram-4-quality', variations: 3 },
};

export function modelForTier(tier: QualityTier): QualityTierModel {
  return QUALITY_TIER_MODELS[tier];
}
