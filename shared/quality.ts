/**
 * US-PAY-119 (ADR-006 rule 8) — quality tiers. Customers choose the result (Standard, HD, Ultra), never a model;
 * the server maps each tier to a model in `api/src/config/quality-tiers.config.ts`, which can change without changing
 * what is offered. No provider or model name belongs in this file: the client imports it.
 */
export const QUALITY_TIERS = ['standard', 'hd', 'ultra'] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export const DEFAULT_QUALITY_TIER: QualityTier = 'standard';

/**
 * HD and Ultra stay hidden in the UI and refused by the server until M-PAY-07 adds plan checks, trials and credit
 * costs per tier. While false, the create bar shows no quality picker at all and every request is Standard.
 */
export const QUALITY_TIERS_ENABLED = false;

/** Customer-facing copy, approved 2026-12-08 (mockup canvas "Fair-use limit mockups", Quality picker board). */
export const QUALITY_TIER_COPY: Record<QualityTier, { label: string; description: string }> = {
  standard: { label: 'Standard', description: 'Everyday listing posts, fast.' },
  hd: { label: 'HD', description: 'Sharper detail for featured listings.' },
  ultra: { label: 'Ultra', description: 'Finest detail for premium properties.' },
};

export function isQualityTier(value: unknown): value is QualityTier {
  return typeof value === 'string' && (QUALITY_TIERS as readonly string[]).includes(value);
}

/** The tiers a request may use right now: only Standard while tiers are off. */
export function availableQualityTiers(enabled: boolean = QUALITY_TIERS_ENABLED): readonly QualityTier[] {
  return enabled ? QUALITY_TIERS : [DEFAULT_QUALITY_TIER];
}
