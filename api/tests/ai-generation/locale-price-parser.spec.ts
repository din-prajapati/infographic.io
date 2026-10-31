import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { formatPriceForLocale, parseIndianPrice } from '@shared/locale';
import { CreatePropertyDto } from '../../src/modules/properties/dto/create-property.dto';
import { UpdatePropertyDto } from '../../src/modules/properties/dto/update-property.dto';
import { GenerateFromChatDto } from '../../src/modules/infographics/dto/generate-from-chat.dto';
import { GenerationsService } from '../../src/modules/infographics/services/generations.service';

describe('US-PROP-002 — parseIndianPrice', () => {
  // Contract: AC2 amounts, original currency token and canonical periodHint are
  // returned at the parser result for each supported complete price string.
  it.each([
    ['4.2 Cr', { amount: 42_000_000, currency: null, periodHint: null }],
    ['50 Lakh', { amount: 5_000_000, currency: null, periodHint: null }],
    ['₹50,000 / month', { amount: 50_000, currency: '₹', periodHint: 'month' }],
    ['50,000', { amount: 50_000, currency: null, periodHint: null }],
    ['1231231', { amount: 1_231_231, currency: null, periodHint: null }],
    ['2 Crore', { amount: 20_000_000, currency: null, periodHint: null }],
    ['3 Lac', { amount: 300_000, currency: null, periodHint: null }],
    ['3 L', { amount: 300_000, currency: null, periodHint: null }],
    ['50 K', { amount: 50_000, currency: null, periodHint: null }],
    ['Rs. 50,000 per week', { amount: 50_000, currency: 'Rs.', periodHint: 'week' }],
    ['INR 50,000 a day', { amount: 50_000, currency: 'INR', periodHint: 'day' }],
    ['₹50,000 monthly', { amount: 50_000, currency: '₹', periodHint: 'month' }],
    ['₹50,000 annually', { amount: 50_000, currency: '₹', periodHint: 'year' }],
  ])('parses %s into its exact structured fields', (raw, expected) => {
    expect(parseIndianPrice(raw)).toEqual(expected);
  });

  // Contract: malformed or zero prices return exactly null; digits embedded in
  // arbitrary text are not accepted as an amount (AC2 and task T1).
  it.each(['abc', '', 'xyz123', '0', '₹0', '4.2 Cr extra'])('rejects %j', raw => {
    expect(parseIndianPrice(raw)).toBeNull();
  });

  // Contract: AC2 formats the parsed amount at the existing en-IN formatter,
  // preserving its established Cr/Lakh spelling and Indian digit grouping.
  it.each([
    ['4.2 Cr', '₹4.2 Cr'],
    ['50 Lakh', '₹50 Lakh'],
    ['₹50,000 / month', '₹50,000'],
    ['50,000', '₹50,000'],
    ['1231231', '₹12.3 Lakh'],
  ])('formats parsed %s as %s', (raw, printed) => {
    const parsed = parseIndianPrice(raw);
    expect(parsed).not.toBeNull();
    expect(formatPriceForLocale(parsed!.amount, 'en-IN', null)).toBe(printed);
  });
});

const propertyValues = { amount: 50_000, currency: 'INR', transaction: 'rent', rentalPeriod: 'month' };
const invalidPropertyFields = [
  ['amount', -1], ['amount', '50000'], ['amount', null],
  ['currency', 'TOO-LONG-CODE'], ['currency', 1], ['currency', null],
  ['transaction', 'lease'], ['transaction', null],
  ['rentalPeriod', 'fortnight'], ['rentalPeriod', null],
] as const;

