import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Inject,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PaymentProvider, SubscriptionStatus, PaymentStatus, PlanTier } from '@prisma/client';
import { SubscriptionStorageService } from './subscription-storage.service';
import { EmailService } from '../../email/email.service';
import { paymentReceiptTemplate } from '../../email/templates/payment-receipt.template';
import { paymentFailedTemplate } from '../../email/templates/payment-failed.template';
import { prisma } from '../../../database/prisma.client';
import { PLAN_CONFIG, isSellableTier, splitGst, withGst } from '@shared/schema';
import { CreditsService } from '../../usage/credits.service';

// Import payment provider factory from server directory
import { paymentProviderFactory } from '../../../../../server/payments/providers/payment-provider.factory';
import type { PaymentProviderType } from '../../../../../server/payments/interfaces/payment-provider.interface';
import { PricingResolutionService } from './pricing-resolution.service';
import { PricingCampaignService } from './pricing-campaign.service';

/** US-PAY-130 AC4: annual checkout is sold only when this is 'true' (env; default off). */
export function annualPlansEnabled(): boolean {
  return process.env.ANNUAL_PLANS_ENABLED === 'true';
}

/** US-PAY-130 AC3: the business GSTIN shown on receipts and payment history (env; configuration, not code). */
export function businessGstin(): string | null {
  return process.env.BUSINESS_GSTIN?.trim() || null;
}

/** Shape of plan env var names per tier: monthly, annual, and default (optional fallback) */
type PlanKeysByTier = Record<PlanTier, { monthly: string; annual: string; default: string }>;

/**
 * Razorpay env var names per tier: _MONTHLY, _ANNUAL, and default (optional).
 * US-PAY-130: the sellable tiers read only the V2 plan objects (new prices, GST-inclusive) and have no default: the
 * older RAZORPAY_PLAN_<TIER>[_MONTHLY|_ANNUAL] variables hold plans at the old prices, and checkout must never fall
 * back to one of those.
 */
const RAZORPAY_PLAN_KEYS: PlanKeysByTier = {
  FREE: { monthly: '', annual: '', default: '' },
  SOLO: {
    monthly: 'RAZORPAY_PLAN_V2_SOLO_MONTHLY',
    annual: 'RAZORPAY_PLAN_V2_SOLO_ANNUAL',
    default: '',
  },
  // US-PAY-102: entry exists so PRO/AGENCY are real, resolvable tiers (getAvailablePlans()
  // iterates every PlanTier). Real env var values are US-PAY-109's job (EPIC-PAY-05 M-PAY-03) —
  // same key-naming convention as every other tier, not a parallel mechanism.
  // US-PAY-125: the new Starter tier (ids are set with the other new plan objects, US-PAY-130).
  STARTER: {
    monthly: 'RAZORPAY_PLAN_V2_STARTER_MONTHLY',
    annual: 'RAZORPAY_PLAN_V2_STARTER_ANNUAL',
    default: '',
  },
  PRO: {
    monthly: 'RAZORPAY_PLAN_V2_PRO_MONTHLY',
    annual: 'RAZORPAY_PLAN_V2_PRO_ANNUAL',
    default: '',
  },
  TEAM: {
    monthly: 'RAZORPAY_PLAN_V2_TEAM_MONTHLY',
    annual: 'RAZORPAY_PLAN_V2_TEAM_ANNUAL',
    default: '',
  },
  // US-PAY-102: see PRO note above — real env var values are US-PAY-109's job.
  AGENCY: {
    monthly: 'RAZORPAY_PLAN_V2_AGENCY_MONTHLY',
    annual: 'RAZORPAY_PLAN_V2_AGENCY_ANNUAL',
    default: '',
  },
  BROKERAGE: {
    monthly: 'RAZORPAY_PLAN_BROKERAGE_MONTHLY',
    annual: 'RAZORPAY_PLAN_BROKERAGE_ANNUAL',
    default: 'RAZORPAY_PLAN_BROKERAGE',
  },
  API_STARTER: {
    monthly: 'RAZORPAY_PLAN_API_STARTER',
    annual: 'RAZORPAY_PLAN_API_STARTER',
    default: 'RAZORPAY_PLAN_API_STARTER',
  },
  API_GROWTH: {
    monthly: 'RAZORPAY_PLAN_API_GROWTH',
    annual: 'RAZORPAY_PLAN_API_GROWTH',
    default: 'RAZORPAY_PLAN_API_GROWTH',
  },
  API_ENTERPRISE: { monthly: '', annual: '', default: '' },
};

/** Stripe env var names per tier: _MONTHLY, _ANNUAL, and default (optional) */
const STRIPE_PLAN_KEYS: PlanKeysByTier = {
  FREE: { monthly: '', annual: '', default: '' },
  STARTER: { monthly: 'STRIPE_PLAN_STARTER_MONTHLY', annual: 'STRIPE_PLAN_STARTER_ANNUAL', default: 'STRIPE_PLAN_STARTER' }, // US-PAY-125
  SOLO: {
    monthly: 'STRIPE_PLAN_SOLO_MONTHLY',
    annual: 'STRIPE_PLAN_SOLO_ANNUAL',
    default: 'STRIPE_PLAN_SOLO',
  },
  PRO: {
    monthly: 'STRIPE_PLAN_PRO_MONTHLY',
    annual: 'STRIPE_PLAN_PRO_ANNUAL',
    default: 'STRIPE_PLAN_PRO',
  },
  TEAM: {
    monthly: 'STRIPE_PLAN_TEAM_MONTHLY',
    annual: 'STRIPE_PLAN_TEAM_ANNUAL',
    default: 'STRIPE_PLAN_TEAM',
  },
  AGENCY: {
    monthly: 'STRIPE_PLAN_AGENCY_MONTHLY',
    annual: 'STRIPE_PLAN_AGENCY_ANNUAL',
    default: 'STRIPE_PLAN_AGENCY',
  },
  BROKERAGE: {
    monthly: 'STRIPE_PLAN_BROKERAGE_MONTHLY',
    annual: 'STRIPE_PLAN_BROKERAGE_ANNUAL',
    default: 'STRIPE_PLAN_BROKERAGE',
  },
  API_STARTER: {
    monthly: 'STRIPE_PLAN_API_STARTER',
    annual: 'STRIPE_PLAN_API_STARTER',
    default: 'STRIPE_PLAN_API_STARTER',
  },
  API_GROWTH: {
    monthly: 'STRIPE_PLAN_API_GROWTH',
    annual: 'STRIPE_PLAN_API_GROWTH',
    default: 'STRIPE_PLAN_API_GROWTH',
  },
  API_ENTERPRISE: { monthly: '', annual: '', default: '' },
};

@Injectable()
export class PaymentsService {
  /** US-PAY-126: grants only (no reservations), so a private instance is fine; stateless apart from the database. */
  private readonly credits = new CreditsService();
  private readonly logger = new Logger(PaymentsService.name);

