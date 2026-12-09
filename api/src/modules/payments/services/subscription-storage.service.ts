import { Injectable, Inject, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../../../common/services/prisma.service';
import { PaymentProvider, SubscriptionStatus, PaymentStatus, PlanTier } from '@prisma/client';

@Injectable()
export class SubscriptionStorageService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  // User operations
  async getUser(id: string) {
    if (!this.prisma) {
      throw new InternalServerErrorException(
        'SubscriptionStorageService: PrismaService not injected. Check PaymentsModule providers.',
      );
    }
    return this.prisma.user.findUnique({
      where: { id },
      include: { organization: true },
    });
  }

  async createUser(user: { id: string; email: string; name?: string }) {
    return this.prisma.user.create({
      data: {
        id: user.id,
        email: user.email,
        name: user.name || null,
        password: '', // Password should be set separately via auth service
      },
    });
  }

  async updateUser(
    id: string,
    data: Partial<{
      razorpayCustomerId: string;
      stripeCustomerId: string;
      paddleCustomerId: string;
      organizationId: string;
    }>,
  ) {
    return this.prisma.user.update({
      where: { id },
      data,
    });
  }

  async createOrganization(data: { id: string; name: string; planTier: string; monthlyLimit: number }) {
    return this.prisma.organization.create({ data });
  }

  // Subscription operations
  async getSubscription(id: string) {
    return this.prisma.subscription.findUnique({
      where: { id },
      include: { user: true, organization: true },
    });
  }

  async getActiveSubscriptionByUserId(userId: string) {
    return this.prisma.subscription.findFirst({
      where: {
        userId,
        status: SubscriptionStatus.ACTIVE,
      },
      include: { user: true, organization: true },
    });
  }

  /** Returns the most recent ACTIVE or PENDING subscription (for billing display). */
  async getCurrentSubscriptionByUserId(userId: string) {
    return this.prisma.subscription.findFirst({
      where: {
        userId,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PENDING] },
      },
      orderBy: { createdAt: 'desc' },
      include: { user: true, organization: true },
    });
  }

  async getSubscriptionByExternalId(
    externalId: string,
    provider: PaymentProvider,
  ) {
    return this.prisma.subscription.findFirst({
      where: {
        externalSubscriptionId: externalId,
        paymentProvider: provider,
      },
      include: { user: true, organization: true },
    });
  }

  async createSubscription(data: {
    id: string;
    userId: string;
    organizationId?: string | null;
    paymentProvider: PaymentProvider;
    externalSubscriptionId: string;
    externalPlanId: string;
    externalCustomerId?: string | null;
    planTier: PlanTier;
    status: SubscriptionStatus;
    billingPeriod?: string;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    amount: number;
    /** US-PAY-130: before-tax price and GST in paise; `amount` is their sum. */
    baseAmount?: number | null;
    gstAmount?: number | null;
    currency: string;
    cancelAtPeriodEnd?: boolean;
    cancelledAt?: Date | null;
  }) {
    return this.prisma.subscription.create({
      data: {
        id: data.id,
        userId: data.userId,
        organizationId: data.organizationId,
        paymentProvider: data.paymentProvider,
        externalSubscriptionId: data.externalSubscriptionId,
        externalPlanId: data.externalPlanId,
        externalCustomerId: data.externalCustomerId,
        planTier: data.planTier,
        status: data.status,
        billingPeriod: data.billingPeriod ?? 'MONTHLY',
        currentPeriodStart: data.currentPeriodStart,
        currentPeriodEnd: data.currentPeriodEnd,
        amount: data.amount,
        baseAmount: data.baseAmount ?? null,
        gstAmount: data.gstAmount ?? null,
        currency: data.currency,
        cancelAtPeriodEnd: data.cancelAtPeriodEnd || false,
        cancelledAt: data.cancelledAt,
      },
      include: { user: true, organization: true },
    });
  }

  async updateSubscription(
    id: string,
    data: Partial<{
      status: SubscriptionStatus;
      planTier: PlanTier;
      externalPlanId: string;
      amount: number;
      baseAmount: number | null;
      gstAmount: number | null;
      currentPeriodStart: Date;
      currentPeriodEnd: Date;
      cancelAtPeriodEnd: boolean;
      cancelledAt: Date | null;
    }>,
  ) {
    return this.prisma.subscription.update({
      where: { id },
      data,
      include: { user: true, organization: true },
    });
  }

  // Payment operations
  async getPaymentByExternalId(
    externalId: string,
    provider: PaymentProvider,
  ) {
    return this.prisma.payment.findFirst({
      where: {
        externalPaymentId: externalId,
        paymentProvider: provider,
      },
    });
  }

  async createPayment(data: {
    id: string;
    userId: string;
    subscriptionId?: string | null;
    paymentProvider: PaymentProvider;
    externalPaymentId: string;
    externalOrderId?: string | null;
    externalInvoiceId?: string | null;
    signature?: string | null;
    amount: number;
    /** US-PAY-130: before-tax amount and GST in paise; `amount` is their sum. */
    baseAmount?: number | null;
    gstAmount?: number | null;
    currency: string;
    status: PaymentStatus;
    method?: string | null;
    errorCode?: string | null;
    errorDescription?: string | null;
  }) {
    return this.prisma.payment.create({
      data: {
        id: data.id,
        userId: data.userId,
        subscriptionId: data.subscriptionId,
        paymentProvider: data.paymentProvider,
        externalPaymentId: data.externalPaymentId,
        externalOrderId: data.externalOrderId,
        externalInvoiceId: data.externalInvoiceId,
        signature: data.signature,
        amount: data.amount,
        baseAmount: data.baseAmount ?? null,
        gstAmount: data.gstAmount ?? null,
        currency: data.currency,
        status: data.status,
        method: data.method,
        errorCode: data.errorCode,
        errorDescription: data.errorDescription,
      },
    });
  }

  async getPaymentsByUserId(userId: string) {
    return this.prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { subscription: true },
    });
  }

  // Organization operations
  async getOrganization(id: string) {
    return this.prisma.organization.findUnique({
      where: { id },
    });
  }

  async updateOrganization(
    id: string,
    data: Partial<{
      planTier: string;
      monthlyLimit: number;
      activeSubscriptionId: string | null;
      razorpayCustomerId: string | null;
      stripeCustomerId: string | null;
      paddleCustomerId: string | null;
    }>,
  ) {
    return this.prisma.organization.update({
      where: { id },
      data,
    });
  }
}