describe.each([CreatePropertyDto, UpdatePropertyDto])('US-PROP-002 — %s validation', Dto => {
  // Contract: AC1/AC7 whitelisting accepts the four supported optional fields on
  // both create/update DTOs, including the nonnegative amount boundary zero.
  it.each([{}, propertyValues, { ...propertyValues, amount: 0 }])('accepts %j', async body => {
    expect(await validate(plainToInstance(Dto, body), { whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
  });

  // Contract: AC7 errors point at the exact invalid Property field, including
  // explicit null; optional means omitted rather than nullable.
  it.each(invalidPropertyFields)('rejects %s = %j', async (field, value) => {
    const errors = await validate(plainToInstance(Dto, { ...propertyValues, [field]: value }), {
      whitelist: true, forbidNonWhitelisted: true,
    });
    expect(errors.map(error => error.property)).toEqual([field]);
  });
});

describe('US-PROP-002 — generation DTO listing fields', () => {
  // Contract: AC3 allows transaction/rentalPeriod through the real global
  // whitelist configuration, whether provided together or omitted.
  it.each([
    { prompt: 'A listing' },
    { prompt: 'A rental', transaction: 'rent', rentalPeriod: 'month' },
    { prompt: 'A sale', transaction: 'sale' },
  ])('accepts %j', async body => {
    expect(await validate(plainToInstance(GenerateFromChatDto, body), {
      whitelist: true, forbidNonWhitelisted: true,
    })).toEqual([]);
  });

  // Contract: AC3's enum validation rejects unsupported listing values at the
  // named DTO field instead of accepting them as generation intent.
  it.each([['transaction', 'lease'], ['rentalPeriod', 'fortnight']])('rejects %s = %s', async (field, value) => {
    const errors = await validate(plainToInstance(GenerateFromChatDto, { prompt: 'A listing', [field]: value }));
    expect(errors.map(error => error.property)).toEqual([field]);
  });
});

describe('US-PROP-002 — GenerationsService stored listing intent (AC3/AC6)', () => {
  const extracted = {
    address: 'Bandra West, Mumbai', price: 50000, beds: 3, baths: 2, sqft: 1850,
    features: ['Balcony'], propertyType: 'residential', listingType: 'for_sale',
    agent: { name: 'Priya Shah', brokerage: 'Skyline Realty', phone: '1234567890', email: 'agent@example.test' },
  };
  // Contract: before structured intent, this exact propertyData is stored for the
  // extracted listing. In particular the legacy object has no transaction or rentalPeriod keys.
  const baselinePropertyData = {
    propertyType: 'residential', listingType: 'for_sale',
    address: 'Bandra West, Mumbai', price: 50000, beds: 3, baths: 2, sqft: 1850,
    features: ['Balcony'],
    agent: {
      name: 'Priya Shah', brokerage: 'Skyline Realty', phone: '1234567890',
      email: 'agent@example.test', brandColors: ['#1F448B', '#FFFFFF'],
    },
    aiModel: 'ideogram-turbo', orientation: 'landscape', headline: undefined,
    locale: undefined, currencyToken: undefined, composition: 'poster',
  };

  function harness(listingType = 'for_sale') {
    const extractor = { extractPropertyData: vi.fn().mockResolvedValue({ extractedData: { ...extracted, listingType } }) };
    const prisma = { infographic: { create: vi.fn().mockResolvedValue({ id: 'generation_1' }) } };
    const orchestrator = { generateInfographic: vi.fn().mockResolvedValue(undefined) };
    const templates = { selectBestTemplate: vi.fn().mockResolvedValue('template_1') };
    const alerts = { checkAndAlert: vi.fn().mockResolvedValue(undefined) };
    const usage = { assertCanGenerateForUser: vi.fn().mockResolvedValue('org_A') };
    const progress = { emitProgress: vi.fn() };
    const service = new GenerationsService(
      extractor as never, {} as never, orchestrator as never, templates as never,
      alerts as never, usage as never, progress as never, prisma as never,
    );
    return { service, prisma, alerts };
  }

  // Contract: with both new DTO fields absent, Prisma create.propertyData equals
  // the complete legacy object above, with no new keys/defaults (AC3 and AC6).
  it('stores the exact legacy propertyData when transaction and period are omitted', async () => {
    const { service, prisma, alerts } = harness();
    await service.generateFromChat(plainToInstance(GenerateFromChatDto, { prompt: 'A listing' }), 'user_1', 'org_A');

    expect(prisma.infographic.create.mock.calls[0][0].data.propertyData).toStrictEqual(baselinePropertyData);
    expect(JSON.stringify(prisma.infographic.create.mock.calls[0][0].data.propertyData)).toBe(JSON.stringify(baselinePropertyData));
    await vi.waitFor(() => expect(alerts.checkAndAlert).toHaveBeenCalledWith('org_A'));
  });

  // Contract: explicit rent/month overrides a sale extraction and both fields
  // reach the persisted propertyData without changing any other listing fact (AC3).
  it('stores rent/month and overrides an extracted sale listing', async () => {
    const { service, prisma, alerts } = harness('for_sale');
    await service.generateFromChat(plainToInstance(GenerateFromChatDto, {
      prompt: 'A rental', transaction: 'rent', rentalPeriod: 'month',
    }), 'user_1', 'org_A');

    expect(prisma.infographic.create.mock.calls[0][0].data.propertyData).toStrictEqual({
      ...baselinePropertyData, listingType: 'for_rent', transaction: 'rent', rentalPeriod: 'month',
    });
    await vi.waitFor(() => expect(alerts.checkAndAlert).toHaveBeenCalledWith('org_A'));
  });

  // Contract: explicit sale overrides a rental extraction; omitted rentalPeriod
  // remains absent in the exact persisted object (AC3).
  it('stores sale and overrides an extracted rental listing', async () => {
    const { service, prisma, alerts } = harness('for_rent');
    await service.generateFromChat(plainToInstance(GenerateFromChatDto, {
      prompt: 'A sale', transaction: 'sale',
    }), 'user_1', 'org_A');

    expect(prisma.infographic.create.mock.calls[0][0].data.propertyData).toStrictEqual({
      ...baselinePropertyData, listingType: 'for_sale', transaction: 'sale',
    });
    await vi.waitFor(() => expect(alerts.checkAndAlert).toHaveBeenCalledWith('org_A'));
  });
});