  /** Fallback plan IDs from env (used when provider plan keys have no value) */
  private PLAN_IDS: Record<PlanTier, Record<PaymentProviderType, string>> = {
    FREE: { RAZORPAY: '', STRIPE: '', PADDLE: '', PAYPAL: '' },
    // US-PAY-125: empty fallback so an unconfigured STARTER is detected as unconfigured, never a fake id.
    STARTER: {
      RAZORPAY: process.env.RAZORPAY_PLAN_STARTER || '',
      STRIPE: process.env.STRIPE_PLAN_STARTER || '',
      PADDLE: '',
      PAYPAL: '',
    },
    SOLO: {
      RAZORPAY: process.env.RAZORPAY_PLAN_SOLO || 'plan_solo',
      STRIPE: process.env.STRIPE_PLAN_SOLO || '',
      PADDLE: '',
      PAYPAL: '',
    },
    // US-PAY-102: empty fallback (not a placeholder id) so an unconfigured PRO/AGENCY plan
    // is detected as unconfigured (PT-06 pattern, same as BROKERAGE below) rather than
    // silently resolving to a fake plan_pro/plan_agency id. Real values are US-PAY-109's job.
    PRO: {
      RAZORPAY: process.env.RAZORPAY_PLAN_PRO || '',
      STRIPE: process.env.STRIPE_PLAN_PRO || '',
      PADDLE: '',
      PAYPAL: '',
    },
    TEAM: {
      RAZORPAY: process.env.RAZORPAY_PLAN_TEAM || 'plan_team',
      STRIPE: process.env.STRIPE_PLAN_TEAM || '',
      PADDLE: '',
      PAYPAL: '',
    },
    AGENCY: {
      RAZORPAY: process.env.RAZORPAY_PLAN_AGENCY || '',
      STRIPE: process.env.STRIPE_PLAN_AGENCY || '',
      PADDLE: '',
      PAYPAL: '',
    },
    BROKERAGE: {
      /* PT-06 fix: empty fallback so missing env var is detected as unconfigured */
      RAZORPAY: process.env.RAZORPAY_PLAN_BROKERAGE || '',
      STRIPE: process.env.STRIPE_PLAN_BROKERAGE || '',
      PADDLE: '',
      PAYPAL: '',
    },
    API_STARTER: {
      RAZORPAY: process.env.RAZORPAY_PLAN_API_STARTER || 'plan_api_starter',
      STRIPE: process.env.STRIPE_PLAN_API_STARTER || '',
      PADDLE: '',
      PAYPAL: '',
    },
    API_GROWTH: {
      RAZORPAY: process.env.RAZORPAY_PLAN_API_GROWTH || 'plan_api_growth',
      STRIPE: process.env.STRIPE_PLAN_API_GROWTH || '',
      PADDLE: '',
      PAYPAL: '',
    },
    API_ENTERPRISE: {
      RAZORPAY: '',
      STRIPE: '',
      PADDLE: '',
      PAYPAL: '',
    },
  };

  /**
   * Resolve external plan ID for provider. Uses provider-specific plan keys
   * (_MONTHLY/_ANNUAL when set) else falls back to default env var.
   */
  private getExternalPlanId(
    planTier: PlanTier,
    providerName: PaymentProviderType,
    billingPeriod: 'monthly' | 'annual',
    promoCode?: string,
  ): string {
    // A promotional price is a SEPARATE provider Plan object, because Plans are price-immutable —
    // there is no way to discount an existing one. So a live promo resolves to its own plan ID,
    // by convention: RAZORPAY_PLAN_<TIER>_<INTERVAL>_<CAMPAIGN_CODE>, e.g.
    // RAZORPAY_PLAN_SOLO_ANNUAL_FOUNDING100.
    //
    // Returning '' when it is unset is deliberate — the caller blocks checkout rather than
    // silently falling back to the list-price plan, which would charge a customer more than the
    // price they were shown.
    if (promoCode && providerName === 'RAZORPAY') {
      const suffix = billingPeriod === 'annual' ? 'ANNUAL' : 'MONTHLY';
      const code = promoCode.toUpperCase().replace(/[^A-Z0-9]/g, '_');
      return process.env[`RAZORPAY_PLAN_${planTier}_${suffix}_${code}`] || '';
    }

    if (providerName === 'RAZORPAY') {
      return this.getPlanIdFromKeys(RAZORPAY_PLAN_KEYS, planTier, billingPeriod, 'RAZORPAY');
    }
    if (providerName === 'STRIPE') {
      return this.getPlanIdFromKeys(STRIPE_PLAN_KEYS, planTier, billingPeriod, 'STRIPE');
    }
    return this.PLAN_IDS[planTier][providerName] || '';
  }

  private getPlanIdFromKeys(
    planKeys: PlanKeysByTier,
    planTier: PlanTier,
    billingPeriod: 'monthly' | 'annual',
    provider: PaymentProviderType,
  ): string {
    const keys = planKeys[planTier];
    const envVarsToTry =
      billingPeriod === 'annual' ? [keys.annual, keys.default] : [keys.monthly, keys.default];
    for (const envVar of envVarsToTry) {
      if (envVar && process.env[envVar]) return process.env[envVar] as string;
    }
    // US-PAY-130: a sellable tier on Razorpay never falls back to a legacy plan id (old price).
    if (provider === 'RAZORPAY' && isSellableTier(planTier)) return '';
    return this.PLAN_IDS[planTier][provider] || '';
  }

  constructor(
    @Inject(SubscriptionStorageService) private readonly storage: SubscriptionStorageService,
    private readonly emailService?: EmailService,
    /**
     * Optional so the existing unit tests can construct this service with a bare
     * storage mock. In the Nest container it is always injected, so the campaign
     * guard in createSubscription() always runs in production. When it is absent
     * the fallback reads PLAN_CONFIG directly -- identical numbers, because
     * getEffectivePrice() returns exactly the PLAN_CONFIG values when no campaign
     * is active. The two paths only diverge under an active campaign, which is
     * precisely the case the guard exists to catch.
     */
    private readonly pricingResolution?: PricingResolutionService,
    /**
     * Optional for the same reason as pricingResolution. Only used to consume a campaign
     * redemption after a promo-priced subscription is created; when absent, no promo can be
     * resolved either, so there is nothing to count.
     */
    private readonly campaignService?: PricingCampaignService,
  ) {}

  /**
   * Calculate annual price with 15% discount
   */
  // calculateAnnualPrice() removed 2026-08-27. It computed monthlyPrice * 12 * 0.85
  // ("15% off") while shared/schema.ts computed monthlyPrice * 10 ("2 months free"),
  // so /pricing advertised one annual figure and checkout recorded another --
  // SOLO differed by Rs 1,100/yr. Annual prices are now authored per tier in
  // PLAN_CONFIG.annualPrice and read directly. Do not reintroduce a multiplier.

