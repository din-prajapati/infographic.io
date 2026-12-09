/**
 * US-PAY-130 — Razorpay v2 plans and checkout: new plan ids, GST at checkout, annual plans behind a flag.
 *
 *   TC-PAY-130-01  STARTER monthly checkout charges 176,882 paise with the STARTER v2 plan id
 *   TC-PAY-130-02  annual checkout with the flag off → 400 annual_unavailable
 *   TC-PAY-130-03  missing plan id → 503 plan_not_configured, never an old plan
 *   TC-PAY-130-04  receipt shows base, GST 18%, total and GSTIN
 */
import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, Logger, ServiceUnavailableException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { SubscriptionStatus } from '@prisma/client';
import { PLAN_CONFIG, formatRupees, splitGst, withGst } from '@shared/schema';
import { PaymentsService, annualPlansEnabled, businessGstin } from '../../src/modules/payments/services/payments.service';
import { CreateSubscriptionDto } from '../../src/modules/payments/dto/payments.dto';
import { paymentReceiptTemplate } from '../../src/modules/email/templates/payment-receipt.template';

const { provider } = vi.hoisted(() => ({ provider: {
  getProviderName: vi.fn(),
  createCustomer: vi.fn(),
  createSubscription: vi.fn(),
  cancelSubscription: vi.fn(),
  updateSubscription: vi.fn(),
} }));
vi.mock('../../../server/payments/providers/payment-provider.factory', () => ({
  paymentProviderFactory: { getProviderByCurrency: () => provider, getProvider: () => provider },
}));
// Credits are granted after a payment (US-PAY-126); not under test here.
vi.mock('../../src/modules/usage/credits.service', () => ({ CreditsService: class { grantAfterPayment = vi.fn(); } }));

const storage = {
  getUser: vi.fn(), updateUser: vi.fn(), createSubscription: vi.fn(), updateSubscription: vi.fn(),
  getCurrentSubscriptionByUserId: vi.fn(), getSubscriptionByExternalId: vi.fn(), getPaymentByExternalId: vi.fn(),
  createPayment: vi.fn(), updateOrganization: vi.fn(), getPaymentsByUserId: vi.fn(), createOrganization: vi.fn(),
};
const ENV = ['RAZORPAY_PLAN_V2_STARTER_MONTHLY', 'RAZORPAY_PLAN_V2_SOLO_MONTHLY', 'RAZORPAY_PLAN_V2_SOLO_ANNUAL',
  'RAZORPAY_PLAN_SOLO_MONTHLY', 'RAZORPAY_PLAN_SOLO', 'ANNUAL_PLANS_ENABLED', 'BUSINESS_GSTIN'];
let service: PaymentsService;
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  for (const key of ENV) delete process.env[key];
  provider.getProviderName.mockReturnValue('RAZORPAY');
  provider.createCustomer.mockResolvedValue({ id: 'cust_1' });
  provider.createSubscription.mockResolvedValue({ id: 'sub_rzp_1', currentPeriodStart: new Date('2026-12-09'), currentPeriodEnd: new Date('2027-01-09') });
  storage.getUser.mockResolvedValue({ id: 'u-1', email: 'a@example.test', name: 'A', organizationId: 'org-1', razorpayCustomerId: 'cust_1' });
  storage.getCurrentSubscriptionByUserId.mockResolvedValue(null);
  storage.createSubscription.mockImplementation(async (data: any) => data);
  storage.createPayment.mockImplementation(async (data: any) => data);
  storage.updateSubscription.mockImplementation(async (id: string, data: any) => ({ id, ...data }));
  warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
  service = new PaymentsService(storage as any, { send: vi.fn() } as any);
});
afterEach(() => { for (const key of ENV) delete process.env[key]; vi.restoreAllMocks(); });

describe('US-PAY-130 GST helper', () => {
  it('AC2 ₹1,499 → 149,900 + 26,982 = 176,882 paise, integers only', () => {
    expect(withGst(1499)).toEqual({ basePaise: 149900, gstPaise: 26982, totalPaise: 176882 });
    for (const tier of ['STARTER', 'SOLO', 'PRO', 'TEAM', 'AGENCY'] as const) {
      for (const price of [PLAN_CONFIG[tier].price, PLAN_CONFIG[tier].annualPrice]) {
        const charge = withGst(price);
        expect(Number.isInteger(charge.gstPaise)).toBe(true);
        expect(splitGst(charge.totalPaise)).toEqual(charge); // a recorded total splits back exactly
      }
    }
    expect(formatRupees(176882)).toBe('₹1,768.82');
  });
});

