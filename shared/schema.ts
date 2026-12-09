import { pgTable, text, integer, timestamp, boolean, pgEnum } from 'drizzle-orm/pg-core';
import { createInsertSchema } from 'drizzle-zod';
import { z } from 'zod';

// ==========================================
// PAYMENT INTEGRATION SCHEMA
// Provider-Agnostic Architecture for Multi-Provider Support
// ==========================================

// Enums for payment system
export const paymentProviderEnum = pgEnum('payment_provider', ['RAZORPAY', 'STRIPE', 'PADDLE', 'PAYPAL']);
export const subscriptionStatusEnum = pgEnum('subscription_status', [
  'PENDING',
  'ACTIVE',
  'PAST_DUE',
  'CANCELLED',
  'HALTED',
  'PAUSED',
  'EXPIRED',
]);
export const paymentStatusEnum = pgEnum('payment_status', ['PENDING', 'AUTHORIZED', 'CAPTURED', 'REFUNDED', 'FAILED']);
export const planTierEnum = pgEnum('plan_tier', ['FREE', 'STARTER', 'SOLO', 'PRO', 'TEAM', 'AGENCY', 'BROKERAGE', 'API_STARTER', 'API_GROWTH', 'API_ENTERPRISE']); // US-PAY-102; STARTER US-PAY-125

// Users table with provider customer IDs
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').unique().notNull(),
  password: text('password').notNull(),
  name: text('name'),
  organizationId: text('organization_id'),
  razorpayCustomerId: text('razorpay_customer_id').unique(),
  stripeCustomerId: text('stripe_customer_id').unique(),
  paddleCustomerId: text('paddle_customer_id').unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Organizations table