  /**
   * Create a new subscription for a user
   */
  async createSubscription(
    userId: string,
    planTier: PlanTier,
    currency: string = 'INR',
    region?: string,
    successUrl?: string,
    cancelUrl?: string,
    billingPeriod: 'monthly' | 'annual' = 'monthly',
  ): Promise<{
    subscription: any;
    providerSubscription: any;
    provider: PaymentProviderType;
    shortUrl?: string;
    checkoutUrl?: string;
  }> {
    // US-PAY-125: only the current plans are sellable — Brokerage is retired, Free needs no checkout, API tiers are on
    // request. Refused before anything is created at the provider.
    if (!isSellableTier(planTier)) {
      throw new BadRequestException({ code: 'plan_retired', message: `The ${planTier} plan cannot be bought.` });
    }
    // US-PAY-130 AC4: annual plans are sold only when ANNUAL_PLANS_ENABLED is on (configuration, not code).
    if (billingPeriod === 'annual' && !annualPlansEnabled()) {
      throw new BadRequestException({ code: 'annual_unavailable', message: 'Annual billing is not available yet.' });
    }
    if (!this.storage) {
      throw new BadRequestException(
        'PaymentsService: SubscriptionStorageService not injected. Check PaymentsModule providers.',
      );
    }
    // Get user from database
    let user = await this.storage.getUser(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // TEAM+ plans require an org for multi-user workspace — heal if missing.
    // SOLO/FREE have userLimit=1 and don't expose org features; every user already gets an
    // org on registration (auth.service.ts), so a missing org there is a separate data bug.
    const MULTI_USER_PLANS = new Set<PlanTier>(['TEAM', 'BROKERAGE', 'API_GROWTH', 'API_ENTERPRISE'] as PlanTier[]);
    if (!user.organizationId && MULTI_USER_PLANS.has(planTier)) {
      const org = await this.storage.createOrganization({
        id: randomUUID(),
        name: `${user.name || user.email.split('@')[0]}'s Organization`,
        planTier: 'free',
        monthlyLimit: 3,
      });
      await this.storage.updateUser(userId, { organizationId: org.id });
      user = { ...user, organizationId: org.id, organization: org as any };
    }

    const planConfig = PLAN_CONFIG[planTier];
    if (planConfig.price === 0) {
      throw new BadRequestException('Cannot create subscription for free plan');
    }

    // The amount below is derived from planConfig.price, which is denominated in
    // planConfig.currency (INR for every tier today) and multiplied by 100 into
    // minor units. Nothing in that computation consults the caller's `currency`,
    // so accepting a different one would label a rupee-derived amount as another
    // currency -- e.g. SOLO's 5499 sent as 549900 with currency USD, a ~83x
    // overcharge, and a Subscription row whose amount/currency pair is a lie even
    // when the provider rejects the charge.
    //
    // `currency` arrives from the client (CreateSubscriptionDto.currency, no
    // validation) so this is a trust-boundary check, not an internal assertion.
    // Reject rather than coerce: there is no USD price to fall back to. When USD
    // tiers are added to PLAN_CONFIG, this becomes a lookup instead of a guard.
    const planCurrency = planConfig.currency;
    if (currency.toUpperCase() !== planCurrency.toUpperCase()) {
      throw new BadRequestException({
        code: 'CURRENCY_NOT_AVAILABLE',
        message: `Plan ${planTier} is priced in ${planCurrency} and cannot be billed in ${currency.toUpperCase()}.`,
      });
    }

    // Resolve the price through the SAME service the pricing page uses. Reading
    // PLAN_CONFIG directly here was a real divergence: the page resolved campaign
    // pricing via getEffectivePrice() while checkout was blind to campaigns
    // entirely, so activating a campaign would have made /pricing advertise the
    // founding price while checkout recorded list price.
    const interval = billingPeriod === 'annual' ? 'annual' : 'monthly';
    const resolved = this.pricingResolution
      ? await this.pricingResolution.getEffectivePrice(planTier, interval)
      : null;

    // The guard that used to live here blocked ANY campaign price at checkout, because nothing
    // could pass `offer_id` to Razorpay and the provider would have billed list while the page
    // advertised a discount.
    //
    // Under the authored-price model the discount IS applicable — checkout selects a different
    // Razorpay Plan object, priced at the promo amount. So the guard inverts: the danger is no
    // longer "a discount we cannot apply", it is "a promo price with no Plan object behind it".
    // Same protection (never charge more than we advertised), different trigger.
    //
    // The Plan-ID check itself is below, once the provider is known — a promo price is only
    // meaningful relative to a specific provider's Plan objects.
    const promoApplies =
      resolved != null &&
      resolved.campaignId != null &&
      resolved.effectivePrice !== resolved.regularPrice;

    const finalPrice = resolved
      ? resolved.effectivePrice
      : billingPeriod === 'annual'
        ? planConfig.annualPrice
        : planConfig.price;

    // Get appropriate provider based on currency/region
    const provider = paymentProviderFactory.getProviderByCurrency(currency) || paymentProviderFactory.getProvider(region);
    const providerName = provider.getProviderName() as PaymentProviderType;

    // Get provider-specific plan ID. Under a live promo this resolves to the promo's own Plan
    // object, never the list-price one.
    const promoCode = promoApplies ? (resolved!.campaignId as string) : undefined;
    const externalPlanId = this.getExternalPlanId(planTier, providerName, billingPeriod, promoCode);

    if (!externalPlanId && promoCode) {
      // The inverted guard: we advertised a promo price but no Plan object exists to charge it.
      // Falling back to the list-price plan here would bill the customer MORE than the page
      // showed them, which is the exact failure the old guard existed to prevent.
      throw new BadRequestException({
        code: 'PROMO_PLAN_NOT_CONFIGURED',
        message:
          `Campaign "${promoCode}" advertises a promotional price for ${planTier} ${billingPeriod}, ` +
          `but no ${providerName} Plan is configured for it ` +
          `(expected RAZORPAY_PLAN_${planTier}_${billingPeriod === 'annual' ? 'ANNUAL' : 'MONTHLY'}_${promoCode.toUpperCase()}). ` +
          `Blocking rather than charging the list price.`,
      });
    }

    if (!externalPlanId) {
      // US-PAY-130 AC1: a plan whose provider id is not set cannot be bought yet — 503, never an older plan.
      throw new ServiceUnavailableException({
        code: 'plan_not_configured',
        message: `Plan ${planTier} (${billingPeriod}) is not available for ${providerName} yet.`,
      });
    }

    // US-PAY-130 AC2: the charge is the price plus 18% GST, in integer paise; the row keeps base, GST and total.
    const charge = withGst(finalPrice);

    // PT-03 fix: Cancel any existing active or pending subscription before creating a new one
    const existingSubscription = await this.storage.getCurrentSubscriptionByUserId(userId);
    if (existingSubscription) {
      try {
        const existingProvider = paymentProviderFactory.getProvider(null, existingSubscription.paymentProvider as PaymentProviderType);
        await existingProvider.cancelSubscription(existingSubscription.externalSubscriptionId, false);
        await this.storage.updateSubscription(existingSubscription.id, {
          status: SubscriptionStatus.CANCELLED,
          cancelledAt: new Date(),
        });
      } catch (cancelErr: unknown) {
        const desc = this.providerCancelErrorDescription(cancelErr);
        if (this.isBenignSubscriptionCancelFailure(desc)) {
          this.logger.debug(
            `Prior subscription ${existingSubscription.externalSubscriptionId} not cancelled via API (expected): ${desc}`,
          );
          try {
            await this.storage.updateSubscription(existingSubscription.id, {
              status: SubscriptionStatus.EXPIRED,
              cancelledAt: new Date(),
            });
          } catch (syncErr: unknown) {
            this.logger.warn(
              `Could not sync local subscription to EXPIRED: ${this.providerCancelErrorDescription(syncErr)}`,
            );
          }
        } else {
          this.logger.warn(
            `Failed to cancel existing subscription before upgrade (ext=${existingSubscription.externalSubscriptionId}): ${desc}`,
          );
        }
        // Continue anyway — do not block new subscription creation
      }
    }

    // Get or create customer ID for this provider
    let externalCustomerId: string | null = null;
    if (providerName === 'RAZORPAY') {
      externalCustomerId = user.razorpayCustomerId;
    } else if (providerName === 'STRIPE') {
      externalCustomerId = user.stripeCustomerId;
    } else if (providerName === 'PADDLE') {
      externalCustomerId = user.paddleCustomerId;
    }

    if (!externalCustomerId) {
      let customer: { id: string };
      try {
        customer = await provider.createCustomer(user.email, user.name || user.email);
      } catch (createCustomerErr: any) {
        throw createCustomerErr;
      }
      externalCustomerId = customer.id;

      // Update user with customer ID
      const updateData: Partial<{
        razorpayCustomerId: string;
        stripeCustomerId: string;
        paddleCustomerId: string;
      }> = {};
      if (providerName === 'RAZORPAY') {
        updateData.razorpayCustomerId = externalCustomerId;
      } else if (providerName === 'STRIPE') {
        updateData.stripeCustomerId = externalCustomerId;
      } else if (providerName === 'PADDLE') {
        updateData.paddleCustomerId = externalCustomerId;
      }

      await this.storage.updateUser(userId, updateData);
    }

    // For Stripe, use Checkout Sessions instead of direct subscription creation
    let checkoutUrl: string | undefined;
    let providerSubscription: any;

    if (providerName === 'STRIPE') {
      // Import StripeProvider to use createCheckoutSession
      const { StripeProvider } = await import('../../../../../server/payments/providers/stripe.provider');
      const stripeProvider = new StripeProvider();

      // Use Stripe Checkout Session for a hosted checkout experience
      const baseUrl = process.env.BASE_URL || 'http://localhost:5000';
      let checkout: { sessionId: string; url: string };
      try {
        checkout = await stripeProvider.createCheckoutSession({
          priceId: externalPlanId,
          customerId: externalCustomerId,
          successUrl: successUrl || `${baseUrl}/dashboard?payment=success`,
          cancelUrl: cancelUrl || `${baseUrl}/pricing?payment=cancelled`,
        });
      } catch (stripeErr: any) {
        throw stripeErr;
      }

      checkoutUrl = checkout.url;

      // Create a placeholder subscription - it will be confirmed via webhook
      providerSubscription = {
        id: checkout.sessionId,
        customerId: externalCustomerId,
        planId: externalPlanId,
        status: 'PENDING',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // +30 days
        amount: charge.totalPaise, // minor units of planCurrency (guarded === currency above), GST included
        currency: planCurrency,
        provider: 'STRIPE',
      };
    } else {
      try {
        providerSubscription = await provider.createSubscription({
          planId: externalPlanId,
          customerId: externalCustomerId,
          totalCount: billingPeriod === 'annual' ? 1 : 12, // 1 year or 12 months
          quantity: 1,
          notify: true,
        });
      } catch (razorpayErr: any) {
        throw razorpayErr;
      }
    }

    // Create subscription record in database
    const subscriptionId = randomUUID();
    const now = new Date();
    let subscription: any;
    try {
      subscription = await this.storage.createSubscription({
      id: subscriptionId,
      userId,
      organizationId: user.organizationId,
      paymentProvider: providerName as PaymentProvider,
      externalSubscriptionId: providerSubscription.id,
      externalPlanId: externalPlanId,
      externalCustomerId: externalCustomerId,
      planTier,
      status: SubscriptionStatus.PENDING, // PT-04 fix: stays PENDING until webhook fires
      billingPeriod: billingPeriod === 'annual' ? 'ANNUAL' : 'MONTHLY',
      currentPeriodStart: providerSubscription.currentPeriodStart,
      currentPeriodEnd: providerSubscription.currentPeriodEnd,
      amount: charge.totalPaise, // minor units of planCurrency (guarded === currency above), GST included
      baseAmount: charge.basePaise,
      gstAmount: charge.gstPaise,
      currency: planCurrency,
      cancelAtPeriodEnd: false,
      cancelledAt: null,
    });
    } catch (storageErr: any) {
      throw storageErr;
    }

    // PT-04 fix: Do NOT upgrade org plan here.
    // Org plan is upgraded in handleSubscriptionCharged() on the first successful invoice
    // (subscription.charged). Authenticated-only subs (e.g. UPI mandate, 0 invoices) stay PENDING.

    // Consume one campaign redemption now that the subscription exists at the promo price.
    // Before this, `redemptionsUsed` was read to enforce the cap but incremented nowhere, so a
    // "Founding 100" would never have stopped at 100.
    //
    // Counted at creation rather than on the webhook because the promo Plan is already locked in
    // at this point — the customer is on it whether or not the first charge later succeeds. That
    // can slightly over-count against abandoned checkouts; the alternative (counting on
    // `subscription.charged`) lets an unbounded number of people hold promo-plan subscriptions
    // while the counter reads zero, which is the worse failure for a capped campaign.
    //
    // Never fatal: the subscription is already created, and failing the request here would tell a
    // customer their checkout failed when it did not.
    if (promoCode && this.pricingResolution) {
      try {
        await this.campaignService?.tryConsumeRedemption(promoCode);
      } catch (err) {
        this.logger.error(
          `Failed to consume a redemption for campaign "${promoCode}" after creating ` +
            `subscription ${subscriptionId} — the cap may now under-count: ` +
            `${err instanceof Error ? err.message : err}`,
        );
      }
    }

    return {
      subscription,
      providerSubscription,
      provider: providerName,
      shortUrl: providerSubscription.shortUrl,
      checkoutUrl,
    };
  }

  /**
   * Get current subscription for a user.
   * For PENDING Razorpay subscriptions: polls Razorpay and promotes to ACTIVE if the first
   * invoice has been charged (status = 'active'). Also heals invalid period dates.
   */
  async getCurrentSubscription(userId: string) {
    const subscription = await this.storage.getCurrentSubscriptionByUserId(userId);
    if (!subscription) return null;

    if (subscription.status === SubscriptionStatus.PENDING && subscription.paymentProvider === 'RAZORPAY') {
      try {
        const provider = paymentProviderFactory.getProvider(null, 'RAZORPAY');
        const refreshed = await provider.fetchSubscription(subscription.externalSubscriptionId);
        if (refreshed.status === 'active') {
          const updates: any = { status: SubscriptionStatus.ACTIVE };
          if (refreshed.currentPeriodEnd.getTime() > 86400000) {
            updates.currentPeriodStart = refreshed.currentPeriodStart;
            updates.currentPeriodEnd = refreshed.currentPeriodEnd;
          }
          await this.storage.updateSubscription(subscription.id, updates);
          await this.upgradeOrganizationForActiveSubscription({
            id: subscription.id,
            organizationId: subscription.organizationId,
            planTier: subscription.planTier as PlanTier,
          });
          return this.storage.getSubscription(subscription.id);
        }
      } catch (err) {
        this.logger.warn(`Failed to sync PENDING subscription from Razorpay: ${err?.message || err}`);
      }
      return subscription;
    }

    const periodEndTime = new Date(subscription.currentPeriodEnd).getTime();
    const isEpochOrInvalid = Number.isNaN(periodEndTime) || periodEndTime < 86400000;

    if (isEpochOrInvalid && subscription.paymentProvider === 'RAZORPAY') {
      try {
        const provider = paymentProviderFactory.getProvider(null, 'RAZORPAY');
        const refreshed = await provider.fetchSubscription(subscription.externalSubscriptionId);
        if (refreshed.currentPeriodEnd.getTime() > 86400000) {
          await this.storage.updateSubscription(subscription.id, {
            currentPeriodStart: refreshed.currentPeriodStart,
            currentPeriodEnd: refreshed.currentPeriodEnd,
          });
          return this.storage.getSubscription(subscription.id);
        }
      } catch (err) {
        this.logger.warn(`Failed to refresh subscription dates from Razorpay: ${err?.message || err}`);
      }
    }

    return subscription;
  }

  /**
   * Upgrade/downgrade subscription plan
   */
  async updateSubscriptionPlan(userId: string, newPlanTier: PlanTier) {
    const currentSubscription = await this.getCurrentSubscription(userId);
    if (!currentSubscription) {
      throw new NotFoundException('No active subscription found');
    }

    const newPlanConfig = PLAN_CONFIG[newPlanTier];
    const providerName = currentSubscription.paymentProvider as PaymentProviderType;
    if (!isSellableTier(newPlanTier)) {
      throw new BadRequestException({ code: 'plan_retired', message: `The ${newPlanTier} plan cannot be bought.` });
    }
    // US-PAY-130: the same strict lookup as checkout — the new plan at the subscription's interval, never a legacy id.
    const period: 'monthly' | 'annual' = currentSubscription.billingPeriod === 'ANNUAL' ? 'annual' : 'monthly';
    const newExternalPlanId = this.getExternalPlanId(newPlanTier, providerName, period);
    if (!newExternalPlanId) {
      throw new ServiceUnavailableException({ code: 'plan_not_configured', message: `Plan ${newPlanTier} (${period}) is not available for ${providerName} yet.` });
    }
    const newCharge = withGst(period === 'annual' ? newPlanConfig.annualPrice : newPlanConfig.price);

    // Get provider and update subscription
    const provider = paymentProviderFactory.getProvider(null, providerName);
    await provider.updateSubscription(currentSubscription.externalSubscriptionId, {
      planId: newExternalPlanId,
      scheduleChangeAt: 'cycle_end',
    });

    // Update in database
    const updatedSubscription = await this.storage.updateSubscription(currentSubscription.id, {
      planTier: newPlanTier,
      externalPlanId: newExternalPlanId,
      amount: newCharge.totalPaise,
      baseAmount: newCharge.basePaise,
      gstAmount: newCharge.gstPaise,
    });

    if (!updatedSubscription) {
      throw new BadRequestException('Failed to update subscription');
    }

    // Update organization plan
    if (currentSubscription.organizationId) {
      await this.storage.updateOrganization(currentSubscription.organizationId, {
        planTier: newPlanTier,
        monthlyLimit: newPlanConfig.limit,
      });
    }

    return updatedSubscription;
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(userId: string, immediate: boolean = false) {
    const subscription = await this.getCurrentSubscription(userId);
    if (!subscription) {
      throw new NotFoundException('No active subscription found');
    }

    const isPending = subscription.status === SubscriptionStatus.PENDING;
    // Unpaid / in-checkout: no billing period to honor — cancel at provider now and clear local row.
    const cancelImmediately = immediate || isPending;

    const provider = paymentProviderFactory.getProvider(null, subscription.paymentProvider as PaymentProviderType);
    try {
      await provider.cancelSubscription(subscription.externalSubscriptionId, !cancelImmediately); // cancelAtCycleEnd
    } catch (providerErr: unknown) {
      const desc = this.providerCancelErrorDescription(providerErr);
      if (this.isBenignSubscriptionCancelFailure(desc)) {
        this.logger.debug(`Provider cancel treated as no-op: ${desc}`);
      } else if (isPending) {
        // Abandoned checkout: still clear local PENDING so Billing/Pricing recover even if Razorpay returns an edge-case error.
        this.logger.warn(
          `PENDING cancel: provider error (${desc}) — syncing local CANCELLED + FREE anyway`,
        );
      } else {
        throw new BadRequestException(desc || 'Failed to cancel subscription with payment provider');
      }
    }

    let updatedSubscription;
    if (cancelImmediately) {
      updatedSubscription = await this.storage.updateSubscription(subscription.id, {
        status: SubscriptionStatus.CANCELLED,
        cancelAtPeriodEnd: false,
        cancelledAt: new Date(),
      });
      if (subscription.organizationId) {
        await this.storage.updateOrganization(subscription.organizationId, {
          planTier: 'FREE',
          monthlyLimit: 3,
          activeSubscriptionId: null,
        });
      }
    } else {
      updatedSubscription = await this.storage.updateSubscription(subscription.id, {
        status: SubscriptionStatus.ACTIVE,
        cancelAtPeriodEnd: true,
        cancelledAt: null,
      });
    }

    if (!updatedSubscription) {
      throw new BadRequestException('Failed to cancel subscription');
    }

    return updatedSubscription;
  }

  /**
   * Get payment history for a user
   */
  /** US-PAY-130 AC3: each payment with its base, GST and total (worked back from the total for older rows). */
  async getPaymentHistory(userId: string) {
    const rows = await this.storage.getPaymentsByUserId(userId);
    return rows.map((row: any) => {
      const split = row.baseAmount != null && row.gstAmount != null
        ? { basePaise: row.baseAmount, gstPaise: row.gstAmount }
        : row.currency === 'INR' ? splitGst(row.amount) : { basePaise: null, gstPaise: null };
      return { ...row, baseAmount: split.basePaise, gstAmount: split.gstPaise };
    });
  }

  private razorpayStatusToUserMessage(rzpStatus: string): string {
    const map: Record<string, string> = {
      created:       'Your checkout was not completed. Please go to the Pricing page and subscribe again to activate your plan.',
      authenticated: 'Your payment method is registered and your first charge is being processed. This usually takes a few minutes.',
      active:        'Your plan is active.',
      pending:       'Your payment is being retried by our payment provider. Please check your payment method or contact support if this persists.',
      halted:        'Payment failed after multiple retries. Please update your payment method or contact support.',
      cancelled:     'Your subscription has been cancelled.',
      completed:     'Your subscription has completed all billing cycles.',
      expired:       'Your subscription has expired. Please visit the Pricing page to subscribe again.',
    };
    return map[rzpStatus] ?? 'Your payment is still being processed. Please wait a moment and try again.';
  }

  private async logSubscriptionEvent(data: {
    userId?: string;
    subscriptionId?: string;
    eventType: string;
    provider?: string;
    providerStatus?: string;
    localStatus?: string;
    promoted?: boolean;
    message?: string;
    metadata?: Record<string, any>;
  }): Promise<void> {
    try {
      await prisma.subscriptionEvent.create({
        data: {
          userId: data.userId,
          subscriptionId: data.subscriptionId,
          eventType: data.eventType,
          provider: data.provider,
          providerStatus: data.providerStatus,
          localStatus: data.localStatus,
          promoted: data.promoted ?? false,
          message: data.message,
          metadata: data.metadata as any,
        },
      });
    } catch (logErr: any) {
      this.logger.warn(`Failed to write SubscriptionEvent log: ${logErr?.message}`);
    }
  }

  /**
   * Force-sync subscription status from Razorpay.
   * Promotes PENDING → ACTIVE only when Razorpay reports at least one paid
   * billing cycle (`paid_count >= 1`). Provider status alone — including
   * `active` — is not proof that money was collected; see the note at the
   * promotion check below for the production measurement behind that.
   * Logs every attempt to SubscriptionEvent table.
   * Returns a user-friendly message only — raw provider status is never exposed to the frontend.
   */
  async syncSubscriptionFromProvider(userId: string): Promise<{
    localStatus: string;
    promoted: boolean;
    message: string;
  }> {
    const subscription = await this.storage.getCurrentSubscriptionByUserId(userId);
    if (!subscription) {
      return { localStatus: 'NONE', promoted: false, message: 'No active subscription found on your account.' };
    }

    if (subscription.status !== SubscriptionStatus.PENDING) {
      return { localStatus: subscription.status, promoted: false, message: 'Your plan is already active.' };
    }

    if (subscription.paymentProvider !== 'RAZORPAY') {
      return { localStatus: subscription.status, promoted: false, message: 'Automatic sync is not available for your payment method. Please contact support.' };
    }

    try {
      const provider = paymentProviderFactory.getProvider(null, 'RAZORPAY');
      const refreshed = await provider.fetchSubscription(subscription.externalSubscriptionId);
      const rzpStatus = String(refreshed.status ?? '').toLowerCase();

      // 'created' = checkout was opened but never completed — abandon it so the user can re-subscribe
      if (rzpStatus === 'created') {
        await this.storage.updateSubscription(subscription.id, {
          status: SubscriptionStatus.CANCELLED,
          cancelledAt: new Date(),
        });
        await this.logSubscriptionEvent({
          userId,
          subscriptionId: subscription.id,
          eventType: 'sync_attempt',
          provider: 'RAZORPAY',
          providerStatus: rzpStatus,
          localStatus: 'CANCELLED',
          promoted: false,
          message: 'Stale created-status subscription abandoned; user can now re-subscribe',
        });
        this.logger.log(`Sync abandoned stale subscription ${subscription.id} (Razorpay: created)`);
        return {
          localStatus: 'CANCELLED',
          promoted: false,
          message: 'Your previous checkout was not completed. You can now select a plan and subscribe.',
        };
      }

      // ── Entitlement requires a captured payment ───────────────────────────
      // This previously promoted on `rzpStatus === 'active' || 'authenticated'`.
      // Neither is proof that money moved:
      //
      //   • `authenticated` means only that the mandate is registered. On a UPI
      //     mandate that costs the customer a ₹5 authorisation which Razorpay
      //     auto-refunds in the same minute.
      //   • `active` is not proof either. Measured on production 2026-10-16/17:
      //     Razorpay reported `status: 'active'` with `paid_count: 0` for 32
      //     hours between the mandate authorisation and the first capture.
      //
      // The result was a paid plan granted for ₹0, with no path that took it
      // back if the first charge later failed. Promote only on a positive
      // paid-cycle count — the one signal that says an invoice was collected.
      //
      // Fail closed when the provider does not report the count: "unknown" is
      // not "paid". Razorpay always reports it; this guards other providers.
      const paidCount = refreshed.paidCount;
      const hasCapturedPayment = typeof paidCount === 'number' && paidCount >= 1;

      if (!hasCapturedPayment) {
        this.logger.log(
          `Sync declined promotion for subscription ${subscription.id}: ` +
            `Razorpay=${rzpStatus}, paidCount=${paidCount ?? 'not reported'} — ` +
            `entitlement requires a captured payment`,
        );
      }

      const shouldPromote = hasCapturedPayment;

      if (shouldPromote) {
        const updates: any = { status: SubscriptionStatus.ACTIVE };
        if (refreshed.currentPeriodEnd && refreshed.currentPeriodEnd.getTime() > 86400000) {
          updates.currentPeriodStart = refreshed.currentPeriodStart;
          updates.currentPeriodEnd = refreshed.currentPeriodEnd;
        }
        await this.storage.updateSubscription(subscription.id, updates);
        await this.upgradeOrganizationForActiveSubscription({
          id: subscription.id,
          organizationId: subscription.organizationId,
          planTier: subscription.planTier as PlanTier,
        });
        await this.logSubscriptionEvent({
          userId,
          subscriptionId: subscription.id,
          eventType: 'status_promoted',
          provider: 'RAZORPAY',
          providerStatus: rzpStatus,
          localStatus: 'ACTIVE',
          promoted: true,
          message: 'PENDING promoted to ACTIVE via force-sync',
        });
        this.logger.log(`Sync promoted subscription ${subscription.id} PENDING→ACTIVE (Razorpay: ${rzpStatus})`);
        return { localStatus: 'ACTIVE', promoted: true, message: 'Your plan has been activated successfully!' };
      }

      // `active` with nothing collected must not report "Your plan is active" —
      // that is the state the user is being told we cannot yet grant.
      const userMessage =
        rzpStatus === 'active' && !hasCapturedPayment
          ? 'Your payment method is registered and your first charge is being processed. Your plan activates as soon as it is collected.'
          : this.razorpayStatusToUserMessage(rzpStatus);
      await this.logSubscriptionEvent({
        userId,
        subscriptionId: subscription.id,
        eventType: 'sync_attempt',
        provider: 'RAZORPAY',
        providerStatus: rzpStatus,
        localStatus: subscription.status,
        promoted: false,
        message: userMessage,
      });
      this.logger.log(`Sync checked subscription ${subscription.id}: Razorpay=${rzpStatus}, no promotion`);
      return { localStatus: subscription.status, promoted: false, message: userMessage };

    } catch (err: any) {
      const errMsg = err?.message || 'unknown error';
      await this.logSubscriptionEvent({
        userId,
        subscriptionId: subscription.id,
        eventType: 'sync_error',
        provider: 'RAZORPAY',
        localStatus: subscription.status,
        promoted: false,
        message: errMsg,
      });
      this.logger.warn(`syncSubscriptionFromProvider failed for user ${userId}: ${errMsg}`);
      return { localStatus: subscription.status, promoted: false, message: 'Unable to check your subscription status right now. Please try again in a moment.' };
    }
  }

  /**
   * Verify RazorPay payment signature
   */
  async verifyPayment(
    razorpayPaymentId: string,
    razorpaySubscriptionId: string,
    razorpaySignature: string,
  ): Promise<boolean> {
    const provider = paymentProviderFactory.getProvider(null, 'RAZORPAY');
    const isValid = provider.verifyPaymentSignature?.(
      razorpaySubscriptionId,
      razorpayPaymentId,
      razorpaySignature,
    );
    return isValid || false;
  }

  /**
   * Get provider info for frontend
   */
  getProviderInfo(currency?: string, region?: string) {
    return paymentProviderFactory.getProviderInfo(currency, region);
  }

  /**
   * Get available plans. `configured: true` means the tier has a payment provider plan ID
   * set up (or is free). Frontend uses this to gate checkout vs Contact-us CTA.
   */
  getAvailablePlans() {
    return Object.entries(PLAN_CONFIG).map(([tier, config]) => {
      const externalPlanId = this.getExternalPlanId(tier as PlanTier, 'RAZORPAY', 'monthly');
      return {
        tier,
        ...config,
        // US-PAY-125: a retired tier (Brokerage) is never offered, whatever env says.
        sellable: config.price === 0 || isSellableTier(tier),
        configured: tier !== 'BROKERAGE' && (config.price === 0 || externalPlanId.length > 0),
      };
    });
  }

  // ==========================================
  // WEBHOOK HANDLERS (Called from Express webhook routes)
  // ==========================================

  /**
   * PT-04: Org tier/limits only after a successful subscription invoice (subscription.charged).
   * Not used for subscription.authenticated — Razorpay can be Authenticated with 0 invoices charged.
   */
  private async upgradeOrganizationForActiveSubscription(subscription: {
    id: string;
    organizationId: string | null;
    planTier: PlanTier;
  }): Promise<void> {
    if (!subscription.organizationId) return;
    const planConfig = PLAN_CONFIG[subscription.planTier];
    await this.storage.updateOrganization(subscription.organizationId, {
      planTier: subscription.planTier,
      monthlyLimit: planConfig.limit,
      activeSubscriptionId: subscription.id,
    });
    // US-PAY-126 AC3: the cycle's credits (or an upgrade's top-up) are granted as soon as the payment lands; the first
    // balance read would grant them anyway, so a failure here is logged, never thrown.
    await this.credits.grantAfterPayment(subscription.organizationId);
  }

  /**
   * Razorpay: subscription.authenticated (and sometimes subscription.activated) means the
   * mandate / payment method is registered — not necessarily that the first recurring invoice was paid.
   * UPI test flows can complete “success” here while Dashboard still shows 0 of N invoices charged.
   * We keep PENDING and do not upgrade the org until subscription.charged (see handleSubscriptionCharged).
   */
  async handleSubscriptionActivated(event: any, provider: PaymentProviderType): Promise<void> {
    const externalSubId = this.extractSubscriptionId(event, provider);
    const subscription = await this.storage.getSubscriptionByExternalId(externalSubId, provider as PaymentProvider);

    if (!subscription) return;

    this.logger.log(
      `Webhook ${provider} subscription.authenticated/activated for ${externalSubId}: acknowledged; ACTIVE + org upgrade on subscription.charged only`,
    );
  }

  /**
   * Handle subscription charged webhook (payment success)
   */
  async handleSubscriptionCharged(event: any, provider: PaymentProviderType): Promise<void> {
    const externalSubId = this.extractSubscriptionId(event, provider);
    const paymentData = this.extractPaymentData(event, provider);

    // Find subscription
    const subscription = await this.storage.getSubscriptionByExternalId(externalSubId, provider as PaymentProvider);
    if (!subscription) return;

    // Check for duplicate payment (idempotency)
    const existingPayment = await this.storage.getPaymentByExternalId(paymentData.id, provider as PaymentProvider);
    if (existingPayment) {
      const latest = await this.storage.getSubscriptionByExternalId(externalSubId, provider as PaymentProvider);
      if (latest?.status === SubscriptionStatus.PENDING) {
        this.logger.warn(
          `subscription.charged replay: payment ${paymentData.id} already stored but subscription still PENDING — activating`,
        );
        await this.storage.updateSubscription(latest.id, { status: SubscriptionStatus.ACTIVE });
        await this.upgradeOrganizationForActiveSubscription(latest);
      } else {
        this.logger.debug('Payment already processed, skipping');
      }
      return;
    }

    // US-PAY-111 AC4: recorded amount should match PLAN_CONFIG for this tier exactly. A mismatch
    // (e.g. Razorpay dashboard price drift from PLAN_CONFIG) is logged as a warning, not silently
    // trusted -- but never blocks activation; Razorpay's charge is still the real, authoritative
    // amount, PLAN_CONFIG is just what we expect it to be.
    // US-PAY-130: the expectation is GST-inclusive — the total recorded at checkout (which covers a promo price), else
    // the plan's list price for the subscription's interval plus GST.
    const period: 'monthly' | 'annual' = subscription.billingPeriod === 'ANNUAL' ? 'annual' : 'monthly';
    const listCharge = withGst(period === 'annual' ? PLAN_CONFIG[subscription.planTier].annualPrice : PLAN_CONFIG[subscription.planTier].price);
    const expectedPaise = subscription.gstAmount != null && subscription.amount > 0 ? subscription.amount : listCharge.totalPaise;
    if (paymentData.amount !== expectedPaise) {
      this.logger.warn(
        `subscription.charged amount mismatch for ${subscription.planTier}: ` +
          `Razorpay charged ${paymentData.amount} paise, expected ${expectedPaise} paise incl. GST ` +
          `(subscription ${subscription.id})`,
      );
    }
    // The charge's split: as recorded at checkout when the amount matches it, else worked back from the total.
    const split = subscription.gstAmount != null && subscription.baseAmount != null && paymentData.amount === subscription.amount
      ? { basePaise: subscription.baseAmount, gstPaise: subscription.gstAmount, totalPaise: subscription.amount }
      : splitGst(paymentData.amount);

    // Create payment record
    const paymentId = randomUUID();
    await this.storage.createPayment({
      id: paymentId,
      userId: subscription.userId,
      subscriptionId: subscription.id,
      paymentProvider: provider as PaymentProvider,
      externalPaymentId: paymentData.id,
      externalOrderId: paymentData.orderId || null,
      externalInvoiceId: paymentData.invoiceId || null,
      // Deliberately null on webhook-created rows. The webhook signature is an
      // HMAC over the raw request body; stored on its own, without those exact
      // bytes, it can never be re-verified — it would be audit theatre. The
      // re-verifiable one is HMAC(subscriptionId|paymentId), which we can
      // recompute on demand from ids already on this row, so persisting it
      // would add nothing either.
      signature: null,
      amount: paymentData.amount,
      baseAmount: split.basePaise,
      gstAmount: split.gstPaise,
      currency: paymentData.currency,
      status: PaymentStatus.CAPTURED,
      method: paymentData.method || null,
      errorCode: null,
      errorDescription: null,
    });

    const periodUpdate = {
      currentPeriodStart: paymentData.periodStart,
      currentPeriodEnd: paymentData.periodEnd,
    };

    if (subscription.status === SubscriptionStatus.PENDING) {
      await this.storage.updateSubscription(subscription.id, {
        ...periodUpdate,
        status: SubscriptionStatus.ACTIVE,
      });
      await this.upgradeOrganizationForActiveSubscription(subscription);
    } else {
      await this.storage.updateSubscription(subscription.id, periodUpdate);
    }

    // Invoice record. The model existed with no writer anywhere, so the table sat
    // empty through a successful capture and there was nothing to raise a receipt
    // from or reconcile against. Best-effort: a failure here must never cost the
    // customer their activation, which has already happened above.
    if (paymentData.invoiceId) {
      try {
        await prisma.invoice.upsert({
          where: { externalInvoiceId: paymentData.invoiceId },
          // Idempotent on webhook replay: Razorpay redelivers, and
          // externalInvoiceId is unique.
          update: { amountPaid: paymentData.amount, amountDue: 0, status: 'paid', paidAt: new Date() },
          create: {
            userId: subscription.userId,
            paymentProvider: provider as PaymentProvider,
            externalInvoiceId: paymentData.invoiceId,
            externalSubscriptionId: externalSubId || null,
            amount: paymentData.amount,
            amountPaid: paymentData.amount,
            amountDue: 0,
            currency: paymentData.currency,
            status: 'paid',
            issuedAt: new Date(),
            paidAt: new Date(),
          },
        });
      } catch (invoiceErr: unknown) {
        this.logger.warn(
          `Could not write Invoice for ${paymentData.invoiceId}: ` +
            (invoiceErr instanceof Error ? invoiceErr.message : String(invoiceErr)),
        );
      }
    } else {
      this.logger.warn(
        `subscription.charged for ${externalSubId} carried no invoice_id — no Invoice row written`,
      );
    }

    // AC1/AC4: Send receipt email for both initial activation and renewal charges.
    // Wrapped in try/catch so email failure never breaks webhook processing (AC3).
    try {
      const orgName = subscription.organization?.name ?? subscription.user?.name ?? '';
      const paymentDate = new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const { subject, html } = paymentReceiptTemplate({
        userName: subscription.user.name ?? subscription.user.email,
        planTier: subscription.planTier,
        billingPeriod: subscription.billingPeriod ?? 'MONTHLY',
        // US-PAY-130 AC3: base, GST 18% and total, and the business GSTIN from configuration.
        basePaise: split.basePaise,
        gstPaise: split.gstPaise,
        totalPaise: split.totalPaise,
        gstin: businessGstin(),
        paymentDate,
        paymentId: paymentData.id,
        orgName,
      });
      await this.emailService?.send({ to: subscription.user.email, subject, html });
    } catch (receiptErr: unknown) {
      this.logger.warn(
        `Failed to send receipt email for payment ${paymentData.id}: ` +
          (receiptErr instanceof Error ? receiptErr.message : String(receiptErr)),
      );
    }
  }

  /**
   * Handle subscription cancelled webhook
   */
  async handleSubscriptionCancelled(event: any, provider: PaymentProviderType): Promise<void> {
    const externalSubId = this.extractSubscriptionId(event, provider);
    const subscription = await this.storage.getSubscriptionByExternalId(externalSubId, provider as PaymentProvider);

    if (!subscription) return;

    await this.storage.updateSubscription(subscription.id, {
      status: SubscriptionStatus.CANCELLED,
      cancelledAt: new Date(),
    });

    // Downgrade organization to FREE
    if (subscription.organizationId) {
      await this.storage.updateOrganization(subscription.organizationId, {
        planTier: 'FREE',
        monthlyLimit: 3,
        activeSubscriptionId: null,
      });
    }
  }

  /**
   * A refund was issued against a payment — F17.
   *
   * Nothing handled refunds before this: no case in the webhook switch, no logic
   * in the service. After a real ₹5,478 refund on 2026-10-19 the Payment row still
   * read `CAPTURED ₹5,499`, so every consumer of that table — revenue reporting,
   * reconciliation, dispute evidence — was reading a number that was wrong with no
   * way to know.
   *
   * Two things worth knowing about the amounts:
   *
   *  • A refund is rarely for the full charge. The provider's fee is not
   *    refundable, so a "full refund" of ₹5,499 returned ₹5,478. `refundedAmount`
   *    is the source of truth for money returned; never derive it from `amount`.
   *  • Refunds can be partial by intent, and there can be several against one
   *    payment. Amounts are therefore accumulated, not overwritten.
   *
   * `status` moves to REFUNDED on any refund. The enum has no partial state, and
   * for subscription lifecycle purposes a reversed charge is reversed; callers
   * needing the exact figure read `refundedAmount`.
   */
  async handleRefund(event: any, provider: PaymentProviderType): Promise<void> {
    const refund = event?.payload?.refund?.entity || {};
    const externalPaymentId = refund.payment_id;

    if (!externalPaymentId) {
      this.logger.warn(`Webhook ${provider} refund event carried no payment_id — ignored`);
      return;
    }

    const payment = await this.storage.getPaymentByExternalId(
      externalPaymentId,
      provider as PaymentProvider,
    );

    if (!payment) {
      this.logger.warn(
        `Webhook ${provider} refund for unknown payment ${externalPaymentId} — ignored`,
      );
      return;
    }

    // Idempotency: the provider redelivers, and refund.created is normally
    // followed by refund.processed for the same refund id.
    if (payment.externalRefundId === refund.id) {
      this.logger.log(
        `Webhook ${provider} refund ${refund.id} already recorded on payment ${payment.id} — no change`,
      );
      return;
    }

    const refundAmount = typeof refund.amount === 'number' ? refund.amount : 0;
    const totalRefunded = (payment.refundedAmount ?? 0) + refundAmount;

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.REFUNDED,
        refundedAmount: totalRefunded,
        refundedAt: new Date(),
        externalRefundId: refund.id ?? null,
      },
    });