describe('US-PAY-130 checkout', () => {
  it('TC-PAY-130-01 STARTER monthly uses the v2 plan id and records base, GST and total', async () => {
    process.env.RAZORPAY_PLAN_V2_STARTER_MONTHLY = 'plan_v2_starter_m';
    await service.createSubscription('u-1', 'STARTER' as any);
    expect(provider.createSubscription).toHaveBeenCalledWith(expect.objectContaining({ planId: 'plan_v2_starter_m' }));
    expect(storage.createSubscription).toHaveBeenCalledWith(expect.objectContaining({
      planTier: 'STARTER', externalPlanId: 'plan_v2_starter_m', billingPeriod: 'MONTHLY',
      amount: 176882, baseAmount: 149900, gstAmount: 26982, currency: 'INR',
    }));
  });

  it('TC-PAY-130-03 a missing v2 id is 503 plan_not_configured — the old-price ids are never used', async () => {
    process.env.RAZORPAY_PLAN_SOLO_MONTHLY = 'plan_old_price_monthly';
    process.env.RAZORPAY_PLAN_SOLO = 'plan_old_price_default';
    const err = await service.createSubscription('u-1', 'SOLO' as any).catch(e => e);
    expect(err).toBeInstanceOf(ServiceUnavailableException);
    expect(err.getStatus()).toBe(503);
    expect(err.getResponse()).toMatchObject({ code: 'plan_not_configured' });
    expect(provider.createSubscription).not.toHaveBeenCalled();
    expect(storage.createSubscription).not.toHaveBeenCalled();
  });

  it('AC1 the plans endpoint calls a tier configured only with its v2 id', () => {
    process.env.RAZORPAY_PLAN_SOLO_MONTHLY = 'plan_old_price_monthly';
    expect(service.getAvailablePlans().find(p => p.tier === 'SOLO')!.configured).toBe(false);
    process.env.RAZORPAY_PLAN_V2_SOLO_MONTHLY = 'plan_v2_solo_m';
    expect(service.getAvailablePlans().find(p => p.tier === 'SOLO')!.configured).toBe(true);
  });

  it('TC-PAY-130-02 annual with the flag off → 400 annual_unavailable, before anything is created', async () => {
    process.env.RAZORPAY_PLAN_V2_SOLO_ANNUAL = 'plan_v2_solo_a';
    expect(annualPlansEnabled()).toBe(false);
    const err = await service.createSubscription('u-1', 'SOLO' as any, 'INR', undefined, undefined, undefined, 'annual').catch(e => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getResponse()).toMatchObject({ code: 'annual_unavailable' });
    expect(storage.getUser).not.toHaveBeenCalled();
    expect(provider.createSubscription).not.toHaveBeenCalled();
  });

  it('AC4 turning the flag on sells annual at the annual price + GST, with no code change', async () => {
    process.env.ANNUAL_PLANS_ENABLED = 'true';
    process.env.RAZORPAY_PLAN_V2_SOLO_ANNUAL = 'plan_v2_solo_a';
    await service.createSubscription('u-1', 'SOLO' as any, 'INR', undefined, undefined, undefined, 'annual');
    expect(storage.createSubscription).toHaveBeenCalledWith(expect.objectContaining({
      externalPlanId: 'plan_v2_solo_a', billingPeriod: 'ANNUAL', amount: withGst(PLAN_CONFIG.SOLO.annualPrice).totalPaise,
    }));
  });

  it('AC5 a client-sent amount or plan id is refused by the request contract; the server prices from PLAN_CONFIG', () => {
    const errors = (body: object) => validateSync(plainToInstance(CreateSubscriptionDto, body), { whitelist: true, forbidNonWhitelisted: true });
    expect(errors({ planTier: 'STARTER' })).toEqual([]);
    expect(errors({ planTier: 'STARTER', amount: 100 }).map(e => e.property)).toContain('amount');
    expect(errors({ planTier: 'STARTER', planId: 'plan_cheap' }).map(e => e.property)).toContain('planId');
  });
});

