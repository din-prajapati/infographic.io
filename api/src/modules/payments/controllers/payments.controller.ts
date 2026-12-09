import {
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
  Req,
  Inject,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Logger,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiSecurity, ApiQuery } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { PaymentsService, annualPlansEnabled, businessGstin } from '../services/payments.service';
import { UsageAnalyticsService } from '../services/usage-analytics.service';
import { PLAN_CONFIG } from '@shared/schema';
import { prisma } from '../../../database/prisma.client';
import {
  CreateSubscriptionDto,
  CancelSubscriptionDto,
  VerifyPaymentDto,
  UpdatePlanDto,
  InternalWebhookDto,
} from '../dto/payments.dto';
import { PlanTier } from '@prisma/client';
import { ValidatedBody } from '../../../common/validated-body.decorator';
import {
  isCheckoutDisabled,
  CHECKOUT_DISABLED_CODE,
  CHECKOUT_DISABLED_MESSAGE,
} from '../checkout-kill-switch';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  private readonly logger = new Logger(PaymentsController.name);

  constructor(
    @Inject(PaymentsService) private readonly paymentsService: PaymentsService,
    @Inject(UsageAnalyticsService) private readonly usageAnalyticsService: UsageAnalyticsService,
  ) {}

  /**
   * Refuse a money-taking request while the checkout kill-switch is engaged.
   *
   * Logged at `warn` on every refusal: BL-29's root cause was that nobody could
   * tell whether this gate was active, so silence here would reproduce it. The
   * log is the per-request evidence; `GET /health` reports the standing state.
   */
  private refuseIfCheckoutDisabled(route: string, userId?: string): void {
    if (!isCheckoutDisabled()) return;
    this.logger.warn(
      `Checkout kill-switch (BETA_MODE) refused ${route}` +
        (userId ? ` for user ${userId}` : '') +
        ' — set BETA_MODE=false and redeploy to re-enable.',
    );
    throw new ForbiddenException({
      code: CHECKOUT_DISABLED_CODE,
      message: CHECKOUT_DISABLED_MESSAGE,
    });
  }

  @Get('provider-info')
  @ApiOperation({ summary: 'Get payment provider configuration for frontend' })
  @ApiQuery({ name: 'currency', required: false, description: 'Currency code (e.g., INR, USD)' })
  @ApiQuery({ name: 'region', required: false, description: 'Region code (e.g., IN, US)' })
  async getProviderInfo(@Query('currency') currency?: string, @Query('region') region?: string) {
    return this.paymentsService.getProviderInfo(currency, region);
  }

  @Get('plans')
  @ApiOperation({ summary: 'Get all available subscription plans' })
  getPlans() {
    // US-PAY-130 AC4: the client hides the annual toggle while annual plans are off.
    return { plans: this.paymentsService.getAvailablePlans(), annualEnabled: annualPlansEnabled() };
  }

  @Post('create-subscription')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new subscription for authenticated user' })
  async createSubscription(@ValidatedBody(CreateSubscriptionDto) dto: CreateSubscriptionDto, @Req() req: any) {
    this.refuseIfCheckoutDisabled('create-subscription', req.user?.id);

    const userId = req.user.id;
    try {
      const result = await this.paymentsService.createSubscription(
        userId,
        dto.planTier,
        dto.currency || 'INR',
        dto.region,
        dto.successUrl,
        dto.cancelUrl,
        dto.billingPeriod || 'monthly',
      );
      return {
        success: true,
        subscription: result.subscription,
        provider: result.provider,
        providerSubscription: result.providerSubscription,
        shortUrl: result.shortUrl,
        checkoutUrl: result.checkoutUrl,
      };
    } catch (err: any) {
      let logMessage: string;
      try {
        logMessage =
          err?.message ??
          err?.response?.message ??
          err?.error?.description ??
          err?.description ??
          (typeof err === 'object' && err !== null ? JSON.stringify(err).slice(0, 500) : String(err)) ??
          'Unknown error';
      } catch {
        logMessage = 'Unknown error (serialization failed)';
      }
      this.logger.error('create-subscription failed', err?.stack ?? logMessage);
      if (err instanceof NotFoundException || err instanceof BadRequestException) {
        throw err;
      }
      const message =
        err?.message ??
        err?.response?.message ??
        err?.error?.description ??
        err?.description ??
        'Failed to create subscription';
      throw new InternalServerErrorException(message);
    }
  }

  @Post('subscription/sync')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Force-sync subscription status from payment provider (promotes PENDING → ACTIVE if provider confirms)' })
  async syncSubscription(@Req() req: any) {
    const userId = req.user.id;
    return this.paymentsService.syncSubscriptionFromProvider(userId);
  }

  @Get('subscription')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current subscription for authenticated user' })
  async getSubscription(@Req() req: any) {
    const userId = req.user.id;
    const organizationId = req.user.organizationId || userId;
    const subscription = await this.paymentsService.getCurrentSubscription(userId);

    // Include monthly usage for billing display.
    // Limit resolution order:
    //   1. Active subscription planTier → PLAN_CONFIG
    //   2. No subscription → org.monthlyLimit (-1 = unlimited) or org.planTier → PLAN_CONFIG
    let usage: { current: number; limit: number } | undefined;
    try {
      const { count } = await this.usageAnalyticsService.getCurrentMonthUsage(userId, organizationId);

      let limit: number;
      if (subscription?.planTier) {
        const planConfig = PLAN_CONFIG[subscription.planTier as keyof typeof PLAN_CONFIG] || PLAN_CONFIG.FREE;
        limit = planConfig.limit;
      } else {
        // No subscription row — read the org's direct monthlyLimit (set at user creation / manual seeding).
        const org = await prisma.organization.findUnique({
          where: { id: organizationId },
          select: { monthlyLimit: true, planTier: true },
        });
        const orgMonthlyLimit = org?.monthlyLimit ?? 3;
        if (orgMonthlyLimit === -1) {
          limit = -1; // unlimited — frontend checkQuota treats limit <= 0 as no cap
        } else if (orgMonthlyLimit > 0) {
          limit = orgMonthlyLimit;
        } else {
          const tier = (org?.planTier || 'free').toUpperCase() as keyof typeof PLAN_CONFIG;
          limit = (PLAN_CONFIG[tier] || PLAN_CONFIG.FREE).limit;
        }
      }

      usage = { current: count, limit };
    } catch {
      usage = undefined;
    }

    return { subscription, usage };
  }

  @Post('update-plan')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upgrade/downgrade subscription plan' })
  async updatePlan(@ValidatedBody(UpdatePlanDto) dto: UpdatePlanDto, @Req() req: any) {
    // Guarded for the same reason as create-subscription: updateSubscriptionPlan()
    // cancels the existing subscription and creates a new one at the new tier, so
    // this path takes money. It was unguarded before 2026-10-21 (D2), which left
    // the kill-switch with a hole an existing subscriber could walk through.
    this.refuseIfCheckoutDisabled('update-plan', req.user?.id);
    const userId = req.user.id;
    const subscription = await this.paymentsService.updateSubscriptionPlan(userId, dto.planTier);
    return { success: true, subscription };
  }

  @Post('cancel')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel current subscription' })
  async cancelSubscription(@ValidatedBody(CancelSubscriptionDto) dto: CancelSubscriptionDto, @Req() req: any) {
    const userId = req.user.id;
    const subscription = await this.paymentsService.cancelSubscription(userId, dto.immediate || false);
    return { success: true, subscription };
  }

  @Get('history')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get payment history for authenticated user' })
  async getPaymentHistory(@Req() req: any) {
    const userId = req.user.id;
    const payments = await this.paymentsService.getPaymentHistory(userId);
    // US-PAY-130 AC3: the business GSTIN shown beside the amounts.
    return { payments, gstin: businessGstin() };
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify RazorPay payment signature' })
  async verifyPayment(@ValidatedBody(VerifyPaymentDto) dto: VerifyPaymentDto) {
    const isValid = await this.paymentsService.verifyPayment(
      dto.razorpayPaymentId,
      dto.razorpaySubscriptionId,
      dto.razorpaySignature,
    );
    return { success: isValid, verified: isValid };
  }

  @Post('webhooks/internal')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Internal webhook endpoint (called from Express webhook routes)' })
  async handleInternalWebhook(@ValidatedBody(InternalWebhookDto) dto: InternalWebhookDto, @Req() req: any) {
    // Verify internal request header
    const internalHeader = req.headers['x-internal-request'];
    if (internalHeader !== 'true') {
      return { error: 'Unauthorized' };
    }

    const { provider, event } = dto;
    const providerType = provider.toUpperCase() as 'RAZORPAY' | 'STRIPE' | 'PADDLE' | 'PAYPAL';

    // Map provider-specific event names to internal event format
    let internalEvent = event.event || event.type;
    if (providerType === 'STRIPE') {
      const stripeEventMap: Record<string, string> = {
        'customer.subscription.created': 'subscription.activated',
        'customer.subscription.updated': 'subscription.activated',
        'invoice.payment_succeeded': 'subscription.charged',
        'invoice.paid': 'subscription.charged',
        'customer.subscription.deleted': 'subscription.cancelled',
        'invoice.payment_failed': 'payment.failed',
      };
      internalEvent = stripeEventMap[event.type] || event.type;
    }

    this.logger.log(
      `Webhook received from ${providerType}: ${event.type || event.event} -> ${internalEvent}`,
    );

    // Handle events based on internal event type
    switch (internalEvent) {
      case 'subscription.activated':
      case 'subscription.authenticated': // RazorPay test mode: fired instead of subscription.activated
        await this.paymentsService.handleSubscriptionActivated(event, providerType);
        break;
      case 'subscription.charged':
        await this.paymentsService.handleSubscriptionCharged(event, providerType);
        break;
      case 'subscription.cancelled':
        await this.paymentsService.handleSubscriptionCancelled(event, providerType);
        break;
      // Razorpay's two recurring-charge failure signals. Both previously fell through
      // to `default` and were logged only, so a subscription whose renewal failed kept
      // its last known status — and, before the entitlement fix, its full allowance.
      case 'subscription.pending':
        await this.paymentsService.handleSubscriptionChargeRetrying(event, providerType);
        break;
      case 'subscription.halted':
        await this.paymentsService.handleSubscriptionHalted(event, providerType);
        break;
      case 'payment.failed':
        await this.paymentsService.handlePaymentFailed(event, providerType);
        break;
      // F17 — refunds were invisible: a real refund left the Payment row reading
      // CAPTURED for the full amount. `refund.created` fires first and
      // `refund.processed` when it settles; both carry the same refund id and the
      // handler is idempotent on it, so either can arrive first or alone.
      case 'refund.created':
      case 'refund.processed':
        await this.paymentsService.handleRefund(event, providerType);
        break;
      case 'payment.authorized':
      case 'payment.captured':
        // Razorpay sends these for mandate / token flows (e.g. ₹5 card step). Billing truth is
        // subscription.charged (first invoice + ACTIVE + org); subscription.authenticated is logged only.
        this.logger.debug(`Webhook acknowledged: ${internalEvent} (no handler required)`);
        break;
      default:
        this.logger.log(`Unhandled webhook event: ${internalEvent}`);
    }

    return {
      status: 'ok',
      provider: providerType,
      event: event.event || event.type,
    };
  }
}