    const partial = totalRefunded < payment.amount;
    this.logger.warn(
      `Webhook ${provider} refund ${refund.id} on payment ${payment.id}: ` +
        `${totalRefunded} of ${payment.amount} ${payment.currency} returned` +
        `${partial ? ' (partial — provider fee is not refundable)' : ''}`,
    );

    await this.logSubscriptionEvent({
      userId: payment.userId,
      subscriptionId: payment.subscriptionId ?? undefined,
      eventType: 'payment.refunded',
      provider,
      localStatus: PaymentStatus.REFUNDED,
      promoted: false,
      message: `Refund of ${totalRefunded} recorded against a charge of ${payment.amount}.`,
      metadata: { externalPaymentId, externalRefundId: refund.id, refundAmount, totalRefunded },
    });
  }

  /**
   * `subscription.pending` — a recurring charge failed and the provider is retrying.
   *
   * Razorpay fires this alongside `payment.failed` for the same failed cycle.
   * `handlePaymentFailed` owns the Payment row and the customer email; this handler
   * owns only the subscription status, so the two do not duplicate each other's work
   * and the customer is not emailed twice about one failure.
   *
   * `PAST_DUE` is not an entitling status (see `UsageLimitService.ENTITLING_STATUSES`),
   * so writing it here is what actually withdraws the paid allowance.
   */
  async handleSubscriptionChargeRetrying(event: any, provider: PaymentProviderType): Promise<void> {
    const externalSubId = this.extractSubscriptionId(event, provider);
    const subscription = await this.storage.getSubscriptionByExternalId(
      externalSubId,
      provider as PaymentProvider,
    );

    if (!subscription) {
      this.logger.warn(
        `Webhook ${provider} subscription.pending for unknown subscription ${externalSubId} — ignored`,
      );
      return;
    }

    if (subscription.status === SubscriptionStatus.PAST_DUE) {
      this.logger.log(
        `Webhook ${provider} subscription.pending for ${externalSubId}: already PAST_DUE, no change`,
      );
      return;
    }

    await this.storage.updateSubscription(subscription.id, {
      status: SubscriptionStatus.PAST_DUE,
    });

    this.logger.warn(
      `Webhook ${provider} subscription.pending for ${externalSubId}: ` +
        `${subscription.status} → PAST_DUE (provider is retrying the charge)`,
    );

    await this.logSubscriptionEvent({
      userId: subscription.userId,
      subscriptionId: subscription.id,
      eventType: 'subscription.pending',
      provider,
      providerStatus: 'pending',
      localStatus: SubscriptionStatus.PAST_DUE,
      promoted: false,
      message: 'Recurring charge failed; provider is retrying. Paid entitlement withdrawn until it succeeds.',
    });
  }

  /**
   * `subscription.halted` — the provider has exhausted its retries and stopped.
   *
   * This is the terminal failure signal for a recurring charge, and the one that was
   * missing entirely: before this handler, a halted subscription kept whatever status
   * it last held.
   *
   * The organisation's `planTier` is deliberately **not** rewritten. Entitlement is
   * resolved from subscription status at read time, so `HALTED` already withdraws the
   * allowance, and leaving the tier stamped means a customer who fixes their payment
   * method is restored by a single status change rather than a re-provisioning.
   * `handleSubscriptionCancelled` does downgrade the org, because cancellation is the
   * customer's own decision and is not expected to be undone.
   */
  async handleSubscriptionHalted(event: any, provider: PaymentProviderType): Promise<void> {
    const externalSubId = this.extractSubscriptionId(event, provider);
    const subscription = await this.storage.getSubscriptionByExternalId(
      externalSubId,
      provider as PaymentProvider,
    );

    if (!subscription) {
      this.logger.warn(
        `Webhook ${provider} subscription.halted for unknown subscription ${externalSubId} — ignored`,
      );
      return;
    }

    if (subscription.status === SubscriptionStatus.HALTED) {
      this.logger.log(
        `Webhook ${provider} subscription.halted for ${externalSubId}: already HALTED, no change`,
      );
      return;
    }

    await this.storage.updateSubscription(subscription.id, {
      status: SubscriptionStatus.HALTED,
    });

    this.logger.warn(
      `Webhook ${provider} subscription.halted for ${externalSubId}: ` +
        `${subscription.status} → HALTED (retries exhausted); org ${subscription.organizationId} ` +
        `keeps its tier stamp but loses entitlement until a charge succeeds`,
    );

    await this.logSubscriptionEvent({
      userId: subscription.userId,
      subscriptionId: subscription.id,
      eventType: 'subscription.halted',
      provider,
      providerStatus: 'halted',
      localStatus: SubscriptionStatus.HALTED,
      promoted: false,
      message: 'Provider exhausted charge retries. Paid entitlement withdrawn.',
    });
  }

  /**
   * Handle payment failed webhook
   */
  async handlePaymentFailed(event: any, provider: PaymentProviderType): Promise<void> {
    const paymentData = this.extractPaymentData(event, provider);
    const subscription = await this.storage.getSubscriptionByExternalId(
      paymentData.subscriptionId || '',
      provider as PaymentProvider,
    );

    if (!subscription) return;

    // Idempotency: skip if this payment failure was already recorded
    const existingPayment = await this.storage.getPaymentByExternalId(paymentData.id, provider as PaymentProvider);
    if (existingPayment) {
      console.log('Payment failure already processed, skipping');
      return;
    }

    // Record failed payment
    const paymentId = randomUUID();
    await this.storage.createPayment({
      id: paymentId,
      userId: subscription.userId,
      subscriptionId: subscription.id,
      paymentProvider: provider as PaymentProvider,
      externalPaymentId: paymentData.id,
      externalOrderId: paymentData.orderId || null,
      externalInvoiceId: null,
      signature: null,
      amount: paymentData.amount,
      currency: paymentData.currency,
      status: PaymentStatus.FAILED,
      method: paymentData.method || null,
      errorCode: paymentData.errorCode || null,
      errorDescription: paymentData.errorDescription || null,
    });

    // Update subscription status
    await this.storage.updateSubscription(subscription.id, { status: SubscriptionStatus.PAST_DUE });

    // AC1/AC2: Send payment-failed email. Wrapped in try/catch so failures never
    // break webhook processing (AC3) — subscription remains PAST_DUE regardless.
    try {
      const amountInRupees = Math.round(paymentData.amount / 100);
      const { subject, html } = paymentFailedTemplate({
        userName: subscription.user.name ?? subscription.user.email,
        planTier: subscription.planTier,
        amountInRupees,
        paymentId: paymentData.id,
      });
      await this.emailService?.send({ to: subscription.user.email, subject, html });
    } catch (failedEmailErr: unknown) {
      this.logger.warn(
        `Failed to send payment-failed email for payment ${paymentData.id}: ` +
          (failedEmailErr instanceof Error ? failedEmailErr.message : String(failedEmailErr)),
      );
    }
  }

  // ==========================================
  // HELPER METHODS
  // ==========================================

  private extractSubscriptionId(event: any, provider: PaymentProviderType): string {
    switch (provider) {
      case 'RAZORPAY':
        return event.payload?.subscription?.entity?.id || '';
      case 'STRIPE':
        return event.data?.object?.id || '';
      case 'PADDLE':
        return event.data?.subscription_id || '';
      default:
        return '';
    }
  }

  private extractPaymentData(event: any, provider: PaymentProviderType): {
    id: string;
    orderId?: string;
    subscriptionId?: string;
    amount: number;
    currency: string;
    method?: string;
    errorCode?: string;
    errorDescription?: string;
    /**
     * The provider's invoice id for this charge.
     *
     * Razorpay puts it on the payment entity of every subscription charge, and we
     * were dropping it. `Invoice.externalInvoiceId` is required and unique, so no
     * invoice record could be written without it — which is why that table held
     * zero rows through a fully successful capture.
     */
    invoiceId?: string;
    periodStart: Date;
    periodEnd: Date;
  } {
    switch (provider) {
      case 'RAZORPAY': {
        const payment = event.payload?.payment?.entity || {};
        const subscription = event.payload?.subscription?.entity || {};
        const now = Date.now() / 1000;
        const fallbackEnd = now + 30 * 24 * 60 * 60;
        const periodStart = subscription?.current_start && subscription.current_start > 0
          ? subscription.current_start
          : now;
        const periodEnd = subscription?.current_end && subscription.current_end > 0
          ? subscription.current_end
          : fallbackEnd;
        return {
          id: payment.id,
          orderId: payment.order_id,
          subscriptionId: subscription?.id || payment?.subscription_id,
          amount: payment.amount,
          currency: payment.currency,
          method: payment.method,
          invoiceId: payment.invoice_id,
          errorCode: payment.error_code,
          errorDescription: payment.error_description,
          periodStart: new Date(periodStart * 1000),
          periodEnd: new Date(periodEnd * 1000),
        };
      }
      case 'STRIPE': {
        const invoice = event.data?.object || {};
        return {
          id: invoice.payment_intent,
          subscriptionId: invoice.subscription,
          amount: invoice.amount_paid,
          currency: invoice.currency,
          periodStart: new Date((invoice.period_start || Date.now() / 1000) * 1000),
          periodEnd: new Date((invoice.period_end || Date.now() / 1000 + 30 * 24 * 60 * 60) * 1000),
        };
      }
      default:
        return {
          id: '',
          amount: 0,
          currency: 'INR',
          periodStart: new Date(),
          periodEnd: new Date(),
        };
    }
  }

  /** Human-readable message from provider/SDK cancel errors (avoids dumping raw objects in logs). */
  private providerCancelErrorDescription(err: unknown): string {
    if (err == null) return '';
    if (typeof err === 'string') return err;
    if (err instanceof Error && err.message) return err.message;
    const rec = err as Record<string, unknown>;
    const inner = rec.error as Record<string, unknown> | undefined;
    const fromInner =
      typeof inner?.description === 'string' ? inner.description : '';
    const fromRec = typeof rec.description === 'string' ? rec.description : '';
    const fromMsg = typeof rec.message === 'string' ? rec.message : '';
    if (fromInner) return fromInner;
    if (fromRec) return fromRec;
    if (fromMsg) return fromMsg;
    try {
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }

  /**
   * Provider cancel can fail harmlessly (already terminal, wrong state) or with Razorpay plain-object errors.
   * Used before upgrades and in user-initiated cancel.
   */
  private isBenignSubscriptionCancelFailure(description: string): boolean {
    const d = description.toLowerCase();
    return (
      (d.includes('not cancellable') && d.includes('expired')) ||
      d.includes('already cancelled') ||
      d.includes('already canceled') ||
      d.includes('already been cancelled') ||
      d.includes('subscription is cancelled') ||
      d.includes('subscription has been cancelled')
    );
  }
}