export const organizations = pgTable('organizations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  plan: planTierEnum('plan').default('FREE').notNull(),
  monthlyLimit: integer('monthly_limit').default(3).notNull(),
  usageCount: integer('usage_count').default(0).notNull(),
  usageResetDate: timestamp('usage_reset_date'),
  razorpayCustomerId: text('razorpay_customer_id').unique(),
  stripeCustomerId: text('stripe_customer_id').unique(),
  paddleCustomerId: text('paddle_customer_id').unique(),
  activeSubscriptionId: text('active_subscription_id'),
  brandColors: text('brand_colors').array(),
  logoUrl: text('logo_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Subscriptions table (Provider-Agnostic)
export const subscriptions = pgTable('subscriptions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  organizationId: text('organization_id'),
  paymentProvider: paymentProviderEnum('payment_provider').default('RAZORPAY').notNull(),
  externalSubscriptionId: text('external_subscription_id').unique().notNull(),
  externalPlanId: text('external_plan_id').notNull(),
  externalCustomerId: text('external_customer_id'),
  planTier: planTierEnum('plan_tier').notNull(),
  status: subscriptionStatusEnum('status').default('PENDING').notNull(),
  currentPeriodStart: timestamp('current_period_start').notNull(),
  currentPeriodEnd: timestamp('current_period_end').notNull(),
  cancelledAt: timestamp('cancelled_at'),
  cancelAtPeriodEnd: boolean('cancel_at_period_end').default(false).notNull(),
  amount: integer('amount').notNull(),
  currency: text('currency').default('INR').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Payments table (Provider-Agnostic)
export const payments = pgTable('payments', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  subscriptionId: text('subscription_id'),
  paymentProvider: paymentProviderEnum('payment_provider').default('RAZORPAY').notNull(),
  externalPaymentId: text('external_payment_id').unique().notNull(),
  externalOrderId: text('external_order_id'),
  externalInvoiceId: text('external_invoice_id'),
  signature: text('signature'),
  amount: integer('amount').notNull(),
  currency: text('currency').notNull(),
  status: paymentStatusEnum('status').default('PENDING').notNull(),
  method: text('method'),
  errorCode: text('error_code'),
  errorDescription: text('error_description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Invoices table (Provider-Agnostic)
export const invoices = pgTable('invoices', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  paymentProvider: paymentProviderEnum('payment_provider').default('RAZORPAY').notNull(),
  externalInvoiceId: text('external_invoice_id').unique().notNull(),
  externalSubscriptionId: text('external_subscription_id'),
  amount: integer('amount').notNull(),
  amountPaid: integer('amount_paid'),
  amountDue: integer('amount_due'),
  currency: text('currency').notNull(),
  status: text('status').notNull(),
  issuedAt: timestamp('issued_at').notNull(),
  paidAt: timestamp('paid_at'),
  expiredAt: timestamp('expired_at'),
  invoiceUrl: text('invoice_url'),
  receiptUrl: text('receipt_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Drizzle-Zod Insert Schemas
// drizzle-zod v0.7+ already excludes default fields (id, createdAt, updatedAt) from insert schemas
export const insertUserSchema = createInsertSchema(users);
export const insertOrganizationSchema = createInsertSchema(organizations);
export const insertSubscriptionSchema = createInsertSchema(subscriptions);
export const insertPaymentSchema = createInsertSchema(payments);
export const insertInvoiceSchema = createInsertSchema(invoices);

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Invoice = typeof invoices.$inferSelect;
export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;

export type PaymentProvider = 'RAZORPAY' | 'STRIPE' | 'PADDLE' | 'PAYPAL';
export type SubscriptionStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'PAST_DUE'
  | 'CANCELLED'
  | 'HALTED'
  | 'PAUSED'
  | 'EXPIRED';
export type PaymentStatus = 'PENDING' | 'AUTHORIZED' | 'CAPTURED' | 'REFUNDED' | 'FAILED';
export type PlanTier = 'FREE' | 'STARTER' | 'SOLO' | 'PRO' | 'TEAM' | 'AGENCY' | 'BROKERAGE' | 'API_STARTER' | 'API_GROWTH' | 'API_ENTERPRISE';

// Plan Configuration (used by both frontend and backend)
export const PLAN_CONFIG: Record<PlanTier, {
  name: string;
  /** Monthly list price, integer rupees (NOT paise). */
  price: number;
  /**
   * Annual list price, integer rupees. **Authored, never computed.**
   *
   * A price is a business decision, not a mathematical consequence. The previous
   * multiplier approach let two files disagree about what a customer pays --
   * schema.ts used x10 ("2 months free") while payments.service.ts used
   * x12*0.85 ("15% off"), so the pricing page advertised one annual figure and
   * checkout recorded another. There is no multiplier to drift now.
   *
   * Targets ~20% below 12x monthly while landing on a clean number. The
   * displayed saving is derived from these two figures (getAnnualSavings),
   * never hand-written.
   */
  annualPrice: number;
  currency: string;
  /**
   * US-PAY-125 (EPIC-PAY-06) — credits granted each billing month (annual plans too); no rollover. Team and Agency
   * share one pool across their seats. -1 = unlimited (API Enterprise only). The one number billing reads.
   */
  monthlyCredits: number;
  /**
   * @deprecated US-PAY-125 — designs per month, kept derived from credits (credits ÷ 10) only so today's quota keeps
   * working until US-PAY-126 replaces it with the credit balance. Do not read it in new code.
   */
  limit: number;
  userLimit: number; // -1 = unlimited
  features: string[];
  popular?: boolean;
  /** @deprecated US-PAY-125 — editable is paid in credits (make editable 2, extra version 6); removed with US-PAY-127. */
  editableLimit?: number; // per-cycle credit-charged editable-compose cap; -1 = unlimited
  /**
   * Promotional prices, AUTHORED per campaign code — never computed from a percentage.
   *
   * **A promotion is a price, not a discount.** A campaign does not multiply anything;
   * it selects a different authored number, and (at the provider) a different Plan
   * object. That makes "promotions never stack" structurally impossible to violate:
   * a customer is on exactly one plan, so there is no second discount to compose with.
   *
   * Keyed by `PricingCampaign.code`. A tier with no entry for the active campaign is
   * simply not on promotion and bills at list price — absence is the "not covered"
   * signal, no flag required.
   *
   * `monthly` is optional on purpose: a promo may be annual-only (the usual shape for
   * founding-member programs, which are cash instruments rather than pricing tiers).
   */
  promoPrices?: Record<string, { monthly?: number; annual?: number }>;
}> = {
  // US-PAY-125 — the agreed plans (EPIC-PAY-06, decided 2026-12-08/09). Prices in integer rupees BEFORE 18% GST.
  // Annual ≈ 20% off, authored. "≈ N designs" = credits ÷ 10 (one Standard AI design).
  FREE: {
    name: 'Free',
    price: 0,
    annualPrice: 0,
    currency: 'INR',
    monthlyCredits: 30,
    limit: 3,
    userLimit: 1,
    features: ['30 credits a month (≈ 3 designs)', '5 free AI edits a day', 'Standard quality, plus 1 HD trial', 'Editable designs', 'Exports carry a small watermark'],
    editableLimit: 3,
  },
  STARTER: {
    name: 'Starter',
    price: 1499,
    annualPrice: 14399,
    currency: 'INR',
    monthlyCredits: 100,
    limit: 10,
    userLimit: 1,
    features: ['100 credits a month (≈ 10 designs)', '20 free AI edits a day', 'Standard and HD quality', 'Photo actions', 'No watermark'],
    editableLimit: 10,
  },
  SOLO: {
    name: 'Solo',
    price: 2999,
    annualPrice: 28799,
    currency: 'INR',
    monthlyCredits: 250,
    limit: 25,
    userLimit: 1,
    features: ['250 credits a month (≈ 25 designs)', '20 free AI edits a day', 'Standard and HD quality', 'Photo actions and staging', 'Listing kits and brand kit', 'No watermark'],
    popular: true,
    editableLimit: 25,
  },
  PRO: {
    name: 'Pro',
    price: 5999,
    annualPrice: 57599,
    currency: 'INR',
    monthlyCredits: 550,
    limit: 55,
    userLimit: 1,
    features: ['550 credits a month (≈ 55 designs)', '20 free AI edits a day', 'All quality tiers', 'Photo actions, staging, listing kits', 'Priority generation', 'No watermark'],
    editableLimit: 55,
  },
  TEAM: {
    name: 'Team',
    price: 11999,
    annualPrice: 115199,
    currency: 'INR',
    monthlyCredits: 950,
    limit: 95,
    userLimit: 5,
    features: ['950 shared credits a month (≈ 95 designs)', '5 seats, 20 free AI edits a day each', 'All quality tiers', 'Shared brand kit', 'No watermark'],
    editableLimit: 95,
  },
  AGENCY: {
    name: 'Agency',
    price: 24999,
    annualPrice: 239999,
    currency: 'INR',
    monthlyCredits: 2000,
    limit: 200,
    userLimit: 10,
    features: ['2,000 shared credits a month (≈ 200 designs)', '10 seats, 20 free AI edits a day each', 'All quality tiers', 'Shared brand kit', 'No watermark'],
    editableLimit: 200,
  },
  /**
   * US-PAY-125 — RETIRED (EPIC-PAY-06, 2026-12-08). Kept so stored rows still parse; not sellable (`isSellableTier`),
   * and an organization still on it is treated as AGENCY (`effectivePlanTier`).
   */
  BROKERAGE: {
    name: 'Brokerage (retired)',
    price: 24999,
    annualPrice: 239999,
    currency: 'INR',
    monthlyCredits: 2000,
    limit: 200,
    userLimit: 10,
    features: ['Retired — treated as Agency'],
    editableLimit: 200,
  },
  API_STARTER: {
    name: 'API Starter',
    price: 82999,
    annualPrice: 796999,
    currency: 'INR',
    monthlyCredits: 50000,
    limit: 5000,
    userLimit: 1,
    features: ['5000 API calls/month', 'REST API access', 'Webhook support', 'Technical support'],
    editableLimit: -1, // unlimited — US-PAY-103: migrated from the retired EDITABLE_LIMITS_BY_TIER table
  },
  API_GROWTH: {
    name: 'API Growth',
    price: 249999,
    annualPrice: 2399999,
    currency: 'INR',
    monthlyCredits: 200000,
    limit: 20000,
    userLimit: 3,
    features: ['20000 API calls/month', 'Priority API access', 'SLA guarantee', 'Dedicated account manager'],
    editableLimit: -1, // unlimited — US-PAY-103
  },
  API_ENTERPRISE: {
    name: 'API Enterprise',
    price: 0,
    annualPrice: 0,
    currency: 'INR',
    monthlyCredits: -1,
    limit: -1, // unlimited
    userLimit: -1, // unlimited
    features: ['Unlimited API calls', 'Custom SLA', 'On-premise option', '24/7 support', 'Custom integrations'],
    editableLimit: -1, // unlimited — US-PAY-103
  },
};

// Annual pricing is AUTHORED per tier (PLAN_CONFIG.annualPrice), not derived.
// The multiplier that used to live here was the bug: schema.ts multiplied by 10
// while payments.service.ts multiplied by 12*0.85, so the pricing page and
// checkout disagreed about the annual price of every tier. Nothing below
// multiplies -- there is nothing left to diverge.
//
// Composition with a time-boxed promotional campaign happens in the US-PAY-106
// resolution service, not here.

/** The authored annual price for a tier, integer rupees. */
export function getAnnualPrice(tier: PlanTier): number {
  return PLAN_CONFIG[tier].annualPrice;
}

/** US-PAY-125 — tiers a customer can buy on the pricing page today. Brokerage is retired; API tiers are on request. */
export const SELLABLE_TIERS: readonly PlanTier[] = ['STARTER', 'SOLO', 'PRO', 'TEAM', 'AGENCY'];
export function isSellableTier(tier: string): tier is PlanTier {
  return (SELLABLE_TIERS as readonly string[]).includes(tier);
}

/** US-PAY-125 — the tier whose limits and credits apply: a retired BROKERAGE organization is treated as AGENCY. */
export function effectivePlanTier(tier: PlanTier): PlanTier {
  return tier === 'BROKERAGE' ? 'AGENCY' : tier;
}

/**
 * US-PAY-130 — GST. Plan prices are before tax; checkout charges price + 18% GST. Everything is integer paise:
 * GST = round(base × 18 / 100), so ₹1,499 → 149,900 + 26,982 = 176,882 paise. Never floats for money.
 */
export const GST_PERCENT = 18;
export interface GstBreakdown { basePaise: number; gstPaise: number; totalPaise: number }

export function withGst(priceRupees: number): GstBreakdown {
  const basePaise = Math.round(priceRupees) * 100;
  const gstPaise = Math.round((basePaise * GST_PERCENT) / 100);
  return { basePaise, gstPaise, totalPaise: basePaise + gstPaise };
}

/** Splits a GST-inclusive total (paise) back into base and GST, for a charge whose split was not recorded. */
export function splitGst(totalPaise: number): GstBreakdown {
  const basePaise = Math.round((totalPaise * 100) / (100 + GST_PERCENT));
  return { basePaise, gstPaise: totalPaise - basePaise, totalPaise };
}

/** "₹1,768.82" from paise. */
export function formatRupees(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** The authored list price for a tier at one interval, integer rupees. */
export function getListPrice(tier: PlanTier, interval: 'monthly' | 'annual'): number {
  return interval === 'annual' ? PLAN_CONFIG[tier].annualPrice : PLAN_CONFIG[tier].price;
}

/**
 * The authored promotional price for a tier under one campaign, or `undefined` when
 * that tier/interval is not on promotion.
 *
 * This is a LOOKUP, deliberately. The percentage arithmetic that used to live in the
 * resolver — `Math.round(price * (1 - discount / 100))` — is gone: a percentage that
 * reaches a price is a number nobody authored and nobody reviewed, and it produced
 * two independent roundings (monthly and annual) that could disagree with the Plan
 * object a customer is actually billed against.
 *
 * `undefined` is a real answer, not a failure: it means "bills at list".
 */
export function getPromoPrice(
  tier: PlanTier,
  campaignCode: string,
  interval: 'monthly' | 'annual',
): number | undefined {
  return PLAN_CONFIG[tier].promoPrices?.[campaignCode]?.[interval];
}

/** What 12 months at the monthly rate would cost -- the anchor a saving is measured against. */
export function getAnnualListPrice(tier: PlanTier): number {
  return PLAN_CONFIG[tier].price * 12;
}

/**
 * Saving for paying annually, DERIVED from the two authored prices so a displayed
 * percentage can never disagree with the price printed beside it.
 *
 * Returns null where there is no meaningful annual saving (free tiers,
 * contact-sales tiers) so callers render nothing rather than "Save 0%".
 */
export function getAnnualSavings(
  tier: PlanTier,
): { amount: number; percent: number; monthlyEquivalent: number } | null {
  const monthly = PLAN_CONFIG[tier].price;
  const annual = PLAN_CONFIG[tier].annualPrice;
  if (monthly <= 0 || annual <= 0) return null;

  const list = monthly * 12;
  const amount = list - annual;
  if (amount <= 0) return null;

  return {
    amount,
    percent: Math.round((amount / list) * 100),
    monthlyEquivalent: Math.round(annual / 12),
  };
}

// Zod Schemas for API Validation
export const createSubscriptionSchema = z.object({
  planTier: z.enum(['FREE', 'STARTER', 'SOLO', 'PRO', 'TEAM', 'AGENCY', 'BROKERAGE', 'API_STARTER', 'API_GROWTH', 'API_ENTERPRISE']),
  currency: z.string().default('INR'),
  region: z.string().optional(),
});

export const verifyPaymentSchema = z.object({
  razorpayPaymentId: z.string(),
  razorpaySubscriptionId: z.string(),
  razorpaySignature: z.string(),
});

export const cancelSubscriptionSchema = z.object({
  immediate: z.boolean().default(false),
});

export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type CancelSubscriptionInput = z.infer<typeof cancelSubscriptionSchema>;

// ==========================================
// EXISTING APPLICATION SCHEMAS
// ==========================================

export const agentBrandingSchema = z.object({
  name: z.string().min(1, 'Agent name is required'),
  brokerage: z.string().optional(),
  brandColors: z.array(z.string()).optional(),
  logoUrl: z.string().optional().refine((val) => !val || z.string().url().safeParse(val).success, {
    message: 'Must be a valid URL',
  }),
});

export const generateInfographicSchema = z.object({
  propertyType: z.enum(['residential', 'commercial', 'land']),
  listingType: z.enum(['for_sale', 'for_rent', 'sold']),
  price: z.number().min(0, 'Price must be positive'),
  address: z.string().min(1, 'Address is required'),
  beds: z.number().min(0, 'Beds must be positive'),
  baths: z.number().min(0, 'Baths must be positive'),
  sqft: z.number().min(0, 'Square footage must be positive'),
  features: z.array(z.string()).optional(),
  photos: z.array(z.string().url()).optional(),
  agent: agentBrandingSchema,
  aiModel: z.enum(['ideogram-turbo', 'ideogram-2']).optional(),
});

export type GenerateInfographicInput = z.infer<typeof generateInfographicSchema>;

export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  name: z.string().optional(),
  organizationName: z.string().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;

// Note: User type is defined above from Drizzle schema (typeof users.$inferSelect)
// Legacy interface for compatibility with existing auth system
export interface LegacyUser {
  id: string;
  email: string;
  name?: string;
  organizationId?: string;
  /**
   * US-LAUNCH-014 — present on register/login responses. Optional because sessions
   * stored before this story (and Google sign-ins) have no value cached; `undefined`
   * must therefore be treated as "verified" by the UI, never as "unverified".
   */
  emailVerified?: boolean;
  /** Profile photo (https). Cached from GET/PATCH /users/me; absent on older stored sessions. */
  avatarUrl?: string | null;
}

export interface AuthResponse {
  user: LegacyUser;
  token: string;
}

export interface Template {
  id: string;
  name: string;
  category: string;
  propertyType: string;
  priceRange: string;
  layout: any;
  previewUrl?: string;
  isActive: boolean;
  createdAt: string;
}

export interface Infographic {
  id: string;
  userId: string;
  organizationId: string;
  templateId: string;
  propertyData: any;
  imageUrl: string;
  aiModel: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  errorMessage?: string;
  createdAt: string;
  template?: {
    name: string;
    category: string;
  };
}
