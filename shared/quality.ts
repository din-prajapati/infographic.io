/**
 * US-PAY-119 (ADR-006 rule 8) — quality tiers. Customers choose the result (Standard, HD, Ultra), never a model;
 * the server maps each tier to a model in `api/src/config/quality-tiers.config.ts`, which can change without changing
 * what is offered. No provider or model name belongs in this file: the client imports it.
 */
export const QUALITY_TIERS = ['standard', 'hd', 'ultra'] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export const DEFAULT_QUALITY_TIER: QualityTier = 'standard';

/**
 * US-PAY-128 — per-tier availability. Standard and HD are on sale; Ultra stays off until spike US-PAY-124 picks its
 * model. A tier that is off is hidden in the UI and refused by the server for every plan.
 */
export const ULTRA_ENABLED = false;
export const QUALITY_TIER_ENABLED: Record<QualityTier, boolean> = { standard: true, hd: true, ultra: ULTRA_ENABLED };

/** Customer-facing copy, approved 2026-12-08 (mockup canvas "Fair-use limit mockups", Quality picker board). */
export const QUALITY_TIER_COPY: Record<QualityTier, { label: string; description: string }> = {
  standard: { label: 'Standard', description: 'Everyday listing posts, fast.' },
  hd: { label: 'HD', description: 'Sharper detail for featured listings.' },
  ultra: { label: 'Ultra', description: 'Finest detail for premium properties.' },
};

export function isQualityTier(value: unknown): value is QualityTier {
  return typeof value === 'string' && (QUALITY_TIERS as readonly string[]).includes(value);
}

/** The tiers on sale right now (for any plan). */
export function availableQualityTiers(enabled: Record<QualityTier, boolean> = QUALITY_TIER_ENABLED): readonly QualityTier[] {
  return QUALITY_TIERS.filter(tier => enabled[tier]);
}

/**
 * US-PAY-128 — which plans include each tier (EPIC-PAY-06 decisions, 2026-12-09). Plan ids are the server's
 * `PlanTier` values; retired Brokerage is read as Agency before this is consulted.
 */
export const QUALITY_TIER_PLANS: Record<QualityTier, readonly string[] | 'all'> = {
  standard: 'all',
  hd: ['STARTER', 'SOLO', 'PRO', 'TEAM', 'AGENCY'],
  ultra: ['PRO', 'TEAM', 'AGENCY'],
};

/** Trials of a tier on a plan that does not include it: per account (ever) or per credit month. */
export interface QualityTrial { count: number; per: 'account' | 'month' }
export const QUALITY_TIER_TRIALS: Record<QualityTier, Partial<Record<string, QualityTrial>>> = {
  standard: {},
  hd: { FREE: { count: 1, per: 'account' } },
  ultra: { STARTER: { count: 1, per: 'month' }, SOLO: { count: 3, per: 'month' } },
};

/** The plan a locked tier starts on, for "Pro plan" on the picker. */
export const QUALITY_TIER_FROM_PLAN: Record<QualityTier, string> = { standard: 'Free', hd: 'Starter', ultra: 'Pro' };

export function tierInPlan(tier: QualityTier, planTier: string): boolean {
  const plans = QUALITY_TIER_PLANS[tier];
  return plans === 'all' || plans.includes(planTier.toUpperCase());
}

/** What the server reports per tier for the signed-in organization (GET /usage/quality). */
export interface QualityTierAccess { tier: QualityTier; allowed: boolean; trialsLeft: number; fromPlan: string }