describe('US-PAY-130 webhook, receipt and history', () => {
  const charged = (amount: number) => ({ payload: {
    subscription: { entity: { id: 'sub_rzp_1', current_start: 1765238400, current_end: 1767916800 } },
    payment: { entity: { id: 'pay_1', amount, currency: 'INR', method: 'upi', subscription_id: 'sub_rzp_1', invoice_id: null } },
  } });
  const subscription = (extra: object = {}) => ({
    id: 'dbsub_1', userId: 'u-1', organizationId: 'org-1', planTier: 'STARTER', billingPeriod: 'MONTHLY', status: SubscriptionStatus.ACTIVE,
    amount: 176882, baseAmount: 149900, gstAmount: 26982, user: { email: 'a@example.test', name: 'A' }, organization: { name: 'Org' }, ...extra,
  });

  it('AC2 the webhook expects the GST-inclusive total and stores the payment split', async () => {
    storage.getSubscriptionByExternalId.mockResolvedValue(subscription());
    storage.getPaymentByExternalId.mockResolvedValue(null);
    await service.handleSubscriptionCharged(charged(176882), 'RAZORPAY');
    expect(warn.mock.calls.map(c => String(c[0])).some(m => m.includes('amount mismatch'))).toBe(false);
    expect(storage.createPayment).toHaveBeenCalledWith(expect.objectContaining({ amount: 176882, baseAmount: 149900, gstAmount: 26982 }));
  });

  it('AC2 a pre-GST charge (list price without GST) is flagged as a mismatch', async () => {
    storage.getSubscriptionByExternalId.mockResolvedValue(subscription({ amount: 149900, baseAmount: null, gstAmount: null }));
    storage.getPaymentByExternalId.mockResolvedValue(null);
    await service.handleSubscriptionCharged(charged(149900), 'RAZORPAY');
    expect(warn.mock.calls.map(c => String(c[0])).some(m => m.includes('amount mismatch') && m.includes('176882'))).toBe(true);
  });

  it('TC-PAY-130-04 the receipt shows price, GST 18%, total and the GSTIN from configuration', async () => {
    process.env.BUSINESS_GSTIN = '27AAAAA0000A1Z5';
    expect(businessGstin()).toBe('27AAAAA0000A1Z5');
    storage.getSubscriptionByExternalId.mockResolvedValue(subscription());
    storage.getPaymentByExternalId.mockResolvedValue(null);
    const email = { send: vi.fn() };
    await new PaymentsService(storage as any, email as any).handleSubscriptionCharged(charged(176882), 'RAZORPAY');
    const html = email.send.mock.calls[0][0].html as string;
    expect(html).toContain('<strong>Price:</strong> ₹1,499.00');
    expect(html).toContain('<strong>GST 18%:</strong> ₹269.82');
    expect(html).toContain('<strong>Total paid:</strong> ₹1,768.82');
    expect(html).toContain('<strong>GSTIN:</strong> 27AAAAA0000A1Z5');
  });

  it('AC3 without BUSINESS_GSTIN the receipt leaves the GSTIN line out', () => {
    const { html } = paymentReceiptTemplate({ userName: 'A', planTier: 'STARTER', billingPeriod: 'MONTHLY', basePaise: 149900, gstPaise: 26982, totalPaise: 176882, gstin: null, paymentDate: '9 December 2026', paymentId: 'pay_1', orgName: 'Org' });
    expect(html).not.toContain('GSTIN');
  });

  it('AC3 payment history carries base and GST, worked back from the total for older rows', async () => {
    storage.getPaymentsByUserId.mockResolvedValue([
      { id: 'p1', amount: 176882, baseAmount: 149900, gstAmount: 26982, currency: 'INR' },
      { id: 'p2', amount: 353882, baseAmount: null, gstAmount: null, currency: 'INR' },
      { id: 'p3', amount: 1000, baseAmount: null, gstAmount: null, currency: 'USD' },
    ]);
    const rows = await service.getPaymentHistory('u-1');
    expect(rows.map((r: any) => [r.baseAmount, r.gstAmount])).toEqual([[149900, 26982], [299900, 53982], [null, null]]);
  });
});
